'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Send, FileText, Sparkles, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';

export default function CreateReferral() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [referralId, setReferralId] = useState<string | null>(null);

    // Form fields
    const [destinations, setDestinations] = useState<any[]>([]);
    const [visit, setVisit] = useState<any>(null);
    const [targetFacilityDept, setTargetFacilityDept] = useState('');
    const [urgency, setUrgency] = useState('emergency');
    const [reason, setReason] = useState('');
    const [handoffNotes, setHandoffNotes] = useState('');

    useEffect(() => {
        const loadData = async () => {
            try {
                const [destsRes, visitRes] = await Promise.all([
                    fetchApi<any[]>('/referrals/destinations'),
                    fetchApi<any>(`/visits/${params.id}`)
                ]);
                setDestinations(destsRes);
                setVisit(visitRes);
                if (destsRes.length > 0) {
                    setTargetFacilityDept(destsRes[0].id);
                }
                if (visitRes.chief_complaint) {
                    setReason(visitRes.chief_complaint);
                }
            } catch (err) {
                console.error("Failed to load referral data", err);
            }
        };
        loadData();
    }, [params.id]);

    const handleGenerateDraft = async () => {
        setLoading(true);
        try {
            const res = await fetchApi<any>(`/referrals`, {
                method: 'POST',
                body: JSON.stringify({
                    visit_id: params.id,
                    target_facility_department_id: targetFacilityDept,
                    urgency: urgency,
                    reason: reason
                })
            });
            setReferralId(res.id);
            setHandoffNotes(res.ai_narrative_draft || '');
        } catch (err) {
            console.error("Failed to generate draft", err);
            // mock
            setHandoffNotes("Dear Colleague,\n\nI am referring Ali Khan, a 45-year-old male presenting with acute, severe chest pain...\n\nRegards,\nDr. Durr e Qaunain");
        } finally {
            setLoading(false);
        }
    };

    const handleSend = async () => {
        if (!referralId) return;
        setSaving(true);
        try {
            await fetchApi(`/referrals/${referralId}/send`, {
                method: 'POST',
                body: JSON.stringify({
                    ai_narrative_draft: handoffNotes
                })
            });
            router.push('/doctor');
        } catch (err) {
            console.error("Failed to send referral", err);
            router.push('/doctor'); // Demo fallback
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Create Referral</h2>
                    <p className="text-sm text-gray-500">
                        {visit ? `Referring ${visit.patient?.name} (MRN: ${visit.patient?.mrn})` : `Loading visit ${params.id}...`}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <h3 className="text-lg font-semibold mb-4">Referral Destination</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Referral Destination</label>
                            <select
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm px-3 py-2 border"
                                value={targetFacilityDept}
                                onChange={(e) => setTargetFacilityDept(e.target.value)}
                            >
                                {destinations.map((d: any) => (
                                    <option key={d.id} value={d.id}>
                                        {d.facility_name} - {d.department_name} ({d.facility_type})
                                    </option>
                                ))}
                                {destinations.length === 0 && <option>No destinations available</option>}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Urgency</label>
                            <select
                                className="block w-full border-red-300 text-red-900 rounded-md shadow-sm focus:border-red-500 focus:ring-red-500 sm:text-sm px-3 py-2 border"
                                value={urgency}
                                onChange={(e) => setUrgency(e.target.value)}
                            >
                                <option value="emergency">Emergency (Immediate transfer)</option>
                                <option value="urgent">Urgent</option>
                                <option value="routine">Routine</option>
                            </select>
                        </div>
                    </div>
                </Card>

                <Card>
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold">Clinical Reason (Short)</h3>
                    </div>
                    <VoiceInputWrapper value={reason} onChange={setReason} fieldName="referral_reason">
                        <textarea
                            className="w-full h-24 border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-3 border text-sm focus:outline-none"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Why are you referring this patient?"
                            disabled={referralId !== null}
                        ></textarea>
                    </VoiceInputWrapper>
                </Card>

                {referralId && (
                    <Card className="md:col-span-2">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold">Clinical Handoff Letter</h3>
                            <span className="bg-blue-100 text-blue-800 text-[10px] uppercase font-bold px-2 py-1 rounded flex items-center"><Sparkles className="h-3 w-3 mr-1" /> AI Draft</span>
                        </div>
                        <VoiceInputWrapper value={handoffNotes} onChange={setHandoffNotes} fieldName="referral_handoff">
                            <textarea
                                className="w-full h-64 border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-3 border text-sm focus:outline-none"
                                value={handoffNotes}
                                onChange={(e) => setHandoffNotes(e.target.value)}
                            ></textarea>
                        </VoiceInputWrapper>
                    </Card>
                )}
            </div>

            <div className="flex justify-end pt-4 gap-3">
                <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                {!referralId ? (
                    <Button onClick={handleGenerateDraft} disabled={loading} className="bg-blue-600 hover:bg-blue-700">
                        {loading ? 'Generating...' : 'Generate Referral Draft'} <Sparkles className={loading ? 'hidden' : 'ml-2 h-4 w-4'} />
                    </Button>
                ) : (
                    <Button onClick={handleSend} disabled={saving} className="bg-purple-600 hover:bg-purple-700">
                        {saving ? 'Submitting...' : 'Confirm & Send Referral'} <Send className={saving ? 'hidden' : 'ml-2 h-4 w-4'} />
                    </Button>
                )}
            </div>
        </div>
    );
}
