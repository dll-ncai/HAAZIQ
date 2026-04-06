import OpenAI from 'openai';
import { aiConfig } from '../ai.config.js';
import { aiEvaluationResponseSchema, decisionTypeEnum } from '../../visits/disposition.schema.js';
import { AppError } from '../../../utils/errors.js';
import type { z } from 'zod';

const SYSTEM_PROMPT = `You are a clinical triage assistant.
Return only one:
- emergency
- in_house_gp
- refer_specialist

Do not diagnose.
Use symptoms, vitals, and notes.
Prefer safe escalation if red flags exist.
Return JSON only.`;

type DecisionType = z.infer<typeof decisionTypeEnum>;

function parseJsonFromModelText(text: string): unknown {
    const trimmed = text.replace(/^\uFEFF/, '').trim();
    const unfenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '');
    return JSON.parse(unfenced);
}

function normalizeRecommendedDecision(raw: unknown): DecisionType {
    const s = String(raw ?? '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '_');
    if (s === 'emergency' || s.includes('emergency')) return 'emergency';
    if (s === 'refer_specialist' || s.includes('refer') || s.includes('specialist')) return 'refer_specialist';
    if (s === 'in_house_gp' || s.includes('in_house') || s.includes('gp') || s === 'gp') return 'in_house_gp';
    return 'refer_specialist';
}

function titleCaseSpecialty(s: string): string {
    return s
        .trim()
        .split(/[\s/]+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
}

function normalizeModelPayload(raw: Record<string, unknown>) {
    const recommended_decision = normalizeRecommendedDecision(
        raw.recommended_decision ?? raw.decision ?? raw.disposition
    );
    const reasoning = String(raw.reasoning ?? raw.reason ?? '').trim() || 'No reasoning provided.';
    let red_flags = raw.red_flags;
    if (!Array.isArray(red_flags)) red_flags = [];
    const flags = (red_flags as unknown[]).map((x) => String(x).trim()).filter(Boolean);
    let confidence = Number(raw.confidence);
    if (!Number.isFinite(confidence)) confidence = 0.75;
    confidence = Math.min(1, Math.max(0, confidence));
    let suggested_specialty: string | undefined;
    const spec = raw.suggested_specialty ?? raw.specialty;
    if (spec != null && String(spec).trim() !== '') {
        suggested_specialty = titleCaseSpecialty(String(spec));
    }
    if (recommended_decision !== 'refer_specialist') {
        suggested_specialty = undefined;
    }
    return {
        recommended_decision,
        reasoning,
        red_flags: flags,
        suggested_specialty,
        confidence
    };
}

export async function generateDispositionTriageWithOpenAI(context: Record<string, unknown>): Promise<{
    recommended_decision: DecisionType;
    reasoning: string;
    red_flags: string[];
    suggested_specialty?: string;
    confidence: number;
    raw_json: Record<string, unknown>;
}> {
    const apiKey = process.env.OPENAI_API_KEY?.trim() || aiConfig.openai.apiKey?.trim();
    if (!apiKey) {
        // Deterministic mock fallback for development/demo when API key is missing
        console.warn('AI Triage: OpenAI key missing. Returning a deterministic mock response based on context.');
        
        const cc = String(context.chief_complaint || '').toLowerCase();
        const diagnosis = String(context.visit_diagnosis_field || '').toLowerCase();
        const objNotes = (context.doctor_notes as any[])?.find(n => n.note_type === 'soap')?.content?.toLowerCase() || '';
        
        const fullContext = `${cc} ${diagnosis} ${objNotes}`;
        
        const hasRedFlags = (context.triage_assessment as any)?.red_flags_fired?.length > 0;
        const isEmergency = fullContext.includes('chest pain') || fullContext.includes('breathing') || hasRedFlags;

        // Keyword mapping for specialties
        let suggestedSpecialty = '';
        let recommendedDecision = 'in_house_gp';
        let reasoning = 'Mock: Routine clinical presentation without immediate red flags detected. Recommended in-house GP management.';

        if (isEmergency) {
            recommendedDecision = 'emergency';
            reasoning = 'Mock: Patient presents with potentially critical symptoms (chest/breathing/red flags). Escalating to emergency for immediate evaluation.';
        } else if (fullContext.includes('heart') || fullContext.includes('palpitations') || fullContext.includes('arrhythmia')) {
            recommendedDecision = 'refer_specialist';
            suggestedSpecialty = 'Cardiology';
            reasoning = 'Mock: Cardiac symptoms noted in clinical context. Referral to Cardiology is advised.';
        } else if (fullContext.includes('stroke') || fullContext.includes('migraine') || fullContext.includes('seizure') || fullContext.includes('numbness') || fullContext.includes('neuro')) {
            recommendedDecision = 'refer_specialist';
            suggestedSpecialty = 'Neurology';
            reasoning = 'Mock: Neurological symptoms detected. Referral to Neurology is advised for further evaluation.';
        } else if (fullContext.includes('fracture') || fullContext.includes('bone') || fullContext.includes('joint') || fullContext.includes('ortho') || fullContext.includes('arthritis')) {
            recommendedDecision = 'refer_specialist';
            suggestedSpecialty = 'Orthopedics';
            reasoning = 'Mock: Musculoskeletal issues detected. Referral to Orthopedics is advised.';
        } else if (fullContext.includes('appendicitis') || fullContext.includes('hernia') || fullContext.includes('gallbladder')) {
            recommendedDecision = 'refer_specialist';
            suggestedSpecialty = 'General Surgery';
            reasoning = 'Mock: Surgical condition suspected based on presentation. Referral to General Surgery is advised.';
        }

        const mockBody = {
            recommended_decision: recommendedDecision,
            reasoning: reasoning,
            red_flags: hasRedFlags ? ['Critical Vitals / Red Flags Detected'] : [],
            confidence: 0.95,
            suggested_specialty: suggestedSpecialty
        };

        return {
            ...mockBody as any,
            raw_json: { mock: true, context_summary: fullContext.substring(0, 100) }
        };
    }

    const client = new OpenAI({ apiKey, timeout: aiConfig.openai.timeout });
    const model = process.env.OPENAI_MODEL || aiConfig.openai.model;

    const userContent = `Return a JSON object with exactly these keys:
- recommended_decision: one of "emergency", "in_house_gp", "refer_specialist"
- reasoning: brief string explaining the triage suggestion (no diagnosis)
- red_flags: array of short strings (empty if none)
- suggested_specialty: lowercase specialty name if recommended_decision is refer_specialist, otherwise empty string
- confidence: number between 0 and 1

Clinical context (JSON):
${JSON.stringify(context)}`;

    let rawText: string;
    try {
        const completion = await client.chat.completions.create({
            model,
            temperature: Number(aiConfig.openai.temperature),
            max_tokens: aiConfig.openai.maxTokens,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: userContent }
            ]
        });
        rawText = completion.choices[0]?.message?.content?.trim() || '';
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'OpenAI request failed';
        throw new AppError(`AI triage request failed: ${msg}`, 502, 'AI_PROVIDER_ERROR');
    }

    if (!rawText) {
        throw new AppError('Empty response from AI triage model', 502, 'AI_PROVIDER_ERROR');
    }

    let parsed: unknown;
    try {
        parsed = parseJsonFromModelText(rawText);
    } catch {
        throw new AppError('AI triage response was not valid JSON', 502, 'AI_PROVIDER_ERROR');
    }

    if (!parsed || typeof parsed !== 'object') {
        throw new AppError('AI triage response had unexpected shape', 502, 'AI_PROVIDER_ERROR');
    }

    const normalized = normalizeModelPayload(parsed as Record<string, unknown>);
    const validated = aiEvaluationResponseSchema.safeParse(normalized);
    if (!validated.success) {
        throw new AppError(`AI triage JSON failed validation: ${validated.error.message}`, 502, 'AI_PROVIDER_ERROR');
    }

    const data = validated.data;
    const raw_json: Record<string, unknown> = {
        model_parsed: parsed,
        normalized,
        model: String(model)
    };

    return {
        recommended_decision: data.recommended_decision,
        reasoning: data.reasoning,
        red_flags: data.red_flags ?? [],
        suggested_specialty: data.suggested_specialty,
        confidence: data.confidence,
        raw_json
    };
}
