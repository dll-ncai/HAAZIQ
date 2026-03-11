'use client';
import { Sidebar } from '@/components/Sidebar';
import { useAuth } from '@/components/AuthProvider';
import { usePathname } from 'next/navigation';

export function AppShell({ children }: { children: React.ReactNode }) {
    const { user, isLoading } = useAuth();
    const pathname = usePathname();

    const isLoginRoute = pathname === '/login';

    if (isLoading) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (isLoginRoute) {
        return <>{children}</>;
    }

    return (
        <div className="flex h-screen overflow-hidden">
            <Sidebar />
            <div className="flex-1 overflow-y-auto overflow-x-hidden w-full md:ml-64 bg-slate-50 min-h-screen">
                <header className="bg-white shadow-sm border-b h-16 flex items-center justify-between px-4 md:px-8 sticky top-0 z-10 w-full">
                    <h1 className="text-lg md:text-xl font-semibold text-gray-800 truncate pr-4">ISLAMABAD BHU NETWORK</h1>
                    <div className="flex items-center gap-2 md:gap-4 shrink-0">
                        <div className="text-sm hidden sm:block">
                            <span className="font-medium text-gray-700">
                                {user?.full_name || 'Guest User'} {user?.role ? `(${user.role})` : ''}
                            </span>
                        </div>
                        <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold shrink-0">
                            {user?.full_name ? user.full_name.substring(0, 2).toUpperCase() : 'G'}
                        </div>
                        <button
                            className="text-sm text-gray-500 hover:text-red-600 ml-2 font-medium"
                            onClick={() => {
                                localStorage.removeItem('access_token');
                                localStorage.removeItem('user');
                                window.location.href = '/login';
                            }}
                        >
                            Logout
                        </button>
                    </div>
                </header>
                <main className="p-4 md:p-8 w-full max-w-[100vw] md:max-w-none">
                    {children}
                </main>
            </div>
        </div>
    );
}
