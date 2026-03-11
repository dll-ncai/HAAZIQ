// ─── TypeScript mirrors of PostgreSQL ENUM types ───

export enum UserStatus { Active = 'active', Inactive = 'inactive', Suspended = 'suspended' }
export enum UserRole { Receptionist = 'receptionist', BhuDoctor = 'bhu_doctor', Specialist = 'specialist', Admin = 'admin' }
export enum GenderType { Male = 'male', Female = 'female', Other = 'other' }
export enum BloodGroup { APos = 'A+', ANeg = 'A-', BPos = 'B+', BNeg = 'B-', ABPos = 'AB+', ABNeg = 'AB-', OPos = 'O+', ONeg = 'O-', Unknown = 'unknown' }
export enum AppointmentStatus { Scheduled = 'scheduled', CheckedIn = 'checked_in', InProgress = 'in_progress', Completed = 'completed', Cancelled = 'cancelled', NoShow = 'no_show' }
export enum AppointmentType { WalkIn = 'walk_in', Scheduled = 'scheduled', FollowUp = 'follow_up', Emergency = 'emergency' }
export enum SeverityLevel { Mild = 'mild', Moderate = 'moderate', Severe = 'severe' }
export enum TriagePriority { Emergency = 'P1_emergency', Urgent = 'P2_urgent', SemiUrgent = 'P3_semi_urgent', Routine = 'P4_routine' }
export enum VisitStatus { Waiting = 'waiting', InConsultation = 'in_consultation', Completed = 'completed', Referred = 'referred', Discharged = 'discharged' }
export enum ReferralUrgency { Routine = 'routine', Urgent = 'urgent', Emergency = 'emergency' }
export enum ReferralStatus { Initiated = 'initiated', Sent = 'sent', Received = 'received', InReview = 'in_review', Evaluated = 'evaluated', Closed = 'closed', Expired = 'expired' }
export enum ReferralQuality { Accurate = 'accurate', Delayed = 'delayed', Unnecessary = 'unnecessary', InsufficientInfo = 'insufficient_information' }
export enum AiAction { Accepted = 'accepted', Overridden = 'overridden', Dismissed = 'dismissed', Pending = 'pending' }
export enum AuditAction { Create = 'CREATE', Read = 'READ', Update = 'UPDATE', Delete = 'DELETE', Login = 'LOGIN', Logout = 'LOGOUT', Override = 'OVERRIDE', Export = 'EXPORT' }

// ─── Triage engine constants ───

export const BODY_SYSTEMS = [
    'cardiovascular', 'neurological', 'respiratory', 'obstetric', 'gastrointestinal',
    'pediatric', 'musculoskeletal', 'urological', 'ent', 'psychiatric', 'dermatological', 'general'
] as const;

export type BodySystem = typeof BODY_SYSTEMS[number];

export const BODY_SYSTEM_WEIGHTS: Record<BodySystem, number> = {
    cardiovascular: 5, neurological: 5,
    respiratory: 4, obstetric: 4, gastrointestinal: 4, pediatric: 4,
    musculoskeletal: 3, urological: 3,
    ent: 2, psychiatric: 2, general: 2,
    dermatological: 1,
};

export const SEVERITY_MULTIPLIER: Record<SeverityLevel, number> = {
    [SeverityLevel.Mild]: 1.0,
    [SeverityLevel.Moderate]: 1.5,
    [SeverityLevel.Severe]: 2.0,
};

export const SYSTEM_TO_SPECIALTY: Record<BodySystem, string> = {
    cardiovascular: 'cardiology', neurological: 'neurology',
    respiratory: 'pulmonology', obstetric: 'gynecology',
    gastrointestinal: 'surgery', pediatric: 'pediatrics',
    musculoskeletal: 'orthopedics', urological: 'urology',
    ent: 'ENT', psychiatric: 'psychiatry',
    dermatological: 'dermatology', general: 'medicine',
};
