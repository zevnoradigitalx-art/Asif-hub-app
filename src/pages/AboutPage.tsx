import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Layers, ShieldCheck, Smartphone } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';

export function AboutPage() {
  return (
    <>
      <SeoHead
        title="About Us | Asif AppHub"
        description="Learn about Asif AppHub—an independent Android APK publishing and distribution platform built for clarity and verified releases."
        path="/about"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <p className="text-sm font-medium text-cyan-700">
            Asif AppHub · Discover. Download. Enjoy.
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C] max-w-2xl text-balance">
            Direct, Transparent Publishing for Independent Android Apps
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
            Asif AppHub is a dedicated platform for showcasing, managing, and distributing practical Android applications—giving each release its own shareable page, clear package metadata, and direct download path.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="w-10 h-10 rounded-lg bg-[#0B192C] text-cyan-400 flex items-center justify-center mb-4">
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-display font-bold text-[#0B192C]">
              Dedicated App Pages
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every published Android application receives a clean, permanent URL with version history, package identifiers, and installation guidance.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="w-10 h-10 rounded-lg bg-[#0B192C] text-cyan-400 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-display font-bold text-[#0B192C]">
              Verified APK Links Only
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Download buttons are only activated when an exact APK asset URL has been verified—ensuring visitors never encounter broken or misleading links.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="w-10 h-10 rounded-lg bg-[#0B192C] text-cyan-400 flex items-center justify-center mb-4">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-display font-bold text-[#0B192C]">
              Built to Scale
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Structured around a centralized TypeScript app registry designed to expand seamlessly into a full multi-app catalog and future administrative portal.
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-xl font-display font-bold text-[#0B192C]">
              Publishing Principles
            </h2>
            <ul className="space-y-2 text-sm text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
                <span>Clear package IDs, APK sizes, and version numbers on every listing.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
                <span>Fast mobile-first performance tailored for Android and desktop browsers.</span>
              </li>
            </ul>
          </div>

          <Link
            to="/apps"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Explore Published Apps</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
