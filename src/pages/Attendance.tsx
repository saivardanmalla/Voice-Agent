import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Save, Search, X } from 'lucide-react';
import {
  AcademicYear,
  AppState,
  AttendanceStatus,
  DepartmentCode,
  SectionCode,
} from '../types';
import { formatDisplayDate, formatSessionKey, getTodayISO } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { AttendanceSummaryBar } from '../components/attendance/AttendanceSummaryBar';

interface AttendanceProps {
  state: AppState;
  onSaveDraft: (
    date: string,
    year: AcademicYear,
    department: DepartmentCode,
    section: SectionCode,
    statusMap: Record<string, AttendanceStatus>,
    studentIds: string[]
  ) => void;
  onFinalize: (
    date: string,
    year: AcademicYear,
    department: DepartmentCode,
    section: SectionCode,
    statusMap: Record<string, AttendanceStatus>,
    studentIds: string[]
  ) => void;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

export function Attendance({ state, onSaveDraft, onFinalize, onToast }: AttendanceProps) {
  const [date, setDate] = useState(getTodayISO());
  const [year, setYear] = useState<AcademicYear>('3rd');
  const [department, setDepartment] = useState<DepartmentCode>('CSE');
  const [section, setSection] = useState<SectionCode>('A');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');
  const [localMap, setLocalMap] = useState<Record<string, AttendanceStatus>>({});
  const [dirty, setDirty] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const sectionStudents = useMemo(() => {
    return state.students.filter(
      (s) => s.year === year && s.department === department && s.section === section
    );
  }, [state.students, year, department, section]);

  const sessionKey = formatSessionKey(date, year, department, section);
  const session = state.attendanceSessions[sessionKey];

  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    sectionStudents.forEach((st) => {
      const rec = state.attendanceRecords[`${date}_${st.id}`];
      next[st.id] = rec?.status || 'Present';
    });
    setLocalMap(next);
    setDirty(false);
  }, [date, year, department, section, sectionStudents, state.attendanceRecords]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    sectionStudents.forEach((st) => {
      if ((localMap[st.id] || 'Present') === 'Absent') absent++;
      else present++;
    });
    return { total: sectionStudents.length, present, absent };
  }, [sectionStudents, localMap]);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sectionStudents.filter((st) => {
      const stStatus = localMap[st.id] || 'Present';
      if (statusFilter !== 'ALL' && stStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.id.toLowerCase().includes(q) ||
        st.rollNumber.toLowerCase().includes(q)
      );
    });
  }, [sectionStudents, localMap, search, statusFilter]);

  const locked = Boolean(session?.finalized && state.settings.lockAfterFinalization);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    if (locked) return;
    setLocalMap((prev) => ({ ...prev, [studentId]: status }));
    setDirty(true);
  };

  const handleMarkAllPresent = () => {
    if (locked) return;
    const next: Record<string, AttendanceStatus> = {};
    sectionStudents.forEach((st) => {
      next[st.id] = 'Present';
    });
    setLocalMap(next);
    setDirty(true);
  };

  const handleSaveDraft = () => {
    onSaveDraft(
      date,
      year,
      department,
      section,
      localMap,
      sectionStudents.map((s) => s.id)
    );
    setDirty(false);
    onToast(
      'success',
      'Attendance draft saved',
      'Notifications remain held until attendance is explicitly finalized.'
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 font-display tracking-tight">
            Attendance Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Mark daily attendance and review carefully before finalizing. Voice notifications are never triggered during editing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="md"
            disabled={sectionStudents.length === 0 || locked}
            onClick={handleSaveDraft}
          >
            <Save className="w-4 h-4" />
            Save Draft
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={sectionStudents.length === 0 || locked}
            onClick={() => setConfirmOpen(true)}
          >
            <Lock className="w-4 h-4" />
            {session?.finalized ? 'Update Finalized' : 'Finalize Attendance'}
          </Button>
        </div>
      </div>

      {/* Selector Bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Attendance Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 font-mono tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Academic Year</label>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value as AcademicYear)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="1st">1st Year</option>
            <option value="2nd">2nd Year</option>
            <option value="3rd">3rd Year</option>
            <option value="4th">4th Year</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Department</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="EEE">EEE</option>
            <option value="MECH">MECH</option>
            <option value="CIVIL">CIVIL</option>
            <option value="IT">IT</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Section</label>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value as SectionCode)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>
        </div>
      </div>

      {/* Summary Stats */}
      <AttendanceSummaryBar
        total={counts.total}
        present={counts.present}
        absent={counts.absent}
        finalized={Boolean(session?.finalized)}
        finalizedAt={session?.finalizedAt}
      />

      {dirty && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
          You have unsaved changes for {department} {year} Year · Section {section}. Save Draft or Finalize Attendance to persist.
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter student list..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg">
            {(['ALL', 'Present', 'Absent'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setStatusFilter(opt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === opt
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt === 'ALL' ? 'All' : opt}
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            disabled={sectionStudents.length === 0 || locked}
            onClick={handleMarkAllPresent}
          >
            Mark All Present
          </Button>
        </div>
      </div>

      {/* Attendance List */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {sectionStudents.length === 0 ? (
          <EmptyState
            title="No students enrolled in this section"
            description={`There are currently no students assigned to ${department} ${year} Year · Section ${section}. Try selecting Section A or B.`}
          />
        ) : visibleStudents.length === 0 ? (
          <EmptyState
            title="No matching students"
            description="No students match your current search or attendance status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Roll Number</th>
                  <th className="px-5 py-3">Student ID</th>
                  <th className="px-5 py-3">Student Name</th>
                  <th className="px-5 py-3">Guardian Name</th>
                  <th className="px-5 py-3 text-right">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.map((st) => {
                  const status = localMap[st.id] || 'Present';
                  return (
                    <tr
                      key={st.id}
                      className={
                        status === 'Absent'
                          ? 'bg-red-50/35 hover:bg-red-50/55 transition-colors'
                          : 'hover:bg-slate-50/70 transition-colors'
                      }
                    >
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {st.rollNumber}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {st.id}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {st.name}
                      </td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">
                        {st.guardianName}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => setStudentStatus(st.id, 'Present')}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                              status === 'Present'
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Present
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => setStudentStatus(st.id, 'Absent')}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                              status === 'Absent'
                                ? 'bg-red-600 text-white'
                                : 'bg-white border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                            }`}
                          >
                            <X className="w-3.5 h-3.5" />
                            Absent
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Step Before Finalization */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Finalize Attendance Session"
        description={`Confirm finalizing attendance for ${department} ${year} Year · Section ${section} on ${formatDisplayDate(date)}. ${counts.present} student(s) marked Present and ${counts.absent} student(s) marked Absent.`}
        note="Once finalized, absent students will appear on the Absent Students page for authorized review. No voice call is triggered automatically."
        confirmLabel="Confirm & Finalize"
        onConfirm={() => {
          onFinalize(
            date,
            year,
            department,
            section,
            localMap,
            sectionStudents.map((s) => s.id)
          );
          setDirty(false);
          onToast(
            'success',
            'Attendance finalized',
            `${counts.absent} absent student(s) are now available in the Absent Students list.`
          );
        }}
      />
    </div>
  );
}
