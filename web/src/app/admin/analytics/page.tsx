'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { AlertTriangle, Loader2, Calendar, UserCheck, UserX, Brain, TrendingUp, CheckCircle, XCircle } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export default function AnalyticsDashboard() {
    const [data, setData] = useState<any>(null);
    const [dispositionData, setDispositionData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [dateFrom, setDateFrom] = useState(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);

    const fetchAnalytics = async () => {
        setLoading(true);
        try {
            const query = `?date_from=${dateFrom}T00:00:00Z&date_to=${dateTo}T23:59:59Z`;
            const [referralRes, dispositionRes] = await Promise.all([
                fetchApi<any>(`/analytics/referrals${query}`),
                fetchApi<any>(`/analytics/dispositions${query}`)
            ]);

            const rawReferrals = referralRes.data;
            const rawDispositions = dispositionRes.data;

            // Map Referral Quality Data (Fallback to dispositions if empty)
            const qualityColors: Record<string, string> = {
                accurate: '#22c55e',
                delayed: '#f97316',
                unnecessary: '#ef4444',
                insufficient_information: '#6b7280'
            };

            let qualitySource = (rawReferrals.quality_breakdown || []).length > 0 ?
                rawReferrals.quality_breakdown :
                (rawDispositions.specialist_quality_breakdown || []);

            const mappedQuality = qualitySource.map((q: any) => ({
                name: q.quality_rating ?
                    q.quality_rating.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) :
                    'Unknown',
                value: q.count,
                color: qualityColors[q.quality_rating] || '#3b82f6'
            }));

            // Map Dept Data (Fallback to dispositions if empty)
            let deptSource = (rawReferrals.by_department || []).length > 0 ?
                rawReferrals.by_department :
                (rawDispositions.referrals_by_specialty || []);

            const mappedDepts = deptSource.map((d: any) => ({
                name: d.department_name || 'General',
                referrals: d.referral_count
            }));

            // Map Doctors
            const mappedDoctors = (rawReferrals.doctor_patterns || []).map((doc: any) => ({
                name: doc.doctor_name,
                referrals: doc.total_referrals,
                unnecessary: `${doc.unnecessary_rate_pct}%`,
                accurate: doc.accurate_count,
                alert: parseFloat(doc.unnecessary_rate_pct) > 30
            }));

            setData({
                qualityData: mappedQuality,
                deptData: mappedDepts,
                flaggedDoctors: mappedDoctors
            });

            // Map Disposition Data for Chart
            const dispColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
            const mappedDispCategories = (rawDispositions.decisions_per_category || []).map((d: any, i: number) => ({
                name: d.category ?
                    d.category.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) :
                    'Unknown',
                value: d.count,
                color: dispColors[i % dispColors.length]
            }));

            setDispositionData({
                ...rawDispositions,
                chartData: mappedDispCategories
            });

        } catch (err) {
            console.error("Failed to load analytics", err);
            setData({
                qualityData: [],
                deptData: [],
                flaggedDoctors: []
            });
            setDispositionData(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnalytics();
    }, [dateFrom, dateTo]);

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading system metrics...</span>
            </div>
        );
    }

    const hasQualityData = data?.qualityData && data.qualityData.length > 0;
    const hasDeptData = data?.deptData && data.deptData.length > 0;

    const renderAccuracyBar = (title: string, correct: number, incorrect: number, total: number, sublabel?: string) => {
        const correctPct = total > 0 ? (correct / total) * 100 : 0;
        const incorrectPct = total > 0 ? (incorrect / total) * 100 : 0;

        return (
            <div className="space-y-2">
                <div className="flex justify-between items-baseline mb-1">
                    <div className="flex flex-col">
                        <span className="text-xs font-bold text-gray-700">{title}</span>
                        {sublabel && <span className="text-[10px] text-gray-400 leading-tight">{sublabel}</span>}
                    </div>
                    <span className="text-xs font-medium text-gray-500">N={total}</span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-gray-100">
                    <div style={{ width: `${correctPct}%` }} className="bg-green-500" title={`Correct: ${correct}`} />
                    <div style={{ width: `${incorrectPct}%` }} className="bg-red-400" title={`Incorrect: ${incorrect}`} />
                </div>
                <div className="flex justify-between text-[9px] text-gray-400 font-medium">
                    <span className="flex items-center"><div className="mr-1 h-1.5 w-1.5 rounded-full bg-green-500" /> {correctPct.toFixed(0)}% Correct</span>
                    <span className="flex items-center"><div className="mr-1 h-1.5 w-1.5 rounded-full bg-red-400" /> {incorrectPct.toFixed(0)}% Incorrect</span>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">System Performance Analytics</h2>
                    <p className="text-sm text-gray-500">Clinical decision patterns & AI impact</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center bg-white border rounded-lg px-3 py-1.5 shadow-sm">
                        <Calendar className="h-4 w-4 text-gray-400 mr-2" />
                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value)}
                            className="text-sm border-none focus:ring-0 p-0"
                        />
                        <span className="mx-2 text-gray-400">to</span>
                        <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value)}
                            className="text-sm border-none focus:ring-0 p-0"
                        />
                    </div>
                    <Button variant="outline" onClick={() => alert('Downloading CSV report...')}>Export CSV</Button>
                </div>
            </div>

            {dispositionData && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="p-4 flex flex-col items-center justify-center text-center">
                        <TrendingUp className="h-6 w-6 text-blue-500 mb-2" />
                        <p className="text-xs font-medium text-gray-500 uppercase">Total Patients</p>
                        <h4 className="text-2xl font-bold">{dispositionData.patient_count}</h4>
                    </Card>
                    <Card className="p-4 flex flex-col items-center justify-center text-center">
                        <Brain className="h-6 w-6 text-purple-500 mb-2" />
                        <p className="text-xs font-medium text-gray-500 uppercase">Doctor Overrides (After AI)</p>
                        <h4 className="text-2xl font-bold">{dispositionData.changed_after_ai_count}</h4>
                        <p className="text-[10px] text-gray-400">Decisions changed via AI help</p>
                    </Card>
                    <Card className="p-4 flex flex-col items-center justify-center text-center border-l-4 border-green-500">
                        <UserCheck className="h-6 w-6 text-green-500 mb-2" />
                        <p className="text-xs font-medium text-gray-500 uppercase">Specialist Correct</p>
                        <h4 className="text-2xl font-bold">{dispositionData.specialist_feedback.correct_count}</h4>
                    </Card>
                    <Card className="p-4 flex flex-col items-center justify-center text-center border-l-4 border-red-500">
                        <UserX className="h-6 w-6 text-red-500 mb-2" />
                        <p className="text-xs font-medium text-gray-500 uppercase">Specialist Incorrect</p>
                        <h4 className="text-2xl font-bold">{dispositionData.specialist_feedback.incorrect_count}</h4>
                    </Card>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6">
                    <h3 className="text-md font-semibold mb-6 flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-blue-500" />
                        Doctor Final Decisions
                    </h3>
                    {dispositionData?.chartData?.length > 0 ? (
                        <>
                            <div className="h-64 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={dispositionData.chartData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={2} dataKey="value">
                                            {dispositionData.chartData.map((entry: any, index: number) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                        <Legend />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </>
                    ) : (
                        <div className="h-64 flex items-center justify-center text-gray-400">No disposition data available</div>
                    )}
                </Card>

                <Card className="p-6">
                    <h3 className="text-md font-semibold mb-6 flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                        Referral Quality Distribution
                    </h3>
                    {hasQualityData ? (
                        <>
                            <div className="h-64 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={data.qualityData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                                            {data.qualityData.map((entry: any, index: number) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                        <Legend />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </>
                    ) : (
                        <div className="h-64 flex items-center justify-center text-gray-400">No quality data available</div>
                    )}
                </Card>
            </div>

            <Card className="p-0 overflow-hidden">
                <div className="p-4 border-b bg-gray-50 flex justify-between items-center">
                    <h3 className="text-md font-semibold text-gray-800 flex items-center gap-2">
                        <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Specialist Vetting Breakdown</Badge>
                        Referrals vs. Managed In-House
                    </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6">
                    <div className="space-y-6">
                        <div className="p-4 bg-green-50/50 rounded-xl border border-green-100">
                            <h4 className="text-sm font-bold text-green-800 mb-4 flex items-center gap-2">
                                <TrendingUp className="h-4 w-4" /> REFERRED PATIENTS (Vetted)
                            </h4>
                            {renderAccuracyBar("Referral Accuracy",
                                dispositionData?.vetted_referrals?.correct_count,
                                dispositionData?.vetted_referrals?.incorrect_count,
                                dispositionData?.vetted_referrals?.total
                            )}
                        </div>
                        <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                            <h4 className="text-sm font-bold text-blue-800 mb-4 flex items-center gap-2">
                                <UserCheck className="h-4 w-4" /> MANAGED AT BHU (Vetted)
                            </h4>
                            {renderAccuracyBar("Non-Referral Accuracy",
                                dispositionData?.vetted_non_referrals?.correct_count,
                                dispositionData?.vetted_non_referrals?.incorrect_count,
                                dispositionData?.vetted_non_referrals?.total
                            )}
                        </div>
                    </div>
                    <div className="flex flex-col justify-center space-y-4">
                        <div className="p-4 border rounded-xl bg-white shadow-sm">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm text-gray-600 font-medium">Total Vetted Cases</span>
                                <Badge variant="outline" className="font-bold">
                                    {(dispositionData?.vetted_referrals?.total || 0) + (dispositionData?.vetted_non_referrals?.total || 0)}
                                </Badge>
                            </div>
                            <p className="text-xs text-gray-400 italic">
                                Breakdown of decisions that received specialist review. "Correct" means the specialist agreed with the doctor's final choice.
                            </p>
                        </div>
                    </div>
                </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-0 overflow-hidden border-orange-200">
                    <div className="p-4 border-b bg-orange-50/50 flex justify-between items-center">
                        <h3 className="text-md font-semibold text-orange-900 flex items-center gap-2">
                            <Brain className="h-5 w-5 text-orange-600" />
                            AI Influence Detailed Analysis
                        </h3>
                    </div>
                    <div className="p-6 space-y-8">
                        <div>
                            <div className="flex justify-between items-end mb-4">
                                <div>
                                    <h4 className="font-bold text-gray-800">GP Overrides</h4>
                                    <p className="text-[10px] text-gray-500">Decisions changed after AI recommendation</p>
                                </div>
                                <Badge variant="secondary" className="bg-purple-100 text-purple-700">{dispositionData?.changed_after_ai_count || 0} cases</Badge>
                            </div>
                            {dispositionData?.changed_ai_impact?.total_changed_with_feedback > 0 ?
                                renderAccuracyBar("Override Accuracy",
                                    dispositionData.changed_ai_impact.correct_count,
                                    dispositionData.changed_ai_impact.incorrect_count,
                                    dispositionData.changed_ai_impact.total_changed_with_feedback
                                ) : (
                                    <div className="h-10 flex items-center justify-center text-gray-400 text-[10px] italic bg-gray-50 rounded">No specialist feedback for overrides</div>
                                )}
                        </div>

                        <div className="pt-6 border-t flex flex-col gap-6">
                            <div>
                                <h4 className="font-bold text-gray-800 mb-4">GP Stayed Original</h4>
                                <div className="space-y-6 pl-4 border-l-2 border-gray-100">
                                    {renderAccuracyBar(
                                        "AI AGREED",
                                        dispositionData?.stayed_ai_impact?.agreed?.correct_count,
                                        dispositionData?.stayed_ai_impact?.agreed?.incorrect_count,
                                        dispositionData?.stayed_ai_impact?.agreed?.total,
                                        "AI recommendation matched the GP initial decision"
                                    )}
                                    {renderAccuracyBar(
                                        "AI DISAGREED",
                                        dispositionData?.stayed_ai_impact?.disagreed?.correct_count,
                                        dispositionData?.stayed_ai_impact?.disagreed?.incorrect_count,
                                        dispositionData?.stayed_ai_impact?.disagreed?.total,
                                        "GP ignored AI variation and stayed with original decision"
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </Card>

                <Card className="p-0 overflow-hidden">
                    <div className="p-4 border-b bg-gray-50">
                        <h3 className="text-md font-semibold text-gray-800 flex items-center gap-2">
                            <TrendingUp className="h-5 w-5 text-blue-500" />
                            Referrals by Department
                        </h3>
                    </div>
                    {hasDeptData ? (
                        <div className="p-6 h-80 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={data.deptData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                                    <XAxis type="number" />
                                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 11 }} />
                                    <Tooltip />
                                    <Bar dataKey="referrals" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <div className="h-80 flex items-center justify-center text-gray-400">No department data available</div>
                    )}
                </Card>
            </div>

            <Card className="p-0 overflow-x-auto mt-6">
                <div className="p-4 border-b bg-gray-50 min-w-max">
                    <h3 className="text-lg font-semibold text-gray-800">Doctor Referral Patterns (Flagged)</h3>
                </div>
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-white">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Doctor</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Referrals</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Unnecessary %</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Accurate Count</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {(data?.flaggedDoctors || []).length > 0 ? (
                            data.flaggedDoctors.map((doc: any, i: number) => (
                                <tr key={i} className={doc.alert ? "bg-red-50/30" : ""}>
                                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{doc.name}</td>
                                    <td className="px-6 py-4 text-sm text-gray-500">{doc.referrals}</td>
                                    <td className={`px-6 py-4 text-sm ${doc.alert ? 'text-red-600 font-bold' : 'text-gray-500'}`}>
                                        {doc.unnecessary} {doc.alert && <AlertTriangle className="inline h-4 w-4 ml-1" />}
                                    </td>
                                    <td className={`px-6 py-4 text-sm ${doc.accurate > 0 ? 'text-green-600 font-bold' : 'text-gray-500'}`}>{doc.accurate}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={4} className="px-6 py-8 text-center text-gray-400 text-sm">No doctor patterns identified</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </Card>
        </div>
    );
}
