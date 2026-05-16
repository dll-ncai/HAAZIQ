'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Sparkles, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { Microscope, Activity, Clock, CheckCircle, AlertCircle, Stethoscope, Syringe, Send, FileText, History } from 'lucide-react';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';
import { useAuth } from '@/components/AuthProvider';

function formatFinalDecision(cd?: { gp_final_decision?: string; gp_final_specialty?: string } | null) {
    if (!cd?.gp_final_decision) return null;
    const labels: Record<string, string> = {
        emergency: 'Emergency',
        in_house_gp: 'In-house GP',
        in_house: 'In-house GP',
        refer_specialist: 'Refer to Specialist',
        specialist: 'Refer to Specialist',
        referral: 'Referral',
    };
    const base = labels[cd.gp_final_decision] ?? cd.gp_final_decision.replace(/_/g, ' ');
    return cd.gp_final_specialty ? `${base} — ${cd.gp_final_specialty}` : base;
}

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

    // Disposition states
    const [dispositionType, setDispositionType] = useState<string>('');
    const [dispositionReason, setDispositionReason] = useState<string>('');
    const [referralSpecialty, setReferralSpecialty] = useState<string>('Neurology');
    const [urgencyNote, setUrgencyNote] = useState<string>('');
    const [savingDisposition, setSavingDisposition] = useState(false);
    const [dispositionSaved, setDispositionSaved] = useState(false);
    const [aiRecommendation, setAiRecommendation] = useState<any>(null);
    const [loadingAi, setLoadingAi] = useState(false);
    const [isFinalChoiceMode, setIsFinalChoiceMode] = useState(false);
    const [finalChangeReason, setFinalChangeReason] = useState('');
    const [finalSaved, setFinalSaved] = useState(false);
    const [isSpecialist, setIsSpecialist] = useState(false);
    const { user } = useAuth();

    const parseRedFlags = (raw: unknown): string[] => {
        if (Array.isArray(raw)) return raw.map((x) => String(x)).filter(Boolean);
        if (typeof raw === 'string') {
            try {
                const p = JSON.parse(raw);
                return Array.isArray(p) ? p.map((x) => String(x)).filter(Boolean) : [];
            } catch {
                return [];
            }
        }
        return [];
    };

    useEffect(() => {
        if (user?.role === 'specialist') {
            setIsSpecialist(true);
        }

        const fetchContext = async () => {
            try {
                const res = await fetchApi<any>(`/visits/${params.id}`);
                setSoapData(res); // Fix: set directly

                const cd = res.clinical_disposition;
                if (cd?.gp_initial_decision) {
                    setDispositionType(cd.gp_initial_decision);
                    setDispositionReason(cd.gp_initial_reason || '');
                    setReferralSpecialty(cd.gp_initial_specialty || 'Neurology');
                    setUrgencyNote(cd.gp_initial_urgency_note || '');
                    setDispositionSaved(true);
                }
                if (cd?.gp_final_decision) {
                    setFinalSaved(true);
                }
                if (cd?.ai_decision) {
                    setAiRecommendation({
                        recommended_decision: cd.ai_decision,
                        reasoning: cd.ai_reasoning || '',
                        red_flags: parseRedFlags(cd.ai_red_flags),
                        suggested_specialty: cd.ai_specialty,
                        confidence: cd.ai_confidence != null ? Number(cd.ai_confidence) : undefined
                    });
                } else {
                    setAiRecommendation(null);
                }

                // Fetch investigations for reference
                const invs = await fetchApi<any[]>(`/investigations/visit/${params.id}`);
                setInvestigations(invs);

                // Set initial draft values if available
                const soapContent = res.doctor_notes?.find((n: any) => n.note_type === 'soap')?.content || "";
                
                const subjMatch = soapContent.match(/Subjective:\s*([\s\S]*?)(?=\nObjective:|$)/);
                const objMatch = soapContent.match(/Objective:\s*([\s\S]*?)(?=\nAssessment:|$)/);
                const planMatch = soapContent.match(/Plan:\s*([\s\S]*)$/);

                setSubjective(subjMatch ? subjMatch[1].trim() : "");
                setObjective(objMatch ? objMatch[1].trim() : ""); // Load objective if they typed something manually
                setAssessment(res.diagnosis || "");
                setPlan(planMatch ? planMatch[1].trim() : "");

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
    }, [params.id, user]);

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
            await fetchApi(`/visits/${params.id}/complete`, { method: 'PUT', body: JSON.stringify({}) });
            router.push('/doctor');
        } catch (err) {
            console.error("Failed to save SOAP note", err);
            router.push('/doctor');
        } finally {
            setSaving(false);
        }
    };

    const fetchAiDisposition = async () => {
        setLoadingAi(true);
        try {
            const aiRes = await fetchApi<any>(`/visits/${params.id}/disposition/ai`, { method: 'POST' });
            setAiRecommendation(aiRes);
            const refreshed = await fetchApi<any>(`/visits/${params.id}`);
            setSoapData(refreshed);
        } catch (err) {
            console.error('Failed to load AI disposition support', err);
        } finally {
            setLoadingAi(false);
        }
    };

    const handleSaveDisposition = async () => {
        if (!dispositionType || !dispositionReason) return;
        setSavingDisposition(true);
        try {
            await fetchApi(`/visits/${params.id}/disposition/initial`, {
                method: 'POST',
                body: JSON.stringify({
                    decisionType: dispositionType,
                    reasonForDecision: dispositionReason,
                    specialty: dispositionType === 'refer_specialist' ? referralSpecialty : undefined,
                    urgencyNote: urgencyNote || undefined
                })
            });
            const refreshed = await fetchApi<any>(`/visits/${params.id}`);
            setSoapData(refreshed);
            setDispositionSaved(true);
            setTimeout(() => setDispositionSaved(false), 3000);
            await fetchAiDisposition();
        } catch (err) {
            console.error("Failed to save initial disposition", err);
        } finally {
            setSavingDisposition(false);
        }
    };

    const handleSaveFinalDisposition = async (isOverriding: boolean) => {
        setSavingDisposition(true);
        try {
            const payload = !isOverriding 
                ? { changedAfterAi: false }
                : { 
                    changedAfterAi: true, 
                    changeReason: finalChangeReason,
                    finalDecision: {
                        decisionType: dispositionType,
                        reasonForDecision: dispositionReason,
                        specialty: (dispositionType === 'refer_specialist' && !isSpecialist) ? referralSpecialty : undefined
                    }
                };

            await fetchApi(`/visits/${params.id}/disposition/final`, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            
            setFinalSaved(true);
            setIsFinalChoiceMode(false);
            const refreshed = await fetchApi<any>(`/visits/${params.id}`);
            setSoapData(refreshed);
        } catch (err) {
            console.error("Failed to save final disposition", err);
        } finally {
            setSavingDisposition(false);
        }
    };

    const hasInitialDecision = !!soapData?.clinical_disposition?.gp_initial_decision;
    const showAiSupport = hasInitialDecision;
    const gpDecision = soapData?.clinical_disposition?.gp_initial_decision || dispositionType;
    const decisionsMatch =
        !!aiRecommendation?.recommended_decision &&
        gpDecision === aiRecommendation.recommended_decision;
    const isClosed = ['closed', 'managed_at_bhu', 'referred'].includes(soapData?.status);

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading AI SOAP draft...</span>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto p-4 lg:p-8">
            <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
                {/* Left Column: Note Entry */}
                <div className="lg:col-span-8 space-y-6">
                    <div className="flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Clinical Note</h2>
                            <p className="text-sm text-gray-500 font-medium">
                                Visit ID: {params.id} • {soapData?.patient?.name}
                                {soapData?.patient?.age != null && <> • {soapData.patient.age}y</>}
                                {soapData?.patient?.gender && <> {soapData.patient.gender}</>}
                            </p>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => router.push(isClosed ? '/doctor/completed' : '/doctor')}>
                            {isClosed ? 'Back to Completed' : 'Back to Queue'}
                        </Button>
                    </div>

            {!discarded && !isClosed && (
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
                            className="w-full h-24 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                            value={subjective}
                            onChange={(e) => setSubjective(e.target.value)}
                            disabled={isSpecialist || isClosed}
                        />
                    </VoiceInputWrapper>
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Objective Findings</h3>
                    <VoiceInputWrapper value={objective} onChange={setObjective} fieldName="objective">
                        <textarea
                            className="w-full h-24 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                            value={objective}
                            onChange={(e) => setObjective(e.target.value)}
                            disabled={isSpecialist || isClosed}
                        />
                    </VoiceInputWrapper>
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase">Clinical Assessment</h3>
                    <div className="flex gap-4 items-start">
                        <div className="flex-1">
                            <VoiceInputWrapper value={assessment} onChange={setAssessment} fieldName="assessment">
                                <textarea
                                    className="w-full h-32 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                                    value={assessment}
                                    onChange={(e) => setAssessment(e.target.value)}
                                    disabled={isSpecialist || isClosed}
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
                    <VoiceInputWrapper value={plan} onChange={setPlan} fieldName="plan">
                        <textarea
                            className="w-full h-32 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                            value={plan}
                            onChange={(e) => setPlan(e.target.value)}
                            disabled={isSpecialist || isClosed}
                        />
                    </VoiceInputWrapper>
                </Card>

                <Card>
                    <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase flex items-center">
                        <Activity className="h-4 w-4 mr-2" /> Clinical Disposition
                    </h3>
                    
                    <div className="space-y-4 text-sm">
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-2">Initial Decision *</label>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <label className={`border rounded-lg p-3 flex items-center cursor-pointer transition-colors ${dispositionType === 'emergency' ? 'border-red-500 bg-red-50 ring-1 ring-red-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                                    <input type="radio" name="disposition" value="emergency" checked={dispositionType === 'emergency'} onChange={(e) => setDispositionType(e.target.value)} className="hidden" />
                                    <AlertCircle className={`h-5 w-5 mr-2 ${dispositionType === 'emergency' ? 'text-red-500' : 'text-gray-400'}`} />
                                    <span className={`${dispositionType === 'emergency' ? 'text-red-700 font-bold' : 'text-gray-700 font-medium'}`}>Emergency</span>
                                </label>
                                
                                <label className={`border rounded-lg p-3 flex items-center cursor-pointer transition-colors ${dispositionType === 'in_house_gp' ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                                    <input type="radio" name="disposition" value="in_house_gp" checked={dispositionType === 'in_house_gp'} onChange={(e) => setDispositionType(e.target.value)} className="hidden" />
                                    <Stethoscope className={`h-5 w-5 mr-2 ${dispositionType === 'in_house_gp' ? 'text-blue-500' : 'text-gray-400'}`} />
                                    <span className={`${dispositionType === 'in_house_gp' ? 'text-blue-700 font-bold' : 'text-gray-700 font-medium'}`}>Manage in-house by GP</span>
                                </label>

                                <label className={`border rounded-lg p-3 flex items-center cursor-pointer transition-colors ${dispositionType === 'refer_specialist' ? 'border-purple-500 bg-purple-50 ring-1 ring-purple-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                                    <input type="radio" name="disposition" value="refer_specialist" checked={dispositionType === 'refer_specialist'} onChange={(e) => setDispositionType(e.target.value)} className="hidden" />
                                    <Send className={`h-5 w-5 mr-2 ${dispositionType === 'refer_specialist' ? 'text-purple-500' : 'text-gray-400'}`} />
                                    <span className={`${dispositionType === 'refer_specialist' ? 'text-purple-700 font-bold' : 'text-gray-700 font-medium'}`}>Refer to specialist</span>
                                </label>
                            </div>
                        </div>

                        {dispositionType === 'refer_specialist' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">Specialty *</label>
                                    <select 
                                        className="w-full border rounded-md p-2.5 text-sm focus:ring-1 focus:ring-purple-500 focus:outline-none bg-white disabled:bg-gray-50 disabled:text-gray-500"
                                        value={referralSpecialty}
                                        onChange={(e) => setReferralSpecialty(e.target.value)}
                                        disabled={isSpecialist || isClosed}
                                    >
                                        <option value="Neurology">Neurology</option>
                                        <option value="Cardiology">Cardiology</option>
                                        <option value="Orthopedics">Orthopedics</option>
                                        <option value="General Surgery">General Surgery</option>
                                        <option value="Internal Medicine">Internal Medicine</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1">Referral Notes</label>
                                    <VoiceInputWrapper value={urgencyNote} onChange={setUrgencyNote} fieldName="urgencyNote">
                                        <textarea 
                                            className="w-full h-10 border rounded-md p-2 text-sm focus:ring-1 focus:ring-purple-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                                            placeholder="Specific referral details..."
                                            value={urgencyNote}
                                            onChange={(e) => setUrgencyNote(e.target.value)}
                                            disabled={isSpecialist || isClosed}
                                        />
                                    </VoiceInputWrapper>
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">Reason for decision *</label>
                            <VoiceInputWrapper value={dispositionReason} onChange={setDispositionReason} fieldName="dispositionReason">
                                <textarea 
                                    className={`w-full h-20 border rounded-md p-3 text-sm focus:outline-none disabled:bg-gray-50 disabled:text-gray-500 ${dispositionReason.trim() === '' && dispositionType ? 'border-red-300 focus:ring-1 focus:ring-red-500' : 'border-gray-200 focus:ring-1 focus:ring-blue-500'}`}
                                    placeholder="Provide clinical rationale for this disposition..."
                                    value={dispositionReason}
                                    onChange={(e) => setDispositionReason(e.target.value)}
                                    disabled={isSpecialist || isClosed}
                                />
                            </VoiceInputWrapper>
                        </div>

                        {!isSpecialist && (
                            <div className="pt-2 flex justify-end">
                                <Button 
                                    onClick={handleSaveDisposition} 
                                    disabled={
                                        !dispositionType ||
                                        dispositionReason.trim() === '' ||
                                        savingDisposition
                                    }
                                    className={dispositionSaved ? 'bg-green-600 hover:bg-green-700' : ''}
                                >
                                    {savingDisposition ? 'Saving...' : dispositionSaved ? (
                                        <span className="flex items-center"><CheckCircle className="h-4 w-4 mr-2" /> Saved</span>
                                    ) : 'Save Initial Decision'}
                                </Button>
                            </div>
                        )}
                    </div>
                </Card>

                {showAiSupport && (
                    <Card className="border-indigo-100 bg-indigo-50/20">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-sm font-bold text-indigo-900 uppercase flex items-center">
                                <Sparkles className="h-4 w-4 mr-2 text-indigo-500" /> AI Decision Support
                            </h3>
                            <Badge variant="default" className="bg-indigo-100 text-indigo-800 border-indigo-200">
                                Support only
                            </Badge>
                        </div>

                        {loadingAi ? (
                            <div className="flex flex-col items-center justify-center p-6 bg-white rounded-lg border border-indigo-100">
                                <Loader2 className="h-6 w-6 animate-spin text-indigo-600 mb-2" />
                                <span className="text-sm font-medium text-indigo-900">Analyzing visit data…</span>
                            </div>
                        ) : aiRecommendation ? (
                            <div className="space-y-4">
                                <div className="p-3 bg-white rounded border border-indigo-100 text-sm">
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="font-bold text-gray-700">Suggested disposition</span>
                                        <Badge
                                            variant="priority"
                                            className={`text-xs ${
                                                aiRecommendation.recommended_decision === 'emergency'
                                                    ? 'bg-red-100 text-red-800 border-red-200'
                                                    : aiRecommendation.recommended_decision === 'refer_specialist'
                                                      ? 'bg-purple-100 text-purple-800 border-purple-200'
                                                      : 'bg-blue-100 text-blue-800 border-blue-200'
                                            }`}
                                        >
                                            {String(aiRecommendation.recommended_decision || '')
                                                .replace(/_/g, ' ')
                                                .toUpperCase()}
                                        </Badge>
                                    </div>
                                    <div className="text-gray-700">
                                        <span className="font-bold text-gray-700 block mb-1">Reasoning</span>
                                        <p>{aiRecommendation.reasoning}</p>
                                    </div>
                                </div>

                                {aiRecommendation.red_flags?.length > 0 && (
                                    <div className="p-3 bg-red-50 rounded border border-red-100 text-sm">
                                        <span className="font-bold text-red-800 flex items-center mb-1">
                                            <AlertCircle className="h-4 w-4 mr-1" /> Red flags
                                        </span>
                                        <ul className="list-disc list-inside text-red-700 ml-1">
                                            {aiRecommendation.red_flags.map((flag: string, idx: number) => (
                                                <li key={idx}>{flag}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {aiRecommendation.recommended_decision === 'refer_specialist' &&
                                    aiRecommendation.suggested_specialty && (
                                        <div className="p-3 bg-white rounded border border-indigo-100 text-sm flex justify-between items-center">
                                            <span className="font-bold text-gray-700">Suggested specialty</span>
                                            <span className="font-bold text-purple-700">
                                                {aiRecommendation.suggested_specialty}
                                            </span>
                                        </div>
                                    )}

                                <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                                    <span className="mr-2 text-yellow-700 font-bold uppercase tracking-wider text-[10px]">
                                        Disclaimer
                                    </span>
                                    AI is for support only. Final decision is by doctor.
                                </div>

                                {/* Final Decision Section — only when GP and AI disagree */}
                                {!isSpecialist && !decisionsMatch && (
                                    <div className="mt-6 border-t pt-6 space-y-4 font-sans">
                                        <h3 className="text-sm font-bold text-gray-900 uppercase flex items-center">
                                            <CheckCircle className="h-4 w-4 mr-2 text-green-600" /> Final GP Decision
                                        </h3>
                                        
                                        {finalSaved ? (
                                            <div className="bg-green-50 border border-green-200 rounded-lg p-5 flex items-center text-green-800">
                                                <CheckCircle className="h-6 w-6 mr-3 text-green-500" />
                                                <div>
                                                    <p className="font-bold">Final Decision Recorded</p>
                                                    <p className="text-sm font-semibold mt-1">
                                                        {formatFinalDecision(soapData?.clinical_disposition) ?? '—'}
                                                    </p>
                                                    <p className="text-sm mt-1 text-green-700/80">The patient case has been finalized and forwarded for processing.</p>
                                                </div>
                                            </div>
                                        ) : isFinalChoiceMode ? (
                                            <div className="bg-white border rounded-lg p-5 space-y-6 shadow-md ring-1 ring-indigo-100">
                                                <div className="border-b pb-4">
                                                    <h4 className="text-sm font-bold text-indigo-900 uppercase mb-4 flex items-center">
                                                        <Activity className="h-4 w-4 mr-2" /> 1. Select New Final Decision
                                                    </h4>
                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                        <label className={`border rounded-lg p-3 flex items-center cursor-pointer transition-colors ${dispositionType === 'emergency' ? 'border-red-500 bg-red-50 ring-1 ring-red-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                                                            <input type="radio" name="final-disposition" value="emergency" checked={dispositionType === 'emergency'} onChange={(e) => setDispositionType(e.target.value)} className="hidden" />
                                                            <AlertCircle className={`h-5 w-5 mr-2 ${dispositionType === 'emergency' ? 'text-red-500' : 'text-gray-400'}`} />
                                                            <span className={`${dispositionType === 'emergency' ? 'text-red-700 font-bold' : 'text-gray-700 font-medium'}`}>Emergency</span>
                                                        </label>
                                                        
                                                        <label className={`border rounded-lg p-3 flex items-center cursor-pointer transition-colors ${dispositionType === 'in_house_gp' ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                                                            <input type="radio" name="final-disposition" value="in_house_gp" checked={dispositionType === 'in_house_gp'} onChange={(e) => setDispositionType(e.target.value)} className="hidden" />
                                                            <Stethoscope className={`h-5 w-5 mr-2 ${dispositionType === 'in_house_gp' ? 'text-blue-500' : 'text-gray-400'}`} />
                                                            <span className={`${dispositionType === 'in_house_gp' ? 'text-blue-700 font-bold' : 'text-gray-700 font-medium'}`}>In-house GP</span>
                                                        </label>

                                                        <label className={`border rounded-lg p-3 flex items-center cursor-pointer transition-colors ${dispositionType === 'refer_specialist' ? 'border-purple-500 bg-purple-50 ring-1 ring-purple-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                                                            <input type="radio" name="final-disposition" value="refer_specialist" checked={dispositionType === 'refer_specialist'} onChange={(e) => setDispositionType(e.target.value)} className="hidden" />
                                                            <Send className={`h-5 w-5 mr-2 ${dispositionType === 'refer_specialist' ? 'text-purple-500' : 'text-gray-400'}`} />
                                                            <span className={`${dispositionType === 'refer_specialist' ? 'text-purple-700 font-bold' : 'text-gray-700 font-medium'}`}>Refer Specialist</span>
                                                        </label>
                                                    </div>

                                                    {dispositionType === 'refer_specialist' && (
                                                        <div className="mt-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                                            <label className="block text-xs font-bold text-gray-700 mb-1">Target Specialty *</label>
                                                            <select 
                                                                className="w-full border rounded-md p-2.5 text-sm focus:ring-1 focus:ring-purple-500 focus:outline-none bg-white"
                                                                value={referralSpecialty}
                                                                onChange={(e) => setReferralSpecialty(e.target.value)}
                                                            >
                                                                <option value="Neurology">Neurology</option>
                                                                <option value="Cardiology">Cardiology</option>
                                                                <option value="Orthopedics">Orthopedics</option>
                                                                <option value="General Surgery">General Surgery</option>
                                                                <option value="Internal Medicine">Internal Medicine</option>
                                                            </select>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="space-y-4">
                                                    <div>
                                                        <h4 className="text-sm font-bold text-indigo-900 uppercase mb-2 flex items-center">
                                                            <Sparkles className="h-4 w-4 mr-2 text-yellow-500" /> 2. Rationale for Change
                                                        </h4>
                                                        <p className="text-xs text-gray-600 mb-2 italic">Why are you deviating from the AI recommendation?</p>
                                                        <VoiceInputWrapper value={finalChangeReason} onChange={setFinalChangeReason} fieldName="finalChangeReason">
                                                            <textarea 
                                                                className="w-full h-24 border rounded-md p-3 text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                                                                placeholder="Clinical rationale for override..."
                                                                value={finalChangeReason}
                                                                onChange={(e) => setFinalChangeReason(e.target.value)}
                                                            />
                                                        </VoiceInputWrapper>
                                                    </div>

                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-700 mb-1 uppercase tracking-tight">Reason for New Decision</label>
                                                        <VoiceInputWrapper value={dispositionReason} onChange={setDispositionReason} fieldName="dispositionReason">
                                                            <textarea 
                                                                className="w-full h-20 border rounded-md p-3 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                                                placeholder="Brief context for the new final choice..."
                                                                value={dispositionReason}
                                                                onChange={(e) => setDispositionReason(e.target.value)}
                                                            />
                                                        </VoiceInputWrapper>
                                                    </div>
                                                </div>

                                                <div className="flex justify-end gap-3 pt-4 border-t">
                                                    <Button variant="outline" size="sm" onClick={() => setIsFinalChoiceMode(false)}>Cancel</Button>
                                                    <Button 
                                                        size="sm" 
                                                        className="bg-indigo-600 hover:bg-indigo-700 px-6"
                                                        disabled={
                                                            !finalChangeReason.trim() || 
                                                            !dispositionType || 
                                                            !dispositionReason.trim() ||
                                                            savingDisposition
                                                        }
                                                        onClick={() => handleSaveFinalDisposition(true)}
                                                    >
                                                        {savingDisposition ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm Final Decision'}
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col sm:flex-row gap-4 font-sans">
                                                <Button
                                                    className="flex-1 h-14 bg-indigo-600 hover:bg-indigo-700 font-bold uppercase tracking-wide"
                                                    disabled={savingDisposition}
                                                    onClick={() => handleSaveFinalDisposition(false)}
                                                >
                                                    Stay with Original
                                                </Button>
                                                <Button
                                                    className="flex-1 h-14 bg-indigo-600 hover:bg-indigo-700 font-bold uppercase tracking-wide"
                                                    disabled={savingDisposition}
                                                    onClick={() => setIsFinalChoiceMode(true)}
                                                >
                                                    Change Decision after AI
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="p-4 bg-white rounded-lg border border-indigo-100 text-sm text-gray-700 space-y-3">
                                <p>Generate an AI triage suggestion from this visit&apos;s symptoms, vitals, and notes.</p>
                                <Button type="button" variant="outline" size="sm" onClick={() => fetchAiDisposition()}>
                                    Get AI suggestion
                                </Button>
                            </div>
                        )}
                    </Card>
                )}
                </div>
            </div>

                {/* Right Column: Reference Data */}
                <div className="lg:col-span-4 space-y-6 mt-6 lg:mt-0">
                <Card className="p-4 bg-gray-50/50">
                    <h3 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center">
                        <FileText className="h-4 w-4 mr-2" /> Intake Reference
                    </h3>
                    <div className="space-y-2 text-xs text-black">
                        <div className="bg-white p-2 rounded border border-gray-100 italic">
                            <span className="block mb-0.5">Chief Complaint</span>
                            <span className="font-bold">{soapData?.chief_complaint || '--'}</span>
                        </div>
                        {soapData?.symptoms?.length > 0 && (
                            <div className="grid grid-cols-2 gap-2">
                                {soapData.symptoms.map((s: any, i: number) => (
                                    <div key={s.id || i} className="bg-white p-2 rounded border border-gray-100 italic">
                                        <span className="block mb-0.5">{s.symptom_name || 'Symptom'}</span>
                                        <span className="font-bold capitalize">{s.severity || '--'}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </Card>

                <Card className="p-4 bg-gray-50/50">
                    <h3 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center">
                        <History className="h-4 w-4 mr-2" /> Chronic History
                    </h3>
                    {soapData?.history?.length > 0 ? (
                        <div className="grid grid-cols-2 gap-2 text-xs text-black">
                            {soapData.history.map((c: any, i: number) => (
                                <div key={c.id || i} className="bg-white p-2 rounded border border-gray-100 italic">
                                    <span className="font-bold">{c.condition_name}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-xs text-black italic">No chronic conditions on file.</p>
                    )}
                </Card>

                <Card className="p-4 bg-gray-50/50">
                    <h3 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center">
                        <Activity className="h-4 w-4 mr-2" /> Vitals Reference
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs text-black">
                        {([
                            ['BP', soapData?.vitals ? `${soapData.vitals.systolic_bp ?? '--'}/${soapData.vitals.diastolic_bp ?? '--'}` : '--'],
                            ['HR', soapData?.vitals?.heart_rate != null ? `${soapData.vitals.heart_rate} bpm` : '--'],
                            ['SpO2', soapData?.vitals?.spo2_percent != null ? `${soapData.vitals.spo2_percent}%` : '--'],
                            ['Temp', soapData?.vitals?.temperature_celsius != null ? `${soapData.vitals.temperature_celsius}°C` : '--'],
                            ['RR', soapData?.vitals?.respiratory_rate != null ? `${soapData.vitals.respiratory_rate}/min` : '--'],
                            ['Weight', soapData?.vitals?.weight_kg != null ? `${soapData.vitals.weight_kg} kg` : '--'],
                            ['Pain', soapData?.vitals?.pain_score != null ? `${soapData.vitals.pain_score}/10` : '--'],
                        ] as const).map(([label, value]) => (
                            <div key={label} className="bg-white p-2 rounded border border-gray-100 italic">
                                <span className="block mb-0.5">{label}</span>
                                <span className="font-bold">{value}</span>
                            </div>
                        ))}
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
            </div>

            {!isSpecialist && !isClosed && (
                <div className="flex justify-end pt-8 mt-8 border-t">
                    <Button 
                        size="lg"
                        className="px-8 shadow-md"
                        onClick={handleSave} 
                        disabled={saving}
                    >
                        {saving ? 'Saving...' : 'Finalize & Save Clinical Note'}
                    </Button>
                </div>
            )}
        </div>
    );
}
