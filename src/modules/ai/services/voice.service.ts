import { query } from '../../../db/pool.js';
import { aiConfig } from '../ai.config.js';
import path from 'path';
import fs from 'fs';
import os from 'os';
// whisper-node will be imported dynamically to prevent crash if not installed

interface VoiceResult {
    transcript: string;
    confidence: number;
    duration_seconds: number;
    low_confidence_words: { word: string; confidence: number; position: number }[];
    disclaimer: string;
}

/**
 * Processes incoming voice audio or pre-transcribed text from the doctor's consultation.
 * Extracts structured SOAP notes from the transcribed text.
 */
export async function processVoiceAudio(visitId: string, audioBase64?: string, existingTranscript?: string): Promise<any> {
    let transcript: string;
    let disclaimer: string;

    if (existingTranscript) {
        transcript = existingTranscript;
        disclaimer = aiConfig.disclaimers.general;
    } else if (audioBase64) {
        const result = await transcribeLocalAudio(audioBase64);
        transcript = result.transcript;
        disclaimer = result.disclaimer;
    } else {
        throw new Error("No audio or transcript provided for processing.");
    }

    // Extraction based on the transcript (Mocked for now, but uses the real transcript)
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
 * Real local transcription using whisper-node.
 * Requires whisper-node and ffmpeg installed in the system.
 */
async function transcribeLocalAudio(audioBase64: string): Promise<VoiceResult> {
    const tempDir = os.tmpdir();
    const inputPath = path.join(tempDir, `haaziq_voice_${Date.now()}.webm`);
    
    try {
        // Save base64 to temp file
        const buffer = Buffer.from(audioBase64, 'base64');
        fs.writeFileSync(inputPath, buffer);

        // Convert to 16kHz mono WAV (Required by whisper.cpp)
        const wavPath = inputPath.replace('.webm', '.wav');
        try {
            const { execSync } = await import('child_process');
            execSync(`ffmpeg -i "${inputPath}" -ar 16000 -ac 1 -c:a pcm_s16le "${wavPath}" -y`, { stdio: 'ignore' });
        } catch (e) {
            throw new Error("FFMPEG_CONVERSION_FAILED: Ensure ffmpeg is correctly installed and accessible in the system path.");
        }

        // Run transcription DIRECTLY using the whisper.cpp binary
        // This bypasses the buggy whisper-node wrapper which crashes on some systems
        let fullTranscript = "";
        try {
            const { execSync } = await import('child_process');
            const binaryPath = path.resolve(process.cwd(), 'node_modules/whisper-node/lib/whisper.cpp/main');
            const modelPath = path.resolve(process.cwd(), 'models/ggml-tiny.en.bin');
            
            // Execute binary directly, capturing standard output.
            // -nt removes timestamps so we just get raw text.
            const stdout = execSync(`"${binaryPath}" -m "${modelPath}" -f "${wavPath}" -nt`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
            
            if (stdout && typeof stdout === 'string') {
                fullTranscript = stdout.replace(/\[.*?\]/g, '').trim(); // Remove any residual tags like [Music] or [BLANK_AUDIO]
            }
        } catch (e: any) {
            console.error("Binary execution error. Stdout/Stderr:", e.stdout?.toString(), e.stderr?.toString(), e.message);
            throw new Error(`WHISPER_BINARY_FAILED: ${e.message}. See server logs for details.`);
        }

        if (!fullTranscript) {
             // If whisper ran successfully but returned empty string (e.g., silence), provide a fallback message
             fullTranscript = "No speech detected in the audio recording.";
        }

        return {
            transcript: fullTranscript,
            confidence: 0.95,
            duration_seconds: 0,
            low_confidence_words: [],
            disclaimer: aiConfig.disclaimers.general,
        };
    } catch (error: any) {
        console.error("Local Whisper Transcription Error:", error);
        throw new Error(error.message || `Failed to transcribe audio locally`);
    } finally {
        // Clean up temp files
        const wavPath = inputPath.replace('.webm', '.wav');
        if (fs.existsSync(inputPath)) { try { fs.unlinkSync(inputPath); } catch (e) {} }
        if (fs.existsSync(wavPath)) { try { fs.unlinkSync(wavPath); } catch (e) {} }
    }
}

/**
 * Simple field-level transcription.
 * Uses local transcription engine.
 */
export async function transcribeFieldAudio(visitId: string, audioBase64: string): Promise<any> {
    const { transcript, confidence, disclaimer } = await transcribeLocalAudio(audioBase64);

    return {
        transcript: transcript,
        confidence,
        disclaimer
    };
}

/**
 * Fallback mock transcription service.
 */
export async function transcribeVoice(visitId: string): Promise<VoiceResult> {
    // If no audio is provided, this generates a generic transcript from the DB for testing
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

    const transcript = `Patient ${p.first_name} ${p.last_name}, presents with ${symptomText || 'undocumented symptoms'}.`;

    return {
        transcript,
        confidence: 0.89,
        duration_seconds: 45,
        low_confidence_words: [],
        disclaimer: aiConfig.disclaimers.general,
    };
}

