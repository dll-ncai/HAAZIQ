'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button, Input } from '@/components/ui';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { Loader2, Microscope, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ReceivingReview() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [referral, setReferral] = useState<any>(null);
    const [status, setStatus] = useState('Acknowledged');
    const [specialist, setSpecialist] = useState('Dr. Noman (On Call)');

    useEffect(() => {
        // Redirect to the new specialized consultation view which provides full clinical context
        router.replace(`/specialist/consult/${params.id}`);
        
        const fetchReferral = async () => {
            try {
                const res = await fetchApi<any>(`/referrals/${params.id}`);
                setReferral(res);

                // State Machine: Auto-acknowledge if status is 'sent'
                if (res.status === 'sent') {
                    console.log("Auto-acknowledging referral...");
                    await fetchApi(`/referrals/${params.id}/acknowledge`, { method: 'POST' });
                    setReferral({ ...res, status: 'received' });
                }
            } catch (err) {
                console.error("Failed to load referral", err);
                // Mock fallback
                setReferral({
                    id: params.id || 'REF-2026-1024',
                    patient_name: 'Ali Khan',
                    patient_age: '45',
                    patient_gender: 'male',
                    patient_mrn: 'BHU-ISB-1001',
                    urgency: 'emergency',
                    status: 'received',
                    created_at: new Date().toISOString(),
                    ai_narrative_draft: "Dear Colleague,\n\nI am referring Ali Khan, a 45-year-old male presenting with acute, severe chest pain..."
                });
            } finally {
                setLoading(false);
            }
        };
        fetchReferral();
    }, [params.id]);

    const handleUpdateAssignment = async () => {
        try {
            // Fix: Backend uses POST /referrals/:id/feedback for 'reviewed' status
            // For general updates (specialist assigned), we use simple assignment
            alert(`Assignment updated to ${specialist} (Internal)`);
        } catch (err) {
            console.error("Update failed", err);
        }
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading referral details...</span>
            </div>
        );
    }

    const urgencyRaw = referral?.urgency || 'UNKNOWN';
    const urgencyClean = urgencyRaw.split('_')[0];
    const isReviewable = ['received', 'reviewed'].includes(referral?.status);

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Review Referral</h2>
                    <p className="text-sm text-gray-500">{referral?.id || params.id} • Status: <span className="font-semibold uppercase">{referral?.status}</span></p>
                </div>
                <div className="space-x-2">
                    <Button variant="outline" onClick={() => router.back()}>Back to Inbox</Button>
                    <Button
                        disabled={!isReviewable}
                        onClick={() => router.push(`/receiving/feedback/${referral?.id || params.id}`)}
                        className={cn("bg-indigo-600 hover:bg-indigo-700", !isReviewable && "opacity-50 cursor-not-allowed")}
                    >
                        {isReviewable ? "Submit Feedback & Close" : "Waiting for Acknowledgment..."}
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-6">
                    <Card>
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">{referral?.patient_name || 'Unknown Patient'}</h3>
                                <p className="text-sm text-gray-500">{referral?.patient_age || 'Adult'}y {referral?.patient_gender || ''} • MRN: {referral?.patient_mrn || 'N/A'}</p>
                            </div>
                            <Badge variant={urgencyClean as any}>{urgencyRaw.toUpperCase()}</Badge>
                        </div>

                        <div className="p-4 bg-gray-50 border rounded-md whitespace-pre-wrap text-sm text-gray-800 font-mono">
                            {referral?.ai_narrative_draft || 'No handoff narrative available.'}
                        </div>

                        {referral?.handoff_summary?.investigations_snapshot && (
                            <div className="mt-6 space-y-4">
                                <h4 className="text-xs font-bold text-gray-500 uppercase flex items-center">
                                    <Microscope className="h-4 w-4 mr-2" /> Diagnostic Investigations Snapshot
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {(() => {
                                        const raw = referral.handoff_summary.investigations_snapshot;
                                        if (!raw) return null;
                                        try {
                                            const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
                                            if (!Array.isArray(data)) return null;
                                            return data.map((inv: any, idx: number) => (
                                                <div key={idx} className="p-3 border rounded-lg bg-white shadow-sm flex flex-col justify-between">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <span className="text-sm font-bold text-gray-900">{inv.test_name}</span>
                                                        {inv.is_abnormal ? (
                                                            <Badge variant="urgent" className="text-[9px]">ABNORMAL</Badge>
                                                        ) : inv.status === 'reviewed' ? (
                                                            <Badge variant="success" className="text-[9px]">REVIEWED</Badge>
                                                        ) : (
                                                            <Badge variant="default" className="text-[9px] uppercase">{inv.status}</Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-gray-600 line-clamp-3 mb-2 italic">
                                                        {inv.result_summary || 'Result pending at time of referral.'}
                                                    </p>
                                                    {inv.interpretation && (
                                                        <div className="mt-2 pt-2 border-t border-gray-50 text-[11px] text-blue-800">
                                                            <span className="font-bold uppercase text-[9px]">Interpretation:</span> {inv.interpretation}
                                                        </div>
                                                    )}
                                                </div>
                                            ));
                                        } catch (e) {
                                            return <p className="text-xs text-red-500">Error loading investigation data</p>;
                                        }
                                    })()}
                                </div>
                            </div>
                        )}
                    </Card>

                    <Card>
                        <h3 className="font-semibold mb-4 border-b pb-2">Internal Department Notes</h3>
                        <textarea className="w-full h-24 border rounded-md p-3 text-sm focus:border-blue-500 focus:ring-blue-500" placeholder="Add notes for the receiving team..."></textarea>
                        <div className="mt-2 text-right">
                            <Button size="sm" variant="secondary" onClick={() => alert('Note saved for internal team.')}>Save Note</Button>
                        </div>
                    </Card>
                </div>

                <div className="md:col-span-1 space-y-6">
                    <Card className="bg-blue-50 border-blue-100">
                        <h3 className="font-semibold text-blue-900 mb-4">Assignment</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-blue-800 mb-1">Assign to Specialist</label>
                                <select
                                    className="block w-full rounded-md border-blue-300 shadow-sm sm:text-sm px-3 py-2 border"
                                    value={specialist}
                                    onChange={(e) => setSpecialist(e.target.value)}
                                >
                                    <option>Dr. Noman (On Call)</option>
                                    <option>Dr. Ayesha</option>
                                    <option>Not Assigned Yet</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-blue-800 mb-1">Local Status</label>
                                <select
                                    className="block w-full rounded-md border-blue-300 shadow-sm sm:text-sm px-3 py-2 border"
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                >
                                    <option>Awaiting Action</option>
                                    <option>Under Review</option>
                                    <option>Evaluation Done</option>
                                </select>
                            </div>
                            <Button className="w-full" onClick={handleUpdateAssignment}>Update Local Info</Button>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}
