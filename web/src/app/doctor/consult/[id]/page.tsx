'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Activity, FileText, Pill, Send, Mic, Edit, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { HistoryEditModal } from '@/components/HistoryEditModal';
import { VoiceRecorder } from '@/components/VoiceRecorder';

export default function PatientConsult() {
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [consult, setConsult] = useState<any>(null);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);

    const fetchConsult = async () => {
        try {
            // Fetch the consolidated visit timeline
            const res = await fetchApi<any>(`/visits/${params.id}`);
            const v = res;
            setConsult({
                patient: {
                    id: v.patient_id,
                    name: v.patient.name,
                    mrn: v.patient.mrn,
                    age: v.patient.age,
                    gender: v.patient.gender
                },
                priority_level: v.triage?.final_priority || 'Unassigned',
                vitals: v.vitals ? {
                    systolic: v.vitals.systolic_bp,
                    diastolic: v.vitals.diastolic_bp,
                    heart_rate: v.vitals.heart_rate,
                    spo2: v.vitals.spo2_percent,
                    temperature: v.vitals.temperature_celsius
                } : {},
                chief_complaint: v.chief_complaint,
                symptoms: v.symptoms || [],
                red_flags: v.triage?.red_flags_fired ? (
                    typeof v.triage.red_flags_fired === 'string'
                        ? JSON.parse(v.triage.red_flags_fired)
                        : v.triage.red_flags_fired
                ) : [],
                medical_history: v.history && v.history.length > 0
                    ? v.history.map((h: any) => h.condition_name).join(', ')
                    : 'No significant past medical history recorded.',
                history_items: v.history || [],
                ai_summary: v.triage?.ai_rationale || 'Patient encounter timeline successfully retrieved.'
            });
        } catch (err) {
            console.error("Failed to load consult details, using fallback mock", err);
            setConsult({
                patient: { id: 'mock-id', name: 'Ali Khan', mrn: 'BHU-ISB-1001', age: 45, gender: 'Male' },
                priority_level: 'P2 URGENT',
                vitals: { systolic: 160, diastolic: 95, heart_rate: 110, spo2: 94, temperature: 37.2 },
                chief_complaint: 'Severe chest pain radiating to left arm. Onset 2 hours ago.',
                symptoms: [{ symptom_name: 'Chest Pain', severity: 'SEVERE' }],
                red_flags: ['chest_pain'],
                medical_history: 'No significant past medical history recorded.',
                ai_summary: '<p><strong>Presentation:</strong> 45-year-old male presenting with acute, severe chest pain (rated 8/10) that radiates to the left arm. Symptom onset was approximately 2 hours ago while at rest.</p><p><strong>Clinical findings:</strong> Patient is hypertensive (160/95) and tachycardic (110 bpm). Mild hypoxia observed (94% on room air).</p><p className="text-red-600 font-medium"><strong>Red Flags:</strong> High suspicion for Acute Coronary Syndrome. Demands immediate ECG and likely referral to Cardiology.</p>'
            });
        } finally {
            setLoading(false);
        }
    };
    const handleVoiceComplete = async (audioBase64: string) => {
        setIsVoiceProcessing(true);
        try {
            const res = await fetchApi<any>(`/ai/voice-process/${params.id}`, {
                method: 'POST',
                body: JSON.stringify({ audio: audioBase64 })
            });

            // Update consult with the voice-extracted SOAP draft and transcript
            setConsult((prev: any) => ({
                ...prev,
                ai_summary: `<strong>Voice Transcript:</strong><br/>${res.transcript}<br/><br/><strong>AI Suggested SOAP:</strong><br/>Subjective: ${res.soap_draft.subjective}<br/>Objective: ${res.soap_draft.objective}<br/>Assessment: ${res.soap_draft.assessment}<br/>Plan: ${res.soap_draft.plan}`,
                soap_draft: res.soap_draft
            }));
        } catch (err) {
            console.error("Failed to process voice", err);
        } finally {
            setIsVoiceProcessing(false);
        }
    };

    useEffect(() => {
        fetchConsult();
    }, [params.id]);

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading consult details...</span>
            </div>
        );
    }

    const p = consult?.patient || {};
    const v = consult?.vitals || {};

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex justify-between items-start bg-white p-6 rounded-lg border shadow-sm">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">{p.name}</h2>
                    <div className="flex items-center gap-3 mt-2 text-sm text-gray-600">
                        <span>MRN: {p.mrn}</span>
                        <span>•</span>
                        <span>{p.age}y {p.gender}</span>
                        <span>•</span>
                        <Badge variant="urgent">{consult.priority_level}</Badge>
                    </div>
                </div>
                <div className="flex gap-2 items-center">
                    <div className="w-48">
                        <VoiceRecorder onComplete={handleVoiceComplete} isProcessing={isVoiceProcessing} />
                    </div>
                    <Button variant="primary">End Consult</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <div className="flex justify-between items-center border-b pb-2 mb-3">
                            <h3 className="font-semibold">Triage & Vitals</h3>
                            <Link href={`/clinical/vitals/${params.id}?returnTo=consult`} className="text-blue-600 hover:text-blue-800 flex items-center text-xs">
                                <Edit className="h-3 w-3 mr-1" /> Edit
                            </Link>
                        </div>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between"><span className="text-gray-500">BP</span> <span className="font-medium text-red-600">{v.systolic || '--'}/{v.diastolic || '--'}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">HR</span> <span className="font-medium text-orange-600">{v.heart_rate || '--'} bpm</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">SpO2</span> <span className="font-medium">{v.spo2 || '--'}%</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">Temp</span> <span className="font-medium">{v.temperature || '--'}°C</span></div>
                        </div>
                        {consult.red_flags && consult.red_flags.length > 0 && (
                            <div className="mt-4 p-3 bg-red-100 text-red-900 text-xs rounded border border-red-200 font-medium space-y-1">
                                <div className="font-bold mb-1 flex items-center"><Activity className="h-3 w-3 mr-1" /> Emergency Red Flags:</div>
                                <ul className="list-disc list-inside">
                                    {consult.red_flags.map((flag: string, idx: number) => (
                                        <li key={idx} className="capitalize">{flag.replace('_', ' ')}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {consult.symptoms && consult.symptoms.length > 0 && (
                            <div className="mt-3 text-xs space-y-1">
                                <span className="font-semibold text-gray-700">Recorded Symptoms:</span>
                                <ul className="list-disc list-inside text-gray-600">
                                    {consult.symptoms.map((s: any, idx: number) => (
                                        <li key={idx}>{s.symptom_name} ({s.severity})</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        <div className="mt-4 p-3 bg-gray-50 text-gray-800 text-xs rounded border border-gray-100 font-medium flex justify-between items-start">
                            <span>Chief Complaint: {consult.chief_complaint || 'N/A'}</span>
                            <Link href={`/clinical/intake/${params.id}?returnTo=consult`} className="text-blue-600 hover:text-blue-800 ml-2 pt-0.5">
                                <Edit className="h-3 w-3" />
                            </Link>
                        </div>
                    </Card>

                    <Card>
                        <div className="flex justify-between items-center border-b pb-2 mb-3">
                            <h3 className="font-semibold">Medical History</h3>
                            <Button variant="ghost" size="sm" className="h-6 text-xs text-blue-600 p-0 hover:bg-transparent" onClick={() => setShowHistoryModal(true)}>
                                <Edit className="h-3 w-3 mr-1" /> Manage
                            </Button>
                        </div>
                        <ul className="text-sm text-gray-600 space-y-1">
                            {consult.history_items && consult.history_items.length > 0 ? (
                                consult.history_items.map((h: any, idx: number) => (
                                    <li key={idx} className="flex items-center">
                                        <span className="h-1.5 w-1.5 rounded-full bg-blue-400 mr-2"></span>
                                        {h.condition_name}
                                    </li>
                                ))
                            ) : (
                                <li className="italic">No significant past medical history recorded.</li>
                            )}
                        </ul>
                    </Card>
                </div>

                <div className="lg:col-span-2 space-y-6">
                    <div className="grid grid-cols-3 gap-4">
                        <Link href={`/doctor/soap/${params.id}`} className="block">
                            <Card className="hover:border-blue-500 hover:shadow-md transition-all cursor-pointer text-center py-8">
                                <FileText className="h-8 w-8 mx-auto text-blue-600 mb-3" />
                                <h4 className="font-medium text-gray-900">SOAP Notes</h4>
                                <p className="text-xs text-gray-500 mt-1">Documentation & ICD-10</p>
                                <div className="mt-4"><Badge variant="default">AI Draft Available</Badge></div>
                            </Card>
                        </Link>

                        <Link href={`/doctor/prescribe/${params.id}`} className="block">
                            <Card className="hover:border-blue-500 hover:shadow-md transition-all cursor-pointer text-center py-8">
                                <Pill className="h-8 w-8 mx-auto text-green-600 mb-3" />
                                <h4 className="font-medium text-gray-900">Prescription</h4>
                                <p className="text-xs text-gray-500 mt-1">Medications & Advice</p>
                                <div className="mt-4"><Badge variant="default">Not Started</Badge></div>
                            </Card>
                        </Link>

                        <Link href={`/doctor/referrals/create/${params.id}`} className="block">
                            <Card className="hover:border-blue-500 hover:shadow-md transition-all cursor-pointer text-center py-8">
                                <Send className="h-8 w-8 mx-auto text-purple-600 mb-3" />
                                <h4 className="font-medium text-gray-900">Refer Patient</h4>
                                <p className="text-xs text-gray-500 mt-1">Tertiary Care Handoff</p>
                                <div className="mt-4"><Badge variant="default">Not Started</Badge></div>
                            </Card>
                        </Link>
                    </div>

                    <Card>
                        <div className="flex justify-between items-center border-b pb-2 mb-4">
                            <h3 className="font-semibold">AI Assistant Draft</h3>
                            <Badge variant="default">✨ AI Processed</Badge>
                        </div>

                        {consult.soap_draft ? (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4 text-xs">
                                    <div className="p-2 bg-blue-50 rounded">
                                        <p className="font-bold text-blue-800">Subjective</p>
                                        <p className="text-gray-700">{consult.soap_draft.subjective}</p>
                                    </div>
                                    <div className="p-2 bg-green-50 rounded">
                                        <p className="font-bold text-green-800">Objective</p>
                                        <p className="text-gray-700">{consult.soap_draft.objective}</p>
                                    </div>
                                    <div className="p-2 bg-yellow-50 rounded">
                                        <p className="font-bold text-yellow-800">Assessment</p>
                                        <p className="text-gray-700">{consult.soap_draft.assessment}</p>
                                    </div>
                                    <div className="p-2 bg-purple-50 rounded">
                                        <p className="font-bold text-purple-800">Plan</p>
                                        <p className="text-gray-700">{consult.soap_draft.plan}</p>
                                    </div>
                                </div>
                                <div className="mt-4 p-3 bg-gray-50 rounded border border-dashed border-gray-300">
                                    <p className="text-xs font-bold text-gray-500 mb-1">Transcript Reference</p>
                                    <p className="text-xs text-gray-600 line-clamp-3 italic">"{consult.transcript_only || consult.ai_summary.replace(/<[^>]*>?/gm, '').slice(0, 200)}..."</p>
                                </div>
                            </div>
                        ) : (
                            <div className="prose prose-sm text-gray-700" dangerouslySetInnerHTML={{ __html: consult.ai_summary || 'No AI summary generated for this visit yet.' }}>
                            </div>
                        )}

                        <div className="mt-4 flex gap-2 justify-end">
                            <Button variant="outline" size="sm">Dismiss</Button>
                            <Button size="sm">Accept to Documentation</Button>
                        </div>
                    </Card>
                </div>
            </div>

            {showHistoryModal && (
                <HistoryEditModal
                    patientId={p.id}
                    onClose={() => setShowHistoryModal(false)}
                    onRefresh={fetchConsult}
                />
            )}
        </div>
    );
}
