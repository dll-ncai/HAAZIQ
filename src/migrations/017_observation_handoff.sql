-- Migration 017: Observation Handoff Snapshot
ALTER TABLE referral_handoff_summaries ADD COLUMN observation_snapshot JSONB;
