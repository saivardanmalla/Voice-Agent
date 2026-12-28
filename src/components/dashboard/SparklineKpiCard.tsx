import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

interface SparklineKpiCardProps {
  label: string;
  value: number | string;
  delta: string;
  trendDirection?: 'up' | 'down';
  icon: React.ComponentType<{ className?: string }>;
  tone: 'blue' | 'green' | 'red' | 'indigo';
  sparkData: number[];
  onClick?: () => void;
}

const TONE_MAP = {
  blue: {
    iconBg: 'bg-blue-100/90 text-blue-600',
    stroke: '#2563EB',
    fill: '#93C5FD',
    deltaUp: 'text-blue-600',
    deltaDown: 'text-red-600',
  },
  green: {
    iconBg: 'bg-emerald-100/90 text-emerald-600',
    stroke: '#16A34A',
    fill: '#86EFAC',
    deltaUp: 'text-emerald-600',
    deltaDown: 'text-red-600',
  },
  red: {
    iconBg: 'bg-red-100/90 text-red-600',
    stroke: '#DC2626',
    fill: '#FCA5A5',
    deltaUp: 'text-red-600',
    deltaDown: 'text-emerald-600',
  },
  indigo: {
    iconBg: 'bg-indigo-100/90 text-indigo-600',
    stroke: '#6366F1',
    fill: '#C7D2FE',
    deltaUp: 'text-indigo-600',
    deltaDown: 'text-red-600',
  },
};

export function SparklineKpiCard({
  label,
  value,
  delta,
  trendDirection = 'up',
  icon: Icon,
  tone,
  sparkData,
  onClick,
}: SparklineKpiCardProps) {
  const styles = TONE_MAP[tone];
  const chartData = sparkData.map((v, i) => ({ i, v }));
  const gradientId = `spark-${tone}-${label.replace(/\s+/g, '')}`;
  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white border border-slate-200/80 rounded-2xl pt-3.5 overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between transition-colors ${
        onClick
          ? 'hover:border-blue-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30'
          : ''
      }`}
    >
      <div className="px-3.5 flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${styles.iconBg}`}
        >
          <Icon className="w-[18px] h-[18px]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-medium text-slate-600 truncate">{label}</p>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="font-display text-[21px] font-bold text-[#0C2340] leading-none tabular-nums">
              {value}
            </span>
            <span
              className={`inline-flex items-center text-[11px] font-semibold tabular-nums ${
                trendDirection === 'up' ? styles.deltaUp : styles.deltaDown
              }`}
            >
              {trendDirection === 'up' ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {delta}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Mini Area Sparkline */}
      <div className="h-9 w-full mt-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={styles.fill} stopOpacity={0.6} />
                <stop offset="95%" stopColor={styles.fill} stopOpacity={0.08} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="v"
              stroke={styles.stroke}
              strokeWidth={1.6}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Wrapper>
  );
}
