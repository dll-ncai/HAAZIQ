'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, Button } from '@/components/ui';
import { FileText, Loader2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function CompletedConsultations() {
    const { user } = useAuth();
    const [consultations, setConsultations] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        fetchApi<{ consultations: any[] }>(`/appointments/completed/${user.id}`)
            .then((res) => setConsultations(res.consultations || []))
            .catch((err) => console.error('Failed to load completed consultations', err))
            .finally(() => setLoading(false));
    }, [user]);

    return (
        <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <h2 className="text-2xl font-bold text-gray-900">Completed Consultations</h2>

            <Card className="p-0 overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Completed</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Patient</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Chief Complaint</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Diagnosis</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">View</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
                                    Loading...
                                </td>
                            </tr>
                        ) : consultations.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">No completed consultations yet.</td>
                            </tr>
                        ) : consultations.map((c) => (
                            <tr key={c.visit_id} className="hover:bg-gray-50">
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                    {c.completed_at
                                        ? new Date(c.completed_at).toLocaleString()
                                        : new Date(c.visit_date).toLocaleDateString()}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm font-medium text-gray-900">{c.patient_name}</div>
                                    <div className="text-xs text-gray-500">{c.patient_mrn}</div>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">{c.chief_complaint || '—'}</td>
                                <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">{c.diagnosis || '—'}</td>
                                <td className="px-6 py-4 text-right">
                                    <Link href={`/doctor/soap/${c.visit_id}`}>
                                        <Button variant="outline" size="sm">
                                            <FileText className="h-3 w-3 mr-1" /> View Note
                                        </Button>
                                    </Link>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    );
}
