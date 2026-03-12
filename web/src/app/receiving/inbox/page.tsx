'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Inbox, AlertTriangle, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function ReceivingInbox() {
    const router = useRouter();
    const { user } = useAuth();
    const [referrals, setReferrals] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadInbox = async () => {
            try {
                // Specialists should see 'sent', 'received', 'reviewed' referrals for their facility
                const res = await fetchApi<any>('/referrals?status=sent&limit=50');
                setReferrals(res.data || []);
            } catch (err) {
                console.error("Failed to load inbox", err);
                setReferrals([]);
            } finally {
                setLoading(false);
            }
        };

        if (user) {
            loadInbox();
        }
        const interval = setInterval(loadInbox, 30000); // Poll every 30s
        return () => clearInterval(interval);
    }, [user]);

    const emergencyCount = referrals.filter(r => r.urgency === 'emergency').length;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-gray-900 text-white p-6 rounded-lg shadow-md -mx-8 -mt-8 rounded-t-none">
                <div>
                    <h2 className="text-2xl font-bold">Inbound Referrals</h2>
                    <p className="text-sm text-gray-300 mt-1">{user?.facility_id ? 'Facility Specialist View' : 'Specialist View'}</p>
                </div>
                <div className="flex gap-4">
                    <div className="text-center">
                        <span className="block text-3xl font-bold text-red-400">{emergencyCount}</span>
                        <span className="text-xs text-gray-400 uppercase">Emergency</span>
                    </div>
                    <div className="w-px bg-gray-700 mx-2"></div>
                    <div className="text-center">
                        <span className="block text-3xl font-bold text-blue-400">{referrals.length}</span>
                        <span className="text-xs text-gray-400 uppercase">Total Active</span>
                    </div>
                </div>
            </div>

            <div className="pt-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-900 border-b pb-2">Incoming Referrals</h3>

                <div className="space-y-4">
                    {loading && referrals.length === 0 ? (
                        <div className="flex justify-center p-8">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </div>
                    ) : referrals.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center p-8 border rounded-lg bg-gray-50">No inbound referrals at this time.</p>
                    ) : (
                        referrals.map((r) => (
                            <Card key={r.id || r.referral_id} className={`flex items-center justify-between p-4 ${(r.urgency || '').includes('emergency') ? 'border-l-4 border-l-red-500 bg-red-50/20' : ''}`}>
                                <div className="flex items-center gap-6">
                                    <div>
                                        <Badge variant={(r.urgency || '').split('_')[0] as any}>{(r.urgency || 'UNKNOWN').toUpperCase()}</Badge>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-gray-900 text-lg">{r.patient || r.patient_name} <span className="text-sm font-normal text-gray-500 ml-2">{r.age}</span></h4>
                                        <p className="text-sm text-gray-600 mt-1"><span className="font-medium mr-2">{r.id || `REF-${r.referral_id?.substring(0, 8)}`}</span> From: {r.from || 'Primary Care'}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    <div className="text-right">
                                        <Badge variant="default">{(r.status || 'PENDING').toUpperCase()}</Badge>
                                    </div>
                                    <Button onClick={() => router.push(`/receiving/review/${r.id || r.referral_id}`)}>Review & Assign</Button>
                                </div>
                            </Card>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
