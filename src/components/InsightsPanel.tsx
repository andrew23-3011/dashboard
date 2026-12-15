import React from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { BusinessInsight } from '../types/sales';

interface InsightsPanelProps {
  insights: BusinessInsight[];
}

export const InsightsPanel: React.FC<InsightsPanelProps> = ({ insights }) => {
  if (insights.length === 0) return null;

  return (
    <section
      aria-label="Automated business insights"
      className="rounded-xl border border-slate-200/90 bg-white overflow-hidden"
    >
      <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-950">
            Executive Insights
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Computed dynamically from the active slicers and time range
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200/80">
        {insights.map((insight) => (
          <article key={insight.id} className="p-5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-slate-500">{insight.category}</span>
                <span
                  className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
                    insight.tone === 'positive'
                      ? 'text-emerald-700'
                      : insight.tone === 'caution'
                        ? 'text-amber-700'
                        : 'text-slate-700'
                  }`}
                >
                  {insight.tone === 'positive' ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : insight.tone === 'caution' ? (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  ) : (
                    <Info className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  {insight.metricValue}
                </span>
              </div>

              <h3 className="font-display text-sm font-semibold text-slate-950 leading-snug">
                {insight.headline}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{insight.detail}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
