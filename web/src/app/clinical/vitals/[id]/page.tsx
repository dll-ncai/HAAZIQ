'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Activity, AlertTriangle } from 'lucide-react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

function validateVitals(v: Record<string, string>): string | null {
    const int = (val: string, label: string, min: number, max: number) => {
        const n = parseInt(val, 10);
        if (val === '' || isNaN(n)) return `${label} is required`;
        if (n < min || n > max) return `${label} must be ${min}–${max}`;
        return null;
    };
    const num = (val: string, label: string, min: number, max: number) => {
        const n = parseFloat(val);
        if (val === '' || isNaN(n)) return `${label} is required`;
        if (n < min || n > max) return `${label} must be ${min}–${max}`;
        return null;
    };
    return (
        int(v.systolic, 'Systolic BP', 40, 300) ||
        int(v.diastolic, 'Diastolic BP', 20, 200) ||
        int(v.heart_rate, 'Heart rate', 20, 250) ||
        num(v.spo2, 'SpO₂', 50, 100) ||
        num(v.temperature, 'Temperature', 30, 45) ||
        int(v.respiratory_rate, 'Respiratory rate', 4, 60) ||
        int(v.pain_score, 'Pain score', 0, 10) ||
        (v.weight.trim() ? (() => {
            const n = parseFloat(v.weight);
            return isNaN(n) || n < 0.5 || n > 300 ? 'Weight must be 0.5–300 kg' : null;
        })() : null)
    );
}

export default function VitalsEntry() {
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const returnTo = searchParams.get('returnTo');

    const [vitals, setVitals] = useState({
        systolic: '120',
        diastolic: '80',
        heart_rate: '72',
        spo2: '98',
        temperature: '37.0',
        respiratory_rate: '16',
        weight: '65',
        pain_score: '0'
    });
    const [visit, setVisit] = useState<any>(null);

    useEffect(() => {
        const loadVisit = async () => {
            try {
                const res = await fetchApi<any>(`/visits/${params.id}`);
                setVisit(res);
            } catch (err) {
                console.error("Failed to load visit details", err);
            }
        };
        loadVisit();
    }, [params.id]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setVitals(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        const validationError = validateVitals(vitals);
        if (validationError) {
            setError(validationError);
            return;
        }

        setLoading(true);
        const payload: Record<string, unknown> = {
            visit_id: params.id,
            systolic_bp: parseInt(vitals.systolic, 10),
            diastolic_bp: parseInt(vitals.diastolic, 10),
            heart_rate: parseInt(vitals.heart_rate, 10),
            spo2_percent: parseFloat(vitals.spo2),
            temperature_celsius: parseFloat(vitals.temperature),
            respiratory_rate: parseInt(vitals.respiratory_rate, 10),
            pain_score: parseInt(vitals.pain_score, 10),
        };
        const weight = parseFloat(vitals.weight);
        if (!isNaN(weight)) payload.weight_kg = weight;

        try {
            await fetchApi(`/clinical/vitals`, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            if (returnTo === 'consult' || returnTo === 'soap') {
                router.push(`/doctor/soap/${params.id}`);
            } else if (user?.role === 'receptionist') {
                router.push(`/reception/queue`);
            } else {
                router.push(`/clinical/triage/${params.id}`);
            }
        } catch (err: unknown) {
            console.error("Failed to save vitals", err);
            setError(err instanceof Error ? err.message : 'Failed to save vitals');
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

            {visit && visit.emergency_override && (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-md">
                    <div className="flex">
                        <AlertTriangle className="h-5 w-5 text-yellow-400" />
                        <div className="ml-3">
                            <h3 className="text-sm font-medium text-yellow-800">High Risk Patient</h3>
                            <p className="text-sm text-yellow-700 mt-1">Patient presented with: {visit.chief_complaint || 'Emergency Conditions'}. Please record vitals accurately.</p>
                        </div>
                    </div>
                </div>
            )}

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-800 text-sm p-3 rounded-md">
                    {error}
                </div>
            )}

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
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Pain Score (0-10)</label>
                            <Input name="pain_score" type="number" min="0" max="10" value={vitals.pain_score} onChange={handleChange} className={parseInt(vitals.pain_score) >= 7 ? "border-red-300 text-red-900" : ""} />
                            {parseInt(vitals.pain_score) >= 7 && <p className="text-xs text-red-600 mt-1 font-medium">Severe Pain</p>}
                        </div>
                    </div>

                    <div className="pt-8 flex justify-between items-center border-t mt-8">
                        <div className="flex items-center text-sm text-gray-500">
                            <Activity className="h-4 w-4 mr-2 text-blue-500" /> Auto-triaging will execute on save.
                        </div>
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Saving...' : (returnTo === 'consult' ? 'Save & Return to Consult' : (user?.role === 'receptionist' ? 'Save & View Queue' : 'Save & Run Triage'))}
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
