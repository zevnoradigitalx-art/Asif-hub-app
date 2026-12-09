import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchActiveCategories } from '../services/apiClient';
import { CategorySummary } from '../types/app';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

export function Footer() {
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    let active = true;
    fetchActiveCategories()
      .then((list) => {
        if (active) setCategories(list);
      })
      .catch(() => {
        // Ignore footer category fetch errors silently
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <footer className="bg-[#0B192C] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-1 space-y-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 text-lg font-display font-bold text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md"
            >
              <BrandMark className="w-8 h-8 shrink-0" />
              <span>Asif AppHub</span>
            </Link>
            <p className="text-sm font-medium text-cyan-400">
              Discover. Download. Enjoy.
            </p>
            <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
              Independent Android application publishing platform built for direct, verified APK discovery and downloads.
            </p>
            <div className="pt-1">
              <PWAInstallButton />
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-display font-semibold text-white mb-4">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="text-slate-400 hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/apps"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  All Applications
                </Link>
              </li>
              <li>
                <Link
                  to="/categories"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Categories
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  User Login
                </Link>
              </li>
            </ul>
          </div>

          {/* Active Categories */}
          <div>
            <h3 className="text-sm font-display font-semibold text-white mb-4">
              Categories
            </h3>
            <ul className="space-y-2.5 text-sm">
              {categories.length > 0 ? (
                categories.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      to={`/apps?category=${encodeURIComponent(cat.slug)}`}
                      className="text-slate-400 hover:text-white transition-colors inline-flex items-center gap-2"
                    >
                      <span>{cat.name}</span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        ({cat.appCount})
                      </span>
                    </Link>
                  </li>
                ))
              ) : (
                <li className="text-slate-500 text-xs">Loading categories...</li>
              )}
            </ul>
          </div>

          {/* Legal & Contact */}
          <div>
            <h3 className="text-sm font-display font-semibold text-white mb-4">
              Support &amp; Legal
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  to="/contact"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Contact
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Terms and Conditions
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/login"
                  className="text-slate-500 hover:text-slate-300 transition-colors text-xs"
                >
                  Administrator Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>&copy; {currentYear} Asif AppHub. All rights reserved.</p>
          <p>Direct Android APK distribution platform.</p>
        </div>
      </div>
    </footer>
  );
}
