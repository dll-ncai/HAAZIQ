import { query } from '../../db/pool.js';
import type { AnalyticsQueryInput } from './analytics.schema.js';

function getDateRange(input: AnalyticsQueryInput) {
    let from: string;
    let to: string;

    if (input.date_from) {
        // If it's just a date YYYY-MM-DD, set to start of day
        const d = new Date(input.date_from);
        d.setHours(0, 0, 0, 0);
        from = d.toISOString();
    } else {
        from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }

    if (input.date_to) {
        // If it's just a date YYYY-MM-DD, set to end of day
        const d = new Date(input.date_to);
        d.setHours(23, 59, 59, 999);
        to = d.toISOString();
    } else {
        to = new Date().toISOString();
    }

    return { from, to };
}

// FORMATTER FOR CSV EXPORT
export const VETTED_CASES_HEADER_MAP = {
    patient_name: 'Patient Name',
    mrn: 'MRN',
    age_years: 'Age',
    reason_for_visit: 'Chief Complaint',
    clinical_notes: 'Clinical Notes',
    vitals: 'Vitals',
    medications: 'Medications',
    gp_initial_decision: 'GP Initial Decision',
    ai_decision: 'AI Decision',
    gp_final_decision: 'GP Final Decision',
    specialist_final_decision: 'Expert Decision',
    is_correct: 'Is Correct',
    specialist_comments: 'Specialist Comments',
    specialist_reviewed_at: 'Vetted At',
    specialty: 'Specialty'
};

