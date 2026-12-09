import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Search, Shield, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  onOpenSearch: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/apps', label: 'All Apps' },
  { to: '/categories', label: 'Categories' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function Header({ onOpenSearch }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated, isAdmin, user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 rounded-md"
        >
          <BrandMark className="w-8 h-8 shrink-0" />
          <span>Asif AppHub</span>
        </Link>

        {/* Zone 2: Primary Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 rounded-sm ${
                  isActive
                    ? 'text-[#0B192C] border-cyan-600'
                    : 'text-slate-600 border-transparent hover:text-[#0B192C] hover:border-slate-300'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Search, Auth & Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search applications"
            className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3 py-2 text-sm font-medium text-[#0B192C] bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
          >
            <Search className="w-4 h-4 text-cyan-700" aria-hidden="true" />
            <span className="hidden sm:inline">Search</span>
          </button>

          {!isAuthenticated ? (
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <Link
                to="/login"
                className="px-3 py-2 text-sm font-medium text-slate-700 hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Register
              </Link>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <Link
                to={isAdmin ? '/admin/dashboard' : '/user/dashboard'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {isAdmin ? (
                  <Shield className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                ) : (
                  <User className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                )}
                <span className="max-w-[120px] truncate">
                  {isAdmin ? 'Admin Panel' : user?.name || 'Dashboard'}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="inline-flex items-center justify-center w-9 h-9 text-slate-600 hover:text-[#0B192C] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-slate-700 hover:text-[#0B192C] hover:bg-slate-100 rounded-lg transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 shadow-sm">
          <nav
            aria-label="Mobile Navigation"
            className="max-w-7xl mx-auto px-4 py-3 flex flex-col gap-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-100 text-[#0B192C] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B192C]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            <div className="mt-2 pt-2 border-t border-slate-100 flex flex-col gap-1.5">
              {!isAuthenticated ? (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center px-3 py-2.5 text-sm font-medium text-[#0B192C] border border-slate-200 rounded-lg"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center px-3 py-2.5 text-sm font-semibold text-white bg-[#0B192C] rounded-lg"
                  >
                    Register
                  </Link>
                </div>
              ) : (
                <>
                  <Link
                    to={isAdmin ? '/admin/dashboard' : '/user/dashboard'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0B192C] bg-slate-100"
                  >
                    {isAdmin ? 'Admin Dashboard' : 'My Dashboard'}
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
