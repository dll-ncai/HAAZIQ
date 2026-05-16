'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/components/ui';
import { useRouter } from 'next/navigation';
import { Mic, X, Plus, Loader2, Sparkles } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function PatientRegistration() {
    const router = useRouter();
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [error, setError] = useState('');

    const [doctors, setDoctors] = useState<{ id: string; full_name: string }[]>([]);
    const [doctorId, setDoctorId] = useState('');

    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        cnic: '',
        age_years: '',
        gender: 'male' as 'male' | 'female' | 'other',
        phone: '',
        chronic_conditions: [] as string[],
    });

    useEffect(() => {
        fetchApi<{ id: string; full_name: string; facility_id?: string }[]>('/auth/doctors')
            .then((list) => {
                const filtered = user?.facility_id
                    ? list.filter((d) => !d.facility_id || d.facility_id === user.facility_id)
                    : list;
                setDoctors(filtered);
                if (filtered.length === 1) setDoctorId(filtered[0].id);
            })
            .catch(() => setError('Failed to load doctors'));
    }, [user?.facility_id]);

    const COMMON_CONDITIONS = [
        'Diabetes', 'Hypertension', 'Asthma', 'Ischemic Heart Disease',
        'COPD', 'Arthritis', 'CKD', 'Hepatitis B/C', 'Epilepsy'
    ];

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!doctorId) {
            setError('Please select a doctor');
            return;
        }
        if (formData.phone && !/^\d{11}$/.test(formData.phone)) {
            setError('Phone must be exactly 11 digits');
            return;
        }
        setLoading(true);
        setError('');

        try {
            const { chronic_conditions, age_years, ...rest } = formData;
            const submitData = {
                ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== '')),
                age_years: Number(age_years),
                chronic_conditions,
            };

            const patient = await fetchApi<any>('/patients', {
                method: 'POST',
                body: JSON.stringify(submitData)
            });

            // Automatically add to queue immediately after registration
            const today = new Date().toLocaleDateString('en-CA');
            const now = new Date();
            const startTime = now.toTimeString().slice(0, 5);
            const endTime = new Date(now.getTime() + 15 * 60000).toTimeString().slice(0, 5);

            await fetchApi<any>('/appointments', {
                method: 'POST',
                body: JSON.stringify({
                    patient_id: patient.id,
                    doctor_id: doctorId,
                    appointment_date: today,
                    time_slot_start: startTime,
                    time_slot_end: endTime,
                    type: 'walk_in',
                    notes: 'Automatically added during registration'
                })
            });

            router.push(`/reception/appointments`);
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

    const toggleCondition = (condition: string) => {
        setFormData(prev => {
            const current = prev.chronic_conditions;
            if (current.includes(condition)) {
                return { ...prev, chronic_conditions: current.filter(c => c !== condition) };
            } else {
                return { ...prev, chronic_conditions: [...current, condition] };
            }
        });
    };

    const handleVoiceAssistant = () => {
        setIsListening(true);
        // Simulate extraction from speech
        setTimeout(() => {
            setIsListening(false);
            setFormData(prev => ({
                ...prev,
                first_name: 'Zubair',
                last_name: 'Ahmed',
                age_years: '40',
                gender: 'male',
                chronic_conditions: ['Diabetes', 'Hypertension']
            }));
        }, 2500);
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Register New Patient</h2>
                <Button variant="outline" className="border-blue-200 text-blue-700 bg-blue-50" onClick={handleVoiceAssistant} disabled={isListening}>
                    {isListening ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Mic className="h-4 w-4 mr-2" />}
                    {isListening ? 'Listening...' : 'AI Voice Assistant'}
                </Button>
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
                            <label className="block text-sm font-medium text-gray-700 mb-1">Age</label>
                            <Input type="number" name="age_years" required min={0} max={150} placeholder="e.g. 45" value={formData.age_years} onChange={handleChange} />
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
                            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Contact (Optional)</label>
                            <Input type="tel" name="phone" placeholder="03001234567" maxLength={11} pattern="\d{11}" value={formData.phone} onChange={handleChange} />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Assign Doctor</label>
                            <select
                                value={doctorId}
                                onChange={(e) => setDoctorId(e.target.value)}
                                required
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm px-3 py-2 border"
                            >
                                <option value="">Select a doctor...</option>
                                {doctors.map((d) => (
                                    <option key={d.id} value={d.id}>{d.full_name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Chronic Conditions</label>
                            <div className="flex flex-wrap gap-2 mb-3">
                                {COMMON_CONDITIONS.map(condition => (
                                    <button
                                        key={condition}
                                        type="button"
                                        onClick={() => toggleCondition(condition)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${formData.chronic_conditions.includes(condition)
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                                            }`}
                                    >
                                        {condition}
                                        {formData.chronic_conditions.includes(condition) && <X className="h-3 w-3 ml-1.5 inline" />}
                                    </button>
                                ))}
                            </div>
                            <div className="bg-gray-50 border border-dashed border-gray-300 rounded-md p-3">
                                <p className="text-xs text-gray-500 mb-2">Selected Conditions:</p>
                                <div className="flex flex-wrap gap-2">
                                    {formData.chronic_conditions.length > 0 ? (
                                        formData.chronic_conditions.map(c => (
                                            <Badge key={c} variant="routine" className="bg-blue-100 text-blue-800 border-blue-200">
                                                {c}
                                                <button type="button" onClick={() => toggleCondition(c)} className="ml-1.5 hover:text-blue-900">
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </Badge>
                                        ))
                                    ) : (
                                        <p className="text-xs text-gray-400 italic">No conditions selected. Use the chips above or the Voice Assistant.</p>
                                    )}
                                </div>
                            </div>
                        </div>

                    </div>

                    <div className="pt-4 border-t flex justify-end space-x-3">
                        <Button type="button" variant="outline" onClick={() => router.back()} disabled={loading}>Cancel</Button>
                        <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Register & Book'}</Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
