import { ChevronDown, LogOut, LayoutGrid, User as UserIcon } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import type { AppView, AuthMode, User } from '../types';

interface NavbarProps {
  currentView: AppView;
  user: User | null;
  onNavigateHome: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  onNavigateView: (view: AppView) => void;
  onLogout: () => void;
}

export function Navbar({
  currentView,
  user,
  onNavigateHome,
  onOpenAuth,
  onNavigateView,
  onLogout,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isAuthView = currentView === 'auth';
  const isHomeView = currentView === 'home';

  return (
    <header className="no-print sticky top-0 z-40 w-full bg-[#0B0B0B]/95 backdrop-blur-md border-b border-white/15">
      <div className="max-w-[1360px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={onNavigateHome}
          className="font-display text-lg md:text-xl font-bold tracking-tight text-white hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          BIS MITRA
        </button>

        {/* Zone 2: Contextual Navigation */}
        {!isAuthView && isHomeView && (
          <nav className="hidden md:flex items-center gap-7 text-sm text-[#A1A1AA]">
            <button
              type="button"
              onClick={() => (user ? onNavigateView('standards') : onOpenAuth('login'))}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Standards
            </button>
            <button
              type="button"
              onClick={() => (user ? onNavigateView('audit-upload') : onOpenAuth('login'))}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Compliance Audit
            </button>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('copilot-split-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              BIS Copilot
            </button>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('key-features-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Capabilities
            </button>
          </nav>
        )}

        {!isAuthView && !isHomeView && (
          <nav className="hidden lg:flex items-center gap-6 text-sm text-[#A1A1AA]">
            <button
              type="button"
              onClick={() => onNavigateView('workspace')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === 'workspace' ? 'text-white font-medium' : 'hover:text-white'
              }`}
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('standards')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === 'standards' ? 'text-white font-medium' : 'hover:text-white'
              }`}
            >
              Find Standards
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('audit-upload')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === 'audit-upload' || currentView === 'audit-result'
                  ? 'text-white font-medium'
                  : 'hover:text-white'
              }`}
            >
              Check Compliance
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('guide')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === 'guide' ? 'text-white font-medium' : 'hover:text-white'
              }`}
            >
              Application Guide
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('updates')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === 'updates' ? 'text-white font-medium' : 'hover:text-white'
              }`}
            >
              Standard Updates
            </button>
          </nav>
        )}

        {/* Zone 3: Primary Action / User Session */}
        <div className="flex items-center gap-3 shrink-0">
          {isAuthView ? (
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tracking-wider text-[#A1A1AA] border border-white/15 px-2.5 py-1 rounded">
                EN
              </span>
              <button
                type="button"
                onClick={onNavigateHome}
                className="text-sm text-[#A1A1AA] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Home
              </button>
            </div>
          ) : user ? (
            <div className="relative flex items-center gap-3" ref={menuRef}>
              {isHomeView && (
                <button
                  type="button"
                  onClick={() => onNavigateView('workspace')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-white text-[#0B0B0B] hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Workspace
                </button>
              )}
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/20 bg-white/[0.04] hover:bg-white/[0.08] text-sm text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span className="max-w-[160px] truncate">{user.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-56 rounded-xl bg-[#121212] border border-white/15 shadow-2xl py-1.5 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-white/10">
                    <p className="text-sm font-medium text-white truncate">{user.name}</p>
                    <p className="text-xs text-[#A1A1AA] truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigateView('workspace');
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-white hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <LayoutGrid className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Workspace Overview</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-white hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 text-sm font-medium text-white border border-white/20 rounded-full hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-4 py-2 text-sm font-semibold bg-white text-[#0B0B0B] rounded-full hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign up
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
