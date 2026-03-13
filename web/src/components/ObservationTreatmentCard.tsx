'use client';
import { useState } from 'react';
import { Card, Button, Badge } from '@/components/ui';
import {
    Clock,
    Stethoscope,
    Syringe,
    Activity,
    ChevronRight,
    AlertTriangle,
    CheckCircle2,
    RotateCcw
} from 'lucide-react';
import { VoiceInputWrapper } from './VoiceInputWrapper';

interface ObservationTreatmentCardProps {
    observation: any;
    treatments: any[];
    monitoring: any[];
    onUpdateRetention: (data: any) => Promise<void>;
    onAddTreatment: () => void;
    onAddMonitoring: () => void;
    onSetOutcome: (outcome: string, notes: string) => Promise<void>;
}

export function ObservationTreatmentCard({
    observation,
    treatments,
    monitoring,
    onUpdateRetention,
    onAddTreatment,
    onAddMonitoring,
    onSetOutcome
}: ObservationTreatmentCardProps) {
    const [showOutcomeForm, setShowOutcomeForm] = useState(false);
    const [outcome, setOutcome] = useState('discharged');
    const [outcomeNotes, setOutcomeNotes] = useState('');

    const record = observation?.record;
    const isRetained = record && record.retention_type !== 'none';

    return (
        <Card className="overflow-hidden border-orange-100">
            <div className="flex justify-between items-center p-4 bg-orange-50/50 border-b border-orange-100">
                <div className="flex items-center">
                    <Stethoscope className="h-5 w-5 mr-2 text-orange-600" />
                    <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider">Observation & Treatment</h3>
                </div>
                {!isRetained ? (
                    <div className="flex space-x-2">
                        <Button size="sm" variant="outline" onClick={() => onUpdateRetention({ retention_type: 'observation', reason_for_retention: 'Clinical assessment required' })}>
                            Retain for Observation
                        </Button>
                        <Button size="sm" className="bg-orange-600 hover:bg-orange-700" onClick={() => onUpdateRetention({ retention_type: 'treatment', reason_for_retention: 'Immediate stabilization required' })}>
                            Retain for Treatment
                        </Button>
                    </div>
                ) : (
                    <Badge variant="priority" className="bg-orange-100 text-orange-800 border-orange-200">
                        {record.retention_type.toUpperCase()} IN PROGRESS
                    </Badge>
                )}
            </div>

            <div className="p-4 space-y-6">
                {isRetained ? (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Retention Info */}
                            <div className="bg-white border rounded-lg p-3 space-y-2">
                                <h4 className="text-xs font-bold text-gray-400 uppercase">Retention Context</h4>
                                <p className="text-sm text-gray-700 font-medium">{record.reason_for_retention || 'No reason provided'}</p>
                                <div className="flex items-center text-xs text-gray-500">
                                    <Clock className="h-3 w-3 mr-1" />
                                    <span>Estimated: {record.estimated_duration_minutes || '30'} mins</span>
                                    <span className="mx-2">•</span>
                                    <span>Reassess at: {record.reassessment_at ? new Date(record.reassessment_at).toLocaleTimeString() : 'TBD'}</span>
                                </div>
                            </div>

                            {/* Monitoring */}
                            <div className="bg-white border rounded-lg p-3">
                                <div className="flex justify-between items-center mb-2">
                                    <h4 className="text-xs font-bold text-gray-400 uppercase">Active Monitoring</h4>
                                    <button onClick={onAddMonitoring} className="text-[10px] text-blue-600 font-bold hover:underline">+ ADD NEW</button>
                                </div>
                                <div className="space-y-2">
                                    {monitoring.length > 0 ? monitoring.map((m, idx) => (
                                        <div key={idx} className="flex justify-between items-center text-xs p-1.5 bg-indigo-50/50 rounded border border-indigo-100">
                                            <div className="flex items-center">
                                                <Activity className="h-3 w-3 mr-1.5 text-indigo-500" />
                                                <span className="font-medium text-indigo-900">{m.parameter.toUpperCase()}</span>
                                            </div>
                                            <span className="text-indigo-600 font-bold">Q{m.frequency_minutes}m</span>
                                        </div>
                                    )) : (
                                        <p className="text-xs text-gray-400 italic">No monitoring instructions set.</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Treatment Log */}
                        <div>
                            <div className="flex justify-between items-center mb-2 px-1">
                                <h4 className="text-xs font-bold text-gray-500 uppercase flex items-center">
                                    <Syringe className="h-4 w-4 mr-1 text-blue-500" /> Facility Treatment Log
                                </h4>
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onAddTreatment}>+ Record Treatment</Button>
                            </div>
                            <div className="border rounded-lg overflow-hidden">
                                {treatments.length > 0 ? (
                                    <table className="w-full text-xs">
                                        <thead className="bg-gray-50 text-gray-500">
                                            <tr>
                                                <th className="px-3 py-2 text-left font-semibold">Time</th>
                                                <th className="px-3 py-2 text-left font-semibold">Treatment</th>
                                                <th className="px-3 py-2 text-left font-semibold">Dose/Route</th>
                                                <th className="px-3 py-2 text-left font-semibold">By</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {treatments.map((t, idx) => (
                                                <tr key={idx} className="hover:bg-gray-50">
                                                    <td className="px-3 py-2 text-gray-500">{new Date(t.administered_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                                                    <td className="px-3 py-2 font-medium text-gray-900">{t.treatment_name}</td>
                                                    <td className="px-3 py-2 text-gray-600">{t.dosage} via {t.route}</td>
                                                    <td className="px-3 py-2 text-gray-500">{t.administered_by_name || 'Staff'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <div className="p-4 text-center text-gray-400 italic text-xs">No treatments recorded yet.</div>
                                )}
                            </div>
                        </div>

                        {/* Outcome / Reassessment */}
                        <div className="pt-2 border-t">
                            {!showOutcomeForm ? (
                                <Button className="w-full bg-green-600 hover:bg-green-700 h-10" onClick={() => setShowOutcomeForm(true)}>
                                    Process Reassessment & Outcome <ChevronRight className="ml-2 h-4 w-4" />
                                </Button>
                            ) : (
                                <div className="bg-gray-50 border rounded-lg p-4 space-y-4">
                                    <h4 className="text-sm font-bold text-gray-900 flex items-center">
                                        <CheckCircle2 className="h-4 w-4 mr-2 text-green-600" /> Clinical Outcome
                                    </h4>
                                    <div className="grid grid-cols-2 gap-2">
                                        {['discharged', 'continue_observation', 'escalate_treatment', 'referred'].map((opt) => (
                                            <button
                                                key={opt}
                                                onClick={() => setOutcome(opt)}
                                                className={`p-2 border rounded-md text-xs font-bold uppercase transition-all ${outcome === opt
                                                    ? 'bg-white border-green-500 text-green-700 shadow-sm ring-1 ring-green-500'
                                                    : 'bg-white text-gray-500 hover:border-gray-300'
                                                    }`}
                                            >
                                                {opt.replace('_', ' ')}
                                            </button>
                                        ))}
                                    </div>
                                    <VoiceInputWrapper value={outcomeNotes} onChange={setOutcomeNotes} fieldName="observation_outcome">
                                        <textarea
                                            className="w-full border rounded-md p-3 text-sm h-20 bg-white focus:ring-2 focus:ring-orange-500 focus:outline-none"
                                            placeholder="Add outcome notes..."
                                            value={outcomeNotes}
                                            onChange={e => setOutcomeNotes(e.target.value)}
                                        />
                                    </VoiceInputWrapper>
                                    <div className="flex space-x-2">
                                        <Button variant="outline" className="flex-1" onClick={() => setShowOutcomeForm(false)}>Cancel</Button>
                                        <Button className="flex-1 bg-green-600" onClick={() => onSetOutcome(outcome, outcomeNotes)}>Submit Final Outcome</Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="bg-gray-50 border border-dashed rounded-lg p-8 text-center space-y-2">
                        <AlertTriangle className="h-8 w-8 text-orange-300 mx-auto" />
                        <p className="text-sm text-gray-500 font-medium">Patient is not currently under observation.</p>
                        <p className="text-xs text-gray-400">Select an option above if clinical stabilization or monitoring is required.</p>
                    </div>
                )}
            </div>
        </Card>
    );
}
