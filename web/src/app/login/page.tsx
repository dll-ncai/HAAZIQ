'use client';
import { useState } from 'react';
import { Card, Button, Input } from '@/components/ui';
import { Activity } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

export default function LoginPage() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const data = await fetchApi<any>('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ username, password })
            });

            login(data.access_token, data.user);
        } catch (err: any) {
            setError(err.message || 'Login failed. Check credentials and ensure backend is running.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <Card className="max-w-md w-full space-y-8 p-10">
                <div className="flex justify-center flex-col items-center">
                    <div className="h-16 w-16 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                        <span className="text-white font-bold text-3xl">H</span>
                    </div>
                    <h2 className="mt-6 text-3xl font-extrabold text-gray-900">Sign in to HAAZIQ</h2>
                    <p className="mt-2 text-sm text-gray-600">
                        Telemedicine & Triage Network
                    </p>
                </div>

                <form className="mt-8 space-y-6" onSubmit={handleLogin}>
                    {error && (
                        <div className="bg-red-50 text-red-700 p-3 rounded-md text-sm border border-red-200">
                            {error}
                        </div>
                    )}

                    <div className="rounded-md shadow-sm space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
                            <Input
                                type="text"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="e.g. nadia.khan"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                            <Input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                            />
                        </div>
                    </div>

                    <div>
                        <Button
                            type="submit"
                            className="w-full text-lg py-3"
                            disabled={loading}
                        >
                            {loading ? 'Signing in...' : 'Sign in'}
                        </Button>
                    </div>

                    <div className="mt-4 text-xs text-center text-gray-500 bg-gray-50 p-3 rounded border">
                        <p className="font-semibold mb-2">Development Test Accounts:</p>
                        <ul className="text-left space-y-1">
                            <li><span className="font-mono bg-gray-200 px-1 rounded">nadia.khan</span> : Receptionist</li>
                            <li><span className="font-mono bg-gray-200 px-1 rounded">dr.farhan</span> : BHU Doctor</li>
                            <li><span className="font-mono bg-gray-200 px-1 rounded">dr.ayesha</span> : Specialist</li>
                            <li><span className="font-mono bg-gray-200 px-1 rounded">admin_isb</span> : Administrator</li>
                        </ul>
                        <p className="mt-2 text-gray-400 italic">Password: password123</p>
                    </div>
                </form>
            </Card>
        </div>
    );
}
