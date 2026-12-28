import { useState } from 'react';
import { BarChart2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface TrendPoint {
  day: string;
  dateLabel: string;
  absent: number;
}

interface DailyAbsentTrendChartProps {
  thisWeekData: TrendPoint[];
  lastWeekData: TrendPoint[];
}

export function DailyAbsentTrendChart({
  thisWeekData,
  lastWeekData,
}: DailyAbsentTrendChartProps) {
  const [range, setRange] = useState<'this' | 'last'>('this');
  const data = range === 'this' ? thisWeekData : lastWeekData;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart2 className="w-4 h-4 text-blue-600 shrink-0" />
          <h3 className="font-display text-[14.5px] font-bold text-[#0C2340] truncate">
            Daily Absent Student Trend
          </h3>
        </div>
        <select
          aria-label="Select trend period"
          value={range}
          onChange={(e) => setRange(e.target.value as 'this' | 'last')}
          className="h-7 px-2.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 cursor-pointer shrink-0"
        >
          <option value="this">This Week</option>
          <option value="last">Last Week</option>
        </select>
      </div>

      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 22, right: 16, left: -20, bottom: 8 }}>
            <defs>
              <linearGradient id="absentTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="day"
              tick={{ fontSize: 11, fill: '#475569' }}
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
              formatter={(v: unknown) => [`${v} students`, 'Absent']}
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.dateLabel || ''}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '10px',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="absent"
              stroke="#2563EB"
              strokeWidth={2.4}
              fill="url(#absentTrendFill)"
              dot={{ r: 4, fill: '#2563EB', strokeWidth: 2, stroke: '#FFFFFF' }}
              activeDot={{ r: 6, fill: '#1D4ED8', stroke: '#FFFFFF', strokeWidth: 2 }}
            >
              <LabelList
                dataKey="absent"
                position="top"
                offset={8}
                style={{ fontSize: '11px', fontWeight: 600, fill: '#0C2340' }}
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
