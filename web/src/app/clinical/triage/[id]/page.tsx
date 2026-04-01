'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { AlertTriangle, CheckCircle, ArrowRight, Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { fetchApi } from '@/lib/api';

export default function TriageResult() {
    const router = useRouter();
    const params = useParams();
    const [loading, setLoading] = useState(true);
    const [triageData, setTriageData] = useState<any>(null);

    useEffect(() => {
        const fetchTriage = async () => {
            try {
                const res = await fetchApi<any>(`/clinical/triage/${params.id}`);
                setTriageData(res.data);
            } catch (err) {
                console.error("Failed to load triage data, using mock fallback", err);
            } finally {
                setLoading(false);
            }
        };
        fetchTriage();
    }, [params.id]);

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading AI assessment...</span>
            </div>
        );
    }

    // Use fetched data mappings correctly matching the triage_assessments table
    const riskLevel = triageData?.final_priority || triageData?.computed_priority || 'Pending Triage';
    const recommendation = triageData?.routing ? `${triageData.routing} (${triageData?.suggested_specialty || 'General'})` : 'Pending Evaluation';

    // Safely handle matched_rules which might be a JSON string or already an array of objects
    let ruleTriggered = 'N/A';
    try {
        const rules = typeof triageData?.matched_rules === 'string'
            ? JSON.parse(triageData.matched_rules)
            : triageData?.matched_rules;

        if (Array.isArray(rules) && rules.length > 0) {
            ruleTriggered = rules.map((r: any) => r.rule_name || r.name || r).join(', ');
        }
    } catch (e) {
        console.error("Error parsing matched_rules", e);
    }

    const aiRationale = 'Triage calculated based on latest clinical guidelines and vitals/symptoms scoring.';

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">Triage Assessment Complete</h2>
                <Button onClick={() => router.push('/reception/queue')}>Finish Triage & View Queue</Button>
            </div>

            <div className="bg-red-50 border-l-4 border-red-500 p-6 rounded-r-md flex items-start shadow-sm">
                <AlertTriangle className="h-8 w-8 text-red-500 mr-4 flex-shrink-0" />
                <div className="flex-1">
                    <div className="flex justify-between items-start mb-2">
                        <h3 className="text-lg font-bold text-red-800">{riskLevel}</h3>
                        <Badge variant="emergency">{recommendation}</Badge>
                    </div>
                    <p className="text-red-700 font-medium">Rule Triggered: {ruleTriggered}</p>
                    <p className="text-sm text-red-600 mt-2">
                        {aiRationale}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <h3 className="text-md font-semibold mb-4 border-b pb-2">Clinical Score Breakdown</h3>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between items-center">
                            <span className="text-gray-600">Vital Signs Score:</span>
                            <span className="font-bold text-gray-900">{triageData?.vital_score ?? 'N/A'}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-600">Symptom Score:</span>
                            <span className="font-bold text-gray-900">{triageData?.symptom_score ?? 'N/A'}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-600">Context Modifiers:</span>
                            <span className="font-bold text-gray-900">{triageData?.context_score ?? 'N/A'}</span>
                        </div>
                        <div className="pt-2 border-t flex justify-between items-center font-bold text-lg">
                            <span>Total Risk Score:</span>
                            <span className="text-gray-900">{triageData?.composite_score ?? 'N/A'}</span>
                        </div>
                    </div>
                </Card>

                <Card>
                    <h3 className="text-md font-semibold mb-4 border-b pb-2">Recommended Actions</h3>
                    <ul className="space-y-3 text-sm">
                        {(triageData?.actions || []).length > 0 ? (
                            triageData.actions.map((action: string, i: number) => (
                                <li key={i} className="flex items-start">
                                    <CheckCircle className="h-5 w-5 text-gray-400 mr-2 flex-shrink-0" />
                                    <span>{action}</span>
                                </li>
                            ))
                        ) : (
                            <li className="text-gray-500">No specific actions available to display yet.</li>
                        )}
                    </ul>
                </Card>
            </div>

            <p className="text-xs text-gray-400 text-center uppercase tracking-wider">
                ⚕️ AI Advisory — This is a decision-support tool. Clinical judgment must always take precedence.
            </p>
        </div>
    );
}
