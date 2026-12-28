import React, { useEffect, useMemo, useState } from 'react';
import {
  Binary,
  Code2,
  Cpu,
  Hash,
  Loader2,
  Ruler,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import type { GlobalImportanceItem } from '../types';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Length Descriptors': Ruler,
  'Delimiter & Symbol Counts': Hash,
  'Composition & Ratios': Binary,
  'Information Complexity': Sparkles,
  'Host & Transport Flags': Shield,
  'Lexical & Token Semantics': Code2,
};

export const FeaturesPage: React.FC = () => {
  const [features, setFeatures] = useState<GlobalImportanceItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getGlobalImportance()
      .then((res) => setFeatures(res.features))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    features.forEach((f) => map.set(f.category, (map.get(f.category) || 0) + 1));
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [features]);

  const filtered = useMemo(() => {
    return features.filter((f) => {
      const catOk = selectedCategory === 'All' || f.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        f.feature.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [features, selectedCategory, search]);

  if (loading) {
    return (
      <div className="py-24 flex justify-center text-cyan-500">
        <Loader2 className="h-7 w-7 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-up">
      <div>
        <span className="text-xs font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
          Feature Engineering & Global XAI
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">
          30-Feature Lexical & Structural Space
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
          Every URL is transformed locally into 30 strictly numerical signals across six categories—eliminating
          external WHOIS lookups, DOM scraping, and payload execution risks.
        </p>
      </div>

      {/* Global Importance Chart */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Cpu className="h-5 w-5 text-cyan-500" />
              Global Model Sensitivity (Top 12 Features)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mean absolute Gaussian Naive Bayes log-likelihood ratio across the 1,000-row SHAP background sample.
            </p>
          </div>
        </div>
        <div className="w-full h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={features.slice(0, 12)}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis
                type="category"
                dataKey="feature"
                width={180}
                tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono, monospace' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  borderColor: '#334155',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#F1F5F9',
                }}
                formatter={(v: number) => [v.toFixed(4), 'Mean |LLR|']}
              />
              <Bar dataKey="mean_abs_llr" fill="#06B6D4" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Filter Pills + Search */}
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedCategory('All')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
              selectedCategory === 'All'
                ? 'bg-cyan-600 text-white border-cyan-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All ({features.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.name}
              onClick={() => setSelectedCategory(cat.name)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                selectedCategory === cat.name
                  ? 'bg-cyan-600 text-white border-cyan-600'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              {cat.name} ({cat.count})
            </button>
          ))}
        </div>

        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search feature name or description..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
          />
        </div>
      </div>

      {/* Feature Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((f) => {
          const Icon = CATEGORY_ICONS[f.category] || Cpu;
          return (
            <div
              key={f.feature}
              className="glass-panel rounded-2xl p-5 space-y-3 hover:border-cyan-500/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  {f.category}
                </span>
              </div>
              <div>
                <h3 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {f.feature}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  {f.description}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between text-[11px] font-mono text-slate-500">
                <span>μ = {f.bg_mean}</span>
                <span>σ = {f.bg_std}</span>
                <span className="text-cyan-600 dark:text-cyan-400 font-semibold">
                  |LLR| {f.mean_abs_llr}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
