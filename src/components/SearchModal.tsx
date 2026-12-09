import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Search, Smartphone, X } from 'lucide-react';
import { fetchPublicApps } from '../services/apiClient';
import { AppRecord } from '../types/app';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<AppRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => clearTimeout(timer);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchPublicApps({ query: undefined, q: query, pageSize: 6 } as never);
        if (active) {
          setItems(res.items);
          setTotal(res.total);
        }
      } catch {
        if (active) {
          setItems([]);
          setTotal(0);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    onClose();
    navigate(trimmed ? `/apps?q=${encodeURIComponent(trimmed)}` : '/apps');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-[#0B192C]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search applications"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200"
        >
          <Search className="w-5 h-5 text-cyan-700 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by app name, category, or description..."
            aria-label="Search applications by name, category, or description"
            className="w-full text-sm sm:text-base text-[#0B192C] placeholder:text-slate-400 focus:outline-none bg-transparent"
          />
          {loading && (
            <Loader2
              className="w-4 h-4 text-cyan-700 animate-spin shrink-0"
              aria-hidden="true"
            />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex items-center justify-center w-9 h-9 text-slate-500 hover:text-[#0B192C] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
          {items.length > 0 ? (
            items.map((app) => (
              <Link
                key={app.id}
                to={`/apps/${app.slug}`}
                onClick={onClose}
                className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {app.logo ? (
                      <img
                        src={app.logo}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Smartphone className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-display font-semibold text-[#0B192C] truncate">
                      {app.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {app.category} · v{app.version} · {app.shortDescription}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            ))
          ) : (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-[#0B192C]">
                {loading
                  ? 'Searching applications...'
                  : query
                    ? `No applications matched "${query}"`
                    : 'No published applications found'}
              </p>
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            {total} published application{total === 1 ? '' : 's'}
          </span>
          <Link
            to={query.trim() ? `/apps?q=${encodeURIComponent(query.trim())}` : '/apps'}
            onClick={onClose}
            className="font-semibold text-cyan-700 hover:text-cyan-800 whitespace-nowrap"
          >
            Open Full Catalog &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
