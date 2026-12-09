import { useEffect, useState } from 'react';
import { ArrowUpDown, Loader2, Search, X } from 'lucide-react';
import {
  fetchActiveCategories,
  fetchPublicApps,
} from '../services/apiClient';
import { AppRecord, AppSortOption, CategorySummary } from '../types/app';
import { AppCard } from './AppCard';

interface CatalogExplorerProps {
  initialQuery?: string;
  initialCategory?: string;
  pageSize?: number;
  onFilterChange?: (query: string, category: string) => void;
}

export function CatalogExplorer({
  initialQuery = '',
  initialCategory = 'all',
  pageSize = 8,
  onFilterChange,
}: CatalogExplorerProps) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sort, setSort] = useState<AppSortOption>('latest');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [items, setItems] = useState<AppRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchActiveCategories()
      .then((list) => {
        if (active) setCategories(list);
      })
      .catch(() => {
        // Categories fallback silently if catalog fails
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchPublicApps({
          q: query,
          category: selectedCategory,
          sort,
          page,
          pageSize,
        });
        if (active) {
          setItems(res.items);
          setTotal(res.total);
          setHasMore(res.hasMore);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load applications.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, selectedCategory, sort, page, pageSize]);

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setPage(1);
    onFilterChange?.(nextQuery, selectedCategory);
  };

  const handleCategoryChange = (nextCategory: string) => {
    setSelectedCategory(nextCategory);
    setPage(1);
    onFilterChange?.(query, nextCategory);
  };

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setSort('latest');
    setPage(1);
    onFilterChange?.('', 'all');
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search apps by name, category, or description..."
              aria-label="Filter applications"
              className="w-full h-11 pl-10 pr-10 bg-white border border-slate-200 rounded-lg text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => handleQueryChange('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0B192C] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="catalog-sort"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Sort:</span>
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as AppSortOption)}
              className="h-11 px-3 bg-white border border-slate-200 rounded-lg text-sm text-[#0B192C] font-medium focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 cursor-pointer"
            >
              <option value="latest">Latest Releases</option>
              <option value="name-asc">Name (A to Z)</option>
              <option value="name-desc">Name (Z to A)</option>
            </select>
          </div>
        </div>

        <div
          className="flex items-center gap-2 flex-wrap"
          role="group"
          aria-label="Filter by category"
        >
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#0B192C] text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:text-[#0B192C]'
            }`}
          >
            All Categories
          </button>

          {categories.map((cat) => {
            const active =
              selectedCategory.toLowerCase() === cat.slug.toLowerCase() ||
              selectedCategory.toLowerCase() === cat.name.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.slug)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:text-[#0B192C]'
                }`}
              >
                {cat.name} ({cat.appCount})
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <p className="tabular-nums flex items-center gap-2">
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-700" />}
          <span>
            Showing {items.length} of {total} application
            {total === 1 ? '' : 's'}
          </span>
        </p>
        {(query || selectedCategory !== 'all') && (
          <button
            type="button"
            onClick={resetFilters}
            className="font-medium text-cyan-700 hover:text-cyan-800 cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-sm text-red-800">
          {error}
        </div>
      ) : loading && items.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-56 bg-slate-100 border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
          {items.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-6 py-14 text-center">
          <p className="text-base font-display font-semibold text-[#0B192C]">
            No matching Android applications found
          </p>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Try adjusting your search keywords or clearing the active category filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors cursor-pointer"
          >
            Show All Applications
          </button>
        </div>
      )}

      {hasMore && (
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={loading}
            className="px-5 py-2.5 text-sm font-medium text-[#0B192C] bg-white border border-slate-300 hover:border-[#0B192C] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Loading...' : 'Load More Applications'}
          </button>
        </div>
      )}
    </div>
  );
}
