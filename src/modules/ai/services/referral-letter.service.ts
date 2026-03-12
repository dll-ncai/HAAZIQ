import pg from 'pg';
import { query } from '../../../db/pool.js';
import { aiConfig } from '../ai.config.js';

interface ReferralLetterResult {
    letter_text: string;
    confidence: number;
    disclaimer: string;
}

/**
 * Mock referral letter generator.
 * Generates a formal referral letter from the handoff summary snapshot.
 */
export async function generateReferralLetter(referralId: string, dbClient?: pg.PoolClient): Promise<ReferralLetterResult> {
    const runQuery = async (text: string, params: any[]) => {
        if (dbClient) return dbClient.query(text, params);
        return query(text, params);
    };
    const { rows: handoff } = await runQuery(
        'SELECT * FROM referral_handoff_summaries WHERE referral_id = $1',
        [referralId]
    );

    if (handoff.length === 0) {
        return {
            letter_text: 'Unable to generate — handoff summary not found.',
            confidence: 0,
            disclaimer: aiConfig.disclaimers.general,
        };
    }

    const h = handoff[0];
    const symptoms = Array.isArray(h.symptoms_snapshot) ? h.symptoms_snapshot : JSON.parse(h.symptoms_snapshot || '[]');
    const vitals = typeof h.vitals_snapshot === 'object' ? h.vitals_snapshot : JSON.parse(h.vitals_snapshot || '{}');
    const conditions = Array.isArray(h.chronic_conditions_snapshot) ? h.chronic_conditions_snapshot : JSON.parse(h.chronic_conditions_snapshot || '[]');
    const allergies = Array.isArray(h.allergies_snapshot) ? h.allergies_snapshot : JSON.parse(h.allergies_snapshot || '[]');
    const medications = Array.isArray(h.medications_given) ? h.medications_given : JSON.parse(h.medications_given || '[]');

    const symptomText = symptoms.map((s: any) => `${s.symptom || s.symptom_name} (${s.severity})`).join(', ');
    const condText = conditions.map((c: any) => c.condition_name).join(', ') || 'None';
    const allergyText = allergies.map((a: any) => `${a.allergen} (${a.severity})`).join(', ') || 'NKDA';
    const medText = medications.map((m: any) => `${m.medication_name} ${m.dosage} ${m.frequency}`).join(', ') || 'None';

    const vitalLine = vitals.systolic_bp
        ? `BP: ${vitals.systolic_bp}/${vitals.diastolic_bp} mmHg, HR: ${vitals.heart_rate} bpm, Temp: ${vitals.temperature_celsius}°C, SpO₂: ${vitals.spo2_percent}%, RR: ${vitals.respiratory_rate}/min`
        : 'Not recorded';

    const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    const letter = `
REFERRAL LETTER
───────────────────────────────────────────────

Date: ${date}
From: ${h.referring_doctor_name}, ${h.referring_facility_name} (${h.referring_facility_code})

Dear Colleague,

I am writing to refer ${h.patient_name}, a ${h.patient_age}-year-old ${h.patient_gender}, for your expert evaluation and management.

PRESENTING COMPLAINT:
${h.chief_complaint || 'See below'}

SYMPTOMS:
${symptomText || 'As documented'}

VITALS AT PRESENTATION:
${vitalLine}

TRIAGE PRIORITY: ${h.triage_priority}

PAST MEDICAL HISTORY:
${condText}

ALLERGIES:
${allergyText}

MEDICATIONS GIVEN AT BHU:
${medText}

CLINICAL ASSESSMENT:
${h.diagnosis || 'Pending specialist evaluation'}${h.icd10_code ? ` (ICD-10: ${h.icd10_code})` : ''}

${h.doctor_notes_snapshot ? `CLINICIAN NOTES:\n${h.doctor_notes_snapshot}\n` : ''}
REASON FOR REFERRAL:
${h.referral_reason}

URGENCY: ${h.referral_urgency.toUpperCase()}

Your assessment and management would be greatly appreciated. Please do not hesitate to contact us for further information.

Yours sincerely,
${h.referring_doctor_name}
${h.referring_facility_name}
───────────────────────────────────────────────
`.trim();

    return {
        letter_text: letter,
        confidence: 0.92,
        disclaimer: aiConfig.disclaimers.general,
    };
}
