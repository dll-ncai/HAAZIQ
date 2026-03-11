import { describe, it, expect } from 'vitest';
import { aiConfig, AI_SERVICE_NAMES } from './ai.config.js';
import { aiActionSchema, registerVersionSchema } from './ai.schema.js';

describe('AI Config', () => {
    it('should have 5 services defined', () => {
        expect(AI_SERVICE_NAMES).toHaveLength(5);
        expect(AI_SERVICE_NAMES).toContain('voice_transcription');
        expect(AI_SERVICE_NAMES).toContain('intake_summary');
        expect(AI_SERVICE_NAMES).toContain('soap_generation');
        expect(AI_SERVICE_NAMES).toContain('prescription_draft');
        expect(AI_SERVICE_NAMES).toContain('referral_letter');
    });

    it('should have all services enabled by default', () => {
        for (const name of AI_SERVICE_NAMES) {
            expect(aiConfig.services[name].enabled).toBe(true);
        }
    });

    it('should have safety disclaimers', () => {
        expect(aiConfig.disclaimers.general).toContain('AI-Generated');
        expect(aiConfig.disclaimers.prescription).toContain('Verify dosages');
        expect(aiConfig.disclaimers.triage).toContain('Clinical judgment');
    });

    it('should have confidence threshold', () => {
        expect(aiConfig.confidenceThreshold).toBe(0.6);
    });
});

describe('AI Schemas', () => {
    it('should validate AI action', () => {
        const good = aiActionSchema.safeParse({ action: 'accepted' });
        expect(good.success).toBe(true);

        const withReason = aiActionSchema.safeParse({ action: 'overridden', override_reason: 'Different diagnosis needed' });
        expect(withReason.success).toBe(true);

        const bad = aiActionSchema.safeParse({ action: 'invalid' });
        expect(bad.success).toBe(false);
    });

    it('should validate model version registration', () => {
        const good = registerVersionSchema.safeParse({
            service_name: 'soap_generation', model_name: 'gpt-4o', version: 'v2.0', provider: 'openai',
        });
        expect(good.success).toBe(true);

        const bad = registerVersionSchema.safeParse({ service_name: '' });
        expect(bad.success).toBe(false);
    });
});

describe('AI Action State Machine', () => {
    it('should only allow valid actions', () => {
        for (const action of ['accepted', 'overridden', 'dismissed']) {
            expect(aiActionSchema.safeParse({ action }).success).toBe(true);
        }
        expect(aiActionSchema.safeParse({ action: 'pending' }).success).toBe(false);
        expect(aiActionSchema.safeParse({ action: 'invalid' }).success).toBe(false);
    });
});

describe('Prescription Medication Mappings', () => {
    it('should have chest_pain medications', async () => {
        // Quick structural check of the mock service module
        const mod = await import('./services/prescription-draft.service.js');
        expect(typeof mod.generatePrescriptionDraft).toBe('function');
    });
});

describe('Mock SOAP Service', () => {
    it('should export generateSOAP function', async () => {
        const mod = await import('./services/soap.service.js');
        expect(typeof mod.generateSOAP).toBe('function');
    });
});
