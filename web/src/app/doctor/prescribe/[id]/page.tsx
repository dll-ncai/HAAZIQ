'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Pill, AlertTriangle, Plus, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function Prescription() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [meds, setMeds] = useState([
        { id: 1, name: 'Aspirin', dosage: '300 mg', freq: 'STAT', instructions: 'Oral, chew immediately', isAi: true },
        { id: 2, name: 'Sublingual Nitroglycerin', dosage: '0.4 mg', freq: 'STAT', instructions: 'Under the tongue', isAi: true }
    ]);

    useEffect(() => {
        const fetchPrescriptions = async () => {
            try {
                // For demo, we just simulate loading a pre-generated draft
                const res = await fetchApi<any>(`/appointments/${params.id}`);
                // If there were real prescriptions, we'd set them here
                // setMeds(res.data.prescriptions || []);
            } catch (err) {
                console.error("Failed to load prescription draft", err);
            } finally {
                setLoading(false);
            }
        };
        fetchPrescriptions();
    }, [params.id]);

    const addMed = () => {
        setMeds([...meds, { id: Date.now(), name: '', dosage: '', freq: '', instructions: '', isAi: false }]);
    };

    const removeMed = (id: number) => {
        setMeds(meds.filter(m => m.id !== id));
    };

    const handleFieldChange = (id: number, field: string, value: string) => {
        setMeds(meds.map(m => m.id === id ? { ...m, [field]: value } : m));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await fetchApi(`/appointments/${params.id}/prescriptions`, {
                method: 'POST',
                body: JSON.stringify({
                    medications: meds
                })
            });
            router.push('/doctor');
        } catch (err) {
            console.error("Failed to save prescriptions", err);
            router.push('/doctor'); // Proceed for demo purposes even if it fails
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading prescription draft...</span>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Prescription</h2>
                    <p className="text-sm text-gray-500">Appointment ID: {params.id}</p>
                </div>
                <Button variant="outline" onClick={() => router.back()}>Back to Consult</Button>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-md">
                <div className="flex items-start">
                    <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 mr-3" />
                    <div>
                        <h4 className="text-sm font-bold text-yellow-800">Critical Medication Warning</h4>
                        <p className="text-sm text-yellow-700 mt-1">Make sure patient does not have active bleeding before administering Aspirin. Please verify dosage before saving.</p>
                    </div>
                </div>
            </div>

            <Card>
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-semibold">Medications</h3>
                    <Button variant="outline" size="sm" onClick={addMed}><Plus className="h-4 w-4 mr-1" /> Add Item</Button>
                </div>

                <div className="space-y-4">
                    {meds.map((m) => (
                        <div key={m.id} className="p-4 border rounded-lg bg-gray-50 relative">
                            <div className="absolute top-2 right-2 flex gap-2">
                                {m.isAi && <span className="bg-blue-100 text-blue-800 text-[10px] uppercase font-bold px-2 py-1 rounded">AI Draft</span>}
                                <button className="text-gray-400 hover:text-red-500" onClick={() => removeMed(m.id)}>×</button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-medium text-gray-500 mb-1">Medication Name</label>
                                    <Input value={m.name} onChange={(e) => handleFieldChange(m.id, 'name', e.target.value)} className="font-semibold bg-white" />
                                </div>
                                <div className="md:col-span-1">
                                    <label className="block text-xs font-medium text-gray-500 mb-1">Dosage</label>
                                    <Input value={m.dosage} onChange={(e) => handleFieldChange(m.id, 'dosage', e.target.value)} className="bg-white" />
                                </div>
                                <div className="md:col-span-1">
                                    <label className="block text-xs font-medium text-gray-500 mb-1">Frequency</label>
                                    <Input value={m.freq} onChange={(e) => handleFieldChange(m.id, 'freq', e.target.value)} className="bg-white" />
                                </div>
                                <div className="md:col-span-4">
                                    <label className="block text-xs font-medium text-gray-500 mb-1">Instructions / Route</label>
                                    <Input value={m.instructions} onChange={(e) => handleFieldChange(m.id, 'instructions', e.target.value)} className="bg-white" />
                                </div>
                            </div>
                        </div>
                    ))}
                    {meds.length === 0 && <p className="text-sm text-gray-500 text-center py-4">No medications added.</p>}
                </div>
            </Card>

            <div className="flex justify-between items-center bg-gray-50 p-4 rounded border">
                <p className="text-xs text-gray-500">By saving, you electronically sign this prescription.</p>
                <div className="space-x-3">
                    <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                    <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save & Print Prescription'}</Button>
                </div>
            </div>
        </div>
    );
}
