'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function PatientRegistration() {
    const router = useRouter();
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [doctors, setDoctors] = useState<any[]>([]);
    const [assignedDoctorId, setAssignedDoctorId] = useState('');

    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        cnic: '',
        date_of_birth: '',
        gender: 'male',
        phone: '',
    });

    useEffect(() => {
        const loadDoctors = async () => {
            try {
                const res = await fetchApi<any[]>('/auth/doctors');
                setDoctors(res);
                if (res.length > 0) setAssignedDoctorId(res[0].id);
            } catch (err) {
                console.error("Failed to load doctors", err);
            }
        };
        loadDoctors();
    }, []);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            // Strip empty values to avoid failing optional regex validations (like CNIC)
            const submitData = Object.fromEntries(
                Object.entries(formData).filter(([_, v]) => v !== '')
            );

            const patient = await fetchApi<any>('/patients', {
                method: 'POST',
                body: JSON.stringify(submitData)
            });

            // If a doctor is selected, automatically add to queue
            if (assignedDoctorId) {
                const today = new Date().toISOString().slice(0, 10);
                const now = new Date();
                const startTime = now.toTimeString().slice(0, 5);
                const endTime = new Date(now.getTime() + 15 * 60000).toTimeString().slice(0, 5);

                await fetchApi('/appointments', {
                    method: 'POST',
                    body: JSON.stringify({
                        patient_id: patient.id,
                        doctor_id: assignedDoctorId,
                        appointment_date: today,
                        time_slot_start: startTime,
                        time_slot_end: endTime,
                        type: 'walk_in',
                        notes: 'Automatically added during registration'
                    })
                });
            }

            router.push('/reception/queue?added=true');
        } catch (err: any) {
            setError(err.message || 'Failed to register patient');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Register New Patient</h2>
            </div>

            <Card>
                <form onSubmit={handleSave} className="space-y-6">
                    {error && (
                        <div className="bg-red-50 text-red-700 p-3 rounded-md text-sm border border-red-200">
                            {error}
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                            <Input name="first_name" required placeholder="e.g. Ali" value={formData.first_name} onChange={handleChange} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                            <Input name="last_name" required placeholder="e.g. Khan" value={formData.last_name} onChange={handleChange} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">CNIC (Optional)</label>
                            <Input name="cnic" placeholder="00000-0000000-0" value={formData.cnic} onChange={handleChange} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                            <Input type="date" name="date_of_birth" required value={formData.date_of_birth} onChange={handleChange} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                            <select
                                name="gender"
                                value={formData.gender}
                                onChange={handleChange}
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm px-3 py-2 border"
                            >
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Contact</label>
                            <Input type="tel" name="phone" placeholder="0300-0000000" required value={formData.phone} onChange={handleChange} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Assign to Doctor</label>
                            <select
                                name="assignedDoctorId"
                                value={assignedDoctorId}
                                onChange={(e) => setAssignedDoctorId(e.target.value)}
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm px-3 py-2 border"
                                required
                            >
                                <option value="">Select a doctor...</option>
                                {doctors.map(doc => (
                                    <option key={doc.id} value={doc.id}>
                                        {doc.full_name} ({doc.specialization || 'GP'})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="pt-4 border-t flex justify-end space-x-3">
                        <Button type="button" variant="outline" onClick={() => router.back()} disabled={loading}>Cancel</Button>
                        <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save & Add to Queue'}</Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
