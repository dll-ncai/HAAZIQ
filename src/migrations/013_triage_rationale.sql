-- Migration 013: Add AI Rationale to Triage Assessments
ALTER TABLE triage_assessments ADD COLUMN ai_rationale TEXT;
