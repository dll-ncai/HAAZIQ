'use client';
import { useState } from 'react';
import { Button, Input, Card } from './ui';
import { X, Search, AlertCircle } from 'lucide-react';
import { VoiceInputWrapper } from './VoiceInputWrapper';

const COMMON_TESTS = [
    "CBC (Complete Blood Count)",
    "LFT (Liver Function Test)",
    "RFT (Renal Function Test)",
    "Blood Glucose (Random/Fasting)",
    "ECG (Electrocardiogram)",
    "X-Ray Chest",
    "X-Ray (Other)",
    "Ultrasound Abdomen",
    "Ultrasound (Other)",
    "CT Scan",
    "MRI",
    "Urine R/E",
    "Pregnancy Test (Urine)"
];

interface OrderInvestigationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onOrder: (testName: string, indication: string, urgency: 'routine' | 'urgent' | 'emergency') => Promise<void>;
}

export function OrderInvestigationModal({ isOpen, onClose, onOrder }: OrderInvestigationModalProps) {
    const [search, setSearch] = useState("");
    const [indication, setIndication] = useState("");
    const [urgency, setUrgency] = useState<'routine' | 'urgent' | 'emergency'>('routine');
    const [selectedTest, setSelectedTest] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const filteredTests = COMMON_TESTS.filter(t => t.toLowerCase().includes(search.toLowerCase()));

    const handleSubmit = async () => {
        if (!selectedTest) return;
        setLoading(true);
        try {
            await onOrder(selectedTest, indication, urgency);
            onClose();
            setSelectedTest(null);
            setIndication("");
            setUrgency('routine');
        } catch (error) {
            console.error("Order failed", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
                <div className="flex justify-between items-center p-4 border-b">
                    <h2 className="text-lg font-bold text-gray-900">Order Investigation</h2>
                    <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
                        <X className="h-5 w-5 text-gray-500" />
                    </button>
                </div>

                <div className="p-4 space-y-4">
                    {!selectedTest ? (
                        <>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                <Input
                                    className="pl-9"
                                    placeholder="Search tests..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <div className="max-h-60 overflow-y-auto space-y-1">
                                {filteredTests.map(test => (
                                    <button
                                        key={test}
                                        onClick={() => setSelectedTest(test)}
                                        className="w-full text-left p-3 hover:bg-blue-50 rounded-lg text-sm transition-colors border border-transparent hover:border-blue-200"
                                    >
                                        {test}
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
                            <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg flex justify-between items-center">
                                <span className="font-semibold text-blue-900">{selectedTest}</span>
                                <button onClick={() => setSelectedTest(null)} className="text-xs text-blue-600 hover:underline">Change</button>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Clinical Indication</label>
                                <VoiceInputWrapper value={indication} onChange={setIndication} fieldName="investigation_indication">
                                    <textarea
                                        className="w-full h-20 border rounded-md p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                        placeholder="Brief reason for test..."
                                        value={indication}
                                        onChange={(e) => setIndication(e.target.value)}
                                    />
                                </VoiceInputWrapper>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Urgency</label>
                                <div className="flex gap-2">
                                    {(['routine', 'urgent', 'emergency'] as const).map(u => (
                                        <button
                                            key={u}
                                            onClick={() => setUrgency(u)}
                                            className={`flex-1 py-2 px-3 rounded-md text-xs font-medium border transition-all ${urgency === u
                                                ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                                                : 'bg-white border-gray-200 text-gray-600 hover:border-blue-300'
                                                }`}
                                        >
                                            {u.toUpperCase()}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-4 bg-gray-50 flex justify-end gap-2 border-t">
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button
                        disabled={!selectedTest || loading}
                        onClick={handleSubmit}
                    >
                        {loading ? 'Ordering...' : 'Confirm Order'}
                    </Button>
                </div>
            </div>
        </div>
    );
}
