import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export interface DeliveryStatSlice {
  name: string;
  value: number;
  color: string;
}

interface NotificationDeliveryChartProps {
  data: DeliveryStatSlice[];
}

export function NotificationDeliveryChart({ data }: NotificationDeliveryChartProps) {
  const total = data.reduce((acc, d) => acc + d.value, 0);
  const nonZero = data.filter((d) => d.value > 0);

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900 font-display">
          Voice Notification Delivery Statistics
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Breakdown of simulated call outcomes across all batches
        </p>
      </div>

      <div className="flex-1 flex flex-col sm:flex-row items-center gap-6">
        <div className="h-[210px] w-full sm:w-[210px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZero.length > 0 ? nonZero : [{ name: 'No Calls', value: 1, color: '#E2E8F0' }]}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={82}
                paddingAngle={2}
              >
                {(nonZero.length > 0 ? nonZero : [{ name: 'No Calls', value: 1, color: '#E2E8F0' }]).map(
                  (entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke="none" />
                  )
                )}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="flex-1 w-full space-y-3">
          {data.map((item) => {
            const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0';
            return (
              <div key={item.name} className="flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-slate-700 truncate">{item.name}</span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                  <span className="font-semibold text-slate-900">{item.value}</span>
                  <span className="text-slate-400 w-11 text-right">{pct}%</span>
                </div>
              </div>
            );
          })}
          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Total Logged Attempts</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{total}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
