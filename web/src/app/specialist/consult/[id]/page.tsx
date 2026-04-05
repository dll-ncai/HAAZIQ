'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Activity, FileText, Loader2, Microscope, Send, CheckCircle, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';

export default function SpecialistConsult() {
    const params = useParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [consult, setConsult] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [investigations, setInvestigations] = useState<any[]>([]);
    const [feedbackSaved, setFeedbackSaved] = useState(false);
    const [savingFeedback, setSavingFeedback] = useState(false);
    
    // Feedback state
    const [referralCorrect, setReferralCorrect] = useState(true);
    const [emergencyCorrect, setEmergencyCorrect] = useState(true);
    const [comments, setComments] = useState('');

    const fetchConsult = async () => {
        setLoading(true);
        setError(null);
        try {
            const v = await fetchApi<any>(`/visits/${params.id}`);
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
                history_items: v.history || [],
                clinical_disposition: v.clinical_disposition
            });

            const invs = await fetchApi<any[]>(`/investigations/visit/${params.id}`);
            setInvestigations(invs);

            if (v.clinical_disposition?.specialist_feedback_status === 'completed') {
                setFeedbackSaved(true);
                setReferralCorrect(v.clinical_disposition.specialist_referral_correct);
                setEmergencyCorrect(v.clinical_disposition.specialist_emergency_correct);
                setComments(v.clinical_disposition.specialist_comments || '');
            }
        } catch (err: any) {
            console.error("Failed to load specialist consult details", err);
            setError(err.message || "A network error occurred while fetching patient data.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (params.id) fetchConsult();
    }, [params.id]);

    const handleSaveFeedback = async () => {
        setSavingFeedback(true);
        try {
            await fetchApi(`/visits/${params.id}/feedback`, {
                method: 'POST',
                body: JSON.stringify({
                    referralCorrect,
                    emergencyCorrect,
                    comments: comments.trim()
                })
            });
            setFeedbackSaved(true);
            setTimeout(() => setFeedbackSaved(false), 3000);
        } catch (err) {
            console.error("Failed to save specialist feedback", err);
        } finally {
            setSavingFeedback(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-64 flex-col items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="mt-4 text-lg text-gray-600 font-medium">Retrieving specialist view...</span>
            </div>
        );
    }

    if (error) {
        return (
            <Card className="max-w-md mx-auto mt-20 p-8 text-center bg-white border border-red-100 shadow-sm">
                <AlertCircle className="h-10 w-10 text-red-500 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-gray-900 mb-2">Error</h3>
                <p className="text-gray-600 mb-6">{error}</p>
                <Button onClick={() => router.back()}>Go Back</Button>
            </Card>
        );
    }

    const p = consult?.patient || {};
    const vitals = consult?.vitals || {};

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex justify-between items-start bg-white p-6 rounded-lg border shadow-sm">
                <div className="flex gap-4">
                    <div className="bg-blue-600 p-4 rounded-lg flex items-center justify-center">
                        <Send className="h-8 w-8 text-white" />
                    </div>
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
                </div>
                <div>
                    <Button variant="outline" onClick={() => router.push('/receiving/inbox')}>Return to Inbox</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <Link href={`/doctor/soap/${params.id}`} className="block">
                            <Card className="hover:border-blue-500 hover:shadow-md transition-all cursor-pointer text-center py-6 h-full flex flex-col justify-center border-blue-100 bg-blue-50/20">
                                <FileText className="h-7 w-7 mx-auto text-blue-600 mb-2" />
                                <h4 className="font-semibold text-sm text-gray-900 leading-tight">View Clinical Note</h4>
                                <p className="text-[10px] text-gray-500 mt-1 uppercase tracking-wider font-bold">SOAP (Read-only)</p>
                            </Card>
                        </Link>
                        
                        <Card className="text-center py-6 h-full flex flex-col justify-center border-gray-100 bg-gray-50/10">
                            <Microscope className="h-7 w-7 mx-auto text-gray-400 mb-2" />
                            <h4 className="font-semibold text-sm text-gray-400 leading-tight italic">Other Labs/RX</h4>
                            <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider font-bold">Restricted</p>
                        </Card>
                    </div>

                    <Card className="border-indigo-100 bg-indigo-50/5">
                        <h3 className="text-sm font-bold text-gray-900 uppercase flex items-center mb-4">
                            <Send className="h-4 w-4 mr-2 text-indigo-600" /> Specialist Clinical Review
                        </h3>
                        
                        <div className="space-y-4">
                            <div className="p-4 bg-white rounded-lg border border-indigo-100 shadow-sm mb-6">
                                <div className="flex justify-between items-start mb-2">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Doctor's Final Decision</span>
                                    <Badge variant={
                                        consult.clinical_disposition?.gp_final_decision === 'emergency' ? 'emergency' :
                                        consult.clinical_disposition?.gp_final_decision === 'specialist' ? 'priority' : 'routine'
                                    }>
                                        {consult.clinical_disposition?.gp_final_decision?.replace('_', ' ').toUpperCase() || 'NONE'}
                                    </Badge>
                                </div>
                                <p className="text-sm text-gray-800 font-medium italic">
                                    "{consult.clinical_disposition?.gp_final_reason || 'No rationale provided.'}"
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-700 uppercase">Decision Appropriateness</label>
                                    <div className="flex gap-2">
                                        <Button 
                                            variant={referralCorrect === true ? 'primary' : 'outline'} 
                                            size="sm" 
                                            onClick={() => setReferralCorrect(true)}
                                            className="flex-1"
                                        >
                                            Appropriate Choice
                                        </Button>
                                        <Button 
                                            variant={referralCorrect === false ? 'primary' : 'outline'} 
                                            size="sm" 
                                            onClick={() => setReferralCorrect(false)}
                                            className={`flex-1 ${referralCorrect === false ? 'bg-red-600 hover:bg-red-700' : 'text-red-600'}`}
                                        >
                                            Inappropriate
                                        </Button>
                                    </div>
                                    <p className="text-[10px] text-gray-500 italic">Was the GP's choice to {consult.clinical_disposition?.gp_final_decision?.replace('_', ' ')} correct?</p>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-700 uppercase">Triage/Urgency Accuracy</label>
                                    <div className="flex gap-2">
                                        <Button 
                                            variant={emergencyCorrect === true ? 'primary' : 'outline'} 
                                            size="sm" 
                                            onClick={() => setEmergencyCorrect(true)}
                                            className="flex-1"
                                        >
                                            Correct Urgency
                                        </Button>
                                        <Button 
                                            variant={emergencyCorrect === false ? 'primary' : 'outline'} 
                                            size="sm" 
                                            onClick={() => setEmergencyCorrect(false)}
                                            className={`flex-1 ${emergencyCorrect === false ? 'bg-red-600 hover:bg-red-700' : 'text-red-600'}`}
                                        >
                                            Mis-triaged
                                        </Button>
                                    </div>
                                    <p className="text-[10px] text-gray-500 italic">Was the clinical urgency level assigned by the GP correct?</p>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-700 uppercase">Specialist Comments</label>
                                <VoiceInputWrapper value={comments} onChange={setComments} fieldName="specialist_comments">
                                    <textarea 
                                        className="w-full h-32 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                        placeholder="Provide clinical feedback for the referring physician..."
                                        value={comments}
                                        onChange={(e) => setComments(e.target.value)}
                                    />
                                </VoiceInputWrapper>
                            </div>

                            <div className="flex justify-end">
                                <Button 
                                    onClick={handleSaveFeedback} 
                                    disabled={savingFeedback}
                                    className={feedbackSaved ? 'bg-green-600 hover:bg-green-700' : ''}
                                >
                                    {savingFeedback ? 'Saving...' : feedbackSaved ? (
                                        <span className="flex items-center"><CheckCircle className="h-4 w-4 mr-2" /> Feedback Saved</span>
                                    ) : 'Complete Consultation'}
                                </Button>
                            </div>
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <h3 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center">
                            <Activity className="h-4 w-4 mr-2 text-red-500" /> Patient Vitals
                        </h3>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="bg-gray-50 p-2 rounded border border-gray-100">
                                <span className="text-gray-400 block mb-0.5">BP</span>
                                <span className="font-bold">{vitals.systolic || '--'}/{vitals.diastolic || '--'}</span>
                            </div>
                            <div className="bg-gray-50 p-2 rounded border border-gray-100">
                                <span className="text-gray-400 block mb-0.5">HR</span>
                                <span className="font-bold">{vitals.heart_rate || '--'} bpm</span>
                            </div>
                            <div className="bg-gray-50 p-2 rounded border border-gray-100">
                                <span className="text-gray-400 block mb-0.5">SpO2</span>
                                <span className="font-bold">{vitals.spo2 || '--'}%</span>
                            </div>
                            <div className="bg-gray-50 p-2 rounded border border-gray-100">
                                <span className="text-gray-400 block mb-0.5">Temp</span>
                                <span className="font-bold">{vitals.temperature || '--'}°C</span>
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <h3 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center">
                            <FileText className="h-4 w-4 mr-2 text-indigo-500" /> Referral Context
                        </h3>
                        {consult?.clinical_disposition ? (
                            <div className="space-y-3 text-xs">
                                <div className="space-y-1">
                                    <span className="font-bold text-gray-700">GP Final Decision</span>
                                    <Badge variant="priority" className="bg-indigo-100 text-indigo-800 border-indigo-200">
                                        {consult.clinical_disposition.gp_final_decision.toUpperCase()}
                                    </Badge>
                                </div>
                                <div className="space-y-1">
                                    <span className="font-bold text-gray-700">GP Final Rationale</span>
                                    <p className="text-gray-600 bg-white p-2 rounded border border-gray-100 italic">
                                        "{consult.clinical_disposition.gp_final_reason}"
                                    </p>
                                </div>
                                {consult.clinical_disposition.gp_changed_after_ai && (
                                    <div className="space-y-1">
                                        <span className="font-bold text-amber-700 flex items-center">
                                            <AlertCircle className="h-3 w-3 mr-1" /> GP Deviation from AI
                                        </span>
                                        <p className="text-amber-700 bg-amber-50 p-2 rounded border border-amber-100 text-[10px]">
                                            Reason: {consult.clinical_disposition.gp_change_reason}
                                        </p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p className="text-xs text-gray-500 italic">No formal disposition recorded.</p>
                        )}
                    </Card>
                    
                    <Card>
                        <h3 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center">
                            <Microscope className="h-4 w-4 mr-2 text-blue-500" /> Investigations Reference
                        </h3>
                        {investigations.length > 0 ? (
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                                {investigations.map((inv: any) => (
                                    <div key={inv.id} className="bg-white p-2 rounded border text-[10px]">
                                        <div className="flex justify-between font-bold mb-1">
                                            <span>{inv.test_name}</span>
                                            {inv.is_abnormal && <span className="text-red-500">ABNORMAL</span>}
                                        </div>
                                        <p className="text-gray-600 truncate">{inv.result_summary || 'Pending'}</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[10px] text-gray-500 italic">No investigations found.</p>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
}
