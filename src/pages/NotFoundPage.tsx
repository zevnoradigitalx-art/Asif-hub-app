import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';

export function NotFoundPage() {
  return (
    <>
      <SeoHead
        title="Page Not Found (404) | Asif AppHub"
        description="The requested page or application URL could not be found on Asif AppHub."
      />

      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 text-center">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#0B192C] flex items-center justify-center mx-auto mb-5">
          <Compass className="w-6 h-6 text-cyan-700" aria-hidden="true" />
        </div>

        <p className="text-sm font-mono font-semibold text-cyan-700">404</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C]">
          Page Not Found
        </h1>
        <p className="mt-3 text-base text-slate-600 max-w-md mx-auto">
          The page or application link you entered does not exist or may have moved.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <Link
            to="/apps"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0B192C] bg-white border border-slate-300 hover:border-[#0B192C] rounded-lg transition-colors"
          >
            <span>Browse All Apps</span>
          </Link>
        </div>
      </section>
    </>
  );
}
