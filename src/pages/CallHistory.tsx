import { useMemo, useState } from 'react';
import { Download, Eye, Search } from 'lucide-react';
import { CallLogRecord, CallStatus, DepartmentCode, ResponseStatus } from '../types';
import { downloadCsv } from '../utils/csv';
import { formatDisplayDate, formatDuration } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { StatusText } from '../components/common/StatusText';

interface CallHistoryProps {
  callLogs: CallLogRecord[];
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

const CALL_STATUSES: ('ALL' | CallStatus)[] = [
  'ALL',
  'Pending',
  'Queued',
  'Initiated',
  'Completed',
  'Failed',
  'Cancelled',
];

const RESPONSE_STATUSES: ('ALL' | ResponseStatus)[] = [
  'ALL',
  'Acknowledged',
  'No Response',
  'Call Not Answered',
  'Busy',
  'Failed',
  'Invalid Input',
  'Not Requested',
];

export function CallHistory({ callLogs, onToast }: CallHistoryProps) {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CallStatus>('ALL');
  const [responseFilter, setResponseFilter] = useState<'ALL' | ResponseStatus>('ALL');
  const [quickFilter, setQuickFilter] = useState<'all' | 'successful' | 'failed' | 'unanswered' | 'acknowledged' | 'pending'>('all');
  const [selectedCall, setSelectedCall] = useState<CallLogRecord | null>(null);

  const getRetryCount = (log: CallLogRecord): number => {
    if (typeof log.retryCount === 'number') return log.retryCount;
    if (log.status === 'Failed') return 1;
    if (log.responseStatus === 'Call Not Answered' || log.responseStatus === 'Busy') return 1;
    return 0;
  };

  const applyQuickFilter = (preset: typeof quickFilter) => {
    setQuickFilter(preset);
    if (preset === 'all') {
      setStatusFilter('ALL');
      setResponseFilter('ALL');
    } else if (preset === 'successful') {
      setStatusFilter('Completed');
      setResponseFilter('ALL');
    } else if (preset === 'failed') {
      setStatusFilter('Failed');
      setResponseFilter('ALL');
    } else if (preset === 'unanswered') {
      setStatusFilter('ALL');
      setResponseFilter('Call Not Answered');
    } else if (preset === 'acknowledged') {
      setStatusFilter('ALL');
      setResponseFilter('Acknowledged');
    } else if (preset === 'pending') {
      setStatusFilter('Queued');
      setResponseFilter('ALL');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return callLogs.filter((log) => {
      if (dateFilter && log.callDate !== dateFilter) return false;
      if (deptFilter !== 'ALL' && log.department !== deptFilter) return false;
      if (quickFilter === 'pending') {
        if (log.status !== 'Pending' && log.status !== 'Queued' && log.status !== 'Initiated') {
          return false;
        }
      } else {
        if (statusFilter !== 'ALL' && log.status !== statusFilter) return false;
        if (responseFilter !== 'ALL' && log.responseStatus !== responseFilter) return false;
      }
      if (!q) return true;
      return (
        log.id.toLowerCase().includes(q) ||
        log.studentName.toLowerCase().includes(q) ||
        log.studentId.toLowerCase().includes(q) ||
        log.campaignId.toLowerCase().includes(q)
      );
    });
  }, [callLogs, search, dateFilter, deptFilter, statusFilter, responseFilter, quickFilter]);

  const handleExport = () => {
    if (filtered.length === 0) return;
    downloadCsv(
      `rvit-demo-call-records-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Call ID',
        'Student ID',
        'Student Name',
        'Department',
        'Guardian Contact (Masked)',
        'Campaign ID',
        'Call Date',
        'Duration (sec)',
        'Retry Count',
        'Call Status',
        'Response Status',
      ],
      filtered.map((c) => [
        c.id,
        c.studentId,
        c.studentName,
        c.department,
        c.guardianContactMasked,
        c.campaignId,
        c.callDate,
        c.durationSeconds,
        getRetryCount(c),
        c.status,
        c.responseStatus,
      ])
    );
    onToast('success', 'CSV exported', `Exported ${filtered.length} call record(s).`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col xl:flex-row gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search call ID, student, or campaign..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-10 px-2.5 text-xs bg-white border border-slate-200 rounded-lg font-mono"
          />
          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as 'ALL' | DepartmentCode)}
            className="h-10 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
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
            aria-label="Filter by call status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CallStatus)}
            className="h-10 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
          >
            {CALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st === 'ALL' ? 'Call Status' : st}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by response status"
            value={responseFilter}
            onChange={(e) => setResponseFilter(e.target.value as 'ALL' | ResponseStatus)}
            className="h-10 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
          >
            {RESPONSE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st === 'ALL' ? 'Response' : st}
              </option>
            ))}
          </select>
          <Button variant="outline" size="md" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Quick Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All Calls' },
            { id: 'successful', label: 'Successful' },
            { id: 'failed', label: 'Failed' },
            { id: 'unanswered', label: 'Unanswered' },
            { id: 'acknowledged', label: 'Acknowledged' },
            { id: 'pending', label: 'Pending' },
          ] as const
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => applyQuickFilter(chip.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              quickFilter === chip.id
                ? 'bg-[#142642] border-[#142642] text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#142642]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No call records match"
            description="Adjust your filters or start a simulated voice campaign from Voice Agent."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 border-b border-slate-100 text-xs font-semibold text-[#0C2340]">
                <tr>
                  <th className="px-4 py-3">Call ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Guardian Phone</th>
                  <th className="px-4 py-3">Campaign ID</th>
                  <th className="px-4 py-3">Call Date</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3 text-center">Retries</th>
                  <th className="px-4 py-3">Call Status</th>
                  <th className="px-4 py-3">Response</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {log.id}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-[#142642] text-sm">{log.studentName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{log.studentId}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{log.department}</td>
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {log.guardianContactMasked}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {log.campaignId}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {formatDisplayDate(log.callDate)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDuration(log.durationSeconds)}
                    </td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {getRetryCount(log)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText status={log.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full font-semibold ${
                          log.responseStatus === 'Acknowledged'
                            ? 'bg-emerald-100 text-emerald-700'
                            : log.responseStatus === 'No Response'
                              ? 'bg-amber-100 text-amber-800'
                              : log.responseStatus === 'Not Requested'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {log.responseStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCall(log)}
                        aria-label={`Inspect call record ${log.id}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selectedCall)}
        onClose={() => setSelectedCall(null)}
        title="Call Record Details"
        subtitle={
          selectedCall
            ? `${selectedCall.id} · Provider Ref: ${selectedCall.providerCallId || 'SIM'}`
            : undefined
        }
        maxWidth="max-w-lg"
        footer={
          <Button variant="outline" size="sm" onClick={() => setSelectedCall(null)}>
            Close
          </Button>
        }
      >
        {selectedCall && (
          <div className="space-y-4 text-xs">
            <dl className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <dt className="text-slate-500">Student</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{selectedCall.studentName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Guardian (Masked)</dt>
                <dd className="font-mono text-slate-700 mt-0.5">
                  {selectedCall.guardianContactMasked}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Call Status</dt>
                <dd className="mt-1">
                  <StatusText status={selectedCall.status} />
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Guardian Response</dt>
                <dd className="font-semibold text-slate-900 mt-1">
                  {selectedCall.responseStatus}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Notes</dt>
                <dd className="text-slate-700 mt-0.5">{selectedCall.notes || '—'}</dd>
              </div>
            </dl>
            <div>
              <h4 className="font-semibold text-slate-500 mb-2">Announcement Script</h4>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-slate-700 whitespace-pre-line leading-relaxed">
                {selectedCall.announcementText}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
