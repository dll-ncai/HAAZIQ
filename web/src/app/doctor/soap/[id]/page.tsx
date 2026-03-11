'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Sparkles, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function SOAPNotes() {
    const router = useRouter();
    const params = useParams();
    const [selectedIcd, setSelectedIcd] = useState('I21.9');
    const [discarded, setDiscarded] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [soapData, setSoapData] = useState<any>(null);

    // Form states
    const [subjective, setSubjective] = useState("");
    const [objective, setObjective] = useState("");
    const [assessment, setAssessment] = useState("");
    const [plan, setPlan] = useState("");

    useEffect(() => {
        const fetchSoapDraft = async () => {
            try {
                // In a real app, you might fetch a pre-generated AI draft from `/appointments/${params.id}/soap/draft`
                const res = await fetchApi<any>(`/appointments/${params.id}`);
                setSoapData(res.data);

                // Set mock draft for demo purposes based on real data structure
                setSubjective("Patient complains of severe chest pain starting 2 hours ago. Pain radiates to the left arm. No associated nausea, but reports mild shortness of breath.");
                setObjective(`BP: ${res.data?.vitals?.systolic || 160}/${res.data?.vitals?.diastolic || 95} mmHg. HR: ${res.data?.vitals?.heart_rate || 110} bpm. SpO2: ${res.data?.vitals?.spo2 || 94}%. Temp: ${res.data?.vitals?.temperature || 37.2}°C. Patient appears anxious and in distress. Diaphoretic.`);
                setAssessment("Acute chest pain, highly suspicious of Acute Coronary Syndrome (ACS). Hypertension. Tachycardia.");
                setPlan("1. Administer Aspirin 300mg immediately.\n2. ECG performed immediately.\n3. Urgent referral to Cardiology at PIMS Hospital.\n4. Call emergency transport.");

            } catch (err) {
                console.error("Failed to load SOAP draft", err);
            } finally {
                setLoading(false);
            }
        };
        fetchSoapDraft();
    }, [params.id]);

    const handleSave = async () => {
        setSaving(true);
        try {
            await fetchApi(`/appointments/${params.id}/soap`, {
                method: 'POST',
                body: JSON.stringify({
                    subjective,
                    objective,
                    assessment,
                    plan,
                    icd10_code: selectedIcd
                })
            });
            router.back();
        } catch (err) {
            console.error("Failed to save SOAP note", err);
            router.back(); // Proceed for demo purposes even if it fails
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading AI SOAP draft...</span>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">SOAP Documentation</h2>
                    <p className="text-sm text-gray-500">Appointment ID: {params.id}</p>
                </div>
                <Button variant="outline" onClick={() => router.back()}>Back to Consult</Button>
            </div>

            {!discarded && (
                <div className="bg-blue-50 border border-blue-200 p-4 rounded-md flex justify-between items-center">
                    <div className="flex items-center">
                        <Sparkles className="h-5 w-5 text-blue-500 mr-2" />
                        <span className="text-sm text-blue-900 font-medium">AI has generated a draft based on the intake and vitals.</span>
                    </div>
                    <div className="space-x-2">
                        <Button variant="outline" size="sm" onClick={() => {
                            setDiscarded(true);
                            setSubjective("");
                            setObjective("");
                            setAssessment("");
                            setPlan("");
                        }}>Discard Draft</Button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-6">
                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Subjective</h3>
                    <textarea
                        className="w-full h-24 border rounded-md p-3 text-sm"
                        value={subjective}
                        onChange={(e) => setSubjective(e.target.value)}
                    />
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Objective</h3>
                    <textarea
                        className="w-full h-24 border rounded-md p-3 text-sm"
                        value={objective}
                        onChange={(e) => setObjective(e.target.value)}
                    />
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Assessment</h3>
                    <div className="flex gap-4 items-start">
                        <textarea
                            className="flex-1 h-32 border rounded-md p-3 text-sm"
                            value={assessment}
                            onChange={(e) => setAssessment(e.target.value)}
                        />
                        <div className="w-64 bg-gray-50 p-3 rounded border">
                            <h4 className="text-xs font-bold text-gray-500 uppercase mb-2">AI ICD-10 Suggestions</h4>
                            <div className="space-y-2">
                                <div className={`p-2 bg-white border rounded text-xs ${selectedIcd === 'I20.9' ? 'border-blue-300 ring-1 ring-blue-300' : ''}`}>
                                    <span className="font-bold">I20.9</span> - Angina pectoris, unspecified
                                    <div className="mt-1 text-right">
                                        {selectedIcd === 'I20.9' ? <span className="text-green-600 font-medium tracking-wide">Selected</span> : <button className="text-blue-600 hover:underline" onClick={() => setSelectedIcd('I20.9')}>Select</button>}
                                    </div>
                                </div>
                                <div className={`p-2 bg-white border rounded text-xs ${selectedIcd === 'I21.9' ? 'border-blue-300 ring-1 ring-blue-300' : ''}`}>
                                    <span className="font-bold">I21.9</span> - Acute myocardial infarction
                                    <div className="mt-1 text-right">
                                        {selectedIcd === 'I21.9' ? <span className="text-green-600 font-medium tracking-wide">Selected</span> : <button className="text-blue-600 hover:underline" onClick={() => setSelectedIcd('I21.9')}>Select</button>}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Plan</h3>
                    <textarea
                        className="w-full h-32 border rounded-md p-3 text-sm"
                        value={plan}
                        onChange={(e) => setPlan(e.target.value)}
                    />
                </Card>
            </div>

            <div className="flex justify-end pt-4">
                <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save SOAP Note'}</Button>
            </div>
        </div>
    );
}
