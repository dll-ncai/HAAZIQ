'use client';
import { useState, useRef } from 'react';
import { Button } from './ui';
import { Mic, Square, Loader2 } from 'lucide-react';

interface VoiceRecorderProps {
    onComplete: (base64Audio: string) => void;
    isProcessing: boolean;
}

export function VoiceRecorder({ onComplete, isProcessing }: VoiceRecorderProps) {
    const [isRecording, setIsRecording] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    chunksRef.current.push(e.data);
                }
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                const reader = new FileReader();
                reader.readAsDataURL(blob);
                reader.onloadend = () => {
                    const base64data = reader.result as string;
                    // base64data is "data:audio/webm;base64,..."
                    const base64 = base64data.split(',')[1];
                    onComplete(base64);
                };

                // Stop all tracks to release microphone
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Failed to start recording", err);
            alert("Could not access microphone. Please check permissions.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    if (isProcessing) {
        return (
            <Button variant="outline" disabled className="w-full">
                <Loader2 className="h-4 w-4 mr-2 animate-spin text-blue-600" />
                Processing Consult...
            </Button>
        );
    }

    return (
        <div className="w-full">
            {!isRecording ? (
                <Button
                    variant="outline"
                    onClick={startRecording}
                    className="w-full border-blue-200 hover:bg-blue-50 text-blue-700"
                >
                    <Mic className="h-4 w-4 mr-2" /> Start Voice Consult
                </Button>
            ) : (
                <Button
                    variant="danger"
                    onClick={stopRecording}
                    className="w-full animate-pulse"
                >
                    <Square className="h-4 w-4 mr-2" /> Stop & Process Consult
                </Button>
            )}
        </div>
    );
}
