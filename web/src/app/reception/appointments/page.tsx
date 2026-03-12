'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Calendar as CalIcon, Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function Appointments() {
    const router = useRouter();
    const [appointments, setAppointments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const loadAppointments = async () => {
        setLoading(true);
        try {
            const res = await fetchApi<any>('/appointments/schedule/all');
            setAppointments(res.slots || []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadAppointments(); }, []);

    const handleMarkArrived = async (appointmentId: string, patientId: string) => {
        try {
            await fetchApi(`/appointments/${appointmentId}`, {
                method: 'PUT',
                body: JSON.stringify({ status: 'checked_in' })
            });

            // Create visit when they arrive
            const visit = await fetchApi<any>('/visits', {
                method: 'POST',
                body: JSON.stringify({
                    patient_id: patientId,
                    appointment_id: appointmentId
                })
            });

            // Route them to screening which then puts them perfectly in the queue
            router.push(`/reception/emergency-screening/${visit.id}`);
        } catch (err) {
            console.error("Failed to arrive", err);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Appointments</h2>
                <Button onClick={() => router.push('/reception/patients')}>Book for Existing Patient</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-1 border rounded-lg p-4 bg-white h-fit">
                    <CalIcon className="h-6 w-6 text-gray-400 mb-2" />
                    <h3 className="font-medium text-gray-900 mb-4">Today</h3>
                    <div className="space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-gray-500">Scheduled:</span> <span className="font-medium">{appointments.filter(a => a.type === 'scheduled' || a.type === 'follow_up').length}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">Walk-ins:</span> <span className="font-medium">{appointments.filter(a => a.type === 'walk_in').length}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">No-shows:</span> <span className="font-medium">{appointments.filter(a => a.status === 'no_show').length}</span></div>
                    </div>
                </div>

                <Card className="md:col-span-3 p-0 overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Patient</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {loading ? (
                                <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">Loading appointments...</td></tr>
                            ) : appointments.length === 0 ? (
                                <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">No appointments scheduled for today.</td></tr>
                            ) : appointments.map((a) => (
                                <tr key={a.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                                        <div className="flex items-center"><Clock className="h-4 w-4 mr-2 text-gray-400" />{a.start} - {a.end}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-gray-900">{a.patient_name}</div>
                                        <div className="text-xs text-gray-500">{a.patient_mrn}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(a.type || '').replace('_', ' ')}</td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <Badge variant={a.status === 'checked_in' ? 'routine' : 'default'}>{a.status}</Badge>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                                        {a.status === 'scheduled' && <Button variant="outline" size="sm" onClick={() => handleMarkArrived(a.id, a.patient_id)}>Mark Arrived</Button>}
                                        {a.status === 'checked_in' && <span className="text-green-600 font-medium text-sm">Checked In</span>}
                                        {a.status !== 'scheduled' && a.status !== 'checked_in' && <span className="text-gray-500 text-sm capitalize">{a.status?.replace('_', ' ')}</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            </div>
        </div>
    );
}
