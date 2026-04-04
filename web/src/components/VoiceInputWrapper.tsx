'use client';
import { useState } from 'react';
import { Mic, Square, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { useWhisper } from '@/hooks/useWhisper';
import { fetchApi } from '@/lib/api';
import { useParams } from 'next/navigation';

interface VoiceInputWrapperProps {
    value: string;
    onChange: (newValue: string) => void;
    children: React.ReactNode;
    placeholder?: string;
    fieldName?: string;
}

export function VoiceInputWrapper({ value, onChange, children }: VoiceInputWrapperProps) {
    const params = useParams();
    const [status, setStatus] = useState<'idle' | 'success' | 'error' | 'processing'>('idle');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const handleAudioComplete = async (audio: string) => {
        setStatus('processing');
        setErrorMsg(null);
        try {
            // If no ID is present (like on test pages), use a demo ID
            const visitId = params.id || 'demo-visit';
            const res = await fetchApi<any>(`/ai/transcribe-field/${visitId}`, {
                method: 'POST',
                body: JSON.stringify({ audio })
            });

            if (res.transcript) {
                const updatedValue = value ? `${value} ${res.transcript}` : res.transcript;
                onChange(updatedValue);
                setStatus('success');
                setTimeout(() => setStatus('idle'), 2000);
            }
        } catch (err: any) {
            console.error("Transcription failed", err);
            setStatus('error');
            setErrorMsg(err.message || "Server Error");
        }
    };

    const {
        isRecording,
        error: recorderError,
        startRecording,
        stopRecording
    } = useWhisper(handleAudioComplete);

    return (
        <div className="relative group w-full">
            {children}
            <div className="absolute right-2 top-2 flex items-center gap-1.5 overflow-hidden">
                {status === 'processing' && (
                    <div className="flex items-center text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100 animate-pulse transition-all">
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                        TRANSCRIBING...
                    </div>
                )}

                {status === 'success' && (
                    <div className="flex items-center text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-100 transition-all">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        INSERTED
                    </div>
                )}

                {(status === 'error' || recorderError) && (
                    <div className="flex items-center text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-100 transition-all" title={errorMsg || recorderError || ""}>
                        <AlertCircle className="h-3 w-3 mr-1" />
                        FAILED
                    </div>
                )}

                <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={status === 'processing'}
                    className={`p-1.5 rounded-md transition-all ${isRecording
                            ? 'bg-red-100 text-red-600 animate-pulse ring-2 ring-red-200'
                            : 'bg-gray-50 text-gray-400 hover:bg-blue-50 hover:text-blue-600 opacity-0 group-hover:opacity-100'
                        } ${status === 'processing' ? 'cursor-not-allowed grayscale' : ''}`}
                    title={isRecording ? "Stop Recording" : "Start Voice Input"}
                >
                    {isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </button>
            </div>
        </div>
    );
}


