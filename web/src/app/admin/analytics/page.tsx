'use client';
import { useState, useEffect } from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export default function AnalyticsDashboard() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchAnalytics = async () => {
            try {
                const res = await fetchApi<any>('/analytics/referrals');
                const raw = res.data;

                // Map Quality Data
                const qualityColors: Record<string, string> = {
                    accurate: '#22c55e',
                    delayed: '#f97316',
                    unnecessary: '#ef4444',
                    insufficient_information: '#6b7280'
                };
                const mappedQuality = (raw.quality_breakdown || []).map((q: any) => ({
                    name: q.quality_rating.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
                    value: q.count,
                    color: qualityColors[q.quality_rating] || '#3b82f6'
                }));

                // Map Dept Data
                const mappedDepts = (raw.by_department || []).map((d: any) => ({
                    name: d.department_name,
                    referrals: d.referral_count
                }));

                // Map Doctors
                const mappedDoctors = (raw.doctor_patterns || []).map((doc: any) => ({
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
            } catch (err) {
                console.error("Failed to load analytics", err);
                setData({
                    qualityData: [],
                    deptData: [],
                    flaggedDoctors: []
                });
            } finally {
                setLoading(false);
            }
        };
        fetchAnalytics();
    }, []);

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading referral metrics...</span>
            </div>
        );
    }

    const hasQualityData = data?.qualityData && data.qualityData.length > 0;
    const hasDeptData = data?.deptData && data.deptData.length > 0;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Referral Analytics</h2>
                    <p className="text-sm text-gray-500">Last 30 Days</p>
                </div>
                <Button variant="outline" onClick={() => alert('Downloading CSV report...')}>Export CSV</Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <h3 className="text-md font-semibold mb-4 text-center">Referral Quality Distribution</h3>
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
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="flex flex-wrap justify-center gap-4 mt-2">
                                {data.qualityData.map((d: any) => (
                                    <div key={d.name} className="flex items-center text-xs">
                                        <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: d.color }}></div>
                                        {d.name} ({(d.value / data.qualityData.reduce((acc: number, cur: any) => acc + cur.value, 0) * 100).toFixed(0)}%)
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="h-64 flex items-center justify-center text-gray-400">No quality data available</div>
                    )}
                </Card>

                <Card>
                    <h3 className="text-md font-semibold mb-4 text-center">Referrals by Department</h3>
                    {hasDeptData ? (
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={data.deptData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                                    <XAxis type="number" />
                                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 12 }} />
                                    <Tooltip />
                                    <Bar dataKey="referrals" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <div className="h-64 flex items-center justify-center text-gray-400">No department data available</div>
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
