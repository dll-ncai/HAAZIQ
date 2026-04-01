'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Activity, Loader2, MessageSquare } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { ReferralFeedbackModal } from '@/components/ReferralFeedbackModal';

export default function ReferralTracking() {
    const [referrals, setReferrals] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedReferral, setSelectedReferral] = useState<any>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [fetchingFeedback, setFetchingFeedback] = useState<string | null>(null);

    const loadReferrals = async () => {
        try {
            const res = await fetchApi<any>('/referrals');
            setReferrals(res.data || []);
        } catch (err) {
            console.error("Failed to fetch referrals", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadReferrals();
    }, []);

    const handleViewFeedback = async (id: string) => {
        setFetchingFeedback(id);
        try {
            const fullRef = await fetchApi<any>(`/referrals/${id}`);
            setSelectedReferral(fullRef);
            setIsModalOpen(true);
        } catch (err) {
            console.error("Failed to fetch feedback details", err);
        } finally {
            setFetchingFeedback(null);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Outbound Referrals Tracking</h2>
            </div>

            <Card className="p-0 overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ref ID & Date</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Patient</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Destination</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Urgency</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Feedback</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
                                    Loading referrals...
                                </td>
                            </tr>
                        ) : referrals.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500">No outbound referrals trackable.</td>
                            </tr>
                        ) : referrals.map((r) => (
                            <tr key={r.id || r.referral_id} className="hover:bg-gray-50">
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm font-medium text-gray-900">{r.id || `REF-${r.referral_id?.substring(0, 8)}`}</div>
                                    <div className="text-xs text-gray-500">{r.date || new Date(r.created_at).toLocaleDateString()}</div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{r.patient || r.patient_name}</td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm text-gray-900">{r.facility || r.target_facility}</div>
                                    <div className="text-xs text-gray-500">{r.dept || r.department}</div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <Badge variant={(r.urgency || '').split('_')[0] as any}>{(r.urgency || 'UNKNOWN').toUpperCase()}</Badge>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <Badge variant="default">{(r.status || 'PENDING').toUpperCase()}</Badge>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                                    {r.status === 'reviewed' ? (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={fetchingFeedback === (r.id || r.referral_id)}
                                            onClick={() => handleViewFeedback(r.id || r.referral_id)}
                                        >
                                            {fetchingFeedback === (r.id || r.referral_id) ? (
                                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                            ) : (
                                                <MessageSquare className="h-3 w-3 mr-1" />
                                            )}
                                            View Feedback
                                        </Button>
                                    ) : (
                                        <span className="text-gray-400 font-medium italic">Pending Evaluation</span>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>

            <ReferralFeedbackModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                referral={selectedReferral}
            />
        </div>
    );
}
