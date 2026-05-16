'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Clock, AlertTriangle, Loader2 } from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function WalkInQueue() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const added = searchParams?.get('added');
    const [queue, setQueue] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());

    const loadQueue = async () => {
        try {
            const today = new Date().toLocaleDateString('en-CA');
            const res = await fetchApi<any>(`/appointments/queue/all?date=${today}`);
            setQueue(res.queue || []);
        } catch (err) {
            console.error("Failed to load queue", err);
            setQueue([]);
        } finally {
            setLoading(false);
        }
    };

    const handleMarkArrived = async (appointmentId: string, patientId: string) => {
        setProcessingIds(prev => new Set(prev).add(appointmentId));
        try {
            await fetchApi(`/appointments/${appointmentId}`, {
                method: 'PUT',
                body: JSON.stringify({ status: 'checked_in' })
            });
            await fetchApi('/visits', {
                method: 'POST',
                body: JSON.stringify({ patient_id: patientId, appointment_id: appointmentId })
            });
            await loadQueue();
        } catch (err) {
            console.error("Failed to mark patient arrived", err);
            alert("Failed to mark patient as arrived. Please check connection.");
        } finally {
            setProcessingIds(prev => {
                const next = new Set(prev);
                next.delete(appointmentId);
                return next;
            });
        }
    };

    const handleSendToDoctor = async (appointmentId: string) => {
        setProcessingIds(prev => new Set(prev).add(appointmentId));
        try {
            await fetchApi(`/clinical/appointments/${appointmentId}/send-to-doctor`, {
                method: 'PATCH',
            });
            await loadQueue();
        } catch (err) {
            console.error("Failed to send appointment to doctor", err);
            alert("Failed to send patient to doctor. Please check connection.");
        } finally {
            setProcessingIds(prev => {
                const next = new Set(prev);
                next.delete(appointmentId);
                return next;
            });
        }
    };

    useEffect(() => {
        loadQueue();
        const interval = setInterval(loadQueue, 15000); // Poll every 15s instead of ws for simple demo
        return () => clearInterval(interval);
    }, []);

    const formatWaitTime = (minutes: any) => {
        const mins = parseInt(minutes);
        if (isNaN(mins) || mins < 0) return '0m';
        if (mins < 60) return `${mins}m`;
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return `${hrs}h ${rem}m`;
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Patient Queue Management</h2>
                <div className="flex gap-2 text-sm font-medium">
                    <Badge variant="routine">Low Load</Badge>
                </div>
            </div>

            {added && (
                <div className="p-4 bg-green-50 border border-green-200 text-green-800 rounded-md">
                    Patient successfully registered and added to the queue.
                </div>
            )}

            <Card className="p-0 overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Wait Time</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Patient</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Current Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">Loading live queue...</td>
                            </tr>
                        ) : queue.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">The queue is currently empty.</td>
                            </tr>
                        ) : (
                            queue.map((q) => (
                                <tr key={q.id || q.patient_mrn} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        <div className="flex items-center">
                                            <Clock className={`h-4 w-4 mr-2 ${(parseInt(q.wait_minutes || q.waitTime || '0') > 30) ? 'text-red-500' : 'text-gray-400'}`} />
                                            {formatWaitTime(q.wait_minutes || q.waitTime)}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-gray-900">{q.patient_name || q.patient}</div>
                                        <div className="text-xs text-gray-500">{q.patient_mrn || q.mrn}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {(q.status || 'waiting').replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                                        <div className="flex justify-end gap-2">
                                            {/* Show Intake if registered or explicitly allowed (e.g. emergency) */}
                                            {(q.status === 'registered' || q.emergency_override) && (
                                                <Button variant="outline" size="sm" onClick={() => router.push(`/clinical/intake/${q.visit_id}`)}>Intake</Button>
                                            )}

                                            {/* Show Vitals if intake done, registered, or emergency */}
                                            {(q.status === 'intake_in_progress' || q.status === 'registered' || q.emergency_override) && (
                                                <Button variant={q.status === 'intake_in_progress' && !q.emergency_override ? "primary" : "outline"} size="sm" onClick={() => router.push(`/clinical/vitals/${q.visit_id}`)}>Vitals</Button>
                                            )}

                                            {q.status === 'scheduled' && (
                                                <Button variant="outline" size="sm" onClick={() => handleMarkArrived(q.id, q.patient_id)} disabled={processingIds.has(q.id)}>
                                                    {processingIds.has(q.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Mark Arrived'}
                                                </Button>
                                            )}
                                            {q.status !== 'scheduled' && q.status !== 'waiting_for_doctor' && (
                                                <Button 
                                                    variant={q.emergency_override || q.status === 'in_consultation' ? "primary" : "outline"} 
                                                    size="sm" 
                                                    onClick={() => handleSendToDoctor(q.id)}
                                                    disabled={processingIds.has(q.id)}
                                                >
                                                    {processingIds.has(q.id) ? (
                                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                    ) : null}
                                                    {q.status === 'in_consultation' ? 'Resume Consult' : 'Send to Doctor'}
                                                </Button>
                                            )}
                                        </div>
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
