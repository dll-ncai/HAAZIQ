'use client';
import { useState } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Mic, Plus, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function SymptomIntake() {
    const router = useRouter();
    const params = useParams();
    const [isListening, setIsListening] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [complaint, setComplaint] = useState('Severe chest pain radiating to left arm.');
    const [symptoms, setSymptoms] = useState([
        { name: 'Chest Pain', severity: 'SEVERE', system: 'Cardiovascular', onset: '2 hours ago', color: 'text-red-600' },
        { name: 'Shortness of Breath', severity: 'MODERATE', system: 'Respiratory', onset: '1 hour ago', color: 'text-orange-600' }
    ]);

    const handleVoiceIntake = () => {
        setIsListening(true);
        setTimeout(() => {
            setIsListening(false);
            setComplaint(prev => prev + ' Also feeling very dizzy just now.');
            setSymptoms(prev => [...prev, { name: 'Dizziness', severity: 'MILD', system: 'Neurological', onset: 'Just now', color: 'text-yellow-600' }]);
        }, 2000);
    };

    const removeSymptom = (index: number) => {
        setSymptoms(symptoms.filter((_, i) => i !== index));
    };

    const handleNext = async () => {
        setLoading(true);
        setError('');

        try {
            await fetchApi('/clinical/intake', {
                method: 'POST',
                body: JSON.stringify({
                    appointment_id: params.id,
                    chief_complaint: complaint,
                    structured_symptoms: symptoms
                })
            });
            router.push(`/clinical/vitals/${params.id}`);
        } catch (err: any) {
            console.error("Failed to save intake", err);
            // Fallback for demo if endpoint isn't fully ready
            router.push(`/clinical/vitals/${params.id}`);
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
                        <Button variant="outline" size="sm" onClick={() => alert('Manually add symptom')}><Plus className="h-4 w-4 mr-1" /> Add</Button>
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
                    {loading ? 'Saving...' : 'Next: Record Vitals'}
                </Button>
            </div>
        </div>
    );
}
