'use client';
import { Card, Badge, Button } from '@/components/ui';
import { Users, Calendar, Activity, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function ReceptionDashboard() {
    const recentRegistrations = [
        { id: 1, name: 'Ali Khan', mrn: 'BHU-ISB-1001', age: '45M', type: 'Walk-in' },
        { id: 2, name: 'Omar Saeed', mrn: 'BHU-ISB-1003', age: '34M', type: 'Walk-in' },
        { id: 3, name: 'Ayesha Tariq', mrn: 'BHU-ISB-1004', age: '28F', type: 'Walk-in' }
    ];

    const upcomingAppointments = [
        { id: 1, name: 'Fatima Bibi', time: '10:30 AM', reason: 'Follow-up' },
        { id: 2, name: 'Bilal Ahmed', time: '11:15 AM', reason: 'Consult' },
        { id: 3, name: 'Sara Bibi', time: '11:45 AM', reason: 'Routine' }
    ];

    const stats = [
        { label: 'Walk-ins Today', value: recentRegistrations.length.toString(), icon: Users, color: 'text-blue-600' },
        { label: 'Pending Triage', value: '12', icon: Activity, color: 'text-orange-600' },
        { label: 'Scheduled Appointments', value: upcomingAppointments.length.toString(), icon: Calendar, color: 'text-indigo-600' },
    ];

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Reception Dashboard</h2>
                <div className="space-x-3">
                    <Link href="/reception/patients/new">
                        <Button>Register New Patient</Button>
                    </Link>
                    <Link href="/reception/appointments">
                        <Button variant="secondary">Book Appointment</Button>
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {stats.map((stat, i) => (
                    <Card key={i} className="flex items-center p-6">
                        <div className={`p-4 rounded-full bg-gray-50 mr-4`}>
                            <stat.icon className={`h-8 w-8 ${stat.color}`} />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                            <h3 className="text-3xl font-bold text-gray-900">{stat.value}</h3>
                        </div>
                    </Card>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold border-b pb-2">Recent Registrations</h3>
                        <Link href="/reception/patients" className="text-sm text-blue-600 hover:underline flex items-center">
                            View All <ArrowRight className="h-4 w-4 ml-1" />
                        </Link>
                    </div>
                    <div className="space-y-4">
                        {recentRegistrations.map((p) => (
                            <div key={p.id} className="flex justify-between items-center p-3 hover:bg-gray-50 rounded-lg">
                                <div>
                                    <p className="font-medium text-gray-900">{p.name}</p>
                                    <p className="text-xs text-gray-500">MRN: {p.mrn} • {p.age}</p>
                                </div>
                                <Badge variant="default">{p.type}</Badge>
                            </div>
                        ))}
                    </div>
                </Card>

                <Card>
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold border-b pb-2">Upcoming Appointments</h3>
                        <Link href="/reception/appointments" className="text-sm text-blue-600 hover:underline flex items-center">
                            View All <ArrowRight className="h-4 w-4 ml-1" />
                        </Link>
                    </div>
                    <div className="space-y-4">
                        {upcomingAppointments.map((a) => (
                            <div key={a.id} className="flex justify-between items-center p-3 hover:bg-gray-50 rounded-lg">
                                <div>
                                    <p className="font-medium text-gray-900">{a.name}</p>
                                    <p className="text-xs text-gray-500">{a.time} • {a.reason}</p>
                                </div>
                                <Badge variant="routine">Confirmed</Badge>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>
        </div>
    );
}
