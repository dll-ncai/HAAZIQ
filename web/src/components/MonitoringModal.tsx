'use client';
import { useState } from 'react';
import { Button, Input, Card } from '@/components/ui';
import { X, Bell, LayoutDashboard, Activity, Brain, Thermometer } from 'lucide-react';
import { VoiceInputWrapper } from './VoiceInputWrapper';

interface MonitoringModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (instruction: any) => Promise<void>;
}

const MONITORS = [
    { label: 'Vitals (BP, HR, RR)', param: 'vitals', icon: Activity, color: 'text-red-500' },
    { label: 'Oxygen (SpO2)', param: 'spo2', icon: LayoutDashboard, color: 'text-blue-500' },
    { label: 'Neurological (GCS/Pupils)', param: 'neuro', icon: Brain, color: 'text-purple-500' },
    { label: 'Temperature', param: 'temp', icon: Thermometer, color: 'text-orange-500' },
    { label: 'Pain Score / Response', param: 'pain', icon: Bell, color: 'text-green-500' },
];

export function MonitoringModal({ isOpen, onClose, onSave }: MonitoringModalProps) {
    const [selectedParam, setSelectedParam] = useState('vitals');
    const [frequency, setFrequency] = useState('30');
    const [notes, setNotes] = useState('');
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async () => {
        setLoading(true);
        try {
            await onSave({
                parameter: selectedParam,
                frequency_minutes: parseInt(frequency, 10),
                instruction_notes: notes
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
            <Card className="w-full max-w-md bg-white shadow-2xl">
                <div className="flex justify-between items-center p-4 border-b">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center">
                        <Bell className="h-5 w-5 mr-2 text-indigo-600" /> Monitoring Instructions
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X /></button>
                </div>

                <div className="p-4 space-y-4">
                    <div className="grid grid-cols-1 gap-2">
                        {MONITORS.map((m) => (
                            <button
                                key={m.param}
                                onClick={() => setSelectedParam(m.param)}
                                className={`flex items-center p-3 border rounded-lg transition-all ${selectedParam === m.param
                                    ? 'bg-indigo-50 border-indigo-200 ring-1 ring-indigo-200'
                                    : 'hover:bg-gray-50 border-gray-100'
                                    }`}
                            >
                                <m.icon className={`h-5 w-5 mr-3 ${m.color}`} />
                                <span className="text-sm font-medium text-gray-700">{m.label}</span>
                                {selectedParam === m.param && (
                                    <div className="ml-auto w-2 h-2 rounded-full bg-indigo-500" />
                                )}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-4 pt-2">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Check Frequency (Minutes)</label>
                            <select
                                className="w-full border rounded-md p-2 text-sm"
                                value={frequency}
                                onChange={e => setFrequency(e.target.value)}
                            >
                                <option value="15">Every 15 minutes (Intensive)</option>
                                <option value="30">Every 30 minutes</option>
                                <option value="60">Hourly</option>
                                <option value="120">Every 2 hours</option>
                                <option value="240">Every 4 hours</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Special Instructions</label>
                            <VoiceInputWrapper value={notes} onChange={setNotes} fieldName="monitoring_instructions">
                                <textarea
                                    className="w-full border rounded-md p-2 text-sm h-24 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    placeholder="Specific instructions for the nursing staff..."
                                />
                            </VoiceInputWrapper>
                        </div>
                    </div>
                </div>

                <div className="p-4 bg-gray-50 flex justify-end space-x-2 rounded-b-lg">
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
                        {loading ? 'Setting...' : 'Activate Monitoring'}
                    </Button>
                </div>
            </Card>
        </div>
    );
}
