'use client';
import { useState, useEffect } from 'react';
import { Card, Badge } from '@/components/ui';
import { Users, Activity, Navigation, FileText, Loader2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export default function AdminDashboard() {
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                // Fetch high-level analytics for DHO
                const res = await fetchApi<any>('/analytics/stats');
                setStats(res.data);
            } catch (err) {
                console.error("Failed to load admin stats", err);
                // Fallback mock
                setStats({
                    total_visits: 342,
                    emergency_triages: 14,
                    outbound_referrals: 89,
                    ai_acceptance: '81%',
                    bhu_load: [
                        { name: 'BHU Tariqabad', patients: 124, percent: 90, color: 'red' },
                        { name: 'BHU Malpur', patients: 86, percent: 65, color: 'orange' },
                        { name: 'BHU Tarnol', patients: 54, percent: 40, color: 'blue' }
                    ],
                    tertiary_capacity: [
                        { name: 'PIMS Hospital (Cardiology)', status: '12 beds free', badge: 'Available', variant: 'routine' },
                        { name: 'Polyclinic (Internal Med)', status: '0 beds free', badge: 'Full', variant: 'emergency' },
                        { name: 'CDA Hospital (Emergency)', status: 'High Load', badge: 'Restricted', variant: 'urgent' }
                    ]
                });
            } finally {
                setLoading(false);
            }
        };
        fetchStats();
    }, []);

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading district statistics...</span>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Islamabad DHO Dashboard</h2>
                    <p className="text-sm text-gray-500">System overview across all BHUs</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card className="flex flex-col items-center justify-center p-6 text-center">
                    <Users className="h-8 w-8 text-blue-600 mb-2" />
                    <p className="text-sm font-medium text-gray-500">Total Visits (Today)</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.total_visits ?? 0}</h3>
                </Card>
                <Card className="flex flex-col items-center justify-center p-6 text-center border-t-4 border-t-red-500">
                    <Activity className="h-8 w-8 text-red-500 mb-2" />
                    <p className="text-sm font-medium text-gray-500">Emergency Triages</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.emergency_triages ?? 0}</h3>
                </Card>
                <Card className="flex flex-col items-center justify-center p-6 text-center border-t-4 border-t-purple-500">
                    <Navigation className="h-8 w-8 text-purple-600 mb-2" />
                    <p className="text-sm font-medium text-gray-500">Outbound Referrals</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.outbound_referrals ?? 0}</h3>
                </Card>
                <Card className="flex flex-col items-center justify-center p-6 text-center border-t-4 border-t-green-500">
                    <FileText className="h-8 w-8 text-green-600 mb-2" />
                    <p className="text-sm font-medium text-gray-500">AI Acceptance Rate</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.ai_acceptance ?? '0%'}</h3>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <h3 className="text-lg font-semibold border-b pb-2 mb-4">BHU Patient Load</h3>
                    <div className="space-y-4">
                        {(stats?.bhu_load || []).map((bhu: any, i: number) => (
                            <div key={i} className="flex justify-between items-center text-sm">
                                <span className="font-medium">{bhu.name}</span>
                                <span className="text-gray-500">{bhu.patients} patients</span>
                                <div className="w-32 bg-gray-200 rounded-full h-2.5">
                                    <div className={`bg-${bhu.color}-600 h-2.5 rounded-full`} style={{ width: `${bhu.percent}%` }}></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>

                <Card>
                    <h3 className="text-lg font-semibold border-b pb-2 mb-4">Tertiary Hospital Capacity</h3>
                    <div className="space-y-4">
                        {(stats?.tertiary_capacity || []).map((h: any, i: number) => (
                            <div key={i} className="flex justify-between items-center text-sm">
                                <span className="font-medium">{h.name}</span>
                                <span className="text-gray-500">{h.status}</span>
                                <Badge variant={h.variant}>{h.badge}</Badge>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>
        </div>
    );
}
