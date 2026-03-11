'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Users, Calendar, LayoutDashboard, Stethoscope, FileText, Send, Settings, UserPlus, Inbox, List, BarChart2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Sidebar() {
    const pathname = usePathname();

    const navGroups = [
        {
            label: 'Reception',
            items: [
                { href: '/reception', icon: LayoutDashboard, label: 'Dashboard' },
                { href: '/reception/patients/new', icon: UserPlus, label: 'Register Patient' },
                { href: '/reception/patients', icon: Users, label: 'Patient Directory' },
                { href: '/reception/appointments', icon: Calendar, label: 'Appointments' },
                { href: '/reception/queue', icon: List, label: 'Walk-in Queue' },
            ]
        },
        {
            label: 'Clinical',
            items: [
                { href: '/clinical/intake', icon: FileText, label: 'Symptom Intake' },
                { href: '/clinical/vitals', icon: Activity, label: 'Vitals Entry' },
                { href: '/clinical/triage', icon: Activity, label: 'Triage Dashboard' },
            ]
        },
        {
            label: 'Doctor (BHU)',
            items: [
                { href: '/doctor', icon: Stethoscope, label: 'Doctor Dashboard' },
                { href: '/doctor/consult/abc-123', icon: Users, label: 'Active Consult' },
                { href: '/doctor/referrals/create', icon: Send, label: 'Create Referral' },
                { href: '/doctor/referrals/tracking', icon: Activity, label: 'Referral Tracking' },
            ]
        },
        {
            label: 'Specialist / Receiving',
            items: [
                { href: '/receiving/inbox', icon: Inbox, label: 'Receiving Inbox' },
                { href: '/receiving/review/def-456', icon: FileText, label: 'Review & Assign' },
                { href: '/receiving/feedback/def-456', icon: FileText, label: 'Submit Feedback' },
            ]
        },
        {
            label: 'Administration',
            items: [
                { href: '/admin', icon: LayoutDashboard, label: 'Admin Dashboard' },
                { href: '/admin/analytics', icon: BarChart2, label: 'Referral Analytics' },
            ]
        }
    ];

    return (
        <div className="flex h-screen w-64 flex-col border-r bg-gray-50 hidden md:flex fixed">
            <div className="flex h-16 items-center px-6 border-b bg-white">
                <span className="font-bold text-xl text-blue-700">HAAZIQ</span>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
                {navGroups.map((group, i) => (
                    <div key={i} className="mb-6 px-4">
                        <h3 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-gray-500">{group.label}</h3>
                        <div className="space-y-1">
                            {group.items.map((item) => {
                                const isExactMatch = pathname === item.href;
                                const isPrefixMatch = pathname?.startsWith(item.href + '/');

                                // Find the longest matching href to prevent parent folders from being highlighted
                                const allItems = navGroups.flatMap(g => g.items);
                                const bestMatch = allItems
                                    .filter(i => pathname === i.href || pathname?.startsWith(i.href + '/'))
                                    .sort((a, b) => b.href.length - a.href.length)[0];

                                const isActive = bestMatch?.href === item.href;

                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className={cn(
                                            "flex items-center rounded-md px-2 py-2 text-sm font-medium transition-colors",
                                            isActive
                                                ? "bg-blue-100 text-blue-700"
                                                : "text-gray-700 hover:bg-gray-200 hover:text-gray-900"
                                        )}
                                    >
                                        <item.icon className={cn("mr-3 h-5 w-5", isActive ? "text-blue-700" : "text-gray-400")} />
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
