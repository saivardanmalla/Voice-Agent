import { useState } from 'react';
import { Building2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface DeptAbsentPoint {
  department: string;
  absent: number;
}

interface DeptAbsenteeBarChartProps {
  todayData: DeptAbsentPoint[];
  monthData: DeptAbsentPoint[];
}

export function DeptAbsenteeBarChart({
  todayData,
  monthData,
}: DeptAbsenteeBarChartProps) {
  const [period, setPeriod] = useState<'month' | 'today'>('month');
  const data = period === 'month' ? monthData : todayData;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
          <h3 className="font-display text-[14.5px] font-bold text-[#0C2340] truncate">
            Department-wise Absentee
          </h3>
        </div>
        <select
          aria-label="Select department absentee range"
          value={period}
          onChange={(e) => setPeriod(e.target.value as 'month' | 'today')}
          className="h-7 px-2.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 cursor-pointer shrink-0"
        >
          <option value="month">This Month</option>
          <option value="today">Today</option>
        </select>
      </div>

      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 6, left: -24, bottom: 8 }}>
            <defs>
              <linearGradient id="deptBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D4ED8" />
                <stop offset="100%" stopColor="#3B82F6" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="department"
              tick={{ fontSize: 11.5, fill: '#334155', fontWeight: 600 }}
              axisLine={{ stroke: '#CBD5E1' }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(v: unknown) => [`${v} absent`, 'Count']}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '10px',
                fontSize: '12px',
              }}
            />
            <Bar
              dataKey="absent"
              fill="url(#deptBarGrad)"
              radius={[6, 6, 0, 0]}
              maxBarSize={38}
            >
              <LabelList
                dataKey="absent"
                position="top"
                offset={6}
                style={{ fontSize: '11px', fontWeight: 700, fill: '#0C2340' }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
