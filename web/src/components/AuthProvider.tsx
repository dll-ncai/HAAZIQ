'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { fetchApi } from '@/lib/api';

interface User {
    id: string;
    username: string;
    role: 'receptionist' | 'bhu_doctor' | 'specialist' | 'admin';
    facility_id?: string;
    full_name: string;
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    login: (token: string, userData: User) => void;
    logout: () => void;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    token: null,
    login: () => { },
    logout: () => { },
    isLoading: true
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        // Load auth state from local storage on mount
        const storedToken = localStorage.getItem('access_token');
        const storedUser = localStorage.getItem('user');

        if (storedToken && storedUser) {
            setToken(storedToken);
            try {
                setUser(JSON.parse(storedUser));
            } catch (e) {
                console.error("Failed to parse user from local storage");
            }
        }
        setIsLoading(false);

        // Listen for unauthorized events from api.ts
        const handleUnauthorized = () => {
            logout();
        };

        window.addEventListener('auth:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
    }, []);

    const login = (newToken: string, userData: User) => {
        localStorage.setItem('access_token', newToken);
        localStorage.setItem('user', JSON.stringify(userData));
        setToken(newToken);
        setUser(userData);

        // Redirect based on role
        if (userData.role === 'receptionist') router.push('/reception');
        else if (userData.role === 'bhu_doctor') router.push('/doctor');
        else if (userData.role === 'specialist') router.push('/receiving/inbox');
        else if (userData.role === 'admin') router.push('/admin');
        else router.push('/reception');
    };

    const logout = () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
        setToken(null);
        setUser(null);
        router.push('/login');
    };

    // Simple Route Protection
    useEffect(() => {
        if (!isLoading && !token && pathname !== '/login') {
            router.push('/login');
        } else if (!isLoading && token && pathname === '/login') {
            // If already logged in and visiting login, go to appropriate dashboard
            if (user?.role === 'receptionist') router.push('/reception');
            else if (user?.role === 'bhu_doctor') router.push('/doctor');
            else if (user?.role === 'specialist') router.push('/receiving/inbox');
            else if (user?.role === 'admin') router.push('/admin');
        }
    }, [isLoading, token, pathname, router, user]);

    return (
        <AuthContext.Provider value={{ user, token, login, logout, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
