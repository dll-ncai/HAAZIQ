'use client';
import { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@/components/ui';
import { Pill, AlertTriangle, Plus, Loader2, Trash2, Syringe, Clock, Info, CheckCircle } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { MedicineSearchBar } from '@/components/MedicineSearchBar';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';

interface MedicationEntry {
    id: string | number;
    medicine_id?: string;
    name: string;
    generic_name?: string;
    strength?: string;
    dosage_form?: string;
    dosage: string;
    freq: string;
    route: string;
    duration_value: number;
    duration_unit: string;
    quantity: string;
    instructions: string;
    is_in_house: boolean;
    isAi: boolean;
}

const FREQUENCY_TEMPLATES = [
    { label: 'OD', value: 'Once Daily', duration: 5 },
    { label: 'BD', value: 'Twice Daily', duration: 5 },
    { label: 'TDS', value: 'Three Times Daily', duration: 3 },
    { label: 'QID', value: 'Four Times Daily', duration: 3 },
    { label: 'Q6H', value: 'Every 6 Hours', duration: 2 },
    { label: 'Q8H', value: 'Every 8 Hours', duration: 3 },
    { label: 'SOS', value: 'As Needed (SOS)', duration: 7 },
];

export default function Prescription() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [patientName, setPatientName] = useState('');
    const [notes, setNotes] = useState('');
    const [meds, setMeds] = useState<MedicationEntry[]>([]);
    const [duplicateWarnings, setDuplicateWarnings] = useState<string[]>([]);

    useEffect(() => {
        const fetchContext = async () => {
            try {
                const res = await fetchApi<any>(`/visits/${params.id}`);
                setPatientName(res.patient.name);

                // Load existing prescriptions if any
                if (res.prescriptions && res.prescriptions.length > 0) {
                    const latestRx = res.prescriptions[res.prescriptions.length - 1]; // Get most recent
                    const { rows: items } = await fetchApi<any>(`/visits/prescriptions/${latestRx.id}/items`);

                    if (items && items.length > 0) {
                        const mappedMeds: MedicationEntry[] = items.map((item: any) => ({
                            id: item.id,
                            medicine_id: item.medicine_id,
                            name: item.medication_name,
                            generic_name: item.generic_name,
                            strength: item.strength,
                            dosage_form: item.dosage_form,
                            dosage: item.dosage,
                            freq: item.frequency,
                            route: item.route,
                            duration_value: item.duration_value,
                            duration_unit: item.duration_unit,
                            quantity: item.quantity,
                            instructions: item.instructions || '',
                            is_in_house: item.is_in_house,
                            isAi: false
                        }));
                        setMeds(mappedMeds);
                    }
                }
            } catch (err) {
                console.error("Failed to load context", err);
            } finally {
                setLoading(false);
            }
        };
        fetchContext();
    }, [params.id]);

    const handleSelectMedicine = (med: any) => {
        // Check for duplicate
        if (meds.find(m => m.name === med.name || (m.medicine_id && m.medicine_id === med.id))) {
            const warning = `${med.name} is already in the prescription.`;
            if (!duplicateWarnings.includes(warning)) {
                setDuplicateWarnings([...duplicateWarnings, warning]);
            }
            return;
        }

        const newMed: MedicationEntry = {
            id: Date.now(),
            medicine_id: med.id,
            name: med.name,
            generic_name: med.formula || med.generic_name,
            strength: med.default_strength,
            dosage_form: med.dosage_form,
            dosage: med.default_strength || '',
            freq: 'Twice Daily',
            route: med.dosage_form === 'injection' ? 'IM' : 'Oral',
            duration_value: 5,
            duration_unit: 'days',
            quantity: '10',
            instructions: '',
            is_in_house: false,
            isAi: false
        };
        setMeds([...meds, newMed]);
    };

    const handleAddManual = () => {
        const newMed: MedicationEntry = {
            id: Date.now(),
            name: '',
            dosage: '',
            freq: 'Twice Daily',
            route: 'Oral',
            duration_value: 5,
            duration_unit: 'days',
            quantity: '10',
            instructions: '',
            is_in_house: false,
            isAi: false
        };
        setMeds([...meds, newMed]);
    };

    const removeMed = (id: string | number) => {
        setMeds(meds.filter(m => m.id !== id));
        // Also clear warnings related to this med name if needed
    };

    const updateMed = (id: string | number, field: keyof MedicationEntry, value: any) => {
        setMeds(meds.map(m => m.id === id ? { ...m, [field]: value } : m));
    };

    const applyTemplate = (id: string | number, template: any) => {
        setMeds(meds.map(m => m.id === id ? {
            ...m,
            freq: template.value,
            duration_value: template.duration
        } : m));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await fetchApi(`/visits/${params.id}/prescriptions`, {
                method: 'POST',
                body: JSON.stringify({
                    medications: meds,
                    notes
                })
            });
            router.push(`/doctor/consult/${params.id}`);
        } catch (err) {
            console.error("Failed to save prescriptions", err);
            // In a real app we'd show a toast here
            router.push(`/doctor/consult/${params.id}`);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600 font-medium">Preparing prescription workspace...</span>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 pb-20">
            <div className="flex justify-between items-center bg-white p-4 rounded-lg border shadow-sm">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Prescription</h2>
                    <p className="text-sm text-gray-500 font-medium">Patient: <span className="text-gray-900">{patientName}</span> • Visit ID: {params.id}</p>
                </div>
                <div className="flex gap-3">
                    <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                    <Button onClick={handleSave} disabled={saving || meds.filter(m => m.name).length === 0} className="bg-blue-600 hover:bg-blue-700">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                        Save & Finalize
                    </Button>
                </div>
            </div>

            <Card className="p-6">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-sm font-bold text-gray-500 uppercase flex items-center tracking-wider">
                        <Pill className="h-4 w-4 mr-2 text-blue-500" /> Add Medications
                    </h3>
                    <Button variant="outline" size="sm" onClick={handleAddManual} className="text-blue-600 border-blue-200 hover:bg-blue-50">
                        <Plus className="h-4 w-4 mr-1" /> Add Manual Entry
                    </Button>
                </div>
                <div className="max-w-2xl">
                    <MedicineSearchBar onSelect={handleSelectMedicine} />
                </div>
            </Card>

            {duplicateWarnings.length > 0 && (
                <div className="space-y-2">
                    {duplicateWarnings.map((w, i) => (
                        <div key={i} className="bg-orange-50 border border-orange-200 p-3 rounded-md flex items-center justify-between">
                            <div className="flex items-center text-orange-800 text-sm font-medium">
                                <AlertTriangle className="h-4 w-4 mr-2" /> {w}
                            </div>
                            <button className="text-orange-400 hover:text-orange-600" onClick={() => setDuplicateWarnings(duplicateWarnings.filter((_, idx) => idx !== i))}>×</button>
                        </div>
                    ))}
                </div>
            )}

            <div className="space-y-4">
                {meds.map((m) => (
                    <Card key={m.id} className={`overflow-hidden border-l-4 ${m.is_in_house ? 'border-l-purple-500 bg-purple-50/10' : 'border-l-blue-500'}`}>
                        <div className="p-4 sm:p-6">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            value={m.name}
                                            onChange={(e) => updateMed(m.id, 'name', e.target.value)}
                                            placeholder="Enter medication name..."
                                            className="h-9 text-lg font-bold text-gray-900 border-none bg-transparent hover:bg-white focus:bg-white px-1 -ml-1 w-full"
                                        />
                                        <Badge variant="default" className="text-[10px] font-bold uppercase shrink-0">{m.dosage_form || 'Manual'}</Badge>
                                        {m.is_in_house && <Badge className="bg-purple-100 text-purple-700 border-purple-200 text-[10px] font-bold uppercase shrink-0"><Syringe className="h-3 w-3 mr-1" /> In-House Admin</Badge>}
                                    </div>
                                    {m.generic_name && <p className="text-xs text-gray-500 mt-0.5 font-medium">{m.generic_name} • {m.strength}</p>}
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => removeMed(m.id)} className="text-gray-400 hover:text-red-500 hover:bg-red-50">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-5">
                                <div className="md:col-span-2">
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5 tracking-wider">Dose</label>
                                    <Input value={m.dosage} onChange={(e) => updateMed(m.id, 'dosage', e.target.value)} placeholder="e.g. 1 tab" className="h-9 text-sm" />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5 tracking-wider">Route</label>
                                    <select
                                        value={m.route}
                                        onChange={(e) => updateMed(m.id, 'route', e.target.value)}
                                        className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus:ring-1 focus:ring-blue-500"
                                    >
                                        <option value="Oral">Oral</option>
                                        <option value="IV">IV</option>
                                        <option value="IM">IM</option>
                                        <option value="SC">SC</option>
                                        <option value="Topical">Topical</option>
                                        <option value="Inhalation">Inhalation</option>
                                        <option value="Sublingual">Sublingual</option>
                                    </select>
                                </div>
                                <div className="md:col-span-4">
                                    <div className="flex justify-between items-center mb-1.5">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Frequency</label>
                                        <div className="flex gap-1">
                                            {FREQUENCY_TEMPLATES.map(t => (
                                                <button
                                                    key={t.label}
                                                    type="button"
                                                    onClick={() => applyTemplate(m.id, t)}
                                                    className="px-1.5 py-0.5 bg-gray-100 hover:bg-blue-600 hover:text-white text-[9px] font-bold rounded transition-colors"
                                                >
                                                    {t.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <Input value={m.freq} onChange={(e) => updateMed(m.id, 'freq', e.target.value)} placeholder="e.g. Twice Daily" className="h-9 text-sm" />
                                </div>
                                <div className="md:col-span-3">
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5 tracking-wider">Duration</label>
                                    <div className="flex gap-2">
                                        <Input
                                            type="number"
                                            value={m.duration_value}
                                            onChange={(e) => updateMed(m.id, 'duration_value', parseInt(e.target.value) || 0)}
                                            className="h-9 text-sm w-full"
                                        />
                                        <select
                                            value={m.duration_unit?.toLowerCase()}
                                            onChange={(e) => updateMed(m.id, 'duration_unit', e.target.value)}
                                            className="w-28 h-9 rounded-md border border-input bg-background px-2 py-1 text-sm shadow-sm focus-visible:outline-none focus:ring-1 focus:ring-blue-500"
                                        >
                                            <option value="days">Days</option>
                                            <option value="weeks">Weeks</option>
                                            <option value="months">Months</option>
                                            <option value="stat">STAT</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="md:col-span-1">
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5 tracking-wider">Qty</label>
                                    <Input value={m.quantity} onChange={(e) => updateMed(m.id, 'quantity', e.target.value)} className="h-9 text-sm" />
                                </div>

                                <div className="md:col-span-8">
                                    <label className="block text-[10px] font-bold text-blue-600 uppercase mb-1.5 tracking-wider">Special Instructions</label>
                                    <VoiceInputWrapper
                                        value={m.instructions}
                                        onChange={(val) => updateMed(m.id, 'instructions', val)}
                                        fieldName={`med_${m.id}_instructions`}
                                    >
                                        <Input
                                            value={m.instructions}
                                            onChange={(e) => updateMed(m.id, 'instructions', e.target.value)}
                                            placeholder="e.g. before food, take with plenty of water"
                                            className="h-9 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                        />
                                    </VoiceInputWrapper>
                                </div>

                                <div className="md:col-span-4 flex items-end">
                                    <button
                                        type="button"
                                        onClick={() => updateMed(m.id, 'is_in_house', !m.is_in_house)}
                                        className={`w-full h-9 rounded-md border flex items-center justify-center gap-2 text-xs font-bold transition-all ${m.is_in_house
                                            ? 'bg-purple-600 border-purple-600 text-white shadow-inner'
                                            : 'bg-white border-gray-200 text-gray-500 hover:border-purple-300 hover:text-purple-600'
                                            }`}
                                    >
                                        <Syringe className={`h-3.5 w-3.5 ${m.is_in_house ? 'animate-pulse' : ''}`} />
                                        {m.is_in_house ? 'DISPENSED IN-HOUSE' : 'DISPENSE IN-HOUSE'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </Card>
                ))}

                {meds.length === 0 && (
                    <div className="py-20 text-center bg-gray-50 border border-dashed rounded-lg">
                        <Pill className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                        <h4 className="text-sm font-bold text-gray-500">No medications selected</h4>
                        <p className="text-xs text-gray-400 mt-1">Use the search bar above to begin prescribing.</p>
                    </div>
                )}
            </div>

            <Card className="p-6">
                <h3 className="text-sm font-bold text-gray-500 uppercase mb-4 flex items-center tracking-wider">
                    <Info className="h-4 w-4 mr-2 text-gray-400" /> Prescriber's Remarks
                </h3>
                <VoiceInputWrapper value={notes} onChange={setNotes} fieldName="prescriber_remarks">
                    <textarea
                        className="w-full h-24 p-3 border rounded-md text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        placeholder="General instructions for the pharmacist or patient..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                    ></textarea>
                </VoiceInputWrapper>
            </Card>

            <div className="flex justify-between items-center p-6 bg-blue-50 border border-blue-100 rounded-lg">
                <div className="flex items-center gap-3">
                    <div className="bg-blue-100 p-2 rounded-full">
                        <Clock className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-blue-900 leading-tight">Electronic Signature Active</p>
                        <p className="text-[11px] text-blue-700">All prescribing actions are timestamped and linked to your professional identity.</p>
                    </div>
                </div>
                <Button variant="primary" onClick={handleSave} disabled={saving || meds.length === 0} size="lg" className="px-10 h-12 text-base font-bold shadow-lg shadow-blue-200">
                    {saving ? 'Processing...' : 'Complete Prescription'}
                </Button>
            </div>
        </div>
    );
}
