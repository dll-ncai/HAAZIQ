'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button, Input } from '@/components/ui';
import { Clock, Activity, Users, AlertTriangle, MoreVertical, RefreshCw, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function DoctorDashboard() {
    const router = useRouter();
    const { user } = useAuth();
    const [queue, setQueue] = useState<any[]>([]);
    const [stats, setStats] = useState({ waitingCount: 0, completedToday: 0 });
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [overriding, setOverriding] = useState<string | null>(null);
    const [overrideReason, setOverrideReason] = useState('');
    const [newPriority, setNewPriority] = useState('P4_routine');

    const loadQueue = async () => {
        if (!user) return;
        try {
            const today = new Date().toLocaleDateString('en-CA');
            const doctorId = user.id;

            const [queueRes, statsRes] = await Promise.all([
                fetchApi<{ queue: any[] }>(`/appointments/queue/${doctorId}?date=${today}`),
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
    }, [user]);

    const handleOverridePriority = async (p: any) => {
        if (!overrideReason) return;
        try {
            await fetchApi(`/appointments/${p.id}/priority`, {
                method: 'PATCH',
                body: JSON.stringify({
                    visitId: p.visit_id,
                    newPriority,
                    reason: overrideReason,
                    userId: user?.id
                })
            });
            setOverriding(null);
            setOverrideReason('');
            loadQueue();
        } catch (err) {
            console.error("Failed to override priority", err);
            alert("Failed to update priority.");
        }
    };

    const filteredQueue = queue.filter(p => {
        const matchesFilter =
            filter === 'all' ||
            (filter === 'emergency' && p.priority === 'P1_emergency') ||
            (filter === 'urgent' && p.priority === 'P2_urgent') ||
            (filter === 'priority' && p.priority === 'P3_semi_urgent') ||
            (filter === 'routine' && p.priority === 'P4_routine');

        const name = p.patient_name || '';
        const mrn = p.patient_mrn || '';
        const matchesSearch =
            name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            mrn.toLowerCase().includes(searchQuery.toLowerCase());

        return matchesFilter && matchesSearch;
    });

    const urgentCount = queue.filter(q => q.priority === 'P1_emergency' || q.priority === 'P2_urgent').length;
    const doctorName = user?.full_name
        ? user.full_name.replace(/^Dr\.?\s*/i, '').trim() || user.full_name
        : 'Doctor';

    const getPriorityLabel = (p: string) => {
        switch (p) {
            case 'P1_emergency': return 'EMERGENCY';
            case 'P2_urgent': return 'URGENT';
            case 'P3_semi_urgent': return 'PRIORITY';
            case 'P4_routine': return 'ROUTINE';
            default: return (p || 'ROUTINE').replace(/P\d_/, '').toUpperCase();
        }
    };

    const getPriorityVariant = (p: string) => {
        switch (p) {
            case 'P1_emergency': return 'emergency';
            case 'P2_urgent': return 'urgent';
            case 'P3_semi_urgent': return 'priority';
            default: return 'routine';
        }
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Dr. {doctorName}&apos;s Dashboard</h2>
                    <p className="text-gray-500 mt-1">Manage your consultations and patient queue.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={loadQueue} className="bg-white shadow-sm ring-1 ring-gray-200">
                        <RefreshCw className="h-4 w-4 mr-2" /> Refresh
                    </Button>
                    <Badge variant="routine" className="shadow-sm">Status: Available</Badge>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="flex items-center p-6 bg-gradient-to-br from-blue-50 to-white border-l-4 border-l-blue-600 shadow-sm">
                    <div className="p-4 rounded-xl bg-blue-100/50 mr-4 shadow-inner"><Users className="h-8 w-8 text-blue-600" /></div>
                    <div><p className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Waiting Patients</p><h3 className="text-3xl font-bold text-gray-900">{stats.waitingCount}</h3></div>
                </Card>
                <Card className="flex items-center p-6 bg-gradient-to-br from-red-50 to-white border-l-4 border-l-red-500 shadow-sm">
                    <div className="p-4 rounded-xl bg-red-100/50 mr-4 shadow-inner"><AlertTriangle className="h-8 w-8 text-red-500" /></div>
                    <div><p className="text-xs font-semibold text-red-600 uppercase tracking-wider">Urgent/Priority Cases</p><h3 className="text-3xl font-bold text-gray-900">{urgentCount}</h3></div>
                </Card>
                <Card className="flex items-center p-6 bg-gradient-to-br from-green-50 to-white border-l-4 border-l-green-500 shadow-sm">
                    <div className="p-4 rounded-xl bg-green-100/50 mr-4 shadow-inner"><Activity className="h-8 w-8 text-green-500" /></div>
                    <div><p className="text-xs font-semibold text-green-600 uppercase tracking-wider">Completed Today</p><h3 className="text-3xl font-bold text-gray-900">{stats.completedToday}</h3></div>
                </Card>
            </div>

            <Card className="p-0 overflow-hidden shadow-md ring-1 ring-black ring-opacity-5">
                <div className="p-5 border-b bg-gray-50/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <h3 className="text-xl font-bold text-gray-800">My Patient Queue</h3>
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                        <div className="relative flex-grow md:flex-grow-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <Input
                                placeholder="Search name or MRN..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full md:w-64 pl-9 pr-4 bg-white shadow-sm ring-1 ring-gray-200"
                            />
                        </div>
                        <div className="flex items-center bg-white border border-gray-200 rounded-lg p-1 shadow-sm">
                            {['all', 'emergency', 'urgent', 'priority', 'routine'].map((f) => (
                                <button
                                    key={f}
                                    onClick={() => setFilter(f)}
                                    className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all capitalize ${filter === f ? "bg-blue-600 text-white shadow-md" : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                                        }`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50/30">
                            <tr>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-tight">Wait Time</th>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-tight">Patient Details</th>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-tight">Priority</th>
                                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-tight">Chief Complaint</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase tracking-tight">Action</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500 italic">Loading your queue...</td>
                                </tr>
                            ) : filteredQueue.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500 font-medium bg-gray-50/20">No patients found matching your criteria.</td>
                                </tr>
                            ) : (
                                filteredQueue.map((p) => (
                                    <tr
                                        key={p.id}
                                        className={`transition-colors duration-200 ${p.priority === 'P1_emergency' ? 'bg-red-50/40 hover:bg-red-50' :
                                                p.priority === 'P2_urgent' ? 'bg-orange-50/30 hover:bg-orange-50/50' :
                                                    'hover:bg-gray-50'
                                            }`}
                                    >
                                        <td className="px-6 py-5 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <Clock className={`h-4 w-4 mr-2 ${Math.round(p.wait_minutes || 0) > 30 ? "text-red-500 animate-pulse" : "text-gray-400"}`} />
                                                <span className={`text-sm font-semibold ${Math.round(p.wait_minutes || 0) > 30 ? "text-red-600" : "text-gray-700"}`}>
                                                    {Math.round(p.wait_minutes || 0)}m
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 whitespace-nowrap">
                                            <div className="font-bold text-gray-900">{p.patient_name}</div>
                                            <div className="text-xs font-medium text-gray-500 tracking-wide">{p.patient_mrn}</div>
                                        </td>
                                        <td className="px-6 py-5 whitespace-nowrap">
                                            <div className="flex items-center gap-3">
                                                <Badge variant={getPriorityVariant(p.priority)} className="px-3 py-1 font-bold tracking-wider rounded-md">
                                                    {getPriorityLabel(p.priority)}
                                                </Badge>
                                                <button
                                                    onClick={() => {
                                                        setOverriding(p.id);
                                                        setNewPriority(p.priority || 'P4_routine');
                                                    }}
                                                    className="p-1.5 rounded-full text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm"
                                                    title="Override Priority"
                                                >
                                                    <MoreVertical className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 text-sm font-medium text-gray-600 max-w-xs">
                                            <div className="truncate" title={p.chief_complaint}>{p.chief_complaint || <span className="text-gray-400 italic font-normal">No complaint recorded</span>}</div>
                                        </td>
                                        <td className="px-6 py-5 text-right whitespace-nowrap">
                                            <Button
                                                disabled={!p.visit_id}
                                                size="sm"
                                                className={`font-bold rounded-lg shadow-sm ${p.visit_id ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                                                onClick={async () => {
                                                    if (!user || !p.visit_id) return;
                                                    try {
                                                        await fetchApi(`/visits/${p.visit_id}/status`, {
                                                            method: 'PATCH',
                                                            body: JSON.stringify({
                                                                status: 'under_consultation',
                                                                doctor_id: user.id
                                                            })
                                                        });
                                                        router.push(`/doctor/consult/${p.visit_id}`);
                                                    } catch (err) {
                                                        console.error("Failed to assign doctor or start consult", err);
                                                        alert("Failed to start consultation.");
                                                    }
                                                }}
                                            >
                                                {p.visit_id ? 'Start Consult' : 'Pending Triage'}
                                            </Button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Simple Inline Priority Override Modal/Overlay */}
            {overriding && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <Card className="w-full max-w-md shadow-2xl border-none ring-1 ring-black ring-opacity-10 overflow-hidden transform transition-all">
                        <div className="p-6 bg-gradient-to-r from-gray-50 to-white border-b flex justify-between items-center">
                            <h4 className="text-xl font-extrabold text-gray-900 tracking-tight">Override clinical priority</h4>
                            <button onClick={() => setOverriding(null)} className="text-gray-400 hover:text-gray-600 transition-colors p-1">
                                <Activity className="h-6 w-6 rotate-45 transform" aria-label="Close" />
                            </button>
                        </div>
                        <div className="p-6 space-y-5">
                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest">Select new priority</label>
                                <select
                                    className="w-full rounded-xl border-gray-200 border-2 p-3 font-semibold text-gray-700 bg-gray-50 focus:border-blue-500 focus:ring-0 transition-all outline-none"
                                    value={newPriority}
                                    onChange={(e) => setNewPriority(e.target.value)}
                                >
                                    <option value="P1_emergency">🔴 P1 EMERGENCY (Immediate)</option>
                                    <option value="P2_urgent">🟠 P2 URGENT (Within 15-30m)</option>
                                    <option value="P3_semi_urgent">🟡 P3 PRIORITY (Within 1h)</option>
                                    <option value="P4_routine">🟢 P4 ROUTINE (Wait allowed)</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest">Reason for manual override</label>
                                <textarea
                                    className="w-full rounded-xl border-gray-200 border-2 p-4 min-h-[100px] text-sm font-medium focus:border-blue-500 focus:ring-0 transition-all outline-none bg-gray-50"
                                    placeholder="Briefly state clinical or operational justification..."
                                    value={overrideReason}
                                    onChange={(e) => setOverrideReason(e.target.value)}
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-4">
                                <Button variant="outline" onClick={() => setOverriding(null)} className="px-6 py-2.5 rounded-xl font-bold border-2">Cancel</Button>
                                <Button
                                    disabled={!overrideReason}
                                    className="px-6 py-2.5 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-lg disabled:opacity-50 disabled:shadow-none transition-all transform hover:-translate-y-0.5"
                                    onClick={() => handleOverridePriority(queue.find(p => p.id === overriding))}
                                >
                                    Update Priority
                                </Button>
                            </div>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
}
