import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Download, Mic, Search } from 'lucide-react';
import { AppState, DepartmentCode, NotificationStatus } from '../types';
import { downloadCsv } from '../utils/csv';
import { formatDisplayDate, formatSessionKey, getTodayISO, maskPhoneNumber } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';

interface CallListProps {
  state: AppState;
  getNotificationStatus: (
    studentId: string,
    date: string
  ) => { status: NotificationStatus; count: number };
  onProceedToVoiceAgent: (studentIds: string[], date: string) => void;
}

export function CallList({
  state,
  getNotificationStatus,
  onProceedToVoiceAgent,
}: CallListProps) {
  const [date, setDate] = useState(getTodayISO());
  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [onlyUnnotified, setOnlyUnnotified] = useState(false);
  const [search, setSearch] = useState('');
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.students
      .filter((st) => {
        const rec = state.attendanceRecords[`${date}_${st.id}`];
        const sess =
          state.attendanceSessions[formatSessionKey(date, st.year, st.department, st.section)];
        return rec?.status === 'Absent' && sess?.finalized;
      })
      .map((st) => ({
        student: st,
        notif: getNotificationStatus(st.id, date),
      }))
      .filter(({ student, notif }) => {
        if (deptFilter !== 'ALL' && student.department !== deptFilter) return false;
        if (onlyUnnotified && notif.status !== 'Not Notified') return false;
        if (!q) return true;
        return (
          student.name.toLowerCase().includes(q) ||
          student.id.toLowerCase().includes(q) ||
          student.guardianName.toLowerCase().includes(q)
        );
      });
  }, [state.students, state.attendanceRecords, state.attendanceSessions, date, deptFilter, onlyUnnotified, search, getNotificationStatus]);

  const includedRows = list.filter((r) => !excludedIds.has(r.student.id));
  const duplicateCount = includedRows.filter((r) => r.notif.count > 0).length;

  const toggleInclude = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      {/* Header Summary Strip */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-slate-500">Attendance Date</p>
            <p className="font-display text-base font-bold text-[#0C2340] mt-0.5 tabular-nums">
              {formatDisplayDate(date)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Ready for Call List</p>
            <p className="font-display text-base font-bold text-blue-700 mt-0.5 tabular-nums">
              {includedRows.length} student(s)
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Duplicate Warnings</p>
            <p className="font-display text-base font-bold text-amber-700 mt-0.5 tabular-nums">
              {duplicateCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="md"
            disabled={includedRows.length === 0}
            onClick={() =>
              downloadCsv(
                `rvit-call-list-${date}.csv`,
                ['Call List ID', 'Student ID', 'Student Name', 'Year', 'Department', 'Guardian', 'Contact (Masked)', 'Date'],
                includedRows.map(({ student }, idx) => [
                  `CL-${date.replace(/-/g, '')}-${String(idx + 1).padStart(3, '0')}`,
                  student.id,
                  student.name,
                  student.year,
                  student.department,
                  student.guardianName,
                  maskPhoneNumber(student.guardianPhone),
                  date,
                ])
              )
            }
          >
            <Download className="w-4 h-4" />
            Export Call List CSV
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={includedRows.length === 0}
            onClick={() =>
              onProceedToVoiceAgent(
                includedRows.map((r) => r.student.id),
                date
              )
            }
          >
            <Mic className="w-4 h-4" />
            Send to Voice Agent
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {duplicateCount > 0 && (
        <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>
            <strong>{duplicateCount} recipient(s)</strong> in this list already received a logged
            notification on {formatDisplayDate(date)}. Enable &ldquo;Unnotified only&rdquo; to skip duplicates.
          </p>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter call list by student or guardian..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-500"
          />
        </div>
        <input
          type="date"
          aria-label="Filter date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setExcludedIds(new Set());
          }}
          className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
        />
        <select
          aria-label="Filter department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value as 'ALL' | DepartmentCode)}
          className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
        >
          <option value="ALL">All Departments</option>
          <option value="CSE">CSE</option>
          <option value="ECE">ECE</option>
          <option value="EEE">EEE</option>
          <option value="MECH">MECH</option>
          <option value="CIVIL">CIVIL</option>
          <option value="IT">IT</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 px-2 cursor-pointer whitespace-nowrap">
          <input
            type="checkbox"
            checked={onlyUnnotified}
            onChange={(e) => setOnlyUnnotified(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 cursor-pointer"
          />
          Unnotified only
        </label>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        {list.length === 0 ? (
          <EmptyState
            title="Call list is empty"
            description="No finalized absent students match your current filters for this date."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-3 w-12">Include</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Guardian</th>
                  <th className="px-4 py-3">Contact (Masked)</th>
                  <th className="px-4 py-3 text-right">Previous Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map(({ student, notif }) => {
                  const included = !excludedIds.has(student.id);
                  return (
                    <tr
                      key={student.id}
                      className={included ? 'hover:bg-slate-50/70' : 'opacity-50 bg-slate-50/50'}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={included}
                          onChange={() => toggleInclude(student.id)}
                          aria-label={`Include ${student.name}`}
                          className="rounded border-slate-300 text-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0C2340] whitespace-nowrap">
                        {student.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {student.id}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {student.department} · {student.year}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {student.guardianName}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {maskPhoneNumber(student.guardianPhone)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            notif.status === 'Sent'
                              ? 'bg-emerald-100 text-emerald-700'
                              : notif.status === 'Failed'
                                ? 'bg-red-100 text-red-700'
                                : notif.status === 'Queued' || notif.status === 'Initiated'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {notif.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
