import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Database,
  HardDrive,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Timer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import type { BenchmarkData, LocalDataset, TelemetrySummary } from '../types';

export const DashboardPage: React.FC = () => {
  const [benchmarks, setBenchmarks] = useState<BenchmarkData | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySummary | null>(null);
  const [datasets, setDatasets] = useState<LocalDataset[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getBenchmarks(), api.getTelemetry(), api.getDatasets()])
      .then(([b, t, d]) => {
        setBenchmarks(b);
        setTelemetry(t);
        setDatasets(d.datasets);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !benchmarks || !telemetry) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-slate-400">
        <Loader2 className="h-7 w-7 animate-spin text-cyan-500" />
        <span className="text-sm">Loading benchmarks and dataset telemetry...</span>
      </div>
    );
  }

  const metricBars = [
    { name: 'Accuracy', value: benchmarks.metrics.accuracy, color: '#06B6D4' },
    { name: 'Precision', value: benchmarks.metrics.precision, color: '#10B981' },
    { name: 'Recall', value: benchmarks.metrics.recall, color: '#F59E0B' },
    { name: 'F1-Score', value: benchmarks.metrics.f1_score, color: '#14B8A6' },
    { name: 'Specificity', value: benchmarks.metrics.specificity, color: '#0EA5E9' },
    { name: 'Balanced Acc.', value: benchmarks.metrics.balanced_accuracy, color: '#22D3EE' },
    { name: 'ROC-AUC', value: benchmarks.metrics.roc_auc, color: '#38BDF8' },
    { name: 'Avg Precision', value: benchmarks.metrics.average_precision, color: '#34D399' },
    { name: 'MCC (×100)', value: benchmarks.metrics.mcc, color: '#818CF8' },
  ];

  const cm = benchmarks.confusion_matrix;
  const totalCsvRows = datasets.reduce((acc, d) => acc + d.rows, 0);
  const totalCsvMb = datasets.reduce((acc, d) => acc + d.size_mb, 0);

  const livePieData = [
    { name: 'Phishing', value: telemetry.phishing_count, color: '#F43F5E' },
    { name: 'Legitimate', value: telemetry.legitimate_count, color: '#10B981' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-8 animate-fade-up">
      <div>
        <span className="text-xs font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
          Analytics & External Verification
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">
          Evaluation Dashboard
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {benchmarks.benchmark_name} (N = {benchmarks.total_samples.toLocaleString()}), live scan telemetry, XGBoost comparison, and uploaded dataset inventory.
        </p>
      </div>

      {/* Live Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Live Scans Logged', value: telemetry.total_scans, icon: Activity, color: 'text-cyan-500' },
          { label: 'Phishing Flagged', value: telemetry.phishing_count, icon: ShieldAlert, color: 'text-rose-500' },
          { label: 'Legitimate Scanned', value: telemetry.legitimate_count, icon: ShieldCheck, color: 'text-emerald-500' },
          {
            label: 'Avg Inference Latency',
            value: `${telemetry.avg_inference_ms.toFixed(1)} ms`,
            icon: Timer,
            color: 'text-teal-500',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-panel rounded-2xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 ${card.color}`} />
              </div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Benchmark Metrics Chart + Confusion Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-cyan-500" />
                External Benchmark Metrics (N = {benchmarks.total_samples.toLocaleString()})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {benchmarks.benchmark_name} at threshold {benchmarks.threshold.toFixed(2)}.
              </p>
            </div>
          </div>

          <div className="w-full h-[310px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metricBars} margin={{ top: 10, right: 16, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  angle={-22}
                  textAnchor="end"
                  height={52}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} unit="%" />
                <Tooltip
                  formatter={(v: number) => [`${v.toFixed(2)}%`, 'Score']}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {metricBars.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Confusion Matrix */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Confusion Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {benchmarks.legitimate_samples.toLocaleString()} Legitimate · {benchmarks.phishing_samples.toLocaleString()} Phishing URLs
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/25">
              <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {cm.tn}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mt-1">
                True Negative
              </div>
              <div className="text-[10px] text-slate-500">Legit → Legit</div>
            </div>

            <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-500/25">
              <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
                {cm.fp}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mt-1">
                False Positive
              </div>
              <div className="text-[10px] text-slate-500">FPR: {benchmarks.metrics.false_positive_rate.toFixed(2)}%</div>
            </div>

            <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/25">
              <div className="font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
                {cm.fn}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mt-1">
                False Negative
              </div>
              <div className="text-[10px] text-slate-500">FNR: {benchmarks.metrics.false_negative_rate.toFixed(2)}%</div>
            </div>

            <div className="rounded-2xl p-4 bg-cyan-500/10 border border-cyan-500/25">
              <div className="font-mono text-2xl font-bold text-cyan-600 dark:text-cyan-400">
                {cm.tp}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mt-1">
                True Positive
              </div>
              <div className="text-[10px] text-slate-500">Phish → Phish</div>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            High specificity minimizes blocking legitimate websites, while 55 missed phishing URLs
            highlight the need for threshold tuning and defense-in-depth layers.
          </p>
        </div>
      </div>

      {/* LIME Fidelity Audit + Live Verdict Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Offline LIME Surrogate Fidelity Audit
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Quantitative audit explaining why XPhish deploys Kernel SHAP & exact log-odds instead of LIME in production.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="font-mono text-xl font-bold text-amber-500">
                {benchmarks.lime_audit.average_r2}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Avg Surrogate R²</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="font-mono text-xl font-bold text-rose-500">
                {benchmarks.lime_audit.approximation_error}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Approx. Error</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="font-mono text-xl font-bold text-cyan-500">
                {benchmarks.lime_audit.prediction_agreement_pct}%
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Label Agreement</div>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 space-y-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Live Workspace Verdict Distribution
          </h2>
          {livePieData.length === 0 ? (
            <div className="h-[150px] flex items-center justify-center text-xs text-slate-500">
              Scan URLs in the Scanner tab to populate live telemetry charts.
            </div>
          ) : (
            <div className="flex items-center gap-6 h-[150px]">
              <ResponsiveContainer width="55%" height="100%">
                <PieChart>
                  <Pie
                    data={livePieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={42}
                    outerRadius={62}
                    paddingAngle={4}
                  >
                    {livePieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 text-xs">
                {livePieData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="text-slate-600 dark:text-slate-300">{d.name}:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tuned XGBoost Comparison Card */}
      {benchmarks.xgboost_comparison && (
        <div className="glass-panel rounded-2xl p-6 space-y-4 border border-cyan-500/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Model Comparison: {benchmarks.xgboost_comparison.model_name} vs. GaussianNB
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Trained on {benchmarks.xgboost_comparison.training_records_total.toLocaleString()} multi-corpus URLs (80/20 validation N = {benchmarks.xgboost_comparison.validation_records.toLocaleString()}) with native C++ TreeSHAP.
              </p>
            </div>
            <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 self-start">
              XGB Val Acc: {benchmarks.xgboost_comparison.internal_validation_metrics.accuracy.toFixed(2)}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">XGB Val Accuracy</div>
              <div className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {benchmarks.xgboost_comparison.internal_validation_metrics.accuracy.toFixed(2)}%
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">XGB Val F1-Score</div>
              <div className="font-mono text-xl font-bold text-cyan-600 dark:text-cyan-400 mt-1">
                {benchmarks.xgboost_comparison.internal_validation_metrics.f1_score.toFixed(2)}%
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">XGB Val ROC-AUC</div>
              <div className="font-mono text-xl font-bold text-teal-600 dark:text-teal-400 mt-1">
                {benchmarks.xgboost_comparison.internal_validation_metrics.roc_auc.toFixed(4)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">XGB Raw External</div>
              <div className="font-mono text-xl font-bold text-amber-500 mt-1">
                {benchmarks.xgboost_comparison.external_metrics.accuracy.toFixed(2)}%
              </div>
              <div className="text-[10px] text-slate-500">Scheme-bias artifact</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">TreeSHAP Top 5:</span>
            {benchmarks.xgboost_comparison.treeshap_top8.slice(0, 5).map((f) => (
              <span
                key={f.feature}
                className="font-mono px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-700 dark:text-cyan-300"
              >
                {f.feature} ({f.mean_abs_shap.toFixed(2)})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Uploaded Datasets Explorer */}
      <div className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="h-5 w-5 text-cyan-500" />
              Uploaded Workspace Datasets (<span className="font-mono">data/</span>)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live inventory scanned directly from your local dataset directory.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Table2 className="h-3.5 w-3.5" />
              {totalCsvRows.toLocaleString()} rows
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <HardDrive className="h-3.5 w-3.5" />
              {totalCsvMb.toFixed(1)} MB
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {datasets.map((ds) => (
            <div
              key={ds.filename}
              className="rounded-xl p-4 bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {ds.display_name}
                  </h3>
                  <span className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                    {ds.filename}
                  </span>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                  {ds.role}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{ds.description}</p>
              <div className="flex flex-wrap gap-3 text-xs font-mono text-slate-700 dark:text-slate-300 pt-1">
                <span>{ds.rows.toLocaleString()} records</span>
                <span>·</span>
                <span>{ds.columns_count} cols</span>
                <span>·</span>
                <span>{ds.size_mb} MB</span>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {ds.sample_columns.slice(0, 6).map((col) => (
                  <span
                    key={col}
                    className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500"
                  >
                    {col}
                  </span>
                ))}
                {ds.columns_count > 6 && (
                  <span className="text-[10px] text-slate-400 px-1">
                    +{ds.columns_count - 6} more
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
