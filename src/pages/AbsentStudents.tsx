import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Eye, PhoneCall, Search } from 'lucide-react';
import {
  AcademicYear,
  AppState,
  DepartmentCode,
  NotificationStatus,
  Student,
} from '../types';
import { formatDisplayDate, formatSessionKey, getTodayISO } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { StatusText } from '../components/common/StatusText';
import { StudentDetailDrawer } from '../components/students/StudentDetailDrawer';

interface AbsentStudentsProps {
  state: AppState;
  getNotificationStatus: (
    studentId: string,
    date: string
  ) => { status: NotificationStatus; count: number };
  onSendSelectedToNotifications: (studentIds: string[], date: string) => void;
}

export function AbsentStudents({
  state,
  getNotificationStatus,
  onSendSelectedToNotifications,
}: AbsentStudentsProps) {
  const [date, setDate] = useState(getTodayISO());
  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [yearFilter, setYearFilter] = useState<'ALL' | AcademicYear>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [sortField, setSortField] = useState<'id' | 'name' | 'department' | 'year' | 'notifStatus'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const yearRank: Record<AcademicYear, number> = { '1st': 1, '2nd': 2, '3rd': 3, '4th': 4 };

  const allFinalizedAbsentForDate = useMemo(() => {
    return state.students.filter((st) => {
      const rec = state.attendanceRecords[`${date}_${st.id}`];
      const sess =
        state.attendanceSessions[formatSessionKey(date, st.year, st.department, st.section)];
      return rec?.status === 'Absent' && sess?.finalized;
    });
  }, [state.students, state.attendanceRecords, state.attendanceSessions, date]);

  const deptAbsentCounts = useMemo(() => {
    const counts: Record<DepartmentCode, number> = {
      CSE: 0,
      ECE: 0,
      EEE: 0,
      MECH: 0,
      CIVIL: 0,
      IT: 0,
    };
    allFinalizedAbsentForDate.forEach((st) => {
      counts[st.department] = (counts[st.department] || 0) + 1;
    });
    return counts;
  }, [allFinalizedAbsentForDate]);

  const yearAbsentCounts = useMemo(() => {
    const counts: Record<AcademicYear, number> = {
      '1st': 0,
      '2nd': 0,
      '3rd': 0,
      '4th': 0,
    };
    allFinalizedAbsentForDate.forEach((st) => {
      counts[st.year] = (counts[st.year] || 0) + 1;
    });
    return counts;
  }, [allFinalizedAbsentForDate]);

  const absentRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = allFinalizedAbsentForDate
      .map((st) => {
        const notif = getNotificationStatus(st.id, date);
        return {
          student: st,
          notifStatus: notif.status,
          notifCount: notif.count,
        };
      })
      .filter(({ student }) => {
        if (deptFilter !== 'ALL' && student.department !== deptFilter) return false;
        if (yearFilter !== 'ALL' && student.year !== yearFilter) return false;
        if (!q) return true;
        return (
          student.name.toLowerCase().includes(q) ||
          student.id.toLowerCase().includes(q) ||
          student.guardianName.toLowerCase().includes(q)
        );
      });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'id') cmp = a.student.id.localeCompare(b.student.id);
      else if (sortField === 'name') cmp = a.student.name.localeCompare(b.student.name);
      else if (sortField === 'department') cmp = a.student.department.localeCompare(b.student.department);
      else if (sortField === 'year') cmp = yearRank[a.student.year] - yearRank[b.student.year];
      else cmp = a.notifStatus.localeCompare(b.notifStatus);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [allFinalizedAbsentForDate, date, deptFilter, yearFilter, search, getNotificationStatus, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(absentRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return absentRows.slice(start, start + pageSize);
  }, [absentRows, currentPage]);

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const renderSortIcon = (field: typeof sortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#3478D4]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#3478D4]" />
    );
  };

  const draftSessionsCount = useMemo(() => {
    return Object.values(state.attendanceSessions).filter(
      (s) => s.date === date && !s.finalized
    ).length;
  }, [state.attendanceSessions, date]);

  const selectedArray = useMemo(() => {
    return Array.from(selectedIds).filter((id) =>
      absentRows.some((r) => r.student.id === id)
    );
  }, [selectedIds, absentRows]);

  const duplicateSelectedCount = useMemo(() => {
    return selectedArray.filter((id) => {
      const row = absentRows.find((r) => r.student.id === id);
      return row && row.notifCount > 0;
    }).length;
  }, [selectedArray, absentRows]);

  const allVisibleSelected =
    absentRows.length > 0 && absentRows.every((r) => selectedIds.has(r.student.id));

  const toggleAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(absentRows.map((r) => r.student.id)));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getAttendanceRateForStudent = (studentId: string): number => {
    const records = Object.entries(state.attendanceRecords).filter(([key]) =>
      key.endsWith(`_${studentId}`)
    );
    if (records.length === 0) return 100;
    const present = records.filter(([, r]) => r.status === 'Present').length;
    return (present / records.length) * 100;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 font-display tracking-tight">
            Absent Students
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Finalized absent records for {formatDisplayDate(date)} · Select students to prepare a voice notification campaign
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          disabled={selectedArray.length === 0}
          onClick={() => onSendSelectedToNotifications(selectedArray, date)}
        >
          <PhoneCall className="w-4 h-4" />
          Prepare Campaign ({selectedArray.length})
        </Button>
      </div>

      {/* Draft Notice */}
      {draftSessionsCount > 0 && (
        <div className="flex items-start gap-2.5 text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-lg px-4 py-3">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>
            <strong>{draftSessionsCount} section(s)</strong> still have attendance saved as Draft on{' '}
            {formatDisplayDate(date)}. Students in unfinalized sections are intentionally excluded
            here to prevent accidental notifications.
          </p>
        </div>
      )}

      {/* Duplicate Selection Warning */}
      {duplicateSelectedCount > 0 && (
        <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>
            Duplicate notification warning: <strong>{duplicateSelectedCount} selected student(s)</strong>{' '}
            already have a logged notification attempt on {formatDisplayDate(date)}. Review before
            creating a new campaign.
          </p>
        </div>
      )}

      {/* Absent Summary Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500">Total Absent</p>
          <p className="font-display text-2xl font-bold text-[#D94C4C] tabular-nums mt-1">
            {allFinalizedAbsentForDate.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{formatDisplayDate(date)}</p>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <p className="text-xs font-semibold text-[#142642] mb-2.5">Department-wise Absent Count</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {(['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'] as DepartmentCode[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDeptFilter((prev) => (prev === d ? 'ALL' : d));
                  setPage(1);
                }}
                className={`rounded-lg border px-2 py-1.5 text-center transition-colors cursor-pointer ${
                  deptFilter === d
                    ? 'bg-[#3478D4] border-[#3478D4] text-white'
                    : 'bg-slate-50 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <p className="text-[10px] font-semibold opacity-80">{d}</p>
                <p className="font-mono text-sm font-bold tabular-nums">{deptAbsentCounts[d]}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <p className="text-xs font-semibold text-[#142642] mb-2.5">Year-wise Absent Count</p>
          <div className="grid grid-cols-4 gap-2">
            {(['1st', '2nd', '3rd', '4th'] as AcademicYear[]).map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => {
                  setYearFilter((prev) => (prev === y ? 'ALL' : y));
                  setPage(1);
                }}
                className={`rounded-lg border px-2 py-1.5 text-center transition-colors cursor-pointer ${
                  yearFilter === y
                    ? 'bg-[#142642] border-[#142642] text-white'
                    : 'bg-slate-50 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <p className="text-[10px] font-semibold opacity-80">{y}</p>
                <p className="font-mono text-sm font-bold tabular-nums">{yearAbsentCounts[y]}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search student or guardian..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#3478D4]"
          />
        </div>
        <input
          type="date"
          aria-label="Filter by date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setSelectedIds(new Set());
            setPage(1);
          }}
          className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#3478D4] font-mono tabular-nums"
        />
        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value as 'ALL' | DepartmentCode);
            setPage(1);
          }}
          className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#3478D4]"
        >
          <option value="ALL">All Departments</option>
          <option value="CSE">CSE</option>
          <option value="ECE">ECE</option>
          <option value="EEE">EEE</option>
          <option value="MECH">MECH</option>
          <option value="CIVIL">CIVIL</option>
          <option value="IT">IT</option>
        </select>
        <select
          aria-label="Filter by year"
          value={yearFilter}
          onChange={(e) => {
            setYearFilter(e.target.value as 'ALL' | AcademicYear);
            setPage(1);
          }}
          className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#3478D4]"
        >
          <option value="ALL">All Years</option>
          <option value="1st">1st Year</option>
          <option value="2nd">2nd Year</option>
          <option value="3rd">3rd Year</option>
          <option value="4th">4th Year</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {absentRows.length === 0 ? (
          <EmptyState
            title="No finalized absent students found"
            description="No finalized absent records match your selected date and filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAll}
                      aria-label="Select all absent students"
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => handleSort('id')} className="inline-flex items-center gap-1 hover:text-[#142642] cursor-pointer">
                      Student ID {renderSortIcon('id')}
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1 hover:text-[#142642] cursor-pointer">
                      Student Name {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => handleSort('year')} className="inline-flex items-center gap-1 hover:text-[#142642] cursor-pointer">
                      Year {renderSortIcon('year')}
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => handleSort('department')} className="inline-flex items-center gap-1 hover:text-[#142642] cursor-pointer">
                      Department {renderSortIcon('department')}
                    </button>
                  </th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3">Attendance Date</th>
                  <th className="px-4 py-3">Guardian Name</th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => handleSort('notifStatus')} className="inline-flex items-center gap-1 hover:text-[#142642] cursor-pointer">
                      Notification Status {renderSortIcon('notifStatus')}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRows.map(({ student, notifStatus, notifCount }) => {
                  const checked = selectedIds.has(student.id);
                  return (
                    <tr
                      key={student.id}
                      className={
                        checked
                          ? 'bg-blue-50/40 hover:bg-blue-50/60 transition-colors'
                          : 'hover:bg-slate-50/70 transition-colors'
                      }
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOne(student.id)}
                          aria-label={`Select ${student.name}`}
                          className="rounded border-slate-300 text-[#3478D4] focus:ring-[#3478D4] cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {student.id}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {student.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{student.year}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {student.department}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {student.section}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDisplayDate(date)}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {student.guardianName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <StatusText status={notifStatus} />
                          {notifCount > 0 && (
                            <span
                              className="text-[11px] font-mono text-amber-700"
                              title="Already notified today"
                            >
                              · {notifCount}x
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setViewingStudent(student)}
                          aria-label={`View ${student.name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#3478D4] hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, absentRows.length)} of{' '}
                {absentRows.length} absent student(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span className="font-mono tabular-nums px-1">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <StudentDetailDrawer
        student={viewingStudent}
        onClose={() => setViewingStudent(null)}
        onEdit={() => setViewingStudent(null)}
        recentCalls={
          viewingStudent
            ? state.callLogs.filter((c) => c.studentId === viewingStudent.id)
            : []
        }
        attendanceRatePercent={
          viewingStudent ? getAttendanceRateForStudent(viewingStudent.id) : 100
        }
      />
    </div>
  );
}