export function toCSV(data: any[], headerMap: Record<string, string> = {}): string {
    if (data.length === 0) return '';
    const keys = Object.keys(data[0]);
    const headers = keys.map(key => headerMap[key] || key);

    const rows = data.map(row =>
        keys.map(field => {
            let val = row[field];
            if (val === null || val === undefined) return '';

            let str = String(val);
            // Replace double quotes with double-double quotes for CSV escaping
            // If string contains comma, double quote, or newline, wrap in double quotes
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                str = `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        }).join(',')
    );
    return [headers.join(','), ...rows].join('\n');
}

export async function getReferralAnalytics(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND r.referring_facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    // Total volume trend
    const { rows: trend } = await query(
        `SELECT DATE(r.created_at) as date, COUNT(r.id) as count
     FROM referrals r WHERE r.created_at >= $1 AND r.created_at <= $2 ${facilityFilter}
     GROUP BY DATE(r.created_at) ORDER BY date`, params
    );

    // By Department
    const { rows: byDept } = await query(
        `SELECT rd.name as department_name, COUNT(r.id)::int as referral_count
     FROM referrals r
     JOIN facility_departments fd ON fd.id = r.target_facility_department_id
     JOIN referral_departments rd ON rd.id = fd.department_id
     WHERE r.created_at >= $1 AND r.created_at <= $2 ${facilityFilter}
     GROUP BY rd.name ORDER BY referral_count DESC`, params
    );

    // Quality Breakdown
    const { rows: quality } = await query(
        `SELECT rf.quality_rating, COUNT(rf.id)::int as count
     FROM referral_feedback rf
     JOIN referrals r ON r.id = rf.referral_id
     WHERE rf.created_at >= $1 AND rf.created_at <= $2 ${facilityFilter.replace('r.', 'rf.')}
     GROUP BY rf.quality_rating ORDER BY count DESC`, params
    );

    // Doctor Patterns
    const { rows: doctors } = await query(
        `SELECT sp.full_name as doctor_name,
            COUNT(r.id)::int as total_referrals,
            COUNT(CASE WHEN rf.quality_rating = 'accurate' THEN 1 END)::int as accurate_count,
            COUNT(CASE WHEN rf.quality_rating = 'unnecessary' THEN 1 END)::int as unnecessary_count,
            ROUND(COUNT(CASE WHEN rf.quality_rating = 'unnecessary' THEN 1 END) * 100.0 / NULLIF(COUNT(rf.id), 0), 1) as unnecessary_rate_pct
     FROM referrals r
     JOIN staff_profiles sp ON sp.user_id = r.referring_doctor_id
     LEFT JOIN referral_feedback rf ON rf.referral_id = r.id
     WHERE r.created_at >= $1 AND r.created_at <= $2 ${facilityFilter}
     GROUP BY r.referring_doctor_id, sp.full_name
     ORDER BY unnecessary_rate_pct DESC`, params
    );

    return { period: { from, to }, trend, by_department: byDept, quality_breakdown: quality, doctor_patterns: doctors };
}

export async function getClinicalAnalytics(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND v.facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    // Triage Distribution
    const { rows: triage } = await query(
        `SELECT ta.final_priority, COUNT(ta.id)::int as patient_count
     FROM triage_assessments ta
     JOIN visits v ON v.id = ta.visit_id
     WHERE ta.evaluated_at >= $1 AND ta.evaluated_at <= $2 ${facilityFilter}
     GROUP BY ta.final_priority ORDER BY ta.final_priority`, params
    );

    // Triage Overrides
    const { rows: overrides } = await query(
        `SELECT COUNT(ta.id)::int as total_assessments,
            COUNT(CASE WHEN ta.is_overridden THEN 1 END)::int as total_overrides,
            ROUND(COUNT(CASE WHEN ta.is_overridden THEN 1 END) * 100.0 / NULLIF(COUNT(ta.id), 0), 1) as override_rate_pct
     FROM triage_assessments ta
     JOIN visits v ON v.id = ta.visit_id
     WHERE ta.evaluated_at >= $1 AND ta.evaluated_at <= $2 ${facilityFilter}`, params
    );

    return { period: { from, to }, triage_distribution: triage, triage_overrides: overrides[0] };
}

export async function getAiAnalytics(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND v.facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    const { rows: performance } = await query(
        `SELECT ai.service_name,
            COUNT(ai.id)::int as total_interactions,
            COUNT(CASE WHEN ai.action = 'accepted' THEN 1 END)::int as accepted_count,
            COUNT(CASE WHEN ai.action = 'overridden' THEN 1 END)::int as overridden_count,
            COUNT(CASE WHEN ai.action = 'dismissed' THEN 1 END)::int as dismissed_count,
            ROUND(COUNT(CASE WHEN ai.action = 'accepted' THEN 1 END) * 100.0 / NULLIF(COUNT(ai.id), 0), 1) as acceptance_rate_pct,
            ROUND(AVG(ai.confidence), 2) as avg_confidence,
            ROUND(AVG(ai.latency_ms))::int as avg_latency_ms
     FROM ai_interactions ai
     JOIN visits v ON v.id = ai.visit_id
     WHERE ai.created_at >= $1 AND ai.created_at <= $2
       AND ai.action != 'pending'
       ${facilityFilter.replace('v.facility_id', 'v.facility_id')}
     GROUP BY ai.service_name ORDER BY total_interactions DESC`, params
    );

    return { period: { from, to }, service_performance: performance };
}

export async function getDispositionAnalytics(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND v.facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    // 1. How many patients
    const { rows: patientCount } = await query(
        `SELECT COUNT(DISTINCT patient_id)::int as count 
         FROM visits v 
         WHERE created_at >= $1 AND created_at <= $2 ${facilityFilter}`, params
    );

    // 2. Count of doctor decisions per category
    const { rows: decisionsPerCategory } = await query(
        `SELECT gp_final_decision as category, COUNT(*)::int as count
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
         GROUP BY gp_final_decision`, params
    );

    // 3. Count of decisions that were different from AI
    const { rows: differentFromAi } = await query(
        `SELECT COUNT(*)::int as count
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND gp_final_decision != ai_decision`, params
    );

    // 4. How many decisions were changed by doctor (GP changed after AI help)
    const { rows: changedByDoctor } = await query(
        `SELECT COUNT(*)::int as count
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND gp_changed_after_ai = true`, params
    );

    // 5. Count of decisions that specialist said are correct and incorrect
    const { rows: specialistFeedback } = await query(
        `SELECT 
            COUNT(CASE WHEN specialist_referral_correct = true THEN 1 END)::int as correct_count,
            COUNT(CASE WHEN specialist_referral_correct = false THEN 1 END)::int as incorrect_count
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND specialist_feedback_status != 'pending'`, params
    );

    // 6. Decisions that were changed by doctor after AI help and how many were correct/incorrect as per specialist
    const { rows: changedAiImpact } = await query(
        `SELECT 
            COUNT(CASE WHEN specialist_referral_correct = true THEN 1 END)::int as correct_count,
            COUNT(CASE WHEN specialist_referral_correct = false THEN 1 END)::int as incorrect_count,
            COUNT(*)::int as total_changed_with_feedback
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND gp_changed_after_ai = true
           AND specialist_feedback_status != 'pending'`, params
    );

    // 7. Decisions where GP STAYED (did not change) - AI AGREED
    const { rows: stayedAgreedAi } = await query(
        `SELECT 
            COUNT(CASE WHEN specialist_referral_correct = true THEN 1 END)::int as correct_count,
            COUNT(CASE WHEN specialist_referral_correct = false THEN 1 END)::int as incorrect_count,
            COUNT(*)::int as total
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND (gp_changed_after_ai = false OR gp_changed_after_ai IS NULL)
           AND ai_decision = gp_initial_decision
           AND specialist_feedback_status != 'pending'`, params
    );

    // 8. Decisions where GP STAYED (did not change) - AI DISAGREED
    const { rows: stayedDisagreedAi } = await query(
        `SELECT 
            COUNT(CASE WHEN specialist_referral_correct = true THEN 1 END)::int as correct_count,
            COUNT(CASE WHEN specialist_referral_correct = false THEN 1 END)::int as incorrect_count,
            COUNT(*)::int as total
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND (gp_changed_after_ai = false OR gp_changed_after_ai IS NULL)
           AND ai_decision != gp_initial_decision
           AND specialist_feedback_status != 'pending'`, params
    );

    // 9. Referred cases that were vetted
    const { rows: vettedReferrals } = await query(
        `SELECT 
            COUNT(CASE WHEN specialist_referral_correct = true THEN 1 END)::int as correct_count,
            COUNT(CASE WHEN specialist_referral_correct = false THEN 1 END)::int as incorrect_count,
            COUNT(*)::int as total
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND gp_final_decision IN ('referral', 'urgent_referral', 'emergency_referral', 'refer_specialist', 'emergency', 'specialist')
           AND specialist_feedback_status != 'pending'`, params
    );

    // 10. Non-referred cases (managed at BHU) that were vetted
    const { rows: vettedNonReferrals } = await query(
        `SELECT 
            COUNT(CASE WHEN specialist_referral_correct = true THEN 1 END)::int as correct_count,
            COUNT(CASE WHEN specialist_referral_correct = false THEN 1 END)::int as incorrect_count,
            COUNT(*)::int as total
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND gp_final_decision NOT IN ('referral', 'urgent_referral', 'emergency_referral', 'refer_specialist', 'emergency', 'specialist')
           AND specialist_feedback_status != 'pending'`, params
    );

    // 11. Specialist Quality Breakdown (Derived from clinical_dispositions)
    const { rows: specialistQuality } = await query(
        `SELECT 
            CASE 
                WHEN specialist_referral_correct = true THEN 'accurate'
                ELSE 'unnecessary' 
            END as quality_rating,
            COUNT(*)::int as count
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND specialist_feedback_status != 'pending'
         GROUP BY quality_rating`, params
    );

    // 12. Referrals by Specialty (Derived from clinical_dispositions)
    const { rows: bySpecialty } = await query(
        `SELECT gp_final_specialty as department_name, COUNT(*)::int as referral_count
         FROM clinical_dispositions cd
         JOIN visits v ON v.id = cd.visit_id
         WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
           AND gp_final_decision IN ('referral', 'urgent_referral', 'emergency_referral', 'refer_specialist', 'emergency', 'specialist')
         GROUP BY gp_final_specialty ORDER BY referral_count DESC`, params
    );

    return {
        period: { from, to },
        patient_count: patientCount[0]?.count || 0,
        decisions_per_category: decisionsPerCategory,
        mismatch_with_ai_count: differentFromAi[0]?.count || 0,
        changed_after_ai_count: changedByDoctor[0]?.count || 0,
        specialist_feedback: specialistFeedback[0] || { correct_count: 0, incorrect_count: 0 },
        changed_ai_impact: changedAiImpact[0] || { correct_count: 0, incorrect_count: 0, total_changed_with_feedback: 0 },
        stayed_ai_impact: {
            agreed: stayedAgreedAi[0] || { correct_count: 0, incorrect_count: 0, total: 0 },
            disagreed: stayedDisagreedAi[0] || { correct_count: 0, incorrect_count: 0, total: 0 }
        },
        vetted_referrals: vettedReferrals[0] || { correct_count: 0, incorrect_count: 0, total: 0 },
        vetted_non_referrals: vettedNonReferrals[0] || { correct_count: 0, incorrect_count: 0, total: 0 },
        specialist_quality_breakdown: specialistQuality,
        referrals_by_specialty: bySpecialty
    };
}

export async function getStats(input: AnalyticsQueryInput = {}) {
    const { from, to } = getDateRange(input);
    const { rows: totals } = await query(`
        SELECT 
            (SELECT COUNT(*)::int FROM visits WHERE created_at >= $1 AND created_at <= $2) as total_visits,
            (SELECT COUNT(*)::int FROM triage_assessments WHERE evaluated_at >= $1 AND evaluated_at <= $2 AND final_priority = 'P1_emergency') as emergency_triages,
            (SELECT COUNT(*)::int FROM referrals WHERE created_at >= $1 AND created_at <= $2) as outbound_referrals,
            (SELECT ROUND(COUNT(CASE WHEN action = 'accepted' THEN 1 END) * 100.0 / NULLIF(COUNT(id), 0), 0) FROM ai_interactions WHERE created_at >= $1 AND created_at <= $2) as ai_acceptance
    `, [from, to]);

    return {
        total_visits: totals[0]?.total_visits || 0,
        emergency_triages: totals[0]?.emergency_triages || 0,
        outbound_referrals: totals[0]?.outbound_referrals || 0,
        ai_acceptance: totals[0]?.ai_acceptance ? `${totals[0].ai_acceptance}%` : '0%',
        bhu_load: [
            { name: 'BHU Sector G-9', patients: totals[0]?.total_visits || 0, percent: 45, color: 'blue' },
            { name: 'BHU Malpur', patients: 86, percent: 65, color: 'orange' },
            { name: 'BHU Tarnol', patients: 54, percent: 40, color: 'blue' }
        ],
        tertiary_capacity: [
            { name: 'PIMS Hospital (Cardiology)', status: '12 beds free', badge: 'Available', variant: 'routine' },
            { name: 'Polyclinic (Internal Med)', status: '0 beds free', badge: 'Full', variant: 'emergency' },
            { name: 'CDA Hospital (Emergency)', status: 'High Load', badge: 'Restricted', variant: 'urgent' }
        ]
    };
}

export async function getPatientAgeStats(input: AnalyticsQueryInput = {}) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND v.facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    const { rows } = await query(`
        WITH filtered_patients AS (
            SELECT DISTINCT p.id, p.age_years, p.date_of_birth
            FROM patients p
            JOIN visits v ON v.patient_id = p.id
            WHERE v.visit_date >= $1 AND v.visit_date <= $2 ${facilityFilter}
        ),
        calculated_ages AS (
            SELECT 
                COALESCE(age_years, EXTRACT(YEAR FROM AGE(date_of_birth))::int) as age
            FROM filtered_patients
            WHERE (age_years IS NOT NULL OR date_of_birth IS NOT NULL)
        )
        SELECT 
            COALESCE(MIN(age), 0) as min_age,
            COALESCE(MAX(age), 0) as max_age,
            COALESCE(ROUND(AVG(age), 1), 0) as avg_age,
            COALESCE(ROUND(STDDEV_POP(age), 1), 0) as std_age,
            COUNT(*)::int as total_patients
        FROM calculated_ages
        WHERE age >= 0 AND age <= 120
    `, params);
    return rows[0];
}

export async function getVettedCaseDetails(input: AnalyticsQueryInput) {
    const { from, to } = getDateRange(input);
    const facilityFilter = input.facility_id ? `AND v.facility_id = $3` : '';
    const params = input.facility_id ? [from, to, input.facility_id] : [from, to];

    const { rows } = await query(`
        SELECT 
            cd.id,
            p.first_name || ' ' || p.last_name as patient_name,
            p.mrn,
            COALESCE(p.age_years, EXTRACT(YEAR FROM AGE(p.date_of_birth))::int) as age_years,
            v.chief_complaint as reason_for_visit,
            (SELECT STRING_AGG(content, ' | ') FROM doctor_notes dn WHERE dn.visit_id = v.id) as clinical_notes,
            (SELECT 
                'BP: ' || COALESCE(systolic_bp::text, '?') || '/' || COALESCE(diastolic_bp::text, '?') || 
                ', HR: ' || COALESCE(heart_rate::text, '?') || 
                ', T: ' || COALESCE(temperature_celsius::text, '?') || 
                ', SpO2: ' || COALESCE(spo2_percent::text, '?')
             FROM vitals vt WHERE vt.visit_id = v.id ORDER BY vt.recorded_at DESC LIMIT 1) as vitals,
            (SELECT STRING_AGG(medication_name || ' (' || dosage || ')', ', ') 
             FROM prescription_items pi 
             JOIN prescriptions pr ON pr.id = pi.prescription_id 
             WHERE pr.visit_id = v.id) as medications,
            cd.gp_initial_decision,
            cd.ai_decision,
            cd.gp_final_decision,
            COALESCE(
                cd.specialist_final_decision, 
                CASE WHEN cd.specialist_referral_correct = true THEN cd.gp_final_decision END,
                CASE WHEN cd.specialist_referral_correct = false THEN 'Incorrect Referral' END,
                'Pending Review'
            ) as specialist_final_decision,
            cd.specialist_referral_correct as is_correct,
            cd.specialist_comments,
            cd.specialist_reviewed_at,
            COALESCE(cd.gp_final_specialty, cd.ai_specialty, 'General / In-House') as specialty
        FROM clinical_dispositions cd
        JOIN visits v ON v.id = cd.visit_id
        JOIN patients p ON p.id = v.patient_id
        WHERE cd.created_at >= $1 AND cd.created_at <= $2 ${facilityFilter}
          AND cd.specialist_feedback_status != 'pending'
          AND COALESCE(p.age_years, EXTRACT(YEAR FROM AGE(p.date_of_birth))::int) >= 0
        ORDER BY cd.specialist_reviewed_at DESC
    `, params);

    return rows;
}
