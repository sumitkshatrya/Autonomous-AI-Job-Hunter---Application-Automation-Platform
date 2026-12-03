import React from 'react';
import { Link } from 'react-router-dom';
import {
  Zap,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Search,
  Sparkles,
  FileText,
  Send,
  Mail,
  Activity,
  Sun,
  Moon,
} from 'lucide-react';
import { useThemeStore } from '../store/useThemeStore';

export const LandingPage: React.FC = () => {
  const { theme, toggleTheme } = useThemeStore();

  const capabilities = [
    {
      icon: Search,
      title: 'Live Multi-Board Discovery',
      desc: 'Continuous ingestion from Greenhouse, Lever, Ashby, Workable, Remotive, Arbeitnow, Jobicy, RemoteOK, and YC feeds with URL availability verification.',
    },
    {
      icon: Sparkles,
      title: 'Explainable AI Matching',
      desc: 'Weighted scoring across skills, experience, title, location, seniority, and salary expectations—with transparent match and rejection reasons.',
    },
    {
      icon: FileText,
      title: 'Truthful Resume Intelligence',
      desc: 'Parses PDF/DOCX resumes and generates ATS-tailored PDF and DOCX variants strictly anchored to your verified facts.',
    },
    {
      icon: Send,
      title: 'Verified Application Engine',
      desc: 'Modular ATS API & Playwright adapters with idempotency locks, confirmation verification, and automatic CAPTCHA/MFA manual handoffs.',
    },
    {
      icon: Mail,
      title: 'Gmail OAuth Reply Intelligence',
      desc: 'Monitors recruiter responses via OAuth 2.0, detects interview invites, updates pipeline stages, and extracts meeting links.',
    },
    {
      icon: Activity,
      title: 'Distributed BullMQ Workers',
      desc: 'Redis-backed background queues with exponential backoff, dead-letter queues, daily limits, and working-hour guardrails.',
    },
  ];

  return (
    <div className="min-h-screen app-shell bg-[#090b10] text-slate-100 flex flex-col">
      {/* Editorial Top Nav */}
      <header className="border-b border-slate-800/80 surface-panel bg-[#0d111a]/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-base tracking-tight text-adaptive text-white">
              AutoApply <span className="text-blue-500">AI</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="h-9 w-9 rounded-lg border border-slate-700/70 text-slate-400 hover:text-blue-400 flex items-center justify-center transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg text-xs font-semibold text-adaptive text-slate-300 hover:bg-slate-800/60 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-blue-500/25 bg-blue-500/10 text-blue-400 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Autonomous Career Agent — Verified Facts & Idempotent Execution</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-adaptive text-white leading-[1.08]">
              Configure your career profile once. Let your AI agent execute the pipeline.
            </h1>

            <p className="text-base sm:text-lg text-slate-400 leading-relaxed max-w-2xl">
              Discover verified engineering roles, score opportunities transparently, tailor truthful PDF/DOCX resumes, submit through official ATS and browser adapters, and track recruiter replies automatically.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/register"
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>Launch Career Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="px-6 py-3 rounded-xl border border-slate-700/80 hover:bg-slate-800/50 text-adaptive text-slate-200 text-sm font-semibold transition-colors"
              >
                Sign In to Existing Account
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Zero fabricated confirmations
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Strict factual resume anchor
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                CAPTCHA & MFA safe manual handoff
              </span>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="border-t border-slate-800/80 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-10">
              <h2 className="text-xl sm:text-2xl font-bold text-adaptive text-white tracking-tight">
                Production Architecture Across Every Stage
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Built for accuracy, compliance, and auditable end-to-end execution.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {capabilities.map((cap, idx) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={idx}
                    className="p-6 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-3"
                  >
                    <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-adaptive text-white">{cap.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{cap.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 px-4 sm:px-6 lg:px-8 text-center text-xs text-slate-500">
        AutoApply AI — Autonomous AI Job Hunter & Application Automation Platform
      </footer>
    </div>
  );
};
