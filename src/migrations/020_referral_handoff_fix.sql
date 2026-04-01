-- Migration 020: Fix Referral Handoff Summaries Schema
-- Add missing snapshot column for investigations

ALTER TABLE referral_handoff_summaries
ADD COLUMN IF NOT EXISTS investigations_snapshot JSONB;
