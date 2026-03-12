'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Clock, Activity, Users, AlertTriangle, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function DoctorDashboard() {
    const router = useRouter();
    const { user } = useAuth();
    const [queue, setQueue] = useState<any[]>([]);
    const [stats, setStats] = useState({ waitingCount: 0, completedToday: 0 });
    const [loading, setLoading] = useState(true);

    const loadQueue = async () => {
        if (!user) return;
        try {
            const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD local
            const doctorId = user.id;

            const [queueRes, statsRes] = await Promise.all([
                fetchApi<any>(`/appointments/queue/${doctorId}?date=${today}`),
                fetchApi<any>(`/appointments/stats/${doctorId}?date=${today}`)
            ]);

            setQueue(queueRes.queue || []);
            setStats(statsRes);
        } catch (err) {
            console.error("Failed to load doctor dashboard data", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadQueue();
        const interval = setInterval(loadQueue, 15000);
        return () => clearInterval(interval);
    }, []);

    const urgentCount = queue.filter(q => q.priority === 'urgent' || q.priority === 'emergency').length;

    const doctorName = user?.full_name ? user.full_name.split(' ')[0] : 'Farhan';

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Dr. {doctorName}'s Dashboard</h2>
                <Badge variant="routine">Status: Available</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="flex items-center p-6 border-l-4 border-l-blue-600">
                    <div className="p-4 rounded-full bg-blue-50 mr-4"><Users className="h-8 w-8 text-blue-600" /></div>
                    <div><p className="text-sm font-medium text-gray-500">Waiting Patients</p><h3 className="text-3xl font-bold">{stats.waitingCount}</h3></div>
                </Card>
                <Card className="flex items-center p-6 border-l-4 border-l-red-500">
                    <div className="p-4 rounded-full bg-red-50 mr-4"><AlertTriangle className="h-8 w-8 text-red-500" /></div>
                    <div><p className="text-sm font-medium text-gray-500">Urgent/Priority Cases</p><h3 className="text-3xl font-bold">{urgentCount}</h3></div>
                </Card>
                <Card className="flex items-center p-6 border-l-4 border-l-green-500">
                    <div className="p-4 rounded-full bg-green-50 mr-4"><Activity className="h-8 w-8 text-green-500" /></div>
                    <div><p className="text-sm font-medium text-gray-500">Completed Today</p><h3 className="text-3xl font-bold">{stats.completedToday}</h3></div>
                </Card>
            </div>

            <Card className="p-0 overflow-x-auto">
                <div className="p-4 border-b bg-gray-50 flex justify-between items-center min-w-max">
                    <h3 className="text-lg font-semibold text-gray-800">My Patient Queue</h3>
                </div>
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-white">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Wait Time</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Patient Details</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Priority</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Chief Complaint</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">Loading your queue...</td>
                            </tr>
                        ) : queue.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">Your queue is currently empty.</td>
                            </tr>
                        ) : (
                            queue.map((p) => (
                                <tr key={p.id} className={p.priority?.includes('urgent') || p.priority?.includes('emergency') ? 'bg-red-50/30 hover:bg-red-50' : 'hover:bg-gray-50'}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <div className="flex items-center">
                                            <Clock className="h-4 w-4 mr-2 text-gray-400" /> {Math.round(p.wait_minutes || 0)}m
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="font-medium text-gray-900">{p.patient_name}</div>
                                        <div className="text-xs text-gray-500">{p.patient_mrn}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <Badge variant={(p.priority || 'routine').split('_')[0] as any}>{(p.priority || 'P4_ROUTINE').toUpperCase()}</Badge>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-700 max-w-xs truncate">{p.chief_complaint || 'No complaint recorded'}</td>
                                    <td className="px-6 py-4 text-right">
                                        <Button onClick={async () => {
                                            if (!user) return;
                                            try {
                                                await fetchApi(`/visits/${p.visit_id || p.id}/status`, {
                                                    method: 'PATCH',
                                                    body: JSON.stringify({
                                                        status: 'under_consultation',
                                                        doctor_id: user.id
                                                    })
                                                });
                                            } catch (err) {
                                                console.error("Failed to assign doctor", err);
                                            }
                                            router.push(`/doctor/consult/${p.visit_id || p.id}`);
                                        }}>Start Consult</Button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </Card>
        </div>
    );
}
