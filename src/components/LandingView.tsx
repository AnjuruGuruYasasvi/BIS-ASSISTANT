import { ArrowRight, Bell, FileCheck2, ShieldAlert } from 'lucide-react';
import { BisEmblem } from './BisEmblem';
import { CopilotChatPanel } from './CopilotChatPanel';
import type { AppView, AuthMode, User } from '../types';

interface LandingViewProps {
  user: User | null;
  onGetStarted: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  onNavigateView: (view: AppView) => void;
}

export function LandingView({ user, onGetStarted, onOpenAuth, onNavigateView }: LandingViewProps) {
  const tickerText = 'SMART COMPLIANCE { } BETTER QUALITY { } FASTER CERTIFICATION';

  return (
    <div className="bg-[#0B0B0B] text-white">
      {/* 1. Home / Landing Hero (with bottom ticker strictly on this screen only) */}
      <section className="min-h-[calc(100vh-4rem)] flex flex-col justify-between border-b border-white/12">
        <div className="flex-1 max-w-[1360px] w-full mx-auto px-6 md:px-10 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Half: Headline + Typing Subtitle + Get Started CTA */}
          <div className="lg:col-span-6 space-y-7">
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-[1.03] text-balance">
              Your BIS Guide
            </h1>

            <p className="font-mono text-lg sm:text-xl text-[#A1A1AA] tracking-wide flex items-center">
              <span>simpler.smarter.faster</span>
              <span aria-hidden="true" className="inline-block w-2 h-5 bg-white ml-1.5 animate-caret" />
            </p>

            <p className="text-base text-[#A1A1AA] max-w-lg leading-relaxed">
              Predictive compliance auditing, Indian Standard discovery, and live Quality Control Order intelligence for Bureau of Indian Standards certification.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onGetStarted}
                className="px-7 py-3.5 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-6 py-3.5 rounded-full border border-white/20 text-white font-medium text-sm hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Log in to Workspace
                </button>
              )}
            </div>
          </div>

          {/* Right Half: Sliding Monochrome White BIS & ISI Emblem */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <BisEmblem />
          </div>
        </div>

        {/* Bottom Horizontal Scrolling Ticker — Strictly on Landing Hero Only */}
        <div className="w-full border-t border-white/15 bg-[#000000] py-3.5 overflow-hidden select-none">
          <div className="animate-ticker font-mono text-xs sm:text-sm tracking-[0.22em] text-white/85 whitespace-nowrap">
            <span className="px-8">{tickerText}</span>
            <span className="px-8" aria-hidden="true">{tickerText}</span>
            <span className="px-8" aria-hidden="true">{tickerText}</span>
            <span className="px-8" aria-hidden="true">{tickerText}</span>
          </div>
        </div>
      </section>

      {/* 2. BIS Copilot Split Section */}
      <section
        id="copilot-split-section"
        className="max-w-[1360px] mx-auto px-6 md:px-10 py-20 lg:py-28 border-b border-white/12"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] text-balance">
              Ask. Get Answers. Move Forward.
            </h2>
            <p className="text-base text-[#A1A1AA] leading-relaxed max-w-md">
              Instant regulatory intelligence trained on BIS Standards, QCOs, and CRS guidelines.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="px-7 py-3.5 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <CopilotChatPanel />
          </div>
        </div>
      </section>

      {/* 3. Key Features & Closing Banner */}
      <section id="key-features-section" className="max-w-[1360px] mx-auto px-6 md:px-10 py-20 lg:py-24">
        <div className="mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Key Features
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
          <div className="rounded-2xl bg-[#111111] border border-white/15 p-7 space-y-4">
            <div className="w-10 h-10 rounded-xl border border-white/20 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <h3 className="font-display text-xl font-semibold text-white">
              Predictive Gap Detection
            </h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Identify certification gaps instantly using smart predictive analysis
            </p>
          </div>

          <div className="rounded-2xl bg-[#111111] border border-white/15 p-7 space-y-4">
            <div className="w-10 h-10 rounded-xl border border-white/20 flex items-center justify-center">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <h3 className="font-display text-xl font-semibold text-white">
              Live QCO &amp; Amendment Radar
            </h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Stay ahead with real-time updates on Quality Control Orders &amp; standards
            </p>
          </div>

          <div className="rounded-2xl bg-[#111111] border border-white/15 p-7 space-y-4">
            <div className="w-10 h-10 rounded-xl border border-white/20 flex items-center justify-center">
              <FileCheck2 className="w-5 h-5 text-white" />
            </div>
            <h3 className="font-display text-xl font-semibold text-white">
              Automated Manak Filing Checklist
            </h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Automate your document preparation and Indian standards workflow
            </p>
          </div>
        </div>

        {/* Closing Banner */}
        <div className="rounded-2xl bg-[#111111] border border-white/15 px-8 py-14 md:px-14 md:py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
            Stay Compliant. Build with Confidence.
          </h2>
          <button
            type="button"
            onClick={() => (user ? onNavigateView('workspace') : onGetStarted())}
            className="px-7 py-3.5 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Launch BIS Mitra Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
