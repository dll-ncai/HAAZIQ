// ─── Domain model interfaces ───

import type { BodySystem, SeverityLevel, TriagePriority } from './enums.js';

// ─── Auth ───
export interface JwtPayload {
    sub: string;        // user id
    username: string;
    role: string;
    facilityId: string | null;
    departmentId: string | null;
    permissions: string[];
    iat?: number;
    exp?: number;
}

// ─── Triage Input/Output ───
export interface TriageSymptomInput {
    body_system: BodySystem;
    name: string;
    severity: SeverityLevel;
    duration_hours: number;
}

export interface TriageInput {
    age_years: number;
    sex: 'male' | 'female' | 'other';
    is_pregnant: boolean;
    gestational_weeks: number | null;
    chronic_conditions: string[];
    systolic_bp: number;
    diastolic_bp: number;
    heart_rate: number;
    temperature_c: number;
    spo2_percent: number;
    respiratory_rate: number;
    symptoms: TriageSymptomInput[];
    pain_score: number;
    red_flags: string[];
}

export interface TriageRule {
    rule_id: string;
    rule_name: string;
    points: number;
}

export interface TriageOutput {
    severity: 'routine' | 'priority' | 'urgent' | 'emergency';
    routing: 'manage_at_bhu' | 'doctor_review' | 'urgent_referral' | 'emergency_referral';
    suggested_specialty: string | null;
    composite_score: number;
    vital_score: number;
    symptom_score: number;
    context_score: number;
    matched_rules: TriageRule[];
    red_flags_fired: TriageRule[];
    explanation: string;
    computed_priority: TriagePriority;
}

// ─── Pagination ───
export interface PaginationParams {
    page: number;
    limit: number;
}

export interface PaginatedResult<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
