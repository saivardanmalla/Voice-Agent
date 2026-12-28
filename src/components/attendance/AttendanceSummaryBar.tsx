import { StatusText } from '../common/StatusText';

interface AttendanceSummaryBarProps {
  total: number;
  present: number;
  absent: number;
  finalized: boolean;
  finalizedAt?: string;
}

export function AttendanceSummaryBar({
  total,
  present,
  absent,
  finalized,
  finalizedAt,
}: AttendanceSummaryBarProps) {
  const pct = total > 0 ? ((present / total) * 100).toFixed(1) : '0.0';

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] grid grid-cols-2 lg:grid-cols-5 gap-4 items-center">
      <div>
        <p className="text-xs text-slate-500">Total Students</p>
        <p className="text-xl font-semibold font-display tabular-nums text-slate-900 mt-0.5">
          {total}
        </p>
      </div>
      <div>
        <p className="text-xs text-slate-500">Present Students</p>
        <p className="text-xl font-semibold font-display tabular-nums text-emerald-700 mt-0.5">
          {present}
        </p>
      </div>
      <div>
        <p className="text-xs text-slate-500">Absent Students</p>
        <p className="text-xl font-semibold font-display tabular-nums text-red-700 mt-0.5">
          {absent}
        </p>
      </div>
      <div>
        <p className="text-xs text-slate-500">Attendance Percentage</p>
        <p className="text-xl font-semibold font-display tabular-nums text-blue-700 mt-0.5">
          {pct}%
        </p>
      </div>
      <div className="col-span-2 lg:col-span-1 lg:text-right border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
        <p className="text-xs text-slate-500 mb-1">Session Status</p>
        <StatusText status={finalized ? 'Finalized' : 'Draft'} />
        {finalized && finalizedAt && (
          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
            {new Date(finalizedAt).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        )}
      </div>
    </div>
  );
}
