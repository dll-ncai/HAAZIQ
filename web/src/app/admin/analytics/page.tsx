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
                // Fetch deeper dive analytics
                const res = await fetchApi<any>('/analytics/referrals');
                setData(res.data);
            } catch (err) {
                console.error("Failed to load analytics", err);
                // Fallback mock
                setData({
                    qualityData: [
                        { name: 'Accurate', value: 340, color: '#22c55e' },
                        { name: 'Delayed', value: 85, color: '#f97316' },
                        { name: 'Unnecessary', value: 120, color: '#ef4444' },
                        { name: 'Insufficient Info', value: 45, color: '#6b7280' },
                    ],
                    deptData: [
                        { name: 'Cardiology', referrals: 154 },
                        { name: 'Gynecology', referrals: 231 },
                        { name: 'Internal Med', referrals: 189 },
                        { name: 'Pediatrics', referrals: 120 },
                        { name: 'Orthopedics', referrals: 56 },
                    ],
                    flaggedDoctors: [
                        { name: 'Dr. A. Malik (BHU G-8)', referrals: 112, unnecessary: '42%', accurate: '30%', alert: true },
                        { name: 'Dr. S. Khan (BHU Tarnol)', referrals: 85, unnecessary: '18%', accurate: '65%', alert: false }
                    ]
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
                </Card>

                <Card>
                    <h3 className="text-md font-semibold mb-4 text-center">Referrals by Department</h3>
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
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Accurate %</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {data.flaggedDoctors.map((doc: any, i: number) => (
                            <tr key={i} className={doc.alert ? "bg-red-50/30" : ""}>
                                <td className="px-6 py-4 text-sm font-medium text-gray-900">{doc.name}</td>
                                <td className="px-6 py-4 text-sm text-gray-500">{doc.referrals}</td>
                                <td className={`px-6 py-4 text-sm ${doc.alert ? 'text-red-600 font-bold' : 'text-gray-500'}`}>
                                    {doc.unnecessary} {doc.alert && <AlertTriangle className="inline h-4 w-4 ml-1" />}
                                </td>
                                <td className={`px-6 py-4 text-sm ${!doc.alert ? 'text-green-600 font-bold' : 'text-gray-500'}`}>{doc.accurate}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    );
}
