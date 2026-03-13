import { query } from '../../../db/pool.js';
import { aiConfig } from '../ai.config.js';

interface VoiceResult {
    transcript: string;
    confidence: number;
    duration_seconds: number;
    low_confidence_words: { word: string; confidence: number; position: number }[];
    disclaimer: string;
}

/**
 * Processes incoming Base64 voice audio from the doctor's consultation.
 * Extracts structured SOAP notes from the transcribed text.
 */
export async function processVoiceAudio(visitId: string, audioBase64: string): Promise<any> {
    // In a real system: 
    // 1. Convert Base64 back to audio file
    // 2. Send to Whisper/Deepgram for transcription
    // 3. Send transcript to LLM to extract SOAP sections

    // Simulation: We assume the doctor spoke about the current symptoms but added clinical impression.
    const { transcript, disclaimer } = await transcribeVoice(visitId);

    // Mock extraction based on the transcript
    return {
        transcript,
        soap_draft: {
            subjective: `Patient reports the following: ${transcript}. Subjective symptoms are consistent with initial intake.`,
            objective: "Vitals reviewed. Patient appears in no acute distress during voice consultation.",
            assessment: "Nonspecific presentation, likely viral or stress-related. Differential includes mild URI.",
            plan: "1. Supportive care\n2. Monitor for worsening of symptoms\n3. Follow up in 3 days if no improvement.",
            suggested_icd10: { code: 'Z00.00', description: 'Encounter for general adult medical examination without abnormal findings' }
        },
        confidence: 0.92,
        disclaimer
    };
}

/**
 * Mock voice transcription service.
 * In production, this would call Whisper/Google STT.
 * Mock generates a transcript from the visit's symptom data.
 */
export async function transcribeVoice(visitId: string): Promise<VoiceResult> {
    const { rows: symptoms } = await query(
        `SELECT s.symptom_name, s.severity, s.duration_value, s.duration_unit, s.body_system
     FROM symptoms s WHERE s.visit_id = $1`,
        [visitId]
    );

    const { rows: patient } = await query(
        `SELECT p.first_name, p.last_name, p.age_years, p.gender
     FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.id = $1`,
        [visitId]
    );

    const p = patient[0] || { first_name: 'Patient', last_name: '', age_years: 40, gender: 'male' };
    const symptomText = symptoms.map((s: any) =>
        `${s.severity} ${s.symptom_name} in ${s.body_system} region for ${s.duration_value || 'unknown'} ${s.duration_unit || 'duration'}`
    ).join(', ');

    const transcript = `Patient ${p.first_name} ${p.last_name}, ${p.age_years} year old ${p.gender}, `
        + `presents with ${symptomText || 'undocumented symptoms'}. `
        + `Further evaluation and workup recommended.`;

    return {
        transcript,
        confidence: 0.89,
        duration_seconds: 45,
        low_confidence_words: [
            { word: symptoms[0]?.symptom_name || 'symptom', confidence: 0.72, position: 15 },
        ],
        disclaimer: aiConfig.disclaimers.general,
    };
}

/**
 * Simple field-level transcription.
 * Returns raw transcript without structured extraction.
 */
export async function transcribeFieldAudio(visitId: string, audioBase64: string): Promise<any> {
    // In production, this calls Whisper with the raw audio
    const { transcript, confidence, disclaimer } = await transcribeVoice(visitId);

    return {
        transcript: `[Field Voice]: ${transcript}`,
        confidence,
        disclaimer
    };
}
