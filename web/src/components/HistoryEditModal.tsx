'use client';
import { useState } from 'react';
import { Card, Button, Input } from './ui';
import { X, Plus, Trash2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';

interface HistoryEditModalProps {
    patientId: string;
    onClose: () => void;
    onRefresh: () => void;
}

export function HistoryEditModal({ patientId, onClose, onRefresh }: HistoryEditModalProps) {
    const [condition, setCondition] = useState('');
    const [loading, setLoading] = useState(false);

    const handleAdd = async () => {
        if (!condition) return;
        setLoading(true);
        try {
            await fetchApi(`/patients/${patientId}/chronic-conditions`, {
                method: 'POST',
                body: JSON.stringify({
                    condition_name: condition,
                    status: 'active'
                })
            });
            setCondition('');
            onRefresh();
        } catch (err) {
            console.error("Failed to add history", err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <Card className="max-w-md w-full relative">
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                    <X className="h-5 w-5" />
                </button>
                <h3 className="text-xl font-bold mb-4">Manage Medical History</h3>

                <div className="space-y-4">
                    <div className="flex gap-2">
                        <Input
                            placeholder="e.g. Type 2 Diabetes"
                            value={condition}
                            onChange={(e) => setCondition(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                        />
                        <Button onClick={handleAdd} disabled={loading || !condition}>
                            {loading ? <Plus className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                        </Button>
                    </div>

                    <p className="text-xs text-gray-500">Adding a condition will save it to the patient's permanent record.</p>
                </div>

                <div className="mt-6 flex justify-end">
                    <Button variant="secondary" onClick={onClose}>Close</Button>
                </div>
            </Card>
        </div>
    );
}
