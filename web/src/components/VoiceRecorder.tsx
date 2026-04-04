'use client';
import { Button } from './ui';
import { Mic, Square, Loader2 } from 'lucide-react';
import { useWhisper } from '@/hooks/useWhisper';

interface VoiceRecorderProps {
    onComplete: (base64Audio: string) => void;
    isProcessing?: boolean;
}

export function VoiceRecorder({ onComplete, isProcessing }: VoiceRecorderProps) {
    const {
        isRecording,
        error,
        startRecording,
        stopRecording
    } = useWhisper(onComplete);

    if (error) {
        return (
            <Button variant="danger" onClick={startRecording} className="w-full">
                <Mic className="h-4 w-4 mr-2" /> Error: Retry Mic
            </Button>
        );
    }

    if (isProcessing) {
        return (
            <Button variant="outline" disabled className="w-full bg-blue-50/50 border-blue-200">
                <Loader2 className="h-4 w-4 mr-2 animate-spin text-blue-600" />
                Processing...
            </Button>
        );
    }

    return (
        <div className="w-full">
            {!isRecording ? (
                <Button
                    variant="outline"
                    onClick={startRecording}
                    className="w-full border-blue-200 hover:bg-blue-50 text-blue-700 shadow-sm"
                >
                    <Mic className="h-4 w-4 mr-2" /> Start Voice Consult
                </Button>
            ) : (
                <Button
                    variant="danger"
                    onClick={stopRecording}
                    className="w-full animate-pulse shadow-md ring-2 ring-red-100"
                >
                    <Square className="h-4 w-4 mr-2 fill-current" /> Stop & Process
                </Button>
            )}
        </div>
    );
}


