'use client';
import { useState } from 'react';
import { Card, Button } from '@/components/ui';
import { AlertTriangle } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

const RED_FLAGS = [
    { id: 'chest_pain', label: 'Severe Chest Pain / Heart Attack symptoms' },
    { id: 'breathing', label: 'Severe Shortness of Breath / Choking' },
    { id: 'bleeding', label: 'Uncontrolled or Severe Bleeding' },
    { id: 'unconscious', label: 'Unconscious / Altered Mental State' },
    { id: 'seizures', label: 'Active Seizures / Convulsions' }
];

export default function EmergencyScreening() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(false);
    const [selectedFlags, setSelectedFlags] = useState<string[]>([]);
    const [error, setError] = useState('');

    const toggleFlag = (id: string) => {
        setSelectedFlags(prev =>
            prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]
        );
    };

    const handleNext = async () => {
        setLoading(true);
        setError('');

        const isEmergency = selectedFlags.length > 0;

        try {
            await fetchApi(`/visits/${params.id}/emergency-screening`, {
                method: 'POST',
                body: JSON.stringify({
                    is_emergency: isEmergency,
                    flags: selectedFlags
                })
            });

            if (isEmergency) {
                // Bypass queue immediately to doctor
                alert('EMERGENCY PROTOCOL ACTIVATED. Doctor Alerted.');
                router.push('/reception/queue?emergency=true');
            } else {
                // Proceed to standard intake
                router.push(`/clinical/intake/${params.id}`);
            }
        } catch (err: any) {
            setError(err.message || 'Failed to submit screening');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-2xl mx-auto space-y-6 mt-10">
            <div className="text-center space-y-2">
                <AlertTriangle className="h-12 w-12 text-red-500 mx-auto" />
                <h2 className="text-3xl font-bold text-gray-900">Emergency Red-Flag Screening</h2>
                <p className="text-gray-500">Fast deterministic check before detailed intake.</p>
            </div>

            <Card className="border-red-100 overflow-hidden">
                <div className="bg-red-50 p-4 border-b border-red-100 text-red-800 font-medium">
                    Does the patient currently exhibit any of the following? (Select all that apply)
                </div>

                {error && (
                    <div className="p-4 bg-red-100 text-red-700 text-sm">
                        {error}
                    </div>
                )}

                <div className="p-4 space-y-3">
                    {RED_FLAGS.map(flag => (
                        <label key={flag.id} className="flex items-center space-x-3 p-3 border rounded-md hover:bg-red-50 cursor-pointer transition-colors">
                            <input
                                type="checkbox"
                                className="h-5 w-5 rounded border-gray-300 text-red-600 focus:ring-red-500"
                                checked={selectedFlags.includes(flag.id)}
                                onChange={() => toggleFlag(flag.id)}
                            />
                            <span className="text-gray-900 font-medium">{flag.label}</span>
                        </label>
                    ))}
                </div>

                <div className="bg-gray-50 p-4 border-t flex justify-end">
                    <Button
                        onClick={handleNext}
                        disabled={loading}
                        variant={selectedFlags.length > 0 ? "danger" : "primary"}
                        className="w-full md:w-auto"
                    >
                        {loading ? 'Processing...' : (selectedFlags.length > 0 ? 'Activate Emergency Protocol' : 'No Red Flags — Continue to Intake')}
                    </Button>
                </div>
            </Card>
        </div>
    );
}
