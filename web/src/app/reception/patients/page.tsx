'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Search, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function PatientDirectory() {
    const router = useRouter();
    const { user } = useAuth();
    const [searchTerm, setSearchTerm] = useState('');
    const [patients, setPatients] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [doctors, setDoctors] = useState<{ id: string; full_name: string }[]>([]);
    const [doctorId, setDoctorId] = useState('');

    const loadPatients = async (query?: string) => {
        setLoading(true);
        try {
            const endpoint = query ? `/patients?q=${encodeURIComponent(query)}` : '/patients';
            const res = await fetchApi<any>(endpoint);
            setPatients(res.data || []);
        } catch (error) {
            console.error("Failed to fetch patients", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPatients();
    }, []);

    useEffect(() => {
        fetchApi<{ id: string; full_name: string; facility_id?: string }[]>('/auth/doctors')
            .then((list) => {
                const filtered = user?.facility_id
                    ? list.filter((d) => !d.facility_id || d.facility_id === user.facility_id)
                    : list;
                setDoctors(filtered);
                if (filtered.length === 1) setDoctorId(filtered[0].id);
            })
            .catch(console.error);
    }, [user?.facility_id]);

    const handleSearch = () => {
        loadPatients(searchTerm);
    };

    const handleDelete = async (id: string, name: string) => {
        if (!confirm(`Are you sure you want to delete patient ${name}?`)) return;
        try {
            await fetchApi(`/patients/${id}`, { method: 'DELETE' });
            loadPatients(searchTerm);
        } catch (error) {
            console.error("Failed to delete patient", error);
            alert("Failed to delete patient");
        }
    };

    const handleAddVisit = async (patientId: string) => {
        if (!doctorId) {
            alert('Please select a doctor first');
            return;
        }
        setLoading(true);
        try {
            const today = new Date().toISOString().slice(0, 10);
            const now = new Date();
            const startTime = now.toTimeString().slice(0, 5);
            const endTime = new Date(now.getTime() + 15 * 60000).toTimeString().slice(0, 5);

            const appointment = await fetchApi<any>('/appointments', {
                method: 'POST',
                body: JSON.stringify({
                    patient_id: patientId,
                    doctor_id: doctorId,
                    appointment_date: today,
                    time_slot_start: startTime,
                    time_slot_end: endTime,
                    type: 'walk_in',
                    notes: 'Walk-in visit started from Patient Directory'
                })
            });

            const visit = await fetchApi<any>('/visits', {
                method: 'POST',
                body: JSON.stringify({
                    patient_id: patientId,
                    appointment_id: appointment.id
                })
            });

            router.push(`/reception/queue?added=true`);
        } catch (error) {
            console.error("Failed to start visit", error);
            alert("Failed to start visit");
            setLoading(false);
        }
    };

    const handleViewPatient = async (id: string) => {
        setLoadingDetails(true);
        try {
            const res = await fetchApi<any>(`/patients/${id}`);
            setSelectedPatient(res);
        } catch (error) {
            console.error("Failed to fetch patient details", error);
            alert("Failed to load patient details.");
        } finally {
            setLoadingDetails(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Patient Directory</h2>
                <Button onClick={() => router.push('/reception/patients/new')}>Register New Patient</Button>
            </div>

            <Card className="p-4 space-y-4">
                <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Assign Doctor (for walk-ins)</label>
                    <select
                        value={doctorId}
                        onChange={(e) => setDoctorId(e.target.value)}
                        className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm px-3 py-2 border min-w-[200px]"
                    >
                        <option value="">Select a doctor...</option>
                        {doctors.map((d) => (
                            <option key={d.id} value={d.id}>{d.full_name}</option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <Input
                            className="pl-10"
                            placeholder="Search by name or MRN..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        />
                    </div>
                    <Button variant="secondary" onClick={handleSearch}>Search</Button>
                </div>
            </Card>

            <Card className="overflow-x-auto p-0">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">MRN</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Age/Gender</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Visit</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500">Loading patients...</td>
                            </tr>
                        ) : patients.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500">No patients found matching your search.</td>
                            </tr>
                        ) : (
                            patients.map((p, i) => (
                                <tr key={p.id || i} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-600">{p.mrn}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">{p.first_name} {p.last_name}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {p.age_years ?? 'N/A'}y {p.gender ? (p.gender === 'male' || p.gender === 'female' ? p.gender[0].toUpperCase() : 'O') : '?'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{p.phone}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{p.lastVisit || '-'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <div className="flex justify-end gap-2">
                                            <Button variant="outline" size="sm" onClick={() => handleViewPatient(p.id)} disabled={loadingDetails}>
                                                {loadingDetails ? '...' : 'View'}
                                            </Button>
                                            <Button variant="primary" size="sm" onClick={() => handleAddVisit(p.id)} disabled={loading}>Add Visit</Button>
                                            <Button variant="outline" size="sm" onClick={() => handleDelete(p.id, `${p.first_name} ${p.last_name}`)} className="text-red-500 border-red-200 hover:bg-red-50 px-2" disabled={loading}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </Card>

            {/* Patient Details Modal */}
            {selectedPatient && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-start mb-4 border-b pb-4">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">{selectedPatient.first_name} {selectedPatient.last_name}</h3>
                                <p className="text-sm text-gray-500">MRN: {selectedPatient.mrn} • CNIC: {selectedPatient.cnic || 'N/A'}</p>
                            </div>
                            <button onClick={() => setSelectedPatient(null)} className="text-gray-400 hover:text-gray-600 text-2xl font-bold leading-none">&times;</button>
                        </div>

                        <div className="grid grid-cols-2 gap-4 mb-6">
                            <div>
                                <p className="text-xs text-gray-500 uppercase">Age / Gender</p>
                                <p className="font-medium text-gray-900">{selectedPatient.age_years ?? 'N/A'}y, {selectedPatient.gender}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 uppercase">Blood Group</p>
                                <p className="font-medium text-gray-900">{selectedPatient.blood_group || 'Unknown'}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 uppercase">Contact</p>
                                <p className="font-medium text-gray-900">{selectedPatient.phone}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 uppercase">City</p>
                                <p className="font-medium text-gray-900">{selectedPatient.city || 'N/A'}</p>
                            </div>
                            <div className="col-span-2">
                                <p className="text-xs text-gray-500 uppercase">Emergency Contact</p>
                                <p className="font-medium text-gray-900">{selectedPatient.emergency_contact_name || 'N/A'} ({selectedPatient.emergency_contact_phone || 'N/A'})</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <h4 className="font-semibold text-gray-800 border-b pb-1 mb-2">Chronic Conditions</h4>
                                {selectedPatient.chronic_conditions && selectedPatient.chronic_conditions.length > 0 ? (
                                    <ul className="list-disc list-inside text-sm text-gray-600">
                                        {selectedPatient.chronic_conditions.map((c: any) => (
                                            <li key={c.id}>{c.condition_name} ({c.status})</li>
                                        ))}
                                    </ul>
                                ) : <p className="text-sm text-gray-500">No known chronic conditions.</p>}
                            </div>

                            <div>
                                <h4 className="font-semibold text-gray-800 border-b pb-1 mb-2">Recent Visits</h4>
                                {selectedPatient.recent_visits && selectedPatient.recent_visits.length > 0 ? (
                                    <ul className="text-sm text-gray-600 space-y-2">
                                        {selectedPatient.recent_visits.map((v: any) => (
                                            <li key={v.id} className="flex justify-between bg-gray-50 p-2 rounded">
                                                <span>{new Date(v.visit_date).toLocaleDateString()}</span>
                                                <span className="font-medium">{v.diagnosis || v.status}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : <p className="text-sm text-gray-500">No recent visits recorded.</p>}
                            </div>
                        </div>

                        <div className="mt-6 pt-4 border-t flex justify-end">
                            <Button variant="secondary" onClick={() => setSelectedPatient(null)}>Close</Button>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
}
