import React from 'react';

interface RiskGaugeProps {
  probability: number; // 0 to 1
  label: 'Legitimate' | 'Phishing';
  riskLevel: string;
}

export const RiskGauge: React.FC<RiskGaugeProps> = ({ probability, label, riskLevel }) => {
  const pct = Math.max(0, Math.min(100, probability * 100));
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - pct / 100);

  const isPhish = label === 'Phishing';
  const strokeColor = isPhish
    ? pct >= 85
      ? '#F43F5E'
      : '#FB7185'
    : pct >= 25
      ? '#F59E0B'
      : '#10B981';

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg className="h-44 w-44 -rotate-90" viewBox="0 0 160 160">
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          strokeWidth="12"
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          strokeWidth="12"
          strokeLinecap="round"
          stroke={strokeColor}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-700 ease-out"
          style={{ filter: `drop-shadow(0 0 10px ${strokeColor}55)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {pct.toFixed(1)}%
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-0.5">
          Phish Risk
        </span>
        <span
          className={`mt-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
            isPhish
              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {riskLevel}
        </span>
      </div>
    </div>
  );
};
