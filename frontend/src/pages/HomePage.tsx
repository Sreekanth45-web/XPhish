import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  Database,
  Globe,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { PageId } from '../types';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onQuickScan: (url: string) => void;
}

const SAMPLE_URLS = [
  { label: 'Legit · Wikipedia', url: 'https://www.wikipedia.org' },
  { label: 'Legit · Google', url: 'https://google.com' },
  { label: 'Suspicious · IP + EXE', url: 'http://192.168.1.50/login-verify/update.exe' },
  { label: 'Suspicious · Brand Spoof', url: 'http://paypal-secure-login.com/account/confirm' },
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onQuickScan }) => {
  const [quickUrl, setQuickUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickUrl.trim()) return;
    onQuickScan(quickUrl.trim());
  };

  return (
    <div className="space-y-20 animate-fade-up">
      {/* Hero Section */}
      <section className="relative pt-10 sm:pt-16 pb-6">
        <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
          <div className="absolute left-1/2 -top-24 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-cyan-500/15 dark:bg-cyan-500/10 blur-[110px]" />
          <div className="absolute right-0 top-32 w-[360px] h-[300px] rounded-full bg-emerald-500/10 blur-[100px]" />
        </div>

        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Cross-Domain Explainable AI · Verified on PhishBench (N = 549)
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08]">
            Inspect Any URL with{' '}
            <span className="bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-400 bg-clip-text text-transparent">
              Transparent AI
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            XPhish detects phishing links purely from 30 lexical and structural URL signals—no page
            fetching, no execution hazards—and explains every verdict using exact log-odds and
            Kernel SHAP attribution.
          </p>

          {/* Quick Scan Bar */}
          <form onSubmit={handleSubmit} className="max-w-2xl mx-auto pt-2">
            <div className="flex flex-col sm:flex-row gap-2.5 p-2 rounded-2xl glass-panel border border-slate-200 dark:border-slate-700/80 shadow-xl shadow-slate-900/5 dark:shadow-cyan-950/30">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="Enter a URL to inspect (e.g., https://example.com/login)"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-transparent text-sm font-mono text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white shadow-lg shadow-cyan-600/25 transition-all shrink-0"
              >
                Analyze URL
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          {/* Sample Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="text-xs text-slate-500">Try sample:</span>
            {SAMPLE_URLS.map((s) => (
              <button
                key={s.url}
                onClick={() => onQuickScan(s.url)}
                className="text-xs px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'External Precision',
            value: '97.78%',
            sub: 'Only 5 false positives / 274 legit',
            icon: ShieldCheck,
            accent: 'text-emerald-500',
          },
          {
            label: 'Specificity',
            value: '98.18%',
            sub: '1.82% false positive rate',
            icon: Lock,
            accent: 'text-cyan-500',
          },
          {
            label: 'ROC-AUC Score',
            value: '0.918',
            sub: 'Overlap-removed PhishBench',
            icon: Activity,
            accent: 'text-teal-500',
          },
          {
            label: 'Training Corpus',
            value: '426,127',
            sub: '3 consolidated public datasets',
            icon: Database,
            accent: 'text-sky-500',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="glass-panel rounded-2xl p-5 hover:border-cyan-500/40 transition-colors">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {stat.label}
                </span>
                <Icon className={`h-4 w-4 ${stat.accent}`} />
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {stat.value}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{stat.sub}</p>
            </div>
          );
        })}
      </section>

      {/* Three Key Capabilities */}
      <section className="space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Engineered for Cross-Domain Trust
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
            Every design choice targets realistic deployment latency, leakage-free benchmarking, and human-readable triage.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Zap,
              title: 'Zero-Fetch String Screening',
              desc: 'Extracts 30 numerical attributes locally—lengths, delimiters, character entropy, IP flags, and lexical keywords—eliminating HTML rendering hazards and DNS latency.',
              tag: '< 5 ms inference',
            },
            {
              icon: Brain,
              title: 'Dual Explainable AI Engine',
              desc: 'Inspect exact analytical Gaussian Naive Bayes log-odds contributions instantaneously, or toggle Kernel SHAP (256 samples) to mirror the IEEE research pipeline.',
              tag: 'SHAP + Log-Odds',
            },
            {
              icon: Globe,
              title: 'Strict External Auditing',
              desc: 'Evaluated on PhishBench (N = 549) after strict cross-dataset URL overlap removal, reporting honest recall (80.00%) alongside high precision (97.78%).',
              tag: 'Leakage-free',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="glass-panel rounded-2xl p-6 flex flex-col justify-between group hover:-translate-y-0.5 hover:border-cyan-500/40 transition-all"
              >
                <div>
                  <div className="h-11 w-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-4 text-cyan-600 dark:text-cyan-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                    {card.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-800/70">
                  <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                    {card.tag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-slate-900 via-cyan-950 to-slate-900 text-white border border-cyan-500/20 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 bottom-0 w-72 h-72 bg-cyan-500/15 rounded-full blur-[90px] pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Ready to audit single links or bulk CSV feeds?
            </h3>
            <p className="text-sm sm:text-base text-slate-300">
              Launch the interactive URL Scanner with real-time SHAP visualizations, batch processing, persistent scan history, and one-click CSV reporting.
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-cyan-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> Bulk CSV Upload
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> Exportable Reports
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> 30-Feature Inspector
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/25 transition-colors"
            >
              <ShieldAlert className="h-4 w-4" />
              Open URL Scanner
            </button>
            <button
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15 border border-white/15 text-white transition-colors"
            >
              View Benchmarks
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
