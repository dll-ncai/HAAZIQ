import { z } from 'zod';

export const decisionTypeEnum = z.enum(['emergency', 'in_house_gp', 'refer_specialist']);

// 1. Initial GP decision payload (accepts camelCase or decision_type / reason aliases)
const initialGpDecisionFieldsSchema = z
  .object({
    decisionType: decisionTypeEnum,
    urgencyNote: z.string().optional(),
    reasonForDecision: z.string().min(1, "Reason is required"),
    specialty: z.string().optional()
  })
  .superRefine((data, ctx) => {
    if (data.decisionType === 'refer_specialist' && (!data.specialty || data.specialty.trim() === '')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Specialty is required when referring to a specialist.",
        path: ['specialty']
      });
    }
  });

function normalizeInitialDispositionBody(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const o = raw as Record<string, unknown>;
  const next = { ...o };
  if (next.decisionType == null && typeof o.decision_type === 'string') {
    next.decisionType = o.decision_type;
  }
  if (next.reasonForDecision == null && typeof o.reason === 'string') {
    next.reasonForDecision = o.reason;
  }
  if (next.urgencyNote == null && typeof o.urgency_note === 'string') {
    next.urgencyNote = o.urgency_note;
  }
  return next;
}

export const initialGpDecisionSchema = z.preprocess(normalizeInitialDispositionBody, initialGpDecisionFieldsSchema);

// 2. AI evaluation request payload (minimal or detailed depending on fetch strategy)
export const aiEvaluationRequestSchema = z.object({
  presentingComplaint: z.string().optional(),
  history: z.string().optional(),
  examinationFindings: z.string().optional(),
  vitals: z.any().optional(),
  investigations: z.any().optional(),
  clinicalNotes: z.string().optional()
});

// 3. AI evaluation response shape
export const aiEvaluationResponseSchema = z.object({
  recommended_decision: decisionTypeEnum,
  reasoning: z.string(),
  red_flags: z.array(z.string()).optional(),
  suggested_specialty: z.string().optional(),
  confidence: z.number().min(0).max(1)
});

// 4. Final GP decision (after AI): optional change + reason; does not modify initial or AI columns
const revisedFinalDecisionFieldsSchema = z.object({
  decisionType: decisionTypeEnum,
  reasonForDecision: z.string().min(1, "Reason is required"),
  specialty: z.string().optional(),
  urgencyNote: z.string().optional(),
  referralSummary: z.string().optional()
}).superRefine((data, ctx) => {
  if (data.decisionType === 'refer_specialist' && (!data.specialty || data.specialty.trim() === '')) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Specialty is required when referring to a specialist.",
      path: ['specialty']
    });
  }
});

export const finalDispositionSchema = z
  .object({
    changedAfterAi: z.boolean(),
    changeReason: z.string().optional(),
    finalDecision: revisedFinalDecisionFieldsSchema.optional()
  })
  .superRefine((data, ctx) => {
    if (data.changedAfterAi) {
      if (!data.changeReason || data.changeReason.trim() === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Reason for change is required when changing decision after AI.",
          path: ['changeReason']
        });
      }
      if (!data.finalDecision) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Updated decision is required when changing after AI.",
          path: ['finalDecision']
        });
      }
    }
  });

// 5. Specialist visit-level feedback (clinical_dispositions)
export const specialistVisitFeedbackSchema = z.object({
  referralCorrect: z.boolean(),
  emergencyCorrect: z.boolean(),
  comments: z.string().optional()
});

// 6. Disposition response shape (representing the full DB entity)
export const dispositionResponseSchema = z.object({
  id: z.string().uuid(),
  visit_id: z.string().uuid(),
  
  // GP Initial Block
  gp_initial_decision: decisionTypeEnum.nullable().optional(),
  gp_initial_reason: z.string().nullable().optional(),
  gp_initial_urgency_note: z.string().nullable().optional(),
  gp_initial_specialty: z.string().nullable().optional(),
  gp_initial_decision_timestamp: z.string().nullable().optional(),

  // AI Block
  ai_decision: decisionTypeEnum.nullable().optional(),
  ai_reasoning: z.string().nullable().optional(),
  ai_red_flags: z.any().nullable().optional(),
  ai_specialty: z.string().nullable().optional(),
  ai_confidence: z.number().nullable().optional(),
  ai_generated_at: z.string().nullable().optional(),
  ai_raw_json: z.any().nullable().optional(),

  // GP Final Block
  gp_final_decision: decisionTypeEnum.nullable().optional(),
  gp_final_reason: z.string().nullable().optional(),
  gp_final_specialty: z.string().nullable().optional(),
  gp_final_decision_timestamp: z.string().nullable().optional(),
  gp_changed_after_ai: z.boolean().nullable().optional(),
  gp_change_reason: z.string().nullable().optional(),
  referral_summary: z.string().nullable().optional(),

  // Specialist Block
  specialist_feedback_status: z.string().nullable().optional(),
  specialist_final_decision: z.string().nullable().optional(),
  specialist_referral_correct: z.boolean().nullable().optional(),
  specialist_emergency_correct: z.boolean().nullable().optional(),
  specialist_comments: z.string().nullable().optional(),
  specialist_reviewed_at: z.string().nullable().optional(),

  created_at: z.string(),
  updated_at: z.string()
});

// -- EXPORT INFERRED TYPES --
export type InitialGpDecisionInput = z.infer<typeof initialGpDecisionSchema>;
export type AiEvaluationRequestInput = z.infer<typeof aiEvaluationRequestSchema>;
export type AiEvaluationResponse = z.infer<typeof aiEvaluationResponseSchema>;
export type FinalDispositionInput = z.infer<typeof finalDispositionSchema>;
export type SpecialistVisitFeedbackInput = z.infer<typeof specialistVisitFeedbackSchema>;
export type DispositionResponse = z.infer<typeof dispositionResponseSchema>;
