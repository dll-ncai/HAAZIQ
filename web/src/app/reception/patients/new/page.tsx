'use client';
import { useState } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function PatientRegistration() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        cnic: '',
        date_of_birth: '',
        gender: 'male',
        phone: '',
    });

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            // Strip empty values to avoid failing optional regex validations (like CNIC)
            const submitData = Object.fromEntries(
                Object.entries(formData).filter(([_, v]) => v !== '')
            );

            await fetchApi('/patients', {
                method: 'POST',
                body: JSON.stringify(submitData)
            });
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
