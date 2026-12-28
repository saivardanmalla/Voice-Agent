import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface WeeklyDataPoint {
  day: string;
  present: number;
  absent: number;
}

interface WeeklyAttendanceChartProps {
  data: WeeklyDataPoint[];
}

export function WeeklyAttendanceChart({ data }: WeeklyAttendanceChartProps) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900 font-display">
          Weekly Attendance Overview
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Present vs. absent students across the current week (demo data)
        </p>
      </div>
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="day"
              tick={{ fontSize: 12, fill: '#64748B' }}
              axisLine={{ stroke: '#E2E8F0' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 12, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '8px',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
            <Bar dataKey="present" name="Present" fill="#0F2744" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="absent" name="Absent" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
