import { StatusText } from '../common/StatusText';
import { AttendanceStatus, NotificationStatus, PageKey } from '../../types';

export interface ActivityRow {
  id: string;
  studentName: string;
  studentId: string;
  department: string;
  attendanceStatus: AttendanceStatus;
  notificationStatus: NotificationStatus;
  dateTime: string;
}

interface RecentActivityTableProps {
  rows: ActivityRow[];
  onNavigate: (page: PageKey) => void;
}

export function RecentActivityTable({ rows, onNavigate }: RecentActivityTableProps) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 font-display">
            Recent Attendance &amp; Notification Activity
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Latest records across finalized sections (demonstration data)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap cursor-pointer"
        >
          View all logs
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50/80 border-b border-slate-100 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-5 py-3">Student Name</th>
              <th className="px-5 py-3">Student ID</th>
              <th className="px-5 py-3">Department</th>
              <th className="px-5 py-3">Attendance Status</th>
              <th className="px-5 py-3">Notification Status</th>
              <th className="px-5 py-3 text-right">Date and Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                  {row.studentName}
                </td>
                <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                  {row.studentId}
                </td>
                <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{row.department}</td>
                <td className="px-5 py-3 whitespace-nowrap">
                  <StatusText status={row.attendanceStatus} />
                </td>
                <td className="px-5 py-3 whitespace-nowrap">
                  <StatusText status={row.notificationStatus} />
                </td>
                <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                  {row.dateTime}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
