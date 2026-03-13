'use client';
import { useState, useEffect } from 'react';
import { Button, Card } from './ui';
import { X, CheckCircle, AlertCircle } from 'lucide-react';
import { VoiceInputWrapper } from './VoiceInputWrapper';

interface RecordResultModalProps {
    isOpen: boolean;
    onClose: () => void;
    investigation: any;
    onSave: (id: string, data: any) => Promise<void>;
}

export function RecordResultModal({ isOpen, onClose, investigation, onSave }: RecordResultModalProps) {
    const [resultSummary, setResultSummary] = useState("");
    const [interpretation, setInterpretation] = useState("");
    const [isAbnormal, setIsAbnormal] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (investigation) {
            setResultSummary(investigation.result_summary || "");
            setInterpretation(investigation.interpretation || "");
            setIsAbnormal(investigation.is_abnormal || false);
        }
    }, [investigation]);

    if (!isOpen || !investigation) return null;

    const handleSubmit = async (newStatus: 'result_available' | 'reviewed') => {
        setLoading(true);
        try {
            await onSave(investigation.id, {
                status: newStatus,
                result_summary: resultSummary,
                is_abnormal: isAbnormal,
                interpretation: interpretation,
                completed_at: newStatus === 'result_available' ? new Date().toISOString() : investigation.completed_at,
                reviewed_at: newStatus === 'reviewed' ? new Date().toISOString() : investigation.reviewed_at,
            });
            onClose();
        } catch (error) {
            console.error("Save failed", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                <div className="flex justify-between items-center p-4 border-b">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">Record Result</h2>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">{investigation.test_name}</p>
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
                        <X className="h-5 w-5 text-gray-500" />
                    </button>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-100">
                        <div className="flex items-center gap-2">
                            {isAbnormal ? (
                                <AlertCircle className="h-5 w-5 text-red-500" />
                            ) : (
                                <CheckCircle className="h-5 w-5 text-green-500" />
                            )}
                            <span className={`text-sm font-bold ${isAbnormal ? 'text-red-700' : 'text-green-700'}`}>
                                {isAbnormal ? 'ABNORMAL FINDINGS' : 'NORMAL / WITHIN RANGE'}
                            </span>
                        </div>
                        <button
                            onClick={() => setIsAbnormal(!isAbnormal)}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all border-2 ${isAbnormal
                                ? 'bg-red-50 border-red-500 text-red-600 hover:bg-red-100'
                                : 'bg-green-50 border-green-500 text-green-600 hover:bg-green-100'
                                }`}
                        >
                            TOGGLE STATUS
                        </button>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1.5 block">Result Summary (Lab Values / Findings)</label>
                        <textarea
                            className="w-full h-32 border rounded-md p-3 text-sm focus:ring-2 focus:ring-blue-500 font-mono"
                            placeholder="e.g., Hb: 13.5 g/dL, WBC: 8500..."
                            value={resultSummary}
                            onChange={(e) => setResultSummary(e.target.value)}
                        />
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1.5 block">Clinical Interpretation / Notes</label>
                        <VoiceInputWrapper value={interpretation} onChange={setInterpretation} fieldName="investigation_interpretation">
                            <textarea
                                className="w-full h-24 border rounded-md p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                placeholder="Add your clinical interpretation here..."
                                value={interpretation}
                                onChange={(e) => setInterpretation(e.target.value)}
                            />
                        </VoiceInputWrapper>
                    </div>
                </div>

                <div className="p-4 bg-gray-50 flex justify-end gap-3 border-t">
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            className="text-blue-600 border-blue-200 hover:bg-blue-50"
                            disabled={loading}
                            onClick={() => handleSubmit('result_available')}
                        >
                            Save as Result Available
                        </Button>
                        <Button
                            disabled={loading}
                            onClick={() => handleSubmit('reviewed')}
                        >
                            {loading ? 'Saving...' : 'Mark as Reviewed'}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
