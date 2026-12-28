import { useState } from 'react';
import { PieChart as PieIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

interface CallSuccessDonutProps {
  recent: { completed: number; failed: number; pending: number };
  allTime: { completed: number; failed: number; pending: number };
}

export function CallSuccessDonut({ recent, allTime }: CallSuccessDonutProps) {
  const [period, setPeriod] = useState<'7d' | 'all'>('7d');
  const active = period === '7d' ? recent : allTime;

  const finished = active.completed + active.failed;
  const successRate = finished > 0 ? (active.completed / finished) * 100 : 0;

  const slices = [
    { name: 'Completed', value: active.completed, color: '#16A34A' },
    { name: 'Failed', value: active.failed, color: '#F97316' },
    { name: 'Pending', value: active.pending, color: '#94A3B8' },
  ];
  const nonZero = slices.filter((s) => s.value > 0);

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <PieIcon className="w-4 h-4 text-blue-600 shrink-0" />
          <h3 className="font-display text-[14.5px] font-bold text-[#0C2340] truncate">
            Call Success Rate
          </h3>
        </div>
        <select
          aria-label="Select call success range"
          value={period}
          onChange={(e) => setPeriod(e.target.value as '7d' | 'all')}
          className="h-7 px-2.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 cursor-pointer shrink-0"
        >
          <option value="7d">Last 7 Days</option>
          <option value="all">All Time</option>
        </select>
      </div>

      <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-5 min-h-[220px]">
        <div className="relative w-[176px] h-[176px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZero.length > 0 ? nonZero : [{ name: 'No Calls', value: 1, color: '#E2E8F0' }]}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={80}
                paddingAngle={1}
                stroke="none"
              >
                {(nonZero.length > 0 ? nonZero : [{ name: 'No Calls', value: 1, color: '#E2E8F0' }]).map(
                  (entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  )
                )}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="font-display text-2xl font-bold text-[#0C2340] tabular-nums leading-none">
              {successRate.toFixed(1)}%
            </span>
            <span className="text-[11px] font-medium text-slate-500 mt-1">Success Rate</span>
          </div>
        </div>

        <div className="space-y-3 min-w-[125px] w-full sm:w-auto">
          {slices.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-slate-700 font-medium">{s.name}</span>
              </div>
              <span className="font-mono font-bold text-[#0C2340] tabular-nums">{s.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
