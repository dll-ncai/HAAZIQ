-- Migration 011: Encounters Workflow Statuses
-- Update visit_status ENUM
ALTER TYPE visit_status RENAME TO visit_status_old;
CREATE TYPE visit_status AS ENUM (
    'arrived',
    'registered',
    'intake_in_progress',
    'triaged',
    'waiting_for_doctor',
    'under_consultation',
    'managed_at_bhu',
    'referred',
    'referral_received',
    'referral_reviewed',
    'closed'
);
ALTER TABLE visits ALTER COLUMN status DROP DEFAULT;
ALTER TABLE visits ALTER COLUMN status TYPE visit_status USING (
  CASE status::text
    WHEN 'waiting' THEN 'registered'::visit_status
    WHEN 'in_consultation' THEN 'under_consultation'::visit_status
    WHEN 'completed' THEN 'closed'::visit_status
    WHEN 'referred' THEN 'referred'::visit_status
    WHEN 'discharged' THEN 'managed_at_bhu'::visit_status
    ELSE 'arrived'::visit_status
  END
);
ALTER TABLE visits ALTER COLUMN status SET DEFAULT 'arrived';
DROP TYPE visit_status_old;

-- Update referral_status ENUM
ALTER TYPE referral_status RENAME TO referral_status_old;
CREATE TYPE referral_status AS ENUM ('created', 'sent', 'received', 'reviewed', 'closed');
ALTER TABLE referrals ALTER COLUMN status DROP DEFAULT;
ALTER TABLE referrals ALTER COLUMN status TYPE referral_status USING (
  CASE status::text
    WHEN 'initiated' THEN 'created'::referral_status
    WHEN 'sent' THEN 'sent'::referral_status
    WHEN 'received' THEN 'received'::referral_status
    WHEN 'in_review' THEN 'reviewed'::referral_status
    WHEN 'evaluated' THEN 'reviewed'::referral_status
    WHEN 'closed' THEN 'closed'::referral_status
    WHEN 'expired' THEN 'closed'::referral_status
    ELSE 'created'::referral_status
  END
);
ALTER TABLE referrals ALTER COLUMN status SET DEFAULT 'created';
DROP TYPE referral_status_old;

-- Add new fields to visits
ALTER TABLE visits ADD COLUMN emergency_override BOOLEAN NOT NULL DEFAULT false;

-- Add new fields to referral_handoff_summaries
ALTER TABLE referral_handoff_summaries ADD COLUMN pregnancy_context VARCHAR(100);
ALTER TABLE referral_handoff_summaries ADD COLUMN response_to_treatment TEXT;

-- Add narrative letter draft to referrals
ALTER TABLE referrals ADD COLUMN ai_narrative_draft TEXT;

-- Add adequacy fields to referral_feedback
ALTER TABLE referral_feedback ADD COLUMN history_adequate BOOLEAN;
ALTER TABLE referral_feedback ADD COLUMN management_adequate BOOLEAN;
