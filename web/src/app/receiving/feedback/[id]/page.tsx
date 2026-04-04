'use client';
import { useState, useEffect } from 'react';
import { Card, Button } from '@/components/ui';
import { CheckCircle2, AlertCircle, HelpCircle, XCircle } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function SubmitFeedback() {
    const router = useRouter();
    const params = useParams();
    const [rating, setRating] = useState('accurate');
    const [historyAdequate, setHistoryAdequate] = useState(true);
    const [managementAdequate, setManagementAdequate] = useState(true);
    const [feedback, setFeedback] = useState('');
    const [saving, setSaving] = useState(false);

    const [visitId, setVisitId] = useState<string | null>(null);
    const [referralCorrect, setReferralCorrect] = useState<boolean | null>(null);
    const [emergencyCorrect, setEmergencyCorrect] = useState<boolean | null>(null);
    const [visitComments, setVisitComments] = useState('');

    useEffect(() => {
        const load = async () => {
            try {
                const ref = await fetchApi<any>(`/referrals/${params.id}`);
                if (ref?.visit_id) setVisitId(ref.visit_id);
            } catch (err) {
                console.error('Failed to load referral for visit context', err);
            }
        };
        if (params.id) load();
    }, [params.id]);

    const handleSubmit = async () => {
        const visitPartial = referralCorrect !== null || emergencyCorrect !== null;
        if (visitId && visitPartial && (referralCorrect === null || emergencyCorrect === null)) {
            alert('Please answer both visit disposition questions, or leave both unanswered to skip.');
            return;
        }
        setSaving(true);
        try {
            if (visitId && referralCorrect !== null && emergencyCorrect !== null) {
                await fetchApi(`/visits/${visitId}/feedback`, {
                    method: 'POST',
                    body: JSON.stringify({
                        referralCorrect,
                        emergencyCorrect,
                        comments: visitComments.trim() || undefined
                    })
                });
            }
            await fetchApi(`/referrals/${params.id}/feedback`, {
                method: 'POST',
                body: JSON.stringify({
                    quality_rating: rating,
                    history_adequate: historyAdequate,
                    management_adequate: managementAdequate,
                    clinical_feedback: feedback
                })
            });
            router.push('/receiving/inbox');
        } catch (err) {
            console.error("Failed to submit feedback", err);
            router.push('/receiving/inbox'); // demo fallback
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Referral Feedback</h2>
                    <p className="text-sm text-gray-500">Evaluating {params.id}</p>
                </div>
            </div>

            <Card>
                <h3 className="text-lg font-semibold mb-6">Select Quality Rating</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className={`border rounded-lg p-4 cursor-pointer hover:bg-green-50 ${rating === 'accurate' ? 'ring-2 ring-green-500 bg-green-50' : ''} relative flex items-start`}>
                        <input type="radio" name="rating" value="accurate" className="mt-1" checked={rating === 'accurate'} onChange={() => setRating('accurate')} />
                        <div className="ml-3">
                            <span className="block text-sm font-semibold text-green-800 flex items-center"><CheckCircle2 className="h-4 w-4 mr-1" /> Accurate</span>
                            <span className="block text-xs text-gray-500 mt-1">Appropriate referral. Correct diagnosis, correct department.</span>
                        </div>
                    </label>
                    <label className={`border rounded-lg p-4 cursor-pointer hover:bg-orange-50 ${rating === 'delayed' ? 'ring-2 ring-orange-500 bg-orange-50' : ''} relative flex items-start`}>
                        <input type="radio" name="rating" value="delayed" className="mt-1" checked={rating === 'delayed'} onChange={() => setRating('delayed')} />
                        <div className="ml-3">
                            <span className="block text-sm font-semibold text-orange-800 flex items-center"><AlertCircle className="h-4 w-4 mr-1" /> Delayed</span>
                            <span className="block text-xs text-gray-500 mt-1">Patient should have been referred earlier.</span>
                        </div>
                    </label>
                    <label className={`border rounded-lg p-4 cursor-pointer hover:bg-red-50 ${rating === 'unnecessary' ? 'ring-2 ring-red-500 bg-red-50' : ''} relative flex items-start`}>
                        <input type="radio" name="rating" value="unnecessary" className="mt-1" checked={rating === 'unnecessary'} onChange={() => setRating('unnecessary')} />
                        <div className="ml-3">
                            <span className="block text-sm font-semibold text-red-800 flex items-center"><XCircle className="h-4 w-4 mr-1" /> Unnecessary</span>
                            <span className="block text-xs text-gray-500 mt-1">Condition could have been managed at BHU level.</span>
                        </div>
                    </label>
                    <label className={`border rounded-lg p-4 cursor-pointer hover:bg-gray-100 ${rating === 'insufficient_information' ? 'ring-2 ring-gray-500 bg-gray-100' : ''} relative flex items-start`}>
                        <input type="radio" name="rating" value="insufficient_information" className="mt-1" checked={rating === 'insufficient_information'} onChange={() => setRating('insufficient_information')} />
                        <div className="ml-3">
                            <span className="block text-sm font-semibold text-gray-800 flex items-center"><HelpCircle className="h-4 w-4 mr-1" /> Insufficient Info</span>
                            <span className="block text-xs text-gray-500 mt-1">Missing crucial vitals, history, or documentation.</span>
                        </div>
                    </label>
                </div>

                <div className="mt-6 border-t pt-6">
                    <h3 className="text-lg font-semibold mb-4">Clinical Adequacy Check</h3>
                    <div className="space-y-4">
                        <label className="flex items-start space-x-3 cursor-pointer">
                            <input
                                type="checkbox"
                                className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 mt-0.5"
                                checked={historyAdequate}
                                onChange={(e) => setHistoryAdequate(e.target.checked)}
                            />
                            <div>
                                <span className="block text-sm font-medium text-gray-900">Was the patient history and presentation adequate?</span>
                                <span className="block text-xs text-gray-500">The referring facility gathered enough relevant background info.</span>
                            </div>
                        </label>

                        <label className="flex items-start space-x-3 cursor-pointer">
                            <input
                                type="checkbox"
                                className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 mt-0.5"
                                checked={managementAdequate}
                                onChange={(e) => setManagementAdequate(e.target.checked)}
                            />
                            <div>
                                <span className="block text-sm font-medium text-gray-900">Was the BHU management and stabilization adequate?</span>
                                <span className="block text-xs text-gray-500">The primary facility performed reasonable pre-referral steps (e.g., aspirin, vitals check).</span>
                            </div>
                        </label>
                    </div>
                </div>

                <div className="mt-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Detailed Written Feedback (Optional)</label>
                    <textarea
                        className="w-full h-32 border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-3 border"
                        placeholder="Provide specific, constructive feedback to the referring BHU doctor to improve future quality..."
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                    ></textarea>
                </div>

                {visitId && (
                    <div className="mt-8 border-t pt-8">
                        <h3 className="text-lg font-semibold mb-2 text-gray-900">Visit disposition (BHU triage)</h3>
                        <p className="text-sm text-gray-500 mb-4">
                            Feedback on whether the original visit disposition and urgency were appropriate. Saved on the visit record (initial / AI / final decisions are not modified).
                        </p>
                        <div className="space-y-4">
                            <div>
                                <p className="text-sm font-medium text-gray-800 mb-2">Was the referral correct?</p>
                                <div className="flex gap-4">
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="radio"
                                            name="referralCorrect"
                                            checked={referralCorrect === true}
                                            onChange={() => setReferralCorrect(true)}
                                        />
                                        Yes
                                    </label>
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="radio"
                                            name="referralCorrect"
                                            checked={referralCorrect === false}
                                            onChange={() => setReferralCorrect(false)}
                                        />
                                        No
                                    </label>
                                </div>
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-800 mb-2">Was the emergency classification correct?</p>
                                <div className="flex gap-4">
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="radio"
                                            name="emergencyCorrect"
                                            checked={emergencyCorrect === true}
                                            onChange={() => setEmergencyCorrect(true)}
                                        />
                                        Yes
                                    </label>
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="radio"
                                            name="emergencyCorrect"
                                            checked={emergencyCorrect === false}
                                            onChange={() => setEmergencyCorrect(false)}
                                        />
                                        No
                                    </label>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Comments (optional)</label>
                                <textarea
                                    className="w-full h-24 border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-3 border"
                                    placeholder="Short notes on disposition accuracy..."
                                    value={visitComments}
                                    onChange={(e) => setVisitComments(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </Card>

            <div className="flex justify-end pt-4 gap-3">
                <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                <Button onClick={handleSubmit} disabled={saving}>{saving ? 'Submitting...' : 'Submit & Close Referral'}</Button>
            </div>
        </div>
    );
}
