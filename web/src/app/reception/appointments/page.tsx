'use client';
import { useState } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { Calendar as CalIcon, Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function Appointments() {
    const router = useRouter();
    const [appointments, setAppointments] = useState([
        { id: '1', patient: 'Ahmad Ali', mrn: 'BHU-ISB-001024', time: '09:00 AM', type: 'scheduled', status: 'arrived' },
        { id: '2', patient: 'Sara Khan', mrn: 'BHU-ISB-001025', time: '09:30 AM', type: 'follow_up', status: 'pending' },
        { id: '3', patient: 'Zainab Bibi', mrn: 'BHU-ISB-001026', time: '10:00 AM', type: 'scheduled', status: 'pending' },
    ]);

    const handleMarkArrived = (id: string) => {
        setAppointments(appointments.map(a => a.id === id ? { ...a, status: 'arrived' } : a));
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Appointments</h2>
                <Button onClick={() => router.push('/reception/patients/new')}>Book Walk-in / Appointment</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-1 border rounded-lg p-4 bg-white h-fit">
                    <CalIcon className="h-6 w-6 text-gray-400 mb-2" />
                    <h3 className="font-medium text-gray-900 mb-4">Today</h3>
                    <div className="space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-gray-500">Scheduled:</span> <span className="font-medium">18</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">Walk-ins:</span> <span className="font-medium">42</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">No-shows:</span> <span className="font-medium">2</span></div>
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
                            {appointments.map((a) => (
                                <tr key={a.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                                        <div className="flex items-center"><Clock className="h-4 w-4 mr-2 text-gray-400" />{a.time}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-gray-900">{a.patient}</div>
                                        <div className="text-xs text-gray-500">{a.mrn}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{a.type.replace('_', ' ')}</td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <Badge variant={a.status === 'arrived' ? 'routine' : 'default'}>{a.status}</Badge>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                                        {a.status === 'pending' && <Button variant="outline" size="sm" onClick={() => handleMarkArrived(a.id)}>Mark Arrived</Button>}
                                        {a.status === 'arrived' && <span className="text-green-600 font-medium text-sm">Checked In</span>}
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
