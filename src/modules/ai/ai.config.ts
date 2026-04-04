export const aiConfig = {
    // Provider: 'mock' uses built-in generators, 'openai' would use real API, 'local' uses on-system models
    provider: process.env.AI_PROVIDER || 'local',

    openai: {
        apiKey: process.env.OPENAI_API_KEY || '',
        model: process.env.OPENAI_MODEL || 'gpt-4o',
        maxTokens: 2000,
        temperature: 0.3,
        timeout: 30000,
    },

    whisper: {
        apiKey: process.env.WHISPER_API_KEY || '',
        model: 'whisper-1',
        language: 'en',
    },

    whisperLocal: {
        modelPath: process.env.WHISPER_MODEL_PATH || './models/ggml-tiny.en.bin',
        modelName: 'tiny.en',
        language: 'en',
    },

    services: {
        voice_transcription: { enabled: true, version: 'local-v1.0' },
        field_transcription: { enabled: true, version: 'local-v1.0' },
        intake_summary: { enabled: true, version: 'mock-v1.0' },
        soap_generation: { enabled: true, version: 'mock-v1.0' },
        prescription_draft: { enabled: true, version: 'mock-v1.0' },
        referral_letter: { enabled: true, version: 'mock-v1.0' },
    },


    // Safety guardrails
    disclaimers: {
        general: '⚕️ AI-Generated — Doctor Approval Required. This content is machine-generated and must be reviewed by a licensed clinician before use.',
        prescription: '⚠️ AI-Suggested Medications — Verify dosages, interactions, and patient allergies before prescribing.',
        triage: '⚠️ AI Advisory — This is a decision-support tool. Clinical judgment must always take precedence.',
    },

    confidenceThreshold: 0.6, // Below this, output gets a low-confidence warning
} as const;

export type AiServiceName = keyof typeof aiConfig.services;
export const AI_SERVICE_NAMES = Object.keys(aiConfig.services) as AiServiceName[];
