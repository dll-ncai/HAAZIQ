'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Activity, FileText, Pill, Send, Mic, Edit, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function PatientConsult() {
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [consult, setConsult] = useState<any>(null);

    useEffect(() => {
        const fetchConsult = async () => {
            try {
                // Fetch specific appointment details
                const res = await fetchApi<any>(`/appointments/${params.id}`);
                setConsult(res.data);
            } catch (err) {
                console.error("Failed to load consult details, using fallback mock", err);
                setConsult({
                    patient: { first_name: 'Ali', last_name: 'Khan', mrn: 'BHU-ISB-1001', age: 45, gender: 'Male' },
                    priority_level: 'P2 URGENT',
                    vitals: { systolic: 160, diastolic: 95, heart_rate: 110, spo2: 94, temperature: 37.2 },
                    chief_complaint: 'Severe chest pain radiating to left arm. Onset 2 hours ago.',
                    medical_history: 'No significant past medical history recorded.',
                    ai_summary: '<p><strong>Presentation:</strong> 45-year-old male presenting with acute, severe chest pain (rated 8/10) that radiates to the left arm. Symptom onset was approximately 2 hours ago while at rest.</p><p><strong>Clinical findings:</strong> Patient is hypertensive (160/95) and tachycardic (110 bpm). Mild hypoxia observed (94% on room air).</p><p className="text-red-600 font-medium"><strong>Red Flags:</strong> High suspicion for Acute Coronary Syndrome. Demands immediate ECG and likely referral to Cardiology.</p>'
                });
            } finally {
                setLoading(false);
            }
        };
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
                    <h2 className="text-2xl font-bold text-gray-900">{p.first_name} {p.last_name}</h2>
                    <div className="flex items-center gap-3 mt-2 text-sm text-gray-600">
                        <span>MRN: {p.mrn}</span>
                        <span>•</span>
                        <span>{p.age}y {p.gender}</span>
                        <span>•</span>
                        <Badge variant="urgent">{consult.priority_level}</Badge>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline"><Mic className="h-4 w-4 mr-2" /> Start Voice Consult</Button>
                    <Button variant="primary">End Consult</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <h3 className="font-semibold border-b pb-2 mb-3">Triage & Vitals</h3>
                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between"><span className="text-gray-500">BP</span> <span className="font-medium text-red-600">{v.systolic || '--'}/{v.diastolic || '--'}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">HR</span> <span className="font-medium text-orange-600">{v.heart_rate || '--'} bpm</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">SpO2</span> <span className="font-medium">{v.spo2 || '--'}%</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">Temp</span> <span className="font-medium">{v.temperature || '--'}°C</span></div>
                        </div>
                        <div className="mt-4 p-3 bg-red-50 text-red-800 text-xs rounded border border-red-100 font-medium">
                            Chief Complaint: {consult.chief_complaint || 'N/A'}
                        </div>
                    </Card>

                    <Card>
                        <h3 className="font-semibold border-b pb-2 mb-3">Medical History</h3>
                        <p className="text-sm text-gray-600 italic">{consult.medical_history || 'No significant past medical history recorded.'}</p>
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
                            <h3 className="font-semibold">AI Intake Summary</h3>
                            <Badge variant="default">✨ AI Suggestion</Badge>
                        </div>
                        <div className="prose prose-sm text-gray-700" dangerouslySetInnerHTML={{ __html: consult.ai_summary || 'No AI summary generated for this visit yet.' }}>
                        </div>
                        <div className="mt-4 flex gap-2 justify-end">
                            <Button variant="outline" size="sm">Dismiss</Button>
                            <Button size="sm">Accept to Documentation</Button>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}
