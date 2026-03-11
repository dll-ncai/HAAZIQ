-- Migration 001: Create ENUM types
-- ─── Identity & Access ───
CREATE TYPE user_status AS ENUM ('active', 'inactive', 'suspended');
CREATE TYPE user_role AS ENUM ('receptionist', 'bhu_doctor', 'specialist', 'admin');

-- ─── Patient ───
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');
CREATE TYPE blood_group_type AS ENUM ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown');

-- ─── Scheduling ───
CREATE TYPE appointment_status AS ENUM ('scheduled', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show');
CREATE TYPE appointment_type AS ENUM ('walk_in', 'scheduled', 'follow_up', 'emergency');

-- ─── Clinical ───
CREATE TYPE severity_level AS ENUM ('mild', 'moderate', 'severe');
CREATE TYPE triage_priority AS ENUM ('P1_emergency', 'P2_urgent', 'P3_semi_urgent', 'P4_routine');
CREATE TYPE visit_status AS ENUM ('waiting', 'in_consultation', 'completed', 'referred', 'discharged');

-- ─── Referral ───
CREATE TYPE referral_urgency AS ENUM ('routine', 'urgent', 'emergency');
CREATE TYPE referral_status AS ENUM ('initiated', 'sent', 'received', 'in_review', 'evaluated', 'closed', 'expired');
CREATE TYPE referral_quality AS ENUM ('accurate', 'delayed', 'unnecessary', 'insufficient_information');

-- ─── AI ───
CREATE TYPE ai_action AS ENUM ('accepted', 'overridden', 'dismissed', 'pending');

-- ─── Audit ───
CREATE TYPE audit_action AS ENUM ('CREATE', 'READ', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'OVERRIDE', 'EXPORT');
