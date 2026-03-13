'use client';
import { useState } from 'react';
import { Button, Input, Card } from '@/components/ui';
import { X, Syringe, Tablets, Waves, ClipboardList } from 'lucide-react';

interface TreatmentEntryModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (treatment: any) => Promise<void>;
}

const COMMON_TREATMENTS = [
    { name: 'Normal Saline IV (500ml)', type: 'iv', dosage: '500ml', route: 'IV' },
    { name: 'Salbutamol Nebulization', type: 'neb', dosage: '2.5mg', route: 'Nebulization' },
    { name: 'Paracetamol 1g PO', type: 'oral', dosage: '1g', route: 'Oral' },
    { name: 'Diclofenac IM', type: 'injection', dosage: '75mg', route: 'IM' },
    { name: 'Hydrocortisone IV', type: 'injection', dosage: '100mg', route: 'IV' },
    { name: 'Dextrose 5% (500ml)', type: 'iv', dosage: '500ml', route: 'IV' },
];

export function TreatmentEntryModal({ isOpen, onClose, onSave }: TreatmentEntryModalProps) {
    const [name, setName] = useState('');
    const [dosage, setDosage] = useState('');
    const [route, setRoute] = useState('IV');
    const [staff, setStaff] = useState('');
    const [notes, setNotes] = useState('');
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleQuickSelect = (t: typeof COMMON_TREATMENTS[0]) => {
        setName(t.name);
        setDosage(t.dosage);
        setRoute(t.route);
    };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            await onSave({
                treatment_name: name,
                dosage,
                route,
                administered_by_name: staff,
                notes
            });
            onClose();
        } catch (err) {
            console.error("Save failed", err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
            <Card className="w-full max-w-lg bg-white shadow-2xl">
                <div className="flex justify-between items-center p-4 border-b">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center">
                        <Syringe className="h-5 w-5 mr-2 text-blue-600" /> Record Administered Treatment
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X /></button>
                </div>

                <div className="p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-2 mb-4">
                        {COMMON_TREATMENTS.map((t, idx) => (
                            <button
                                key={idx}
                                onClick={() => handleQuickSelect(t)}
                                className="text-left p-2 border rounded-md text-xs hover:bg-blue-50 transition-colors flex items-center space-x-2"
                            >
                                {t.type === 'iv' && <Waves className="h-3 w-3 text-blue-400" />}
                                {t.type === 'neb' && <ClipboardList className="h-3 w-3 text-green-400" />}
                                {t.type === 'oral' && <Tablets className="h-3 w-3 text-orange-400" />}
                                {t.type === 'injection' && <Syringe className="h-3 w-3 text-red-400" />}
                                <span className="truncate">{t.name}</span>
                            </button>
                        ))}
                    </div>

                    <div className="space-y-3 border-t pt-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Treatment / Medicine Name</label>
                            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Salbutamol Nebulization" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Dosage</label>
                                <Input value={dosage} onChange={e => setDosage(e.target.value)} placeholder="e.g. 2.5mg" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Route</label>
                                <select
                                    className="w-full border rounded-md p-2 text-sm"
                                    value={route}
                                    onChange={e => setRoute(e.target.value)}
                                >
                                    <option>Oral</option>
                                    <option>IV</option>
                                    <option>IM</option>
                                    <option>SC</option>
                                    <option>Nebulization</option>
                                    <option>Topical</option>
                                    <option>Procedure</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Administering Staff</label>
                            <Input value={staff} onChange={e => setStaff(e.target.value)} placeholder="Name of nurse or duty staff" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Clinical Notes</label>
                            <textarea
                                className="w-full border rounded-md p-2 text-sm h-20"
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Response to treatment, side effects, etc."
                            />
                        </div>
                    </div>
                </div>

                <div className="p-4 bg-gray-50 flex justify-end space-x-2 rounded-b-lg">
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!name || loading}>
                        {loading ? 'Saving...' : 'Record Treatment'}
                    </Button>
                </div>
            </Card>
        </div>
    );
}
