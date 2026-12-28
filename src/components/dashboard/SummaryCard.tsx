import React from 'react';

interface SummaryCardProps {
  label: string;
  value: number | string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'navy' | 'blue' | 'green' | 'red' | 'amber';
  onClick?: () => void;
}

export function SummaryCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'navy',
  onClick,
}: SummaryCardProps) {
  const iconColors = {
    navy: 'bg-slate-100 text-[#0F2744]',
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-emerald-50 text-emerald-700',
    red: 'bg-red-50 text-red-700',
    amber: 'bg-amber-50 text-amber-700',
  };

  const valueColors = {
    navy: 'text-slate-900',
    blue: 'text-slate-900',
    green: 'text-emerald-700',
    red: 'text-red-700',
    amber: 'text-amber-700',
  };

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white border border-slate-200/80 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-3 ${
        onClick
          ? 'hover:border-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30'
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconColors[tone]}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <div>
        <p className={`text-2xl font-semibold font-display tabular-nums tracking-tight ${valueColors[tone]}`}>
          {value}
        </p>
        <p className="text-xs text-slate-500 mt-1">{detail}</p>
      </div>
    </Wrapper>
  );
}
