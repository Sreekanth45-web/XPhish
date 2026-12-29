import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileSpreadsheet,
  History,
  Layers,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../lib/api';
import { RiskGauge } from '../components/RiskGauge';
import { ShapChart } from '../components/ShapChart';
import { FeatureTable } from '../components/FeatureTable';
import type { BatchResponse, ExplanationMethod, ScanResult, ToastMessage } from '../types';

interface ScannerPageProps {
  initialUrl?: string;
  onClearInitialUrl: () => void;
  onToast: (type: ToastMessage['type'], text: string) => void;
  onScanComplete: () => void;
}

const PRESETS = [
  'https://www.wikipedia.org',
  'https://google.com',
  'https://www.microsoft.com/en-us',
  'http://192.168.1.50/login-verify/update.exe?cmd=confirm',
  'http://paypal-secure-login.com/account/reset',
];

export const ScannerPage: React.FC<ScannerPageProps> = ({
  initialUrl,
  onClearInitialUrl,
  onToast,
  onScanComplete,
}) => {
  const [tab, setTab] = useState<'single' | 'batch' | 'history'>('single');
  const [urlInput, setUrlInput] = useState(initialUrl || '');
  const [method, setMethod] = useState<ExplanationMethod>('exact_gnb');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  // Batch state
  const [batchText, setBatchText] = useState('');
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchResponse | null>(null);

  // History state
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);

  const runAnalysis = useCallback(
    async (targetUrl: string, explainMethod: ExplanationMethod = method) => {
      const cleaned = targetUrl.trim();
      if (!cleaned) {
        onToast('warning', 'Please enter a valid URL to analyze.');
        return;
      }
      setLoading(true);
      try {
        const res = await api.analyzeUrl(cleaned, explainMethod);
        setResult(res);
        setTab('single');
        onScanComplete();
        onToast(
          res.label === 'Phishing' ? 'warning' : 'success',
          `${res.label} predicted (${(res.phishing_probability * 100).toFixed(1)}% phishing probability)`
        );
      } catch (err) {
        onToast('error', err instanceof Error ? err.message : 'Analysis failed.');
      } finally {
        setLoading(false);
      }
    },
    [method, onScanComplete, onToast]
  );

  useEffect(() => {
    if (initialUrl) {
      setUrlInput(initialUrl);
      runAnalysis(initialUrl);
      onClearInitialUrl();
    }
  }, [initialUrl, onClearInitialUrl, runAnalysis]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.listScans({
        search: historySearch || undefined,
        label: historyFilter || undefined,
        limit: 100,
      });
      setHistory(res.scans);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load scan history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [historySearch, historyFilter, onToast]);

  useEffect(() => {
    if (tab === 'history') {
      loadHistory();
    }
  }, [tab, loadHistory]);

  const handleBatchScan = async () => {
    const urls = batchText
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean)
      .slice(0, 100);
    if (urls.length === 0) {
      onToast('warning', 'Paste at least one URL or upload a CSV file.');
      return;
    }
    setBatchLoading(true);
    try {
      const res = await api.analyzeBatch(urls);
      setBatchResult(res);
      onScanComplete();
      onToast('success', `Processed ${res.processed} URLs (${res.phishing_count} flagged phishing).`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Batch scan failed.');
    } finally {
      setBatchLoading(false);
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.split(',')[0]?.replace(/^["']|["']$/g, '').trim())
        .filter((val) => val && val.toLowerCase() !== 'url');
      setBatchText(lines.slice(0, 100).join('\n'));
      onToast('info', `Loaded ${Math.min(lines.length, 100)} URLs from ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleCopyJson = () => {
    if (!result) return;
    navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    onToast('success', 'Full JSON analysis copied to clipboard.');
  };

  const handleDownloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `xphish-scan-${result.id || 'report'}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleDeleteScan = async (id?: number | null) => {
    if (!id) return;
    try {
      await api.deleteScan(id);
      setHistory((prev) => prev.filter((s) => s.id !== id));
      onToast('info', 'Scan record deleted.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            Live Threat Analysis Engine
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1">
            URL Scanner & Explainability Lab
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect raw URLs locally using 30 deterministic features and inspect per-feature SHAP contributions.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          {[
            { id: 'single' as const, label: 'Single URL', icon: Search },
            { id: 'batch' as const, label: 'Bulk Scan', icon: Layers },
            { id: 'history' as const, label: 'History', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  tab === t.id
                    ? 'bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SINGLE URL TAB */}
      {tab === 'single' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAnalysis(urlInput);
              }}
              className="flex flex-col lg:flex-row gap-3"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/path?query=1"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as ExplanationMethod)}
                  title="Explainability Engine"
                  className="px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                >
                  <option value="exact_gnb">Exact GNB Log-Odds (Fast)</option>
                  <option value="kernel_shap">Kernel SHAP (256 samples)</option>
                  <option value="lime">LIME Local Surrogate (with R²)</option>
                  <option value="xgboost_treeshap">XGBoost + TreeSHAP (91.2% Val Acc)</option>
                </select>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 disabled:opacity-60 text-white shadow-lg shadow-cyan-600/20 shrink-0 transition-all"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Analyze URL
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Quick test:</span>
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => {
                    setUrlInput(preset);
                    runAnalysis(preset);
                  }}
                  className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500/40 hover:text-cyan-500 truncate max-w-[230px]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {result ? (
            <div className="space-y-6 animate-fade-up">
              {/* Verdict Card */}
              <div
                className={`rounded-2xl p-6 border ${
                  result.label === 'Phishing'
                    ? 'bg-rose-500/5 border-rose-500/30'
                    : 'bg-emerald-500/5 border-emerald-500/30'
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                  <div className="lg:col-span-2 space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      {result.label === 'Phishing' ? (
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-lg shadow-rose-500/25">
                          <ShieldAlert className="h-4 w-4" />
                          Phishing URL Detected
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider shadow-lg shadow-emerald-500/25">
                          <ShieldCheck className="h-4 w-4" />
                          Legitimate URL Predicted
                        </div>
                      )}

                      <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                        <Clock className="h-3.5 w-3.5" />
                        {result.inference_ms} ms
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {result.explanation_method === 'xgboost_treeshap'
                          ? 'XGBoost + TreeSHAP'
                          : result.explanation_method === 'kernel_shap'
                            ? 'Kernel SHAP (256)'
                            : result.explanation_method === 'lime'
                              ? 'LIME Surrogate'
                              : 'Exact GNB Log-Odds'}
                      </span>
                      {result.surrogate_metrics && (
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">
                          LIME R² = {result.surrogate_metrics.r2_score.toFixed(3)} · err = {result.surrogate_metrics.approximation_error.toFixed(3)}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                        Inspected URL
                      </div>
                      <div className="font-mono text-sm break-all text-slate-900 dark:text-white bg-white/70 dark:bg-slate-900/70 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                        {result.normalized_url}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                        <span className="text-slate-500">Hostname</span>
                        <div className="font-mono font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                          {result.hostname || '—'}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                        <span className="text-slate-500">Legitimate Prob.</span>
                        <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {(result.legitimate_probability * 100).toFixed(2)}%
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                        <span className="text-slate-500">URL Entropy</span>
                        <div className="font-mono font-semibold text-cyan-600 dark:text-cyan-400 mt-0.5">
                          {result.features.url_entropy?.toFixed(3)} bits
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={handleCopyJson}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-cyan-500/40"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy JSON
                      </button>
                      <button
                        onClick={handleDownloadJson}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-cyan-500/40"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Export Report
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <RiskGauge
                      probability={result.phishing_probability}
                      label={result.label}
                      riskLevel={result.risk_level}
                    />
                  </div>
                </div>
              </div>

              {/* Cybersecurity Pre-Click Signals */}
              {result.cybersecurity_signals && result.cybersecurity_signals.length > 0 && (
                <div className="glass-panel rounded-2xl p-5 space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Cybersecurity Pre-Click Heuristic Checks
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {result.cybersecurity_signals.map((sig) => (
                      <div
                        key={sig.code}
                        className={`rounded-xl px-3.5 py-2.5 border text-xs flex items-start gap-2.5 ${
                          sig.severity === 'critical'
                            ? 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                            : sig.severity === 'warning'
                              ? 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300'
                              : sig.severity === 'ok'
                                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                                : 'bg-cyan-500/10 border-cyan-500/25 text-cyan-700 dark:text-cyan-300'
                        }`}
                      >
                        <span className="font-mono font-bold shrink-0">{sig.code}</span>
                        <span>{sig.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SHAP Chart */}
              <div className="glass-panel rounded-2xl p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Feature Attribution Breakdown (Top 12)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Positive values push the prediction toward Phishing; negative values push toward Legitimate.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-medium">
                    <span className="inline-flex items-center gap-1.5 text-rose-500">
                      <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Increases Risk
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-500">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Decreases Risk
                    </span>
                  </div>
                </div>
                <ShapChart items={result.shap_values} topN={12} />
              </div>

              {/* All 30 Features Table */}
              <div className="glass-panel rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    All 30 Extracted Lexical & Structural Features
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Computed deterministically from the raw URL string by feature_extractor.py.
                  </p>
                </div>
                <FeatureTable items={result.shap_values} />
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-2xl p-12 text-center space-y-3">
              <div className="h-12 w-12 mx-auto rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-500">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Ready for inspection
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Enter any URL above or click a quick-test sample to view phishing probability,
                per-feature SHAP attributions, and all 30 extracted URL attributes.
              </p>
            </div>
          )}
        </div>
      )}

      {/* BATCH SCAN TAB */}
      {tab === 'batch' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Bulk URL & CSV Threat Scanner
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste up to 100 URLs (one per line) or upload a CSV file whose first column contains URLs.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-dashed border-cyan-500/50 bg-cyan-500/5 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV
                <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
              </label>
            </div>

            <textarea
              rows={7}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={'https://www.wikipedia.org\nhttps://google.com\nhttp://192.168.1.50/login-verify/update.exe'}
              className="w-full p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {batchText.split(/\r?\n/).filter((l) => l.trim()).length} URLs queued (max 100)
              </span>
              <button
                onClick={handleBatchScan}
                disabled={batchLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white"
              >
                {batchLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <FileSpreadsheet className="h-4 w-4" />
                Run Batch Scan
              </button>
            </div>
          </div>

          {batchResult && (
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="px-3 py-1 rounded-full bg-slate-200 dark:bg-slate-800 font-semibold">
                    Processed: {batchResult.processed}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-rose-500/15 text-rose-500 font-semibold">
                    Phishing: {batchResult.phishing_count}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 font-semibold">
                    Legitimate: {batchResult.legitimate_count}
                  </span>
                </div>
                <a
                  href={api.getExportUrl()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </a>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-900 uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">URL</th>
                      <th className="px-4 py-2.5">Verdict</th>
                      <th className="px-4 py-2.5 text-right">Phish Prob.</th>
                      <th className="px-4 py-2.5 text-right">Time</th>
                      <th className="px-4 py-2.5">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {batchResult.results.map((r, i) => (
                      <tr key={`${r.url}-${i}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-mono max-w-xs truncate">{r.url}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                              r.label === 'Phishing'
                                ? 'bg-rose-500/10 text-rose-500'
                                : 'bg-emerald-500/10 text-emerald-500'
                            }`}
                          >
                            {r.label === 'Phishing' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {r.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          {(r.phishing_probability * 100).toFixed(2)}%
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-500">
                          {r.inference_ms}ms
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            onClick={() => {
                              setResult(r);
                              setTab('single');
                            }}
                            className="text-cyan-600 dark:text-cyan-400 font-semibold hover:underline"
                          >
                            View SHAP
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* HISTORY TAB */}
      {tab === 'history' && (
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-1 gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search scanned URLs or domains..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <option value="">All Verdicts</option>
                <option value="Phishing">Phishing Only</option>
                <option value="Legitimate">Legitimate Only</option>
              </select>
            </div>
            <a
              href={api.getExportUrl({ search: historySearch || undefined, label: historyFilter || undefined })}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          </div>

          {historyLoading ? (
            <div className="py-12 flex justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : history.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No scan records found yet. Analyze a URL to populate your history.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-900 uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">URL</th>
                    <th className="px-4 py-3">Verdict</th>
                    <th className="px-4 py-3 text-right">Phish Prob.</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {history.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono max-w-sm truncate">{s.url}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${
                            s.label === 'Phishing'
                              ? 'bg-rose-500/10 text-rose-500'
                              : 'bg-emerald-500/10 text-emerald-500'
                          }`}
                        >
                          {s.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        {(s.phishing_probability * 100).toFixed(2)}%
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 font-mono">{s.explanation_method}</td>
                      <td className="px-4 py-2.5 text-right space-x-3">
                        <button
                          onClick={() => {
                            setResult(s);
                            setTab('single');
                          }}
                          className="text-cyan-600 dark:text-cyan-400 font-semibold hover:underline"
                        >
                          Open
                        </button>
                        <button
                          onClick={() => handleDeleteScan(s.id)}
                          className="text-slate-400 hover:text-rose-500"
                          title="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
