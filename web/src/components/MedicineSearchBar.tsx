'use client';
import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui';
import { Search, Pill, Star, Loader2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';

interface Medicine {
    id: string;
    name: string;
    formula: string;
    generic_name: string;
    dosage_form: string;
    default_strength: string;
}

interface MedicineSearchBarProps {
    onSelect: (medicine: Medicine) => void;
    placeholder?: string;
}

export function MedicineSearchBar({ onSelect, placeholder = "Search medicine by name or formula..." }: MedicineSearchBarProps) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Medicine[]>([]);
    const [favorites, setFavorites] = useState<Medicine[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Fetch favorites on mount
    useEffect(() => {
        const fetchFavorites = async () => {
            try {
                const favs = await fetchApi<Medicine[]>('/medicines/favorites');
                setFavorites(favs);
            } catch (err) {
                console.error("Failed to load favorites", err);
            }
        };
        fetchFavorites();
    }, []);

    // Search logic with debounce
    useEffect(() => {
        if (query.length < 2) {
            setResults([]);
            return;
        }

        const handler = setTimeout(async () => {
            setIsLoading(true);
            try {
                const data = await fetchApi<Medicine[]>(`/medicines/search?q=${encodeURIComponent(query)}`);
                setResults(data);
                setIsOpen(true);
            } catch (err) {
                console.error("Search failed", err);
            } finally {
                setIsLoading(false);
            }
        }, 300);

        return () => clearTimeout(handler);
    }, [query]);

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative w-full" ref={containerRef}>
            <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                    className="pl-10"
                    placeholder={placeholder}
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setIsOpen(true);
                    }}
                    onFocus={() => setIsOpen(true)}
                />
                {isLoading && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                    </div>
                )}
            </div>

            {isOpen && (query.length >= 2 || (query.length === 0 && favorites.length > 0)) && (
                <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-80 overflow-y-auto">
                    {query.length === 0 && favorites.length > 0 && (
                        <div className="p-2 border-b bg-gray-50 uppercase text-[10px] font-bold text-gray-500 tracking-wider">
                            Frequent / Favorite Medicines
                        </div>
                    )}

                    {(query.length === 0 ? favorites : results).map((med) => (
                        <button
                            key={med.id}
                            className="w-full text-left p-3 hover:bg-blue-50 flex items-start gap-3 transition-colors border-b last:border-0"
                            onClick={() => {
                                onSelect(med);
                                setQuery('');
                                setIsOpen(false);
                            }}
                        >
                            <div className="mt-1">
                                {query.length === 0 ? <Star className="h-4 w-4 text-amber-400 fill-amber-400" /> : <Pill className="h-4 w-4 text-blue-500" />}
                            </div>
                            <div>
                                <div className="font-bold text-gray-900 text-sm">{med.name}</div>
                                <div className="text-xs text-gray-500 truncate max-w-md">
                                    {med.formula} • {med.dosage_form} • {med.default_strength}
                                </div>
                            </div>
                        </button>
                    ))}

                    {query.length >= 2 && results.length === 0 && !isLoading && (
                        <div className="p-4 text-center text-sm text-gray-500">
                            No medicines found matching "{query}"
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
