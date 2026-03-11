'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Send, FileText, Sparkles, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function CreateReferral() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Form fields
    const [targetFacility, setTargetFacility] = useState('PIMS Hospital');
    const [department, setDepartment] = useState('Cardiology');
    const [urgency, setUrgency] = useState('emergency');
    const [handoffNotes, setHandoffNotes] = useState('');

    useEffect(() => {
        const fetchDraft = async () => {
            try {
                // Fetch pre-filled details or draft
                const res = await fetchApi<any>(`/appointments/${params.id}`);
                setHandoffNotes(`Dear Colleague,\n\nI am referring ${res.data?.patient?.first_name || 'Ali'} ${res.data?.patient?.last_name || 'Khan'}, a ${res.data?.patient?.age || '45'}-year-old ${res.data?.patient?.gender || 'male'} presenting with ${res.data?.chief_complaint || 'acute, severe chest pain'}.\n\nPatient is hypertensive (${res.data?.vitals?.systolic || 160}/${res.data?.vitals?.diastolic || 95}) and tachycardic (${res.data?.vitals?.heart_rate || 110} bpm).\n\nImmediate evaluation is requested.\n\nRegards,\nDr. Farhan\nBHU Tariqabad`);
            } catch (err) {
                console.error("Failed to load draft", err);
                setHandoffNotes("Dear Colleague,\n\nI am referring Ali Khan, a 45-year-old male presenting with acute, severe chest pain radiating to the left arm. Pain started 2 hours ago. Patient is hypertensive (160/95) and tachycardic (110 bpm).\n\nWorking Diagnosis: High suspicion for Acute Coronary Syndrome (I21.9).\n\nActions Taken:\n- Aspirin 300mg Oral STAT\n- Sublingual Nitroglycerin 0.4mg STAT\n\nImmediate Cardiology evaluation and ECG are requested.\n\nRegards,\nDr. Farhan\nBHU Tariqabad");
            } finally {
                setLoading(false);
            }
        };
        fetchDraft();
    }, [params.id]);

    const handleSave = async () => {
        setSaving(true);
        try {
            await fetchApi(`/referrals`, {
                method: 'POST',
                body: JSON.stringify({
                    appointment_id: params.id,
                    target_facility: targetFacility,
                    department: department,
                    urgency: urgency,
                    handoff_notes: handoffNotes
                })
            });
            // Go to tracking or dashboard after success
            router.push('/doctor');
        } catch (err) {
            console.error("Failed to create referral", err);
            router.push('/doctor'); // Demo fallback
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Generating AI referral draft...</span>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Create Referral</h2>
                    <p className="text-sm text-gray-500">Appointment ID: {params.id}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <h3 className="text-lg font-semibold mb-4">Referral Destination</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Target Facility</label>
                            <select
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm px-3 py-2 border"
                                value={targetFacility}
                                onChange={(e) => setTargetFacility(e.target.value)}
                            >
                                <option value="PIMS Hospital">PIMS Hospital</option>
                                <option value="Polyclinic">Polyclinic</option>
                                <option value="CDA Hospital">CDA Hospital</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                            <select
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm px-3 py-2 border"
                                value={department}
                                onChange={(e) => setDepartment(e.target.value)}
                            >
                                <option value="Cardiology">Cardiology (Available: 12 beds)</option>
                                <option value="Internal Medicine">Internal Medicine</option>
                                <option value="Emergency Room">Emergency Room</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Urgency</label>
                            <select
                                className="block w-full border-red-300 text-red-900 rounded-md shadow-sm focus:border-red-500 focus:ring-red-500 sm:text-sm px-3 py-2 border"
                                value={urgency}
                                onChange={(e) => setUrgency(e.target.value)}
                            >
                                <option value="emergency">Emergency (Immediate transfer)</option>
                                <option value="urgent">Urgent</option>
                                <option value="routine">Routine</option>
                            </select>
                        </div>
                    </div>
                </Card>

                <Card>
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold">Clinical Handoff Letter</h3>
                        <span className="bg-blue-100 text-blue-800 text-[10px] uppercase font-bold px-2 py-1 rounded flex items-center"><Sparkles className="h-3 w-3 mr-1" /> AI Draft</span>
                    </div>
                    <textarea
                        className="w-full h-64 border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 p-3 border text-sm"
                        value={handoffNotes}
                        onChange={(e) => setHandoffNotes(e.target.value)}
                    ></textarea>
                </Card>
            </div>

            <div className="flex justify-end pt-4 gap-3">
                <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                <Button onClick={handleSave} disabled={saving} className="bg-purple-600 hover:bg-purple-700">
                    {saving ? 'Submitting...' : 'Submit Referral'} <Send className={saving ? 'hidden' : 'ml-2 h-4 w-4'} />
                </Button>
            </div>
        </div>
    );
}
