'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Activity, FileText, Pill, Send, Mic, Edit, Loader2, Microscope, Plus, FlaskConical } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { HistoryEditModal } from '@/components/HistoryEditModal';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { OrderInvestigationModal } from '@/components/OrderInvestigationModal';
import { RecordResultModal } from '@/components/RecordResultModal';
import { ObservationTreatmentCard } from '@/components/ObservationTreatmentCard';
import { TreatmentEntryModal } from '@/components/TreatmentEntryModal';
import { MonitoringModal } from '@/components/MonitoringModal';
import { useRouter } from 'next/navigation';

export default function PatientConsult() {
    const params = useParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [consult, setConsult] = useState<any>(null);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [investigations, setInvestigations] = useState<any[]>([]);
    const [showOrderModal, setShowOrderModal] = useState(false);
    const [showRecordModal, setShowRecordModal] = useState(false);
    const [selectedInvestigation, setSelectedInvestigation] = useState<any>(null);
    const [observationData, setObservationData] = useState<any>({ record: null, treatments: [], monitoring: [] });
    const [showTreatmentModal, setShowTreatmentModal] = useState(false);
    const [showMonitoringModal, setShowMonitoringModal] = useState(false);

    const fetchConsult = async () => {
        setLoading(true);
        setError(null);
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

            // Fetch investigations
            const invs = await fetchApi<any[]>(`/investigations/visit/${params.id}`);
            setInvestigations(invs);

            // Fetch observation data
            const obs = await fetchApi<any>(`/observations/visit/${params.id}`);
            setObservationData(obs);
        } catch (err: any) {
            console.error("Failed to load consult details", err);
            setError(err.message || "A network error occurred while fetching patient data.");
        } finally {
            setLoading(false);
        }
    };
    const handleVoiceComplete = async (transcript: string) => {
        setIsVoiceProcessing(true);
        try {
            const res = await fetchApi<any>(`/ai/voice-process/${params.id}`, {
                method: 'POST',
                body: JSON.stringify({ transcript })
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
        if (params.id) fetchConsult();
    }, [params.id]);

    if (loading) {
        return (
            <div className="flex h-64 flex-col items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="mt-4 text-lg text-gray-600 font-medium">Retrieving secure patient record...</span>
            </div>
        );
    }

    if (error) {
        return (
            <Card className="max-w-md mx-auto mt-20 p-8 text-center border-red-200">
                <div className="bg-red-50 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                    <Activity className="h-8 w-8 text-red-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Sync Connection Error</h3>
                <p className="text-gray-600 mb-6">{error}</p>
                <div className="flex gap-4 justify-center">
                    <Button variant="outline" onClick={() => window.history.back()}>Go Back</Button>
                    <Button onClick={fetchConsult}>Retry Connection</Button>
                </div>
            </Card>
        );
    }

    const p = consult?.patient || {};
    const v = consult?.vitals || {};

    const handleEndConsult = async () => {
        if (!confirm("Are you sure you want to end this consultation?")) return;
        setLoading(true);
        try {
            await fetchApi(`/visits/${params.id}/complete`, {
                method: 'PUT',
                body: JSON.stringify({}) // Outcome and diagnosis are optional or already updated via disposition
            });
            router.push('/doctor');
        } catch (err: any) {
            console.error("Failed to complete consult", err);
            alert(err.message || "Failed to complete consultation.");
            setLoading(false);
        }
    };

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
                    <Button variant="primary" onClick={handleEndConsult} disabled={loading}>End Consult</Button>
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
                                    {consult.red_flags.map((flag: any, idx: number) => (
                                        <li key={idx} className="capitalize">
                                            {typeof flag === 'string' ? flag.replace(/_/g, ' ') : (flag.rule_name || flag.name || 'Emergency Flag')}
                                        </li>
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
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <Link href={`/doctor/soap/${params.id}`} className="block">
                            <Card className="hover:border-blue-500 hover:shadow-md transition-all cursor-pointer text-center py-6 h-full flex flex-col justify-center">
                                <FileText className="h-7 w-7 mx-auto text-blue-600 mb-2" />
                                <h4 className="font-semibold text-sm text-gray-900 leading-tight">Clinical Note</h4>
                                <p className="text-[10px] text-gray-500 mt-1 uppercase tracking-wider font-bold">SOAP</p>
                            </Card>
                        </Link>

                        {/* Investigations hidden as requested */}
                        {/* <div className="block cursor-pointer" onClick={() => setShowOrderModal(true)}>
                            ...
                        </div> */}

                        {/* Prescription hidden as requested */}
                        {/* <Link href={`/doctor/prescribe/${params.id}`} className="block">
                            ...
                        </Link> */}

                        {/* Referrals hidden as requested */}
                        {/* <Link href={`/doctor/referrals/create/${params.id}`} className="block">
                            ...
                        </Link> */}
                    </div>

                    {/* Investigation results list hidden as requested */}

                    {/* Observation and Treatment section hidden as requested */}

                    {/* AI Draft Box hidden as requested */}
                </div>
            </div>

            {showHistoryModal && (
                <HistoryEditModal
                    patientId={p.id}
                    onClose={() => setShowHistoryModal(false)}
                    onRefresh={fetchConsult}
                />
            )}

            <OrderInvestigationModal
                isOpen={showOrderModal}
                onClose={() => setShowOrderModal(false)}
                onOrder={async (testName, indication, urgency) => {
                    await fetchApi('/investigations', {
                        method: 'POST',
                        body: JSON.stringify({
                            visit_id: params.id,
                            test_name: testName,
                            clinical_indication: indication,
                            urgency: urgency
                        })
                    });
                    fetchConsult(); // Refresh both investigations and consult
                }}
            />

            <RecordResultModal
                isOpen={showRecordModal}
                onClose={() => setShowRecordModal(false)}
                investigation={selectedInvestigation}
                onSave={async (id, data) => {
                    await fetchApi(`/investigations/${id}`, {
                        method: 'PATCH',
                        body: JSON.stringify(data)
                    });
                    fetchConsult();
                }}
            />

            <TreatmentEntryModal
                isOpen={showTreatmentModal}
                onClose={() => setShowTreatmentModal(false)}
                onSave={async (treatment) => {
                    await fetchApi('/observations/treatments', {
                        method: 'POST',
                        body: JSON.stringify({
                            ...treatment,
                            visit_id: params.id,
                            observation_id: observationData.record?.id
                        })
                    });
                    const obs = await fetchApi<any>(`/observations/visit/${params.id}`);
                    setObservationData(obs);
                }}
            />

            <MonitoringModal
                isOpen={showMonitoringModal}
                onClose={() => setShowMonitoringModal(false)}
                onSave={async (instruction) => {
                    await fetchApi('/observations/monitoring', {
                        method: 'POST',
                        body: JSON.stringify({
                            ...instruction,
                            visit_id: params.id,
                            observation_id: observationData.record?.id
                        })
                    });
                    const obs = await fetchApi<any>(`/observations/visit/${params.id}`);
                    setObservationData(obs);
                }}
            />
        </div>
    );
}
