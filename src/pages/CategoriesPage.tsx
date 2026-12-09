import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FolderKanban, Loader2 } from 'lucide-react';
import {
  fetchActiveCategories,
  fetchPublicApps,
} from '../services/apiClient';
import { AppRecord, CategorySummary } from '../types/app';
import { AppCard } from '../components/AppCard';
import { SeoHead } from '../components/SeoHead';

export function CategoriesPage() {
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [appsByCategory, setAppsByCategory] = useState<Record<string, AppRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([fetchActiveCategories(), fetchPublicApps({ pageSize: 50 })])
      .then(([catList, appsRes]) => {
        if (!active) return;
        setCategories(catList);
        const grouped: Record<string, AppRecord[]> = {};
        for (const app of appsRes.items) {
          if (!grouped[app.categoryId]) grouped[app.categoryId] = [];
          grouped[app.categoryId].push(app);
        }
        setAppsByCategory(grouped);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load categories.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <SeoHead
        title="Categories | Asif AppHub"
        description="Explore Android application categories available on Asif AppHub."
        path="/categories"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C]">
            Application Categories
          </h1>
          <p className="mt-2.5 text-base text-slate-600 max-w-2xl">
            Categories are displayed dynamically based on currently published Android applications.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-cyan-700" />
            <span>Loading categories...</span>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-sm text-red-800">
            {error}
          </div>
        ) : categories.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
            No active categories with published applications yet.
          </div>
        ) : (
          categories.map((category) => {
            const appsInCategory = appsByCategory[category.id] || [];
            return (
              <div
                key={category.id}
                className="pb-12 border-b border-slate-200 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-[#0B192C] text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                      <FolderKanban className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-display font-bold text-[#0B192C]">
                        {category.name}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {category.description}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={`/apps?category=${encodeURIComponent(category.slug)}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-700 hover:text-cyan-800 whitespace-nowrap shrink-0"
                  >
                    <span>Filter in Catalog ({category.appCount})</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {appsInCategory.map((app) => (
                    <AppCard key={app.id} app={app} />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>
    </>
  );
}
