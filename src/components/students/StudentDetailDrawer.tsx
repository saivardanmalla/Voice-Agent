import { useState } from 'react';
import { Eye, EyeOff, Mail, Pencil, Phone, Shield, User, X } from 'lucide-react';
import { CallLogRecord, Student } from '../../types';
import { buildDepartmentFullName, formatDisplayDate, maskPhoneNumber } from '../../utils/formatters';
import { Button } from '../common/Button';
import { StatusText } from '../common/StatusText';

interface StudentDetailDrawerProps {
  student: Student | null;
  onClose: () => void;
  onEdit: (student: Student) => void;
  recentCalls: CallLogRecord[];
  attendanceRatePercent: number;
}

export function StudentDetailDrawer({
  student,
  onClose,
  onEdit,
  recentCalls,
  attendanceRatePercent,
}: StudentDetailDrawerProps) {
  const [showPhone, setShowPhone] = useState(false);

  if (!student) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        setShowPhone(false);
        onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-mono text-slate-500">{student.id}</p>
            <h3 className="text-lg font-semibold text-slate-900 font-display truncate">
              {student.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {student.year} Year · {student.department} · Section {student.section}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowPhone(false);
              onClose();
            }}
            aria-label="Close student details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Academic Summary */}
          <section>
            <h4 className="text-xs font-semibold text-slate-500 mb-3">Academic Profile</h4>
            <dl className="divide-y divide-slate-100 text-sm border border-slate-200/80 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 flex justify-between gap-4 bg-white">
                <dt className="text-slate-500">Department</dt>
                <dd className="text-slate-900 font-medium text-right">
                  {buildDepartmentFullName(student.department)}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4 bg-white">
                <dt className="text-slate-500">Roll Number</dt>
                <dd className="font-mono text-slate-900">{student.rollNumber}</dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4 bg-white">
                <dt className="text-slate-500">Recorded Attendance</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {attendanceRatePercent.toFixed(1)}%
                </dd>
              </div>
              {student.email && (
                <div className="px-4 py-2.5 flex items-center justify-between gap-4 bg-white">
                  <dt className="text-slate-500 inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    Email
                  </dt>
                  <dd className="text-xs text-slate-700 truncate">{student.email}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* Privacy-Aware Guardian Section */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-slate-400" />
                Guardian Contact (Protected)
              </h4>
              <button
                type="button"
                onClick={() => setShowPhone((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {showPhone ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    Mask number
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    Reveal demo number
                  </>
                )}
              </button>
            </div>
            <div className="border border-slate-200/80 rounded-lg p-4 space-y-2.5 bg-slate-50/50">
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="font-medium">{student.guardianName}</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="font-mono tabular-nums">
                  {showPhone ? student.guardianPhone : maskPhoneNumber(student.guardianPhone)}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Guardian phone numbers are masked by default to prevent unnecessary exposure. Synthetic demo data only.
              </p>
            </div>
          </section>

          {/* Recent Notifications */}
          <section>
            <h4 className="text-xs font-semibold text-slate-500 mb-3">
              Recent Voice Notifications
            </h4>
            {recentCalls.length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg p-4 text-center">
                No notification history recorded for this student.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-lg overflow-hidden">
                {recentCalls.slice(0, 5).map((log) => (
                  <div key={log.id} className="px-4 py-3 bg-white flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-slate-700">{log.campaignId}</p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {formatDisplayDate(log.callDate)} · {log.callTime}
                      </p>
                    </div>
                    <StatusText status={log.status} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setShowPhone(false);
              onClose();
            }}
          >
            Close
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              const s = student;
              setShowPhone(false);
              onClose();
              onEdit(s);
            }}
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Student
          </Button>
        </div>
      </div>
    </div>
  );
}
