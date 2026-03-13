import React from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, children }: { className?: string, children: React.ReactNode }) {
    return <div className={cn('bg-white rounded-lg shadow-sm border border-gray-100 p-6', className)}>{children}</div>;
}

export function Badge({ children, variant = 'default', className }: { children: React.ReactNode, variant?: 'default' | 'routine' | 'priority' | 'urgent' | 'emergency' | 'accurate' | 'delayed' | 'unnecessary' | 'insufficient' | 'success' | 'outline' | 'pending', className?: string }) {
    const variants = {
        default: 'bg-gray-100 text-gray-800',
        routine: 'bg-green-100 text-green-800',
        priority: 'bg-yellow-100 text-yellow-800',
        urgent: 'bg-orange-100 text-orange-800',
        emergency: 'bg-red-100 text-red-800',
        accurate: 'bg-green-100 text-green-800',
        delayed: 'bg-orange-100 text-orange-800',
        unnecessary: 'bg-red-100 text-red-800',
        insufficient: 'bg-gray-200 text-gray-800',
        success: 'bg-green-100 text-green-800',
        outline: 'border border-gray-200 text-gray-600 bg-transparent',
        pending: 'bg-blue-50 text-blue-700 border border-blue-100',
    };
    return <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-medium', variants[variant], className)}>{children}</span>;
}

export function Button({ children, className, variant = 'primary', size = 'default', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost', size?: 'default' | 'sm' | 'lg' }) {
    const base = 'inline-flex items-center justify-center rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2';
    const variants = {
        primary: 'bg-blue-600 text-white hover:bg-blue-700',
        secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200',
        outline: 'border border-gray-300 text-gray-700 hover:bg-gray-50',
        danger: 'bg-red-600 text-white hover:bg-red-700',
        ghost: 'text-blue-600 hover:bg-blue-50',
    };
    const sizes = {
        default: 'px-4 py-2',
        sm: 'px-3 py-1.5 text-sm',
        lg: 'px-6 py-3 text-lg',
    };
    return <button className={cn(base, variants[variant], sizes[size], className)} {...props}>{children}</button>;
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
    return <input className={cn("block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm px-3 py-2 border", props.className)} {...props} />;
}
