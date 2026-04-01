'use client';
import { Badge, Button } from './ui';
import { X, CheckCircle, AlertCircle, MessageSquare, Lightbulb } from 'lucide-react';

interface ReferralFeedbackModalProps {
    isOpen: boolean;
    onClose: () => void;
    referral: any;
}

export function ReferralFeedbackModal({ isOpen, onClose, referral }: ReferralFeedbackModalProps) {
    if (!isOpen || !referral) return null;

    const feedback = referral.feedback;
    if (!feedback) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                <div className="flex justify-between items-center p-4 border-b bg-gray-50">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">Specialist Feedback</h2>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">{referral.patient_name} • {referral.id}</p>
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-gray-200 rounded-lg transition-colors">
                        <X className="h-5 w-5 text-gray-500" />
                    </button>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto">
                    {/* Quality Rating */}
                    <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-100">
                        <span className="text-sm font-semibold text-blue-900 text-sm">Overall Quality Rating</span>
                        <Badge variant={feedback.quality_rating}>{feedback.quality_rating.toUpperCase()}</Badge>
                    </div>

                    {/* Adequacy Flags */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className={`p-3 rounded-lg border flex flex-col items-center text-center ${feedback.history_adequate ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                            {feedback.history_adequate ? <CheckCircle className="h-5 w-5 text-green-600 mb-1" /> : <AlertCircle className="h-5 w-5 text-red-600 mb-1" />}
                            <span className="text-[10px] uppercase font-bold text-gray-500">History</span>
                            <span className={`text-xs font-bold ${feedback.history_adequate ? 'text-green-700' : 'text-red-700'}`}>
                                {feedback.history_adequate ? 'ADEQUATE' : 'INSUFFICIENT'}
                            </span>
                        </div>
                        <div className={`p-3 rounded-lg border flex flex-col items-center text-center ${feedback.management_adequate ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                            {feedback.management_adequate ? <CheckCircle className="h-5 w-5 text-green-600 mb-1" /> : <AlertCircle className="h-5 w-5 text-red-600 mb-1" />}
                            <span className="text-[10px] uppercase font-bold text-gray-500">Management</span>
                            <span className={`text-xs font-bold ${feedback.management_adequate ? 'text-green-700' : 'text-red-700'}`}>
                                {feedback.management_adequate ? 'ADEQUATE' : 'INSUFFICIENT'}
                            </span>
                        </div>
                    </div>

                    {/* Clinical Feedback */}
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-gray-500 uppercase flex items-center">
                            <MessageSquare className="h-3 w-3 mr-1" /> Specialist Remarks
                        </h4>
                        <div className="p-4 bg-gray-50 rounded-lg border text-sm text-gray-800 italic whitespace-pre-wrap">
                            "{feedback.clinical_feedback || 'No specific remarks provided.'}"
                        </div>
                    </div>

                    {/* Improvement Suggestions */}
                    {feedback.improvement_suggestions && (
                        <div className="space-y-2">
                            <h4 className="text-xs font-bold text-gray-500 uppercase flex items-center">
                                <Lightbulb className="h-3 w-3 mr-1 text-yellow-600" /> Suggested Improvements
                            </h4>
                            <div className="p-4 bg-yellow-50/50 rounded-lg border border-yellow-100 text-sm text-gray-800">
                                {feedback.improvement_suggestions}
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-4 bg-gray-50 flex justify-end border-t">
                    <Button onClick={onClose}>Close Feedback</Button>
                </div>
            </div>
        </div>
    );
}
