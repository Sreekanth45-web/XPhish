import React from 'react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import type { PageId } from '../types';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="mt-20 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-obsidian/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-cyan-500 to-teal-600 flex items-center justify-center">
                <ShieldCheck className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                XPhish
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
              Explainable Artificial Intelligence framework for cross-domain phishing URL detection.
              Operates strictly on 30 lexical and structural URL features with zero webpage rendering overhead.
            </p>
            <div className="inline-flex items-start gap-2 rounded-xl px-3 py-2 bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 max-w-md">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                Predictions are probabilistic estimates for decision support, not absolute guarantees of safety.
                Never submit credentials on untrusted domains.
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              {[
                { id: 'scanner' as PageId, label: 'URL Threat Scanner' },
                { id: 'dashboard' as PageId, label: 'Evaluation Dashboard' },
                { id: 'features' as PageId, label: '30-Feature Explorer' },
                { id: 'about' as PageId, label: 'Research Methodology' },
              ].map((link) => (
                <li key={link.id}>
                  <button
                    onClick={() => onNavigate(link.id)}
                    className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Academic Team
            </h4>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Department of AIML
              <br />
              Mohan Babu University
              <br />
              Tirupati, Andhra Pradesh, India
            </p>
            <button
              onClick={() => onNavigate('contact')}
              className="mt-3 text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              Contact Research Team →
            </button>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>© 2026 XPhish Research Framework · Gaussian Naive Bayes + XAI</span>
          <span className="font-mono">Scikit-learn · FastAPI · SHAP · React</span>
        </div>
      </div>
    </footer>
  );
};
