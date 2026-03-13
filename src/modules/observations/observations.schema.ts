import { z } from 'zod';

export const createObservationRecordSchema = z.object({
    visit_id: z.string().uuid(),
    retention_type: z.enum(['none', 'observation', 'treatment']),
    reason_for_retention: z.string().optional(),
    estimated_duration_minutes: z.number().int().positive().optional(),
    reassessment_at: z.string().datetime().optional()
});

export const updateObservationOutcomeSchema = z.object({
    outcome: z.enum(['discharged', 'continue_observation', 'escalate_treatment', 'referred']),
    outcome_notes: z.string().optional()
});

export const createAdministeredTreatmentSchema = z.object({
    visit_id: z.string().uuid(),
    observation_id: z.string().uuid().optional(),
    treatment_name: z.string().min(1).max(255),
    dosage: z.string().max(100).optional(),
    route: z.string().max(100).optional(),
    administered_by_name: z.string().max(255).optional(),
    notes: z.string().optional()
});

export const createMonitoringInstructionSchema = z.object({
    visit_id: z.string().uuid(),
    observation_id: z.string().uuid().optional(),
    parameter: z.string().min(1).max(100),
    frequency_minutes: z.number().int().positive().optional(),
    instruction_notes: z.string().optional()
});
