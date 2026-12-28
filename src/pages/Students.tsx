import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import {
  AcademicYear,
  CallLogRecord,
  DepartmentCode,
  SectionCode,
  Student,
} from '../types';
import { IMPORT_SAMPLE_STUDENTS_CSV } from '../data/seedData';
import { maskPhoneNumber } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { StudentFormModal } from '../components/students/StudentFormModal';
import { StudentDetailDrawer } from '../components/students/StudentDetailDrawer';

interface StudentsProps {
  students: Student[];
  callLogs: CallLogRecord[];
  attendanceRecords: Record<string, { status: 'Present' | 'Absent' }>;
  onAddStudent: (student: Student) => void;
  onUpdateStudent: (student: Student) => void;
  onImportSampleStudents: (students: Student[]) => number;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  preselectedStudentId?: string | null;
  onClearPreselected?: () => void;
}

const PAGE_SIZE = 10;

export function Students({
  students,
  callLogs,
  attendanceRecords,
  onAddStudent,
  onUpdateStudent,
  onImportSampleStudents,
  onToast,
  preselectedStudentId,
  onClearPreselected,
}: StudentsProps) {
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<'ALL' | AcademicYear>('ALL');
  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | SectionCode>('ALL');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (preselectedStudentId) {
      const found = students.find((s) => s.id === preselectedStudentId);
      if (found) setViewingStudent(found);
      onClearPreselected?.();
    }
  }, [preselectedStudentId, students, onClearPreselected]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (yearFilter !== 'ALL' && s.year !== yearFilter) return false;
      if (deptFilter !== 'ALL' && s.department !== deptFilter) return false;
      if (sectionFilter !== 'ALL' && s.section !== sectionFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q)
      );
    });
  }, [students, search, yearFilter, deptFilter, sectionFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleImportSample = () => {
    const added = onImportSampleStudents(
      IMPORT_SAMPLE_STUDENTS_CSV.map((s) => ({
        ...s,
        email: `${s.name.toLowerCase().replace(/\s+/g, '.')}@demo.rvit.edu.in`,
      }))
    );
    if (added > 0) {
      onToast(
        'success',
        'Sample CSV imported',
        `${added} demonstration student record(s) added locally.`
      );
    } else {
      onToast(
        'info',
        'No new records added',
        'All sample CSV students are already present in the directory.'
      );
    }
  };

  const getAttendanceRateForStudent = (studentId: string): number => {
    const records = Object.entries(attendanceRecords).filter(([key]) =>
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
            Student Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {students.length} total students enrolled · Guardian contacts are masked by default
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="md" onClick={handleImportSample}>
            <Upload className="w-4 h-4" />
            Import Sample CSV
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setEditingStudent(null);
              setFormOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Add Student
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by student name, ID, roll number, or guardian..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5 lg:w-auto">
          <select
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value as 'ALL' | AcademicYear);
              setPage(1);
            }}
            className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Years</option>
            <option value="1st">1st Year</option>
            <option value="2nd">2nd Year</option>
            <option value="3rd">3rd Year</option>
            <option value="4th">4th Year</option>
          </select>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value as 'ALL' | DepartmentCode);
              setPage(1);
            }}
            className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Depts</option>
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="EEE">EEE</option>
            <option value="MECH">MECH</option>
            <option value="CIVIL">CIVIL</option>
            <option value="IT">IT</option>
          </select>

          <select
            aria-label="Filter by section"
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value as 'ALL' | SectionCode);
              setPage(1);
            }}
            className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No students match your filters"
            description="Adjust your search keywords or clear the year, department, and section filters."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearch('');
              setYearFilter('ALL');
              setDeptFilter('ALL');
              setSectionFilter('ALL');
              setPage(1);
            }}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Student ID</th>
                    <th className="px-5 py-3">Student Name</th>
                    <th className="px-5 py-3">Year / Dept / Sec</th>
                    <th className="px-5 py-3">Roll Number</th>
                    <th className="px-5 py-3">Guardian Name</th>
                    <th className="px-5 py-3">Contact (Masked)</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {st.id}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {st.name}
                      </td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">
                        {st.year} · {st.department} · {st.section}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {st.rollNumber}
                      </td>
                      <td className="px-5 py-3 text-slate-700 whitespace-nowrap">
                        {st.guardianName}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {maskPhoneNumber(st.guardianPhone)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingStudent(st)}
                            title="View student details"
                            aria-label={`View ${st.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudent(st);
                              setFormOpen(true);
                            }}
                            title="Edit student"
                            aria-label={`Edit ${st.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
              <p className="tabular-nums">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} student(s)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </Button>
                <span className="font-mono tabular-nums px-2 text-slate-700">
                  {safePage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modals & Drawer */}
      <StudentFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initialStudent={editingStudent}
        existingIds={students.map((s) => s.id)}
        onSubmit={(student) => {
          if (editingStudent) {
            onUpdateStudent(student);
            onToast('success', 'Student updated', `${student.name} (${student.id}) saved.`);
          } else {
            onAddStudent(student);
            onToast('success', 'Student added', `${student.name} (${student.id}) enrolled.`);
          }
        }}
      />

      <StudentDetailDrawer
        student={viewingStudent}
        onClose={() => setViewingStudent(null)}
        onEdit={(st) => {
          setEditingStudent(st);
          setFormOpen(true);
        }}
        recentCalls={
          viewingStudent ? callLogs.filter((c) => c.studentId === viewingStudent.id) : []
        }
        attendanceRatePercent={
          viewingStudent ? getAttendanceRateForStudent(viewingStudent.id) : 100
        }
      />
    </div>
  );
}
