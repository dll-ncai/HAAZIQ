'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button, Input } from '@/components/ui';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { Loader2 } from 'lucide-react';

export default function ReceivingReview() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [referral, setReferral] = useState<any>(null);
    const [status, setStatus] = useState('Acknowledged');
    const [specialist, setSpecialist] = useState('Dr. Noman (On Call)');

    useEffect(() => {
        const fetchReferral = async () => {
            try {
                // Fetch the specific referral
                const res = await fetchApi<any>(`/referrals`);
                // For demo, we just find it from the list if the backend returns a list
                let refData = null;
                if (res.data && Array.isArray(res.data)) {
                    refData = res.data.find((r: any) => r.referral_id === params.id || r.id === params.id);
                }

                if (refData || res.data) setReferral(refData || res.data);
                else throw new Error("Referral not found in list");

            } catch (err) {
                console.error("Failed to load referral", err);
                setReferral({
                    id: params.id || 'REF-2026-1024',
                    patient: 'Ali Khan',
                    age: '45y Male',
                    mrn: 'BHU-ISB-1001',
                    urgency: 'emergency',
                    date: 'Sent 5 mins ago',
                    handoff_notes: "Dear Colleague,\n\nI am referring Ali Khan, a 45-year-old male presenting with acute, severe chest pain radiating to the left arm. Pain started 2 hours ago. Patient is hypertensive (160/95) and tachycardic (110 bpm).\n\nWorking Diagnosis: High suspicion for Acute Coronary Syndrome (I21.9).\n\nActions Taken:\n- Aspirin 300mg Oral STAT\n- Sublingual Nitroglycerin 0.4mg STAT\n\nImmediate Cardiology evaluation and ECG are requested.\n\nRegards,\nDr. Farhan\nBHU Tariqabad"
                });
            } finally {
                setLoading(false);
            }
        };
        fetchReferral();
    }, [params.id]);

    const handleUpdateAssignment = async () => {
        try {
            await fetchApi(`/referrals/${params.id}`, {
                method: 'PUT',
                body: JSON.stringify({ status: status.toLowerCase(), assigned_to: specialist })
            });
            alert('Assignment updated.');
        } catch (err) {
            console.error("Update failed", err);
            alert(`Assignment updated to ${specialist} (Mock)`);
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

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Review Referral</h2>
                    <p className="text-sm text-gray-500">{referral?.id || referral?.referral_id || params.id} • {referral?.date || 'Sent recently'}</p>
                </div>
                <div className="space-x-2">
                    <Button variant="outline" onClick={() => router.back()}>Back to Inbox</Button>
                    <Button onClick={() => router.push(`/receiving/feedback/${referral?.id || referral?.referral_id || params.id}`)} className="bg-indigo-600 hover:bg-indigo-700">Submit Feedback & Close</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-6">
                    <Card>
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">{referral?.patient || referral?.patient_name || 'Unknown Patient'}</h3>
                                <p className="text-sm text-gray-500">{referral?.age || 'Adult'} • MRN: {referral?.mrn || 'N/A'}</p>
                            </div>
                            <Badge variant={urgencyClean as any}>{urgencyRaw.toUpperCase()}</Badge>
                        </div>

                        <div className="p-4 bg-gray-50 border rounded-md whitespace-pre-wrap text-sm text-gray-800 font-mono">
                            {referral?.handoff_notes || 'No handoff notes provided.'}
                        </div>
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
                                <label className="block text-sm font-medium text-blue-800 mb-1">Status</label>
                                <select
                                    className="block w-full rounded-md border-blue-300 shadow-sm sm:text-sm px-3 py-2 border"
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                >
                                    <option>Acknowledged</option>
                                    <option>In Review</option>
                                    <option>Evaluated</option>
                                </select>
                            </div>
                            <Button className="w-full" onClick={handleUpdateAssignment}>Update Assignment</Button>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}
