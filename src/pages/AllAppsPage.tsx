import { useSearchParams } from 'react-router-dom';
import { CatalogExplorer } from '../components/CatalogExplorer';
import { SeoHead } from '../components/SeoHead';

export function AllAppsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const initialCategory = searchParams.get('category') ?? 'all';

  const handleFilterChange = (query: string, category: string) => {
    const next = new URLSearchParams();
    if (query.trim()) next.set('q', query.trim());
    if (category && category !== 'all') next.set('category', category);
    setSearchParams(next, { replace: true });
  };

  return (
    <>
      <SeoHead
        title="All Android Applications | Asif AppHub"
        description="Browse, search, and filter all Android applications published on Asif AppHub."
        path="/apps"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C]">
            All Applications
          </h1>
          <p className="mt-2.5 text-base text-slate-600 max-w-2xl">
            Browse every published Android application on Asif AppHub. Filter by category, sort releases, or search by name, package, or description.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <CatalogExplorer
          key={`${initialQuery}::${initialCategory}`}
          initialQuery={initialQuery}
          initialCategory={initialCategory}
          pageSize={12}
          onFilterChange={handleFilterChange}
        />
      </section>
    </>
  );
}
