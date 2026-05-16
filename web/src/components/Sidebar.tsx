'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Users, Calendar, LayoutDashboard, Stethoscope, FileText, Send, Settings, UserPlus, Inbox, List, BarChart2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from './AuthProvider';

export function Sidebar() {
    const pathname = usePathname();

    const { user } = useAuth();

    const navGroups = [
        {
            label: 'Reception & Registry',
            items: [
                { href: '/reception', icon: LayoutDashboard, label: 'Reception Dashboard', exact: true, roles: ['receptionist', 'admin'] },
                { href: '/reception/patients/new', icon: UserPlus, label: 'Register Patient', roles: ['receptionist', 'admin'] },
                { href: '/reception/patients', icon: Users, label: 'Patient Directory', roles: ['receptionist', 'admin'] },
                { href: '/reception/appointments', icon: Calendar, label: 'Appointments', roles: ['receptionist', 'admin'] },
                { href: '/reception/queue', icon: List, label: 'Walk-in Queue', roles: ['receptionist', 'admin'] },
            ]
        },
        {
            label: 'Doctor (BHU)',
            items: [
                { href: '/doctor', icon: Stethoscope, label: 'Doctor Dashboard', exact: true, roles: ['bhu_doctor', 'admin'] },
                { href: '/doctor/completed', icon: FileText, label: 'Completed Consultations', roles: ['bhu_doctor', 'admin'] },
                { href: '/doctor/referrals/tracking', icon: Activity, label: 'Referral Tracking', roles: ['bhu_doctor', 'admin'] },
            ]
        },
        {
            label: 'Specialist Portal',
            items: [
                { href: '/receiving/inbox', icon: Inbox, label: 'Cases for Review', roles: ['specialist', 'admin'] },
            ]
        },
        {
            label: 'Administration',
            items: [
                { href: '/admin', icon: LayoutDashboard, label: 'Admin Dashboard', exact: true, roles: ['admin'] },
                { href: '/admin/analytics', icon: BarChart2, label: 'Referral Analytics', roles: ['admin'] },
            ]
        }
    ];

    const filteredGroups = navGroups
        .map(group => ({
            ...group,
            items: group.items.filter(item => !item.roles || (user && item.roles.includes(user.role)))
        }))
        .filter(group => group.items.length > 0);

    const getActiveHref = () => {
        // Map orphan routes to their parent categories
        if (pathname?.includes('/emergency-screening/')) return '/reception/appointments';
        if (pathname?.includes('/doctor/soap/') || pathname?.includes('/doctor/consult/') || pathname?.includes('/doctor/prescribe/')) return '/doctor';

        const allItems = filteredGroups.flatMap(g => g.items);
        const bestMatch = allItems
            .filter(i => {
                if (i.exact || i.href === '/') return pathname === i.href;
                return pathname === i.href || pathname?.startsWith(i.href + '/');
            })
            .sort((a, b) => b.href.length - a.href.length)[0];

        return bestMatch?.href;
    };

    const activeHref = getActiveHref();

    return (
        <div className="flex h-screen w-64 flex-col border-r bg-gray-50 hidden md:flex fixed">
            <div className="flex h-16 items-center px-6 border-b bg-white">
                <span className="font-bold text-xl text-blue-700">HAAZIQ</span>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
                {filteredGroups.length === 0 && (
                    <div className="px-6 py-4 text-sm text-gray-500 italic">No access to modules</div>
                )}
                {filteredGroups.map((group, i) => (
                    <div key={i} className="mb-6 px-4">
                        <h3 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-gray-500">{group.label}</h3>
                        <div className="space-y-1">
                            {group.items.map((item) => {
                                const isActive = activeHref === item.href;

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
