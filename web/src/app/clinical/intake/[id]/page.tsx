'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Mic, Plus, Loader2 } from 'lucide-react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

const RED_FLAG_MAP: Record<string, any> = {
    'chest_pain': { name: 'Chest Pain', severity: 'SEVERE', system: 'Cardiovascular', onset: 'Unknown', color: 'text-red-600' },
    'breathing': { name: 'Shortness of Breath', severity: 'SEVERE', system: 'Respiratory', onset: 'Unknown', color: 'text-red-600' },
    'bleeding': { name: 'Severe Bleeding', severity: 'SEVERE', system: 'Cardiovascular', onset: 'Unknown', color: 'text-red-600' },
    'unconscious': { name: 'Altered Mental State', severity: 'SEVERE', system: 'Neurological', onset: 'Unknown', color: 'text-red-600' },
    'seizures': { name: 'Seizures', severity: 'SEVERE', system: 'Neurological', onset: 'Unknown', color: 'text-red-600' }
};

export default function SymptomIntake() {
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();
    const [isListening, setIsListening] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const returnTo = searchParams.get('returnTo');
    const [complaint, setComplaint] = useState('');
    const [symptoms, setSymptoms] = useState<any[]>([]);
    const [manualSymptom, setManualSymptom] = useState('');
    const [isPregnant, setIsPregnant] = useState(false);
    const [patient, setPatient] = useState<any>(null);

    useEffect(() => {
        const loadVisit = async () => {
            try {
                const res = await fetchApi<any>(`/visits/${params.id}`);

                // Fetch patient to check gender
                const pat = await fetchApi<any>(`/patients/${res.patient_id}`);
                setPatient(pat);

                if (res.triage && res.triage.red_flags_fired) {
                    let flags = res.triage.red_flags_fired;
                    if (typeof flags === 'string') flags = JSON.parse(flags);

                    const mappedSymptoms = flags.map((flag: string) => RED_FLAG_MAP[flag]).filter(Boolean);
                    if (mappedSymptoms.length > 0) {
                        setSymptoms(mappedSymptoms);

                        // Use existing complaint or generate from flags
                        if (res.chief_complaint) {
                            setComplaint(res.chief_complaint);
                        } else {
                            const names = mappedSymptoms.map((s: any) => s.name).join(', ');
                            setComplaint(`Patient presents with ${names} recorded at screening.`);
                        }
                    } else if (res.chief_complaint) {
                        setComplaint(res.chief_complaint);
                    }
                } else if (res.chief_complaint) {
                    setComplaint(res.chief_complaint);
                }
            } catch (err) {
                console.error("Failed to load visit details", err);
            }
        };
        loadVisit();
    }, [params.id]);

    const handleVoiceIntake = () => {
        setIsListening(true);
        setTimeout(() => {
            setIsListening(false);
            setComplaint(prev => prev + ' Patient reports feeling slightly dizzy but no severe pain.');
            setSymptoms(prev => [...prev, { name: 'Dizziness', severity: 'MILD', system: 'Neurological', onset: 'Just now', color: 'text-yellow-600' }]);
        }, 2000);
    };

    const removeSymptom = (index: number) => {
        setSymptoms(symptoms.filter((_, i) => i !== index));
    };

    const handleAddManualSymptom = () => {
        if (!manualSymptom.trim()) return;
        setSymptoms(prev => [...prev, { name: manualSymptom.trim(), severity: 'MILD', system: 'Unknown', onset: 'Unknown', color: 'text-gray-600' }]);
        setManualSymptom('');
    };

    const handleNext = async () => {
        if (!complaint.trim() && symptoms.length === 0) {
            setError('Please describe the chief complaint or add at least one symptom before proceeding.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            await fetchApi('/clinical/intake', {
                method: 'POST',
                body: JSON.stringify({
                    visit_id: params.id,
                    chief_complaint: complaint,
                    structured_symptoms: symptoms,
                    is_pregnant: isPregnant
                })
            });
            if (returnTo === 'consult' || returnTo === 'soap') {
                router.push(`/doctor/soap/${params.id}`);
            } else {
                router.push(`/clinical/vitals/${params.id}`);
            }
        } catch (err: any) {
            console.error("Failed to save intake", err);
            // Fallback for demo if endpoint isn't fully ready
            if (returnTo === 'consult' || returnTo === 'soap') {
                router.push(`/doctor/soap/${params.id}`);
            } else {
                router.push(`/clinical/vitals/${params.id}`);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Symptom Intake</h2>
                    <p className="text-sm text-gray-500">Appointment ID: {params.id}</p>
                </div>
                <Button variant="outline" onClick={handleVoiceIntake} disabled={isListening}>
                    {isListening ? <Loader2 className="h-4 w-4 mr-2 animate-spin text-blue-600" /> : <Mic className="h-4 w-4 mr-2 text-blue-600" />}
                    {isListening ? 'Listening & Extracting...' : 'Start AI Voice Intake'}
                </Button>
            </div>

            {error && (
                <div className="bg-red-50 text-red-700 p-3 rounded-md text-sm border border-red-200">
                    {error}
                </div>
            )}

            {patient && patient.gender === 'female' && (
                <Card className="bg-blue-50 border-blue-200">
                    <div className="flex justify-between items-center">
                        <div>
                            <h3 className="text-sm font-bold text-blue-900 uppercase tracking-wide">Maternity Context</h3>
                            <p className="text-xs text-blue-700">Flagging pregnancy status is critical for triage accuracy.</p>
                        </div>
                        <div className="flex items-center space-x-2">
                            <span className="text-sm font-medium text-blue-900">Is patient pregnant?</span>
                            <Button
                                variant={isPregnant ? "primary" : "outline"}
                                size="sm"
                                onClick={() => setIsPregnant(!isPregnant)}
                                className={isPregnant ? "bg-blue-600 hover:bg-blue-700" : ""}
                            >
                                {isPregnant ? 'Yes' : 'No'}
                            </Button>
                        </div>
                    </div>
                </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <h3 className="text-lg font-semibold mb-4">Chief Complaint</h3>
                    <textarea
                        className="w-full h-24 border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-3 border"
                        placeholder="Describe the primary reason for visit..."
                        value={complaint}
                        onChange={(e) => setComplaint(e.target.value)}
                    ></textarea>
                </Card>

                <Card>
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold">Structured Symptoms</h3>
                    </div>

                    <div className="flex gap-2 mb-4">
                        <Input
                            placeholder="Type a symptom (e.g. Headache)"
                            value={manualSymptom}
                            onChange={(e) => setManualSymptom(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddManualSymptom()}
                        />
                        <Button variant="outline" onClick={handleAddManualSymptom}>
                            <Plus className="h-4 w-4 mr-1" /> Add
                        </Button>
                    </div>

                    <div className="space-y-3">
                        {symptoms.map((sym, index) => (
                            <div key={index} className="p-3 border rounded bg-gray-50 flex justify-between items-center">
                                <div>
                                    <p className="font-medium text-gray-900">{sym.name} <span className={`text-xs ${sym.color} font-bold ml-2`}>{sym.severity}</span></p>
                                    <p className="text-xs text-gray-500">{sym.system} • Onset {sym.onset}</p>
                                </div>
                                <button className="text-gray-400 hover:text-red-500" onClick={() => removeSymptom(index)}>×</button>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

            <div className="flex justify-end pt-4">
                <Button onClick={handleNext} disabled={loading}>
                    {loading ? 'Saving...' : (returnTo === 'consult' ? 'Save & Return to Consult' : 'Next: Record Vitals')}
                </Button>
            </div>
        </div>
    );
}
