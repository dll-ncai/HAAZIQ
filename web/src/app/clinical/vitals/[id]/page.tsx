'use client';
import { useState } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Activity, AlertTriangle } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function VitalsEntry() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [vitals, setVitals] = useState({
        systolic: '160',
        diastolic: '95',
        heart_rate: '110',
        spo2: '94',
        temperature: '37.2',
        respiratory_rate: '22',
        weight: '82'
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setVitals(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            await fetchApi(`/clinical/vitals`, {
                method: 'POST',
                body: JSON.stringify({
                    appointment_id: params.id,
                    ...vitals
                })
            });
            // Auto trigger triage on backend or navigate to results
            router.push(`/clinical/triage/${params.id}`);
        } catch (err: any) {
            console.error("Failed to save vitals", err);
            // Fallback for demo if endpoint doesn't exist
            router.push(`/clinical/triage/${params.id}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Record Vitals</h2>
                    <p className="text-sm text-gray-500">Appointment ID: {params.id}</p>
                </div>
            </div>

            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-md">
                <div className="flex">
                    <AlertTriangle className="h-5 w-5 text-yellow-400" />
                    <div className="ml-3">
                        <h3 className="text-sm font-medium text-yellow-800">High Risk Patient</h3>
                        <p className="text-sm text-yellow-700 mt-1">Patient presented with Severe Chest Pain. Please record vitals immediately.</p>
                    </div>
                </div>
            </div>

            <Card>
                <form onSubmit={handleSave}>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Blood Pressure (mmHg)</label>
                            <div className="flex items-center space-x-2">
                                <Input name="systolic" placeholder="Sys" value={vitals.systolic} onChange={handleChange} className={parseInt(vitals.systolic) > 140 ? "border-red-300 text-red-900 focus:ring-red-500" : ""} />
                                <span className="text-gray-500">/</span>
                                <Input name="diastolic" placeholder="Dia" value={vitals.diastolic} onChange={handleChange} />
                            </div>
                            {parseInt(vitals.systolic) > 140 && <p className="text-xs text-red-600 mt-1 font-medium">Elevated Systolic</p>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Heart Rate (bpm)</label>
                            <Input name="heart_rate" type="number" value={vitals.heart_rate} onChange={handleChange} className={parseInt(vitals.heart_rate) > 100 ? "border-orange-300 text-orange-900" : ""} />
                            {parseInt(vitals.heart_rate) > 100 && <p className="text-xs text-orange-600 mt-1 font-medium">Tachycardia</p>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">SpO2 (%)</label>
                            <Input name="spo2" type="number" value={vitals.spo2} onChange={handleChange} className={parseInt(vitals.spo2) < 95 ? "border-orange-300 text-orange-900" : ""} />
                            {parseInt(vitals.spo2) < 95 && <p className="text-xs text-orange-600 mt-1 font-medium">Mild Hypoxia</p>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Temperature (°C)</label>
                            <Input name="temperature" type="number" step="0.1" value={vitals.temperature} onChange={handleChange} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Respiratory Rate</label>
                            <Input name="respiratory_rate" type="number" value={vitals.respiratory_rate} onChange={handleChange} className={parseInt(vitals.respiratory_rate) > 20 ? "border-orange-300" : ""} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Weight (kg) - Optional</label>
                            <Input name="weight" type="number" value={vitals.weight} onChange={handleChange} />
                        </div>
                    </div>

                    <div className="pt-8 flex justify-between items-center border-t mt-8">
                        <div className="flex items-center text-sm text-gray-500">
                            <Activity className="h-4 w-4 mr-2 text-blue-500" /> Auto-triaging will execute on save.
                        </div>
                        <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save & Run Triage'}</Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
