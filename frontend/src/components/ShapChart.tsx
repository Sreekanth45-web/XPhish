import React from 'react';
import {
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import type { ShapContribution } from '../types';

interface ShapChartProps {
  items: ShapContribution[];
  topN?: number;
}

export const ShapChart: React.FC<ShapChartProps> = ({ items, topN = 12 }) => {
  const data = items.slice(0, topN).map((d) => ({
    name: d.feature,
    value: Number(d.shap_value.toFixed(4)),
    featureValue: d.feature_value,
    category: d.category,
  }));

  return (
    <div className="w-full h-[360px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: '#94A3B8' }}
            stroke="rgba(148,163,184,0.25)"
          />
          <YAxis
            type="category"
            dataKey="name"
            width={175}
            tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'JetBrains Mono, monospace' }}
            stroke="rgba(148,163,184,0.25)"
          />
          <ReferenceLine x={0} stroke="#64748B" strokeWidth={1.5} />
          <Tooltip
            cursor={{ fill: 'rgba(6, 182, 212, 0.08)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              const positive = p.value > 0;
              return (
                <div className="rounded-xl px-3.5 py-2.5 bg-slate-900/95 text-slate-100 border border-slate-700 shadow-xl text-xs space-y-1">
                  <div className="font-mono font-semibold text-cyan-400">{p.name}</div>
                  <div className="text-slate-400">{p.category}</div>
                  <div className="flex items-center justify-between gap-4 pt-1">
                    <span className="text-slate-400">Extracted value:</span>
                    <span className="font-mono font-semibold">{p.featureValue}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-400">Contribution:</span>
                    <span className={`font-mono font-semibold ${positive ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {positive ? '+' : ''}
                      {p.value}
                    </span>
                  </div>
                  <div className={`text-[10px] font-semibold uppercase tracking-wider pt-0.5 ${positive ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {positive ? 'Pushes toward Phishing' : 'Pushes toward Legitimate'}
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="value" radius={[4, 4, 4, 4]}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.value > 0 ? '#F43F5E' : '#10B981'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
