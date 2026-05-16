'use client';
import { useState, useEffect, Fragment } from 'react';
import { Card, Badge } from '@/components/ui';
import { Users, Activity, Navigation, FileText, Loader2, CheckCircle2, XCircle, BarChart3, TrendingUp, Download, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

const COLORS = ['#10b981', '#ef4444', '#f59e0b', '#3b82f6'];

export default function AdminDashboard() {
    const [stats, setStats] = useState<any>(null);
    const [ageStats, setAgeStats] = useState<any>(null);
    const [vettedCases, setVettedCases] = useState<any[]>([]);
    const [dispositionStats, setDispositionStats] = useState<any>(null);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(true);
    const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

    const toggleRow = (id: string) => {
        setExpandedRowId(expandedRowId === id ? null : id);
    };

    const fetchData = async (date: string) => {
        setLoading(true);
        try {
            const queryParams = `?date_from=${date}&date_to=${date}`;
            const [statsRes, ageRes, vettedRes, dispRes] = await Promise.all([
                fetchApi<any>(`/analytics/stats${queryParams}`),
                fetchApi<any>(`/analytics/age-stats${queryParams}`),
                fetchApi<any>(`/analytics/vetted-cases${queryParams}`),
                fetchApi<any>(`/analytics/dispositions${queryParams}`)
            ]);

            setStats(statsRes.data);
            setAgeStats(ageRes.data);
            setVettedCases(vettedRes.data);
            setDispositionStats(dispRes.data);
        } catch (err) {
            console.error("Failed to load admin dashboard data", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData(selectedDate);
    }, [selectedDate]);

    if (loading && !stats) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-3 text-lg text-gray-600">Loading district statistics...</span>
            </div>
        );
    }

    const qualityData = dispositionStats?.specialist_quality_breakdown?.map((item: any) => ({
        name: item.quality_rating === 'accurate' ? 'Correct' : 'Incorrect',
        value: item.count
    })) || [
            { name: 'Correct', value: dispositionStats?.specialist_feedback?.correct_count || 0 },
            { name: 'Incorrect', value: dispositionStats?.specialist_feedback?.incorrect_count || 0 }
        ];

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Islamabad DHO Dashboard</h2>
                    <p className="text-sm text-gray-500">System overview across all BHUs</p>
                </div>
                <div className="flex items-center space-x-3 bg-white p-2 rounded-lg border shadow-sm">
                    <Calendar className="h-4 w-4 text-gray-400" />
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="text-sm font-medium border-none focus:ring-0 text-gray-700 outline-none"
                    />
                </div>
            </div>

            {/* Top Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card className="flex flex-col items-center justify-center p-6 text-center">
                    <Users className="h-8 w-8 text-blue-600 mb-2" />
                    <p className="text-sm font-medium text-gray-500">Total Visits</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.total_visits ?? 0}</h3>
                </Card>
                <Card className="flex flex-col items-center justify-center p-6 text-center border-t-4 border-t-red-500">
                    <Activity className="h-8 w-8 text-red-500 mb-2" />
                    <p className="text-sm font-medium text-gray-500">Emergency Triages</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.emergency_triages ?? 0}</h3>
                </Card>
                <Card className="flex flex-col items-center justify-center p-6 text-center border-t-4 border-t-purple-500">
                    <Navigation className="h-8 w-8 text-purple-600 mb-2" />
                    <p className="text-sm font-medium text-gray-500">Outbound Referrals</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.outbound_referrals ?? 0}</h3>
                </Card>
                <Card className="flex flex-col items-center justify-center p-6 text-center border-t-4 border-t-green-500">
                    <FileText className="h-8 w-8 text-green-600 mb-2" />
                    <p className="text-sm font-medium text-gray-500">AI Acceptance Rate</p>
                    <h3 className="text-3xl font-bold text-gray-900">{stats?.ai_acceptance ?? '0%'}</h3>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* BHU Patient Load */}
                <Card className="lg:col-span-1">
                    <h3 className="text-lg font-semibold border-b pb-2 mb-4 flex items-center">
                        <TrendingUp className="mr-2 h-5 w-5 text-blue-600" />
                        BHU Patient Load
                    </h3>
                    <div className="space-y-4">
                        {(stats?.bhu_load || []).map((bhu: any, i: number) => (
                            <div key={i} className="flex justify-between items-center text-sm">
                                <span className="font-medium">{bhu.name}</span>
                                <span className="text-gray-500">{bhu.patients} patients</span>
                                <div className="w-24 bg-gray-200 rounded-full h-2">
                                    <div className={`bg-${bhu.color}-600 h-2 rounded-full`} style={{ width: `${bhu.percent}%` }}></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* Patient Age Demographics */}
                <Card className="lg:col-span-1">
                    <h3 className="text-lg font-semibold border-b pb-2 mb-4 flex items-center">
                        <Users className="mr-2 h-5 w-5 text-indigo-600" />
                        Patient Demographics
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 bg-gray-50 rounded-lg text-center">
                            <p className="text-xs text-gray-500 uppercase font-bold">Avg Age</p>
                            <p className="text-2xl font-bold text-indigo-700">{ageStats?.avg_age || 0}y</p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg text-center">
                            <p className="text-xs text-gray-500 uppercase font-bold">Std Dev</p>
                            <p className="text-2xl font-bold text-gray-700">±{ageStats?.std_age || 0}</p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg text-center">
                            <p className="text-xs text-gray-500 uppercase font-bold">Min Age</p>
                            <p className="text-2xl font-bold text-green-700">{ageStats?.min_age || 0}y</p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg text-center">
                            <p className="text-xs text-gray-500 uppercase font-bold">Max Age</p>
                            <p className="text-2xl font-bold text-red-700">{ageStats?.max_age || 0}y</p>
                        </div>
                    </div>
                    <p className="mt-4 text-xs text-center text-gray-400">Total Patients: {ageStats?.total_patients || 0}</p>
                </Card>

                {/* Clinical Quality Graph */}
                <Card className="lg:col-span-1">
                    <h3 className="text-lg font-semibold border-b pb-2 mb-4 flex items-center">
                        <BarChart3 className="mr-2 h-5 w-5 text-emerald-600" />
                        Clinical Quality
                    </h3>
                    <div className="h-48 w-full mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={qualityData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {qualityData.map((entry: any, index: number) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend verticalAlign="bottom" height={36} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-around text-center mt-2 text-sm">
                        <div>
                            <p className="text-emerald-600 font-bold">{dispositionStats?.specialist_feedback?.correct_count || 0}</p>
                            <p className="text-xs text-gray-500">Correct</p>
                        </div>
                        <div>
                            <p className="text-red-500 font-bold">{dispositionStats?.specialist_feedback?.incorrect_count || 0}</p>
                            <p className="text-xs text-gray-500">Incorrect</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Vetted Cases Table */}
            <Card>
                <div className="flex justify-between items-center border-b pb-2 mb-4">
                    <h3 className="text-lg font-semibold flex items-center">
                        <CheckCircle2 className="mr-2 h-5 w-5 text-blue-600" />
                        Detailed Vetted Cases
                    </h3>
                    <button
                        onClick={async () => {
                            try {
                                const baseUrl = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
                                const token = localStorage.getItem('access_token');
                                const url = `${baseUrl}/analytics/vetted-cases?export=csv&date_from=${selectedDate}&date_to=${selectedDate}`;

                                const response = await fetch(url, {
                                    headers: {
                                        'Authorization': `Bearer ${token}`
                                    }
                                });

                                if (!response.ok) throw new Error('Download failed');

                                const blob = await response.blob();
                                const downloadUrl = window.URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = downloadUrl;
                                a.download = `vetted_cases_${selectedDate}.csv`;
                                document.body.appendChild(a);
                                a.click();
                                window.URL.revokeObjectURL(downloadUrl);
                                document.body.removeChild(a);
                            } catch (err) {
                                console.error("CSV Download failed", err);
                                alert("Failed to download CSV. Please try again.");
                            }
                        }}
                        className="flex items-center text-xs font-medium bg-blue-50 text-blue-700 px-3 py-1.5 rounded-md hover:bg-blue-100 transition-colors border border-blue-200"
                    >
                        <Download className="h-3 w-3 mr-1.5" />
                        Download CSV
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider w-8"></th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">#</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Patient</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">MRN</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Initial Decision</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">AI Decision</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Final Decision</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Expert Decision</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Specialty</th>
                                <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Expert Status</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {vettedCases.length > 0 ? vettedCases.map((record, index) => (
                                <Fragment key={record.id}>
                                    <tr
                                        className={`hover:bg-gray-50 cursor-pointer transition-colors ${expandedRowId === record.id ? 'bg-blue-50/30' : ''}`}
                                        onClick={() => toggleRow(record.id)}
                                    >
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {expandedRowId === record.id ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-gray-500 font-medium">{index + 1}</td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div className="font-medium text-gray-900">{record.patient_name}</div>
                                            <div className="text-xs text-gray-500">{record.age_years}y</div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-gray-500">{record.mrn}</td>
                                        <td className="px-4 py-3 whitespace-nowrap capitalize">{record.gp_initial_decision?.replace('_', ' ')}</td>
                                        <td className="px-4 py-3 whitespace-nowrap capitalize text-blue-600">{record.ai_decision?.replace('_', ' ')}</td>
                                        <td className="px-4 py-3 whitespace-nowrap capitalize font-medium">{record.gp_final_decision?.replace('_', ' ')}</td>
                                        <td className="px-4 py-3 whitespace-nowrap capitalize text-indigo-600 font-semibold">{record.specialist_final_decision?.replace('_', ' ') || 'N/A'}</td>
                                        <td className="px-4 py-3 whitespace-nowrap text-gray-500">{record.specialty || 'N/A'}</td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {record.is_correct ? (
                                                <Badge variant="routine" className="bg-emerald-100 text-emerald-800 flex items-center w-fit">
                                                    <CheckCircle2 className="h-3 w-3 mr-1" /> Correct
                                                </Badge>
                                            ) : (
                                                <Badge variant="emergency" className="bg-red-100 text-red-800 flex items-center w-fit">
                                                    <XCircle className="h-3 w-3 mr-1" /> Incorrect
                                                </Badge>
                                            )}
                                        </td>
                                    </tr>
                                    {expandedRowId === record.id && (
                                        <tr className="bg-gray-50/50">
                                            <td colSpan={10} className="px-8 py-4">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded-xl border border-gray-200 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
                                                    <div className="space-y-4">
                                                        <div>
                                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Vitals & Assessment</h4>
                                                            <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100/50">
                                                                <p className="text-sm font-medium text-blue-900">{record.vitals || 'Vitals not recorded'}</p>
                                                                <p className="text-xs text-blue-600 mt-2 font-medium">Reason: <span className="text-blue-800">{record.reason_for_visit}</span></p>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Prescribed Medications</h4>
                                                            <div className="p-3 bg-teal-50/50 rounded-lg border border-teal-100/50">
                                                                <p className="text-sm italic text-teal-900">{record.medications || 'No medications prescribed'}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Doctor's Clinical Notes</h4>
                                                            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 max-h-32 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300">
                                                                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{record.clinical_notes || 'No clinical notes available'}</p>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Specialist Auditor Feedback</h4>
                                                            <div className={`p-3 rounded-lg border ${record.is_correct ? 'bg-emerald-50/50 border-emerald-100/50' : 'bg-red-50/50 border-red-100/50'}`}>
                                                                <p className={`text-sm font-medium ${record.is_correct ? 'text-emerald-900' : 'text-red-900'}`}>
                                                                    {record.specialist_comments || 'No additional comments provided.'}
                                                                </p>
                                                                <p className="text-[10px] text-gray-400 mt-2">Vetted on {new Date(record.specialist_reviewed_at).toLocaleString()}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            )) : (
                                <tr>
                                    <td colSpan={10} className="px-4 py-8 text-center text-gray-500 italic">
                                        No vetted cases found for {selectedDate}.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Original Capacity Card */}
            <Card>
                <h3 className="text-lg font-semibold border-b pb-2 mb-4">Tertiary Hospital Capacity</h3>
                <div className="space-y-4">
                    {(stats?.tertiary_capacity || []).map((h: any, i: number) => (
                        <div key={i} className="flex justify-between items-center text-sm">
                            <span className="font-medium">{h.name}</span>
                            <span className="text-gray-500">{h.status}</span>
                            <Badge variant={h.variant}>{h.badge}</Badge>
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
}
