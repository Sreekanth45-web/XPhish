import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Layers,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';

const PIPELINE_STAGES = [
  '1. Multi-Source Corpus Collection',
  '2. Cleaning & Deduplication',
  '3. 30-Feature URL Extraction',
  '4. Overlap Removal vs PhishBench',
  '5. GaussianNB Training',
  '6. Internal Verification',
  '7. External Cross-Domain Audit',
  '8. Offline SHAP & LIME Audits',
  '9. Full-Stack Web Deployment',
];

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-12 animate-fade-up">
      {/* Intro */}
      <div className="max-w-3xl space-y-3">
        <span className="text-xs font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
          Research Overview & Architecture
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          About the XPhish Framework
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          Deceptive Uniform Resource Locators (URLs) remain a primary vector for credential harvesting and financial fraud, routinely bypassing reactive blocklists before new domains are catalogued. XPhish addresses both poor cross-domain generalization and opaque black-box predictions in a single transparent pipeline.
        </p>
      </div>

      {/* Problem & Purpose */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 space-y-3">
          <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Problem Being Solved</h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <li className="flex gap-2">
              <span className="text-rose-500 font-bold">•</span>
              Single-dataset phishing models suffer inflated internal accuracy yet degrade sharply on unseen external URL distributions.
            </li>
            <li className="flex gap-2">
              <span className="text-rose-500 font-bold">•</span>
              Opaque probability scores without feature-level reasoning erode SOC analyst trust and slow incident triage.
            </li>
            <li className="flex gap-2">
              <span className="text-rose-500 font-bold">•</span>
              Live HTML/DOM fetching adds latency, breaks on dead links, and risks executing malicious scripts.
            </li>
          </ul>
        </div>

        <div className="glass-panel rounded-2xl p-6 space-y-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
            <Target className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Purpose & Impact</h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              Unifies LegitPhish, StealthPhisher2025, and CompPhish into a 426,127-record training matrix with 30 pure string features.
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              Enforces strict URL overlap removal against external PhishBench (N = 549) for leakage-free auditing.
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              Pairs real-time Gaussian Naive Bayes scoring with both exact log-odds and Kernel SHAP explanations.
            </li>
          </ul>
        </div>
      </div>

      {/* 9-Stage Pipeline */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-cyan-500" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            End-to-End Nine-Stage System Pipeline
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage}
              className="rounded-xl px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2"
            >
              <span className="h-2 w-2 rounded-full bg-cyan-500 shrink-0" />
              {stage}
            </div>
          ))}
        </div>
      </div>

      {/* Stakeholders */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-cyan-500" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Target Users & Stakeholders</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { title: 'Everyday Web Users', desc: 'Rapid pre-click URL safety verification without visiting suspicious pages.' },
            { title: 'SOC Analysts', desc: 'Transparent feature-level attributions to triage borderline alerts confidently.' },
            { title: 'Gateway Admins', desc: 'Lightweight screening with zero external WHOIS or DOM-fetching latency.' },
            { title: 'ML Researchers', desc: 'Reproducible, overlap-removed cross-domain phishing evaluation baseline.' },
          ].map((s) => (
            <div key={s.title} className="glass-panel rounded-2xl p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{s.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Corpus & Limitations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-cyan-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Dataset Consolidation</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Dataset</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 text-right">Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 font-mono">
                <tr>
                  <td className="py-2.5 pr-3">LegitPhish + StealthPhisher2025 + CompPhish</td>
                  <td className="py-2.5 pr-3 font-sans text-slate-500">Training Pool</td>
                  <td className="py-2.5 text-right">452,282 raw</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3">Final Deduplicated Matrix</td>
                  <td className="py-2.5 pr-3 font-sans text-slate-500">Model Fit</td>
                  <td className="py-2.5 text-right">426,127</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3">PhishBench-External (Clean)</td>
                  <td className="py-2.5 pr-3 font-sans text-emerald-500">Ext. Test</td>
                  <td className="py-2.5 text-right">549</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Known Research Limitations</h2>
          </div>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            <li>• <strong>20.00% External FNR:</strong> At cutoff 0.50, 55 of 275 external phishing URLs evaded lexical detection.</li>
            <li>• <strong>Compromised Benign Domains:</strong> URL-only signals cannot inspect malicious HTML hosted on clean domains or shorteners.</li>
            <li>• <strong>Independence Assumption:</strong> Gaussian Naive Bayes assumes conditional independence among correlated length/count features.</li>
            <li>• <strong>Kernel SHAP Overhead:</strong> Live perturbation sampling is approximate; our app also provides exact analytical GNB log-odds.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
