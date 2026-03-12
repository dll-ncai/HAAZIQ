export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

export class ApiError extends Error {
    constructor(public status: number, public data: any) {
        super(data?.message || data?.error?.message || (typeof data?.error === 'string' ? data.error : 'An API error occurred'));
        this.name = 'ApiError';
    }
}

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;

    const headers: Record<string, string> = {
        ...(options.headers as Record<string, string> || {})
    };

    // Fastify throws an error if Content-Type is json but the body is completely empty (e.g. GET/DELETE).
    if (options.body && typeof options.body === 'string') {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    }

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    if (!response.ok) {
        let errorData;
        try {
            errorData = await response.json();
        } catch {
            errorData = { error: { message: response.statusText } };
        }

        if (response.status === 401 && typeof window !== 'undefined') {
            // Handle token expiration globally if needed, e.g., trigger logout
            // We'll leave the actual logout logic to the AuthContext to avoid circular deps
            window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        }

        throw new ApiError(response.status, errorData);
    }

    if (response.status !== 204) {
        return response.json();
    }

    return {} as T;
}
