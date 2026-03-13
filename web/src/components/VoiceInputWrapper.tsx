'use client';
import { useState, useRef } from 'react';
import { Mic, Square, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useParams } from 'next/navigation';

interface VoiceInputWrapperProps {
    value: string;
    onChange: (newValue: string) => void;
    children: React.ReactNode;
    placeholder?: string;
    fieldName?: string;
}

export function VoiceInputWrapper({ value, onChange, children, fieldName }: VoiceInputWrapperProps) {
    const params = useParams();
    const [isRecording, setIsRecording] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            mediaRecorder.onstop = async () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                const reader = new FileReader();
                reader.readAsDataURL(blob);
                reader.onloadend = async () => {
                    const base64data = reader.result as string;
                    const audioBase64 = base64data.split(',')[1];
                    processAudio(audioBase64);
                };
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);
            setStatus('idle');
        } catch (err) {
            console.error("Mic access denied", err);
            setStatus('error');
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    const processAudio = async (audio: string) => {
        setIsProcessing(true);
        try {
            const res = await fetchApi<any>(`/ai/transcribe-field/${params.id}`, {
                method: 'POST',
                body: JSON.stringify({ audio, field_name: fieldName })
            });

            if (res.transcript) {
                const updatedValue = value ? `${value} ${res.transcript}` : res.transcript;
                onChange(updatedValue);
                setStatus('success');
                setTimeout(() => setStatus('idle'), 2000);
            }
        } catch (err) {
            console.error("Transcription failed", err);
            setStatus('error');
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="relative group w-full">
            {children}
            <div className="absolute right-2 top-2 flex items-center gap-1.5 overflow-hidden">
                {isProcessing && (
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
                {status === 'error' && (
                    <div className="flex items-center text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-100 transition-all">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        FAILED
                    </div>
                )}

                <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isProcessing}
                    className={`p-1.5 rounded-md transition-all ${isRecording
                            ? 'bg-red-100 text-red-600 animate-pulse ring-2 ring-red-200'
                            : 'bg-gray-50 text-gray-400 hover:bg-blue-50 hover:text-blue-600 opacity-0 group-hover:opacity-100'
                        } ${isProcessing ? 'cursor-not-allowed grayscale' : ''}`}
                    title={isRecording ? "Stop Recording" : "Start Voice Input"}
                >
                    {isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </button>
            </div>
        </div>
    );
}
