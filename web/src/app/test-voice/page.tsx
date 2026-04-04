'use client';
import { useState } from 'react';
import { Card, Badge, Input, Button } from '@/components/ui';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';
import { Mic, Info, CheckCircle2, Server } from 'lucide-react';

export default function TestVoicePage() {
    const [text, setText] = useState('');
    const [secondText, setSecondText] = useState('');

    return (
        <div className="max-w-3xl mx-auto py-12 px-4 space-y-8">
            <div className="text-center space-y-2">
                <h1 className="text-3xl font-bold text-gray-900 tracking-tight">System Whisper Test</h1>
                <p className="text-gray-500">Verify server-side speech-to-text functionality</p>
            </div>

            <Card className="border-blue-100 bg-blue-50/20">
                <div className="flex gap-4 items-start">
                    <div className="bg-blue-100 p-3 rounded-xl">
                        <Server className="h-6 w-6 text-blue-600" />
                    </div>
                    <div className="space-y-4">
                        <h2 className="text-lg font-semibold text-blue-900">How to test:</h2>
                        <ul className="space-y-3 text-sm text-blue-800">
                            <li className="flex items-center gap-2">
                                <span className="flex-none w-5 h-5 rounded-full bg-blue-200 flex items-center justify-center text-[10px] font-bold">1</span>
                                Click the <Mic className="h-4 w-4 inline mx-1" /> icon inside any input field.
                            </li>
                            <li className="flex items-center gap-2">
                                <span className="flex-none w-5 h-5 rounded-full bg-blue-200 flex items-center justify-center text-[10px] font-bold">2</span>
                                Speak clearly. When done, click the red stop button.
                            </li>
                            <li className="flex items-center gap-2">
                                <span className="flex-none w-5 h-5 rounded-full bg-blue-200 flex items-center justify-center text-[10px] font-bold">3</span>
                                <strong>Server Processing:</strong> The audio is sent to your local system for immediate transcription.
                            </li>
                            <li className="flex items-center gap-2">
                                <span className="flex-none w-5 h-5 rounded-full bg-blue-200 flex items-center justify-center text-[10px] font-bold">4</span>
                                The transcription appears in the field without any browser-side model downloads.
                            </li>
                        </ul>
                    </div>
                </div>
            </Card>

            <div className="grid gap-6">
                <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700 ml-1">Main Clinical Complaint</label>
                    <VoiceInputWrapper value={text} onChange={setText}>
                        <Input 
                            value={text} 
                            onChange={(e) => setText(e.target.value)}
                            placeholder="Try clicking the mic and speaking your complaint..."
                            className="h-12 text-lg shadow-sm"
                        />
                    </VoiceInputWrapper>
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700 ml-1">Medication History</label>
                    <VoiceInputWrapper value={secondText} onChange={setSecondText}>
                        <Input 
                            value={secondText} 
                            onChange={(e) => setSecondText(e.target.value)}
                            placeholder="List medications via voice..."
                            className="h-12 shadow-sm"
                        />
                    </VoiceInputWrapper>
                </div>
            </div>

            <div className="pt-6 border-t flex justify-between items-center text-xs text-gray-400">
                <span className="flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                    Running Local Whisper Engine (System-Level)
                </span>
                <span>HAAZIQ AI Intelligence</span>
            </div>
        </div>
    );
}

