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
