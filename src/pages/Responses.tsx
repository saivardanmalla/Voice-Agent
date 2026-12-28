import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { CallResponseRecord, ResponseStatus, Student } from '../types';
import { downloadCsv } from '../utils/csv';
import { formatDuration } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

interface ResponsesProps {
  responses: CallResponseRecord[];
  students?: Student[];
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

const RESPONSE_FILTERS: ('ALL' | ResponseStatus)[] = [
  'ALL',
  'Acknowledged',
  'No Response',
  'Call Not Answered',
  'Busy',
  'Failed',
  'Invalid Input',
];

const BADGE_CLASS: Record<ResponseStatus, string> = {
  Acknowledged: 'bg-emerald-100 text-emerald-700',
  'No Response': 'bg-amber-100 text-amber-800',
  'Call Not Answered': 'bg-orange-100 text-orange-800',
  Busy: 'bg-red-100 text-red-700',
  Failed: 'bg-red-100 text-red-700',
  'Invalid Input': 'bg-indigo-100 text-indigo-700',
  'Not Requested': 'bg-slate-100 text-slate-600',
};

export function Responses({ responses, students = [], onToast }: ResponsesProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ResponseStatus>('ALL');

  const guardianNameById = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => map.set(s.id, s.guardianName));
    return map;
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return responses.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      const gName = (guardianNameById.get(r.studentId) || '').toLowerCase();
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.studentId.toLowerCase().includes(q) ||
        r.callId.toLowerCase().includes(q) ||
        r.campaignId.toLowerCase().includes(q) ||
        gName.includes(q)
      );
    });
  }, [responses, search, statusFilter, guardianNameById]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      Acknowledged: 0,
      'No Response': 0,
      'Call Not Answered': 0,
      Busy: 0,
      Failed: 0,
      'Invalid Input': 0,
    };
    responses.forEach((r) => {
      if (r.status in map) map[r.status]++;
    });
    return map;
  }, [responses]);

  const chartData = [
    { name: 'Acknowledged', value: counts.Acknowledged, color: '#16A34A' },
    { name: 'No Response', value: counts['No Response'], color: '#D97706' },
    { name: 'Call Not Answered', value: counts['Call Not Answered'], color: '#EA580C' },
    { name: 'Busy / Failed', value: counts.Busy + counts.Failed, color: '#DC2626' },
    { name: 'Invalid Input', value: counts['Invalid Input'], color: '#6366F1' },
  ].filter((d) => d.value > 0);

  const handleExport = () => {
    if (filtered.length === 0) return;
    downloadCsv(
      `rvit-demo-guardian-responses-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Response ID',
        'Call ID',
        'Campaign ID',
        'Student ID',
        'Student Name',
        'Department',
        'Guardian Name',
        'Guardian Contact (Masked)',
        'Response Method',
        'Captured Value',
        'Status',
        'Call Date and Time',
      ],
      filtered.map((r) => [
        r.id,
        r.callId,
        r.campaignId,
        r.studentId,
        r.studentName,
        r.department,
        guardianNameById.get(r.studentId) || 'Parent / Guardian',
        r.guardianContactMasked,
        r.responseType,
        r.responseValue,
        r.status,
        r.recordedAt,
      ])
    );
    onToast('success', 'Responses exported', `Downloaded ${filtered.length} simulated response record(s).`);
  };

  return (
    <div className="space-y-5">
      {/* Note distinguishing Call Completion from Acknowledgement */}
      <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl px-4 py-3 text-xs text-slate-700">
        <strong className="text-[#0C2340]">Response Integrity Rule:</strong> A completed call does
        not automatically count as acknowledged. Guardians are marked{' '}
        <strong>Acknowledged</strong> only when a valid keypad press (<code className="font-mono">1</code>)
        or approved response is captured. All entries below are simulated demonstration data.
      </div>

      {/* Summary + Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {[
            { label: 'Acknowledged', value: counts.Acknowledged, color: 'text-emerald-700' },
            { label: 'No Response', value: counts['No Response'], color: 'text-amber-700' },
            { label: 'Not Answered', value: counts['Call Not Answered'], color: 'text-orange-700' },
            { label: 'Busy', value: counts.Busy, color: 'text-red-700' },
            { label: 'Failed', value: counts.Failed, color: 'text-red-700' },
            { label: 'Invalid Input', value: counts['Invalid Input'], color: 'text-indigo-700' },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between"
            >
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className={`font-display text-2xl font-bold tabular-nums mt-2 ${item.color}`}>
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex items-center gap-4">
          <div className="w-36 h-36 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData.length > 0 ? chartData : [{ name: 'Empty', value: 1, color: '#E2E8F0' }]}
                  dataKey="value"
                  cx="50%"
                  cy="50%"
                  innerRadius={42}
                  outerRadius={62}
                  stroke="none"
                >
                  {(chartData.length > 0 ? chartData : [{ name: 'Empty', value: 1, color: '#E2E8F0' }]).map(
                    (e) => (
                      <Cell key={e.name} fill={e.color} />
                    )
                  )}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs flex-1 min-w-0">
            {chartData.map((d) => (
              <div key={d.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-600 truncate">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-mono font-bold text-[#0C2340] tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, call ID, campaign..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <select
            aria-label="Filter by response status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ResponseStatus)}
            className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg flex-1 sm:flex-none"
          >
            {RESPONSE_FILTERS.map((f) => (
              <option key={f} value={f}>
                {f === 'ALL' ? 'All Responses' : f}
              </option>
            ))}
          </select>
          <Button variant="outline" size="md" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No response records match"
            description="Adjust your search or status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 border-b border-slate-100 text-xs font-semibold text-[#142642]">
                <tr>
                  <th className="px-5 py-3">Call ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Guardian Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Response Method</th>
                  <th className="px-4 py-3">Captured Value</th>
                  <th className="px-4 py-3">Response Status</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-5 py-3 text-right">Call Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {r.callId}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-[#142642]">{r.studentName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{r.studentId}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {guardianNameById.get(r.studentId) || 'Parent / Guardian'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{r.department}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium whitespace-nowrap">
                      {r.responseType}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      {r.responseValue}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full font-semibold ${BADGE_CLASS[r.status]}`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDuration(r.durationSeconds)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {r.recordedAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
