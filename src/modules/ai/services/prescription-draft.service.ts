import { query } from '../../../db/pool.js';
import { aiConfig } from '../ai.config.js';

interface MedicationSuggestion {
    medication_name: string;
    generic_name: string;
    dosage: string;
    frequency: string;
    duration_value: number;
    duration_unit: string;
    route: string;
    instructions: string;
}

interface PrescriptionDraftResult {
    medications: MedicationSuggestion[];
    interaction_warnings: string[];
    allergy_alerts: string[];
    confidence: number;
    disclaimer: string;
}

// ─── Common condition → medication mappings ───
const CONDITION_MEDICATIONS: Record<string, MedicationSuggestion[]> = {
    'chest_pain': [
        { medication_name: 'Aspirin', generic_name: 'Acetylsalicylic acid', dosage: '300mg', frequency: 'stat', duration_value: 1, duration_unit: 'days', route: 'oral', instructions: 'Chew immediately' },
        { medication_name: 'Nitroglycerin', generic_name: 'GTN', dosage: '0.5mg', frequency: 'PRN', duration_value: 1, duration_unit: 'days', route: 'sublingual', instructions: 'Place under tongue for chest pain, may repeat x3' },
    ],
    'headache': [
        { medication_name: 'Paracetamol', generic_name: 'Acetaminophen', dosage: '1000mg', frequency: 'TDS', duration_value: 5, duration_unit: 'days', route: 'oral', instructions: 'Take with food' },
    ],
    'fever': [
        { medication_name: 'Paracetamol', generic_name: 'Acetaminophen', dosage: '1000mg', frequency: 'TDS', duration_value: 3, duration_unit: 'days', route: 'oral', instructions: 'Take when temperature > 38°C' },
    ],
    'infection': [
        { medication_name: 'Amoxicillin', generic_name: 'Amoxicillin', dosage: '500mg', frequency: 'TDS', duration_value: 7, duration_unit: 'days', route: 'oral', instructions: 'Complete full course' },
    ],
    'hypertension': [
        { medication_name: 'Amlodipine', generic_name: 'Amlodipine besylate', dosage: '5mg', frequency: 'OD', duration_value: 30, duration_unit: 'days', route: 'oral', instructions: 'Take in the morning' },
    ],
    'pain': [
        { medication_name: 'Ibuprofen', generic_name: 'Ibuprofen', dosage: '400mg', frequency: 'TDS', duration_value: 5, duration_unit: 'days', route: 'oral', instructions: 'Take after meals' },
    ],
};

export async function generatePrescriptionDraft(visitId: string): Promise<PrescriptionDraftResult> {
    const { rows: symptoms } = await query(
        'SELECT symptom_name, severity FROM symptoms WHERE visit_id = $1',
        [visitId]
    );

    const { rows: allergies } = await query(
        `SELECT allergen, severity FROM allergies
     WHERE patient_id = (SELECT patient_id FROM visits WHERE id = $1)`,
        [visitId]
    );

    const allergyNames = allergies.map((a: any) => a.allergen.toLowerCase());
    const medications: MedicationSuggestion[] = [];
    const addedMeds = new Set<string>();

    // Match symptoms to medication suggestions
    for (const symptom of symptoms) {
        const name = (symptom as any).symptom_name.toLowerCase();
        for (const [condition, meds] of Object.entries(CONDITION_MEDICATIONS)) {
            if (name.includes(condition) || condition.includes(name)) {
                for (const med of meds) {
                    if (!addedMeds.has(med.medication_name)) {
                        medications.push(med);
                        addedMeds.add(med.medication_name);
                    }
                }
            }
        }
    }

    // Default if nothing matched
    if (medications.length === 0) {
        medications.push(CONDITION_MEDICATIONS.pain[0]);
    }

    // Check allergies
    const allergyAlerts: string[] = [];
    for (const allergen of allergyNames) {
        for (const med of medications) {
            if (med.generic_name.toLowerCase().includes(allergen) || med.medication_name.toLowerCase().includes(allergen)) {
                allergyAlerts.push(`⚠️ ${med.medication_name} — patient allergic to ${allergen}`);
            }
        }
        if (allergen.includes('penicillin') && medications.some(m => m.generic_name.toLowerCase().includes('amoxicillin'))) {
            allergyAlerts.push('⚠️ Amoxicillin — cross-reactivity with Penicillin allergy');
        }
    }

    // Mock interaction warnings
    const interactionWarnings: string[] = [];
    if (addedMeds.has('Aspirin') && addedMeds.has('Ibuprofen')) {
        interactionWarnings.push('⚠️ Aspirin + Ibuprofen — increased risk of GI bleeding');
    }

    return {
        medications,
        interaction_warnings: interactionWarnings,
        allergy_alerts: allergyAlerts,
        confidence: 0.78,
        disclaimer: aiConfig.disclaimers.prescription,
    };
}
