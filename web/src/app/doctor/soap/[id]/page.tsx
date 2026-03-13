'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Sparkles, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { Microscope, Activity, Clock, CheckCircle, AlertCircle, Stethoscope, Syringe } from 'lucide-react';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';

export default function SOAPNotes() {
    const router = useRouter();
    const params = useParams();
    const [selectedIcd, setSelectedIcd] = useState('I21.9');
    const [discarded, setDiscarded] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [soapData, setSoapData] = useState<any>(null);
    const [investigations, setInvestigations] = useState<any[]>([]);
    const [observationData, setObservationData] = useState<any>(null);

    // Form states
    const [subjective, setSubjective] = useState("");
    const [objective, setObjective] = useState("");
    const [assessment, setAssessment] = useState("");
    const [plan, setPlan] = useState("");

    useEffect(() => {
        const fetchContext = async () => {
            try {
                const res = await fetchApi<any>(`/visits/${params.id}`);
                setSoapData(res); // Fix: set directly

                // Fetch investigations for reference
                const invs = await fetchApi<any[]>(`/investigations/visit/${params.id}`);
                setInvestigations(invs);

                // Set initial draft values if available
                setSubjective(res.doctor_notes?.find((n: any) => n.note_type === 'soap')?.content.split('\n')[0].replace('Subjective: ', '') || "");

                const v = res.vitals || {};
                setObjective(`BP: ${v.systolic_bp || '--'}/${v.diastolic_bp || '--'} mmHg. HR: ${v.heart_rate || '--'} bpm. SpO2: ${v.spo2_percent || '--'}%. Temp: ${v.temperature_celsius || '--'}°C.`);

                setAssessment(res.diagnosis || "");
                setPlan(res.doctor_notes?.find((n: any) => n.note_type === 'soap')?.content.split('\n')[3]?.replace('Plan: ', '') || "");

                // Fetch observation context
                const obs = await fetchApi<any>(`/observations/visit/${params.id}`);
                setObservationData(obs);

            } catch (err) {
                console.error("Failed to load SOAP context", err);
            } finally {
                setLoading(false);
            }
        };
        fetchContext();
    }, [params.id]);

    const handleSave = async () => {
        setSaving(true);
        try {
            await fetchApi(`/visits/${params.id}/soap`, {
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
                    <h2 className="text-2xl font-bold text-gray-900">Clinical Note</h2>
                    <p className="text-sm text-gray-500">Visit ID: {params.id} • {soapData?.patient?.name}</p>
                </div>
                <Button variant="outline" onClick={() => router.back()}>Return to Consultation</Button>
            </div>

            {!discarded && (
                <div className="bg-blue-50 border border-blue-200 p-4 rounded-md flex justify-between items-center">
                    <div className="flex items-center">
                        <Sparkles className="h-5 w-5 text-blue-500 mr-2" />
                        <span className="text-sm text-blue-900 font-medium">AI-generated draft based on intake, triage, and vital signs.</span>
                    </div>
                    <div className="space-x-2">
                        <Button variant="outline" size="sm" onClick={() => {
                            setDiscarded(true);
                            setSubjective("");
                            setObjective("");
                            setAssessment("");
                            setPlan("");
                        }}>Discard AI Draft</Button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-6">
                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Subjective History</h3>
                    <VoiceInputWrapper value={subjective} onChange={setSubjective} fieldName="subjective">
                        <textarea
                            className="w-full h-24 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                            value={subjective}
                            onChange={(e) => setSubjective(e.target.value)}
                        />
                    </VoiceInputWrapper>
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Objective Findings</h3>
                    <VoiceInputWrapper value={objective} onChange={setObjective} fieldName="objective">
                        <textarea
                            className="w-full h-24 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                            value={objective}
                            onChange={(e) => setObjective(e.target.value)}
                        />
                    </VoiceInputWrapper>
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Clinical Assessment</h3>
                    <div className="flex gap-4 items-start">
                        <div className="flex-1">
                            <VoiceInputWrapper value={assessment} onChange={setAssessment} fieldName="assessment">
                                <textarea
                                    className="w-full h-32 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                    value={assessment}
                                    onChange={(e) => setAssessment(e.target.value)}
                                />
                            </VoiceInputWrapper>
                        </div>
                        <div className="w-64 bg-gray-50 p-3 rounded border">
                            <h4 className="text-xs font-bold text-gray-500 uppercase mb-2">Diagnostic Coding Suggestions (ICD-10)</h4>
                            <div className="space-y-2">
                                <div className={`p-2 bg-white border rounded text-xs ${selectedIcd === 'I20.9' ? 'border-blue-300 ring-1 ring-blue-300' : ''}`}>
                                    <span className="font-bold">I20.9</span> - Angina pectoris, unspecified
                                    <div className="mt-1 text-right">
                                        {selectedIcd === 'I20.9' ? <span className="text-green-600 font-medium tracking-wide">Added</span> : <button className="text-blue-600 hover:underline" onClick={() => setSelectedIcd('I20.9')}>Add Code</button>}
                                    </div>
                                </div>
                                <div className={`p-2 bg-white border rounded text-xs ${selectedIcd === 'I21.9' ? 'border-blue-300 ring-1 ring-blue-300' : ''}`}>
                                    <span className="font-bold">I21.9</span> - Acute myocardial infarction
                                    <div className="mt-1 text-right">
                                        {selectedIcd === 'I21.9' ? <span className="text-green-600 font-medium tracking-wide">Added</span> : <button className="text-blue-600 hover:underline" onClick={() => setSelectedIcd('I21.9')}>Add Code</button>}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Management Plan</h3>
                    <textarea
                        className="w-full h-32 border rounded-md p-3 text-sm"
                        value={plan}
                        onChange={(e) => setPlan(e.target.value)}
                    />
                </Card>
            </div>

            <div className="lg:fixed lg:right-6 lg:top-24 lg:w-80 space-y-6">
                <Card className="p-4 bg-gray-50/50">
                    <h3 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center">
                        <Activity className="h-4 w-4 mr-2" /> Vitals Reference
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-white p-2 rounded border border-gray-100 italic">
                            <span className="text-gray-400 block mb-0.5">BP</span>
                            <span className="font-bold text-red-600">{soapData?.vitals?.systolic_bp || '--'}/{soapData?.vitals?.diastolic_bp || '--'}</span>
                        </div>
                        <div className="bg-white p-2 rounded border border-gray-100 italic">
                            <span className="text-gray-400 block mb-0.5">HR</span>
                            <span className="font-bold text-orange-600">{soapData?.vitals?.heart_rate || '--'} bpm</span>
                        </div>
                        <div className="bg-white p-2 rounded border border-gray-100 italic">
                            <span className="text-gray-400 block mb-0.5">SpO2</span>
                            <span className="font-bold">{soapData?.vitals?.spo2_percent || '--'}%</span>
                        </div>
                        <div className="bg-white p-2 rounded border border-gray-100 italic">
                            <span className="text-gray-400 block mb-0.5">Temp</span>
                            <span className="font-bold">{soapData?.vitals?.temperature_celsius || '--'}°C</span>
                        </div>
                    </div>
                </Card>

                <Card className="p-4 bg-blue-50/30 border-blue-100">
                    <h3 className="text-xs font-bold text-blue-900 uppercase mb-3 flex items-center">
                        <Microscope className="h-4 w-4 mr-2" /> Investigations
                    </h3>
                    {investigations.length > 0 ? (
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                            {investigations.map((inv: any) => (
                                <div key={inv.id} className="bg-white p-2 rounded border border-blue-100 text-[11px] relative">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="font-bold text-gray-900">{inv.test_name}</span>
                                        {inv.is_abnormal ? (
                                            <AlertCircle className="h-3 w-3 text-red-500" />
                                        ) : inv.status === 'reviewed' ? (
                                            <CheckCircle className="h-3 w-3 text-green-500" />
                                        ) : (
                                            <Clock className="h-3 w-3 text-blue-500" />
                                        )}
                                    </div>
                                    <p className="text-gray-600 line-clamp-2">{inv.result_summary || 'Pending results...'}</p>
                                    {inv.interpretation && (
                                        <p className="mt-1 pb-1 border-t pt-1 text-blue-700 italic">{inv.interpretation}</p>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-[11px] text-gray-500 italic">No investigations ordered for this visit.</p>
                    )}
                </Card>

                {observationData?.record && observationData.record.retention_type !== 'none' && (
                    <Card className="p-4 bg-orange-50/30 border-orange-100">
                        <h3 className="text-xs font-bold text-orange-900 uppercase mb-3 flex items-center">
                            <Stethoscope className="h-4 w-4 mr-2" /> Observation Status
                        </h3>
                        <div className="space-y-3">
                            <div className="bg-white p-2 rounded border border-orange-100">
                                <Badge variant="priority" className="bg-orange-100 text-orange-800 border-orange-200 text-[9px] mb-1">
                                    {observationData.record.retention_type.toUpperCase()}
                                </Badge>
                                <p className="text-[11px] text-gray-700 font-medium">{observationData.record.reason_for_retention}</p>
                            </div>

                            {observationData.treatments?.length > 0 && (
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-gray-500 uppercase">Latest Treatments</p>
                                    {observationData.treatments.slice(0, 2).map((t: any) => (
                                        <div key={t.id} className="flex items-center text-[10px] text-gray-600">
                                            <Syringe className="h-3 w-3 mr-1 text-blue-500" />
                                            <span className="truncate">{t.treatment_name} ({t.dosage})</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex items-center text-[10px] text-gray-500 pt-1 border-t">
                                <Clock className="h-3 w-3 mr-1" />
                                <span>Reassessment: {new Date(observationData.record.reassessment_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                        </div>
                    </Card>
                )}
            </div>

            <div className="flex justify-end pt-4">
                <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Clinical Note'}</Button>
            </div>
        </div >
    );
}
