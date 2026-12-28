import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AcademicYear, AppState, DepartmentCode } from '../types';
import { downloadCsv } from '../utils/csv';
import { formatDisplayDate, getOffsetDateISO, getTodayISO } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { DeptAbsenteeBarChart } from '../components/charts/DeptAbsenteeBarChart';
import { CallSuccessDonut } from '../components/charts/CallSuccessDonut';

interface ReportsProps {
  state: AppState;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

type ReportTab = 'excel' | 'attendance' | 'voice' | 'responses';

export function Reports({ state, onToast }: ReportsProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>('excel');
  const [startDate, setStartDate] = useState(getOffsetDateISO(-7));
  const [endDate, setEndDate] = useState(getTodayISO());
  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [yearFilter, setYearFilter] = useState<'ALL' | AcademicYear>('ALL');

  const applyPreset = (preset: 'daily' | 'weekly' | 'monthly') => {
    const end = getTodayISO();
    setEndDate(end);
    if (preset === 'daily') setStartDate(end);
    else if (preset === 'weekly') setStartDate(getOffsetDateISO(-6));
    else setStartDate(getOffsetDateISO(-29));
  };

  // Report 1: Excel Upload Report (computed strictly from stored uploadedSheets)
  const excelRows = useMemo(() => {
    return state.uploadedSheets.filter(
      (s) => s.attendanceDate >= startDate && s.attendanceDate <= endDate
    );
  }, [state.uploadedSheets, startDate, endDate]);

  const excelTotals = useMemo(() => {
    return excelRows.reduce(
      (acc, r) => ({
        files: acc.files + 1,
        totalRows: acc.totalRows + r.totalRows,
        valid: acc.valid + (r.validCount ?? r.totalRows),
        invalid: acc.invalid + (r.invalidCount ?? 0),
        duplicates: acc.duplicates + (r.duplicateCount ?? 0),
      }),
      { files: 0, totalRows: 0, valid: 0, invalid: 0, duplicates: 0 }
    );
  }, [excelRows]);

  // Filtered Students (Department + Year)
  const filteredStudents = useMemo(() => {
    return state.students.filter((s) => {
      if (deptFilter !== 'ALL' && s.department !== deptFilter) return false;
      if (yearFilter !== 'ALL' && s.year !== yearFilter) return false;
      return true;
    });
  }, [state.students, deptFilter, yearFilter]);

  const filteredStudentIdSet = useMemo(
    () => new Set(filteredStudents.map((s) => s.id)),
    [filteredStudents]
  );

  // Report 2: Attendance Report (Department-wise & Year-wise strictly from stored data)
  const deptAttendance = useMemo(() => {
    const depts: DepartmentCode[] = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'];
    return depts
      .filter((d) => deptFilter === 'ALL' || d === deptFilter)
      .map((dept) => {
        const list = filteredStudents.filter((s) => s.department === dept);
        let present = 0;
        let absent = 0;
        list.forEach((st) => {
          const rec = state.attendanceRecords[`${endDate}_${st.id}`];
          if (rec?.status === 'Absent') absent++;
          else present++;
        });
        return { department: dept, total: list.length, present, absent };
      });
  }, [filteredStudents, state.attendanceRecords, endDate, deptFilter]);

  const yearAttendance = useMemo(() => {
    const years: AcademicYear[] = ['1st', '2nd', '3rd', '4th'];
    return years
      .filter((y) => yearFilter === 'ALL' || y === yearFilter)
      .map((year) => {
        const list = filteredStudents.filter((s) => s.year === year);
        let present = 0;
        let absent = 0;
        list.forEach((st) => {
          const rec = state.attendanceRecords[`${endDate}_${st.id}`];
          if (rec?.status === 'Absent') absent++;
          else present++;
        });
        const rate = list.length > 0 ? (present / list.length) * 100 : 0;
        return { year: `${year} Year`, total: list.length, present, absent, rate };
      });
  }, [filteredStudents, state.attendanceRecords, endDate, yearFilter]);

  const attendanceTotals = useMemo(() => {
    let present = 0;
    let absent = 0;
    filteredStudents.forEach((st) => {
      if (state.attendanceRecords[`${endDate}_${st.id}`]?.status === 'Absent') absent++;
      else present++;
    });
    return { total: filteredStudents.length, present, absent };
  }, [filteredStudents, state.attendanceRecords, endDate]);

  // Report 3: Voice Call Report (strictly from stored callLogs matching filters)
  const filteredCalls = useMemo(() => {
    return state.callLogs.filter(
      (c) =>
        c.callDate >= startDate &&
        c.callDate <= endDate &&
        (deptFilter === 'ALL' || c.department === deptFilter) &&
        (yearFilter === 'ALL' || filteredStudentIdSet.has(c.studentId))
    );
  }, [state.callLogs, startDate, endDate, deptFilter, yearFilter, filteredStudentIdSet]);

  const callStats = useMemo(() => {
    const completed = filteredCalls.filter((c) => c.status === 'Completed').length;
    const failed = filteredCalls.filter((c) => c.status === 'Failed').length;
    const pending = filteredCalls.filter(
      (c) => c.status === 'Queued' || c.status === 'Pending' || c.status === 'Initiated'
    ).length;
    const unanswered = filteredCalls.filter(
      (c) => c.responseStatus === 'Call Not Answered' || c.responseStatus === 'Busy'
    ).length;
    const total = filteredCalls.length;
    const completionRate = total > 0 ? (completed / total) * 100 : 0;
    return { total, completed, failed, pending, unanswered, completionRate };
  }, [filteredCalls]);

  // Report 4: Guardian Response Report (strictly from stored callResponses matching filters)
  const filteredResponses = useMemo(() => {
    return state.callResponses.filter((r) => {
      const d = r.recordedAt.slice(0, 10);
      return (
        d >= startDate &&
        d <= endDate &&
        (deptFilter === 'ALL' || r.department === deptFilter) &&
        (yearFilter === 'ALL' || filteredStudentIdSet.has(r.studentId))
      );
    });
  }, [state.callResponses, startDate, endDate, deptFilter, yearFilter, filteredStudentIdSet]);

  const responseStats = useMemo(() => {
    const map = {
      Acknowledged: 0,
      'No Response': 0,
      'Call Not Answered': 0,
      Busy: 0,
      Failed: 0,
      'Invalid Input': 0,
    };
    filteredResponses.forEach((r) => {
      if (r.status in map) map[r.status as keyof typeof map]++;
    });
    return map;
  }, [filteredResponses]);

  const handleExportCsv = () => {
    if (activeTab === 'excel') {
      downloadCsv(
        `rvit-excel-upload-report-${endDate}.csv`,
        ['File Name', 'Sheet', 'Date', 'Total Rows', 'Valid', 'Invalid', 'Duplicates'],
        excelRows.map((r) => [
          r.fileName,
          r.sheetName,
          r.attendanceDate,
          r.totalRows,
          r.validCount,
          r.invalidCount,
          r.duplicateCount,
        ])
      );
    } else if (activeTab === 'attendance') {
      downloadCsv(
        `rvit-attendance-report-${endDate}.csv`,
        ['Department', 'Total Students', 'Present', 'Absent'],
        deptAttendance.map((d) => [d.department, d.total, d.present, d.absent])
      );
    } else if (activeTab === 'voice') {
      downloadCsv(
        `rvit-voice-call-report-${endDate}.csv`,
        ['Call ID', 'Campaign ID', 'Student', 'Department', 'Date', 'Status', 'Response', 'Duration (sec)'],
        filteredCalls.map((c) => [
          c.id,
          c.campaignId,
          c.studentName,
          c.department,
          c.callDate,
          c.status,
          c.responseStatus,
          c.durationSeconds,
        ])
      );
    } else {
      downloadCsv(
        `rvit-response-report-${endDate}.csv`,
        ['Call ID', 'Student', 'Department', 'Method', 'Value', 'Response Status', 'Recorded At'],
        filteredResponses.map((r) => [
          r.callId,
          r.studentName,
          r.department,
          r.responseType,
          r.responseValue,
          r.status,
          r.recordedAt,
        ])
      );
    }
    onToast('success', 'CSV report exported', 'Generated from currently stored records.');
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet([
      { Metric: 'Total Students', Value: attendanceTotals.total },
      { Metric: 'Present Students', Value: attendanceTotals.present },
      { Metric: 'Absent Students', Value: attendanceTotals.absent },
      { Metric: 'Total Calls', Value: callStats.total },
      { Metric: 'Successful Calls', Value: callStats.completed },
      { Metric: 'Failed Calls', Value: callStats.failed },
      { Metric: 'Unanswered Calls', Value: callStats.unanswered },
      { Metric: 'Guardian Acknowledgements', Value: responseStats.Acknowledged },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary KPIs');

    const deptSheet = XLSX.utils.json_to_sheet(deptAttendance);
    XLSX.utils.book_append_sheet(wb, deptSheet, 'Dept Attendance');

    const yearSheet = XLSX.utils.json_to_sheet(
      yearAttendance.map((y) => ({
        Year: y.year,
        Total: y.total,
        Present: y.present,
        Absent: y.absent,
        'Attendance %': Number(y.rate.toFixed(1)),
      }))
    );
    XLSX.utils.book_append_sheet(wb, yearSheet, 'Year Attendance');

    const callSheet = XLSX.utils.json_to_sheet(
      filteredCalls.map((c) => ({
        'Call ID': c.id,
        'Campaign ID': c.campaignId,
        Student: c.studentName,
        Department: c.department,
        Date: c.callDate,
        Status: c.status,
        Response: c.responseStatus,
        'Duration (sec)': c.durationSeconds,
      }))
    );
    XLSX.utils.book_append_sheet(wb, callSheet, 'Call History');

    const responseSheet = XLSX.utils.json_to_sheet(
      filteredResponses.map((r) => ({
        'Call ID': r.callId,
        Student: r.studentName,
        Department: r.department,
        Method: r.responseType,
        Value: r.responseValue,
        Status: r.status,
        'Recorded At': r.recordedAt,
      }))
    );
    XLSX.utils.book_append_sheet(wb, responseSheet, 'Guardian Responses');

    XLSX.writeFile(wb, `RVIT_Reports_${startDate}_to_${endDate}.xlsx`);
    onToast('success', 'Excel report exported', 'Downloaded multi-sheet .xlsx workbook.');
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const tabs: { id: ReportTab; label: string }[] = [
    { id: 'excel', label: '1. Excel Upload Report' },
    { id: 'attendance', label: '2. Attendance Report' },
    { id: 'voice', label: '3. Voice Call Report' },
    { id: 'responses', label: '4. Guardian Response Report' },
  ];

  const kpiCards = [
    { label: 'Total Students', value: attendanceTotals.total, tone: 'text-[#142642]' },
    { label: 'Present Students', value: attendanceTotals.present, tone: 'text-[#159B69]' },
    { label: 'Absent Students', value: attendanceTotals.absent, tone: 'text-[#D94C4C]' },
    { label: 'Total Calls', value: callStats.total, tone: 'text-[#3478D4]' },
    { label: 'Successful Calls', value: callStats.completed, tone: 'text-[#159B69]' },
    { label: 'Failed Calls', value: callStats.failed, tone: 'text-[#D94C4C]' },
    { label: 'Unanswered Calls', value: callStats.unanswered, tone: 'text-[#B87714]' },
    { label: 'Guardian Acknowledgements', value: responseStats.Acknowledged, tone: 'text-[#159B69]' },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-white text-[#142642] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handlePrintPdf}>
              <Printer className="w-4 h-4" />
              Print / PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel (.xlsx)
            </Button>
            <Button variant="primary" size="sm" onClick={handleExportCsv}>
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 capitalize cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-8 px-2.5 border border-slate-200 rounded-lg font-mono"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-8 px-2.5 border border-slate-200 rounded-lg font-mono"
            />
            <select
              aria-label="Filter department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'ALL' | DepartmentCode)}
              className="h-8 px-2.5 border border-slate-200 rounded-lg bg-white"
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
              aria-label="Filter year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value as 'ALL' | AcademicYear)}
              className="h-8 px-2.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">All Years</option>
              <option value="1st">1st Year</option>
              <option value="2nd">2nd Year</option>
              <option value="3rd">3rd Year</option>
              <option value="4th">4th Year</option>
            </select>
          </div>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block pb-4 border-b border-slate-300">
        <h1 className="text-lg font-bold text-[#142642]">
          RVIT College — AI Voice Attendance Notification Report
        </h1>
        <p className="text-xs text-slate-600">
          Range: {formatDisplayDate(startDate)} to {formatDisplayDate(endDate)} · Department: {deptFilter} · Year: {yearFilter} · Demonstration Data
        </p>
      </div>

      {/* 8 Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between"
          >
            <p className="text-[11px] font-medium text-slate-500 leading-tight">{card.label}</p>
            <p className={`font-display text-xl font-bold tabular-nums mt-2 ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Report 1: Excel Upload Report */}
      {activeTab === 'excel' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Uploaded Files', value: excelTotals.files },
              { label: 'Processed Rows', value: excelTotals.totalRows },
              { label: 'Valid Records', value: excelTotals.valid },
              { label: 'Invalid Records', value: excelTotals.invalid },
              { label: 'Duplicate Records', value: excelTotals.duplicates },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200/80 rounded-xl p-4">
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="font-display text-2xl font-bold text-[#142642] tabular-nums mt-1">
                  {k.value}
                </p>
              </div>
            ))}
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-[#142642]">
                <tr>
                  <th className="px-5 py-3">File Name</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Valid</th>
                  <th className="px-4 py-3 text-right">Invalid</th>
                  <th className="px-5 py-3 text-right">Duplicates</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono">
                {excelRows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-sans font-medium text-slate-900">{r.fileName}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDisplayDate(r.attendanceDate)}</td>
                    <td className="px-4 py-3 text-right">{r.totalRows}</td>
                    <td className="px-4 py-3 text-right text-[#159B69] font-semibold">{r.validCount}</td>
                    <td className="px-4 py-3 text-right text-[#D94C4C]">{r.invalidCount}</td>
                    <td className="px-5 py-3 text-right text-[#B87714]">{r.duplicateCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report 2: Attendance Report */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <DeptAbsenteeBarChart
              todayData={deptAttendance.map((d) => ({ department: d.department, absent: d.absent }))}
              monthData={deptAttendance.map((d) => ({ department: d.department, absent: d.absent }))}
            />

            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-sm font-bold text-[#142642]">
                  Year-wise Absenteeism ({formatDisplayDate(endDate)})
                </h3>
                <span className="text-xs text-slate-500">
                  {yearFilter === 'ALL' ? 'All Years' : `${yearFilter} Year`}
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={yearAttendance} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="absent" name="Absent" fill="#3478D4" radius={[6, 6, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100">
              <h3 className="font-display text-sm font-bold text-[#142642]">
                Year-wise Attendance Breakdown
              </h3>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-[#142642]">
                <tr>
                  <th className="px-5 py-3">Academic Year</th>
                  <th className="px-4 py-3 text-right">Total Students</th>
                  <th className="px-4 py-3 text-right">Present</th>
                  <th className="px-4 py-3 text-right">Absent</th>
                  <th className="px-5 py-3 text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono">
                {yearAttendance.map((y) => (
                  <tr key={y.year}>
                    <td className="px-5 py-3 font-sans font-semibold text-slate-900">{y.year}</td>
                    <td className="px-4 py-3 text-right">{y.total}</td>
                    <td className="px-4 py-3 text-right text-[#159B69] font-semibold">{y.present}</td>
                    <td className="px-4 py-3 text-right text-[#D94C4C] font-semibold">{y.absent}</td>
                    <td className="px-5 py-3 text-right text-[#142642] font-semibold">{y.rate.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report 3: Voice Call Report */}
      {activeTab === 'voice' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Calls</p>
              <p className="font-display text-2xl font-bold text-[#142642] tabular-nums mt-1">
                {callStats.total}
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-[#159B69]">Completed</p>
              <p className="font-display text-2xl font-bold text-[#159B69] tabular-nums mt-1">
                {callStats.completed}
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-[#D94C4C]">Failed</p>
              <p className="font-display text-2xl font-bold text-[#D94C4C] tabular-nums mt-1">
                {callStats.failed}
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">Pending</p>
              <p className="font-display text-2xl font-bold text-[#B87714] tabular-nums mt-1">
                {callStats.pending}
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-[#3478D4]">Completion Rate</p>
              <p className="font-display text-2xl font-bold text-[#3478D4] tabular-nums mt-1">
                {callStats.completionRate.toFixed(1)}%
              </p>
            </div>
          </div>
          <CallSuccessDonut
            recent={{
              completed: callStats.completed,
              failed: callStats.failed,
              pending: callStats.pending,
            }}
            allTime={{
              completed: callStats.completed,
              failed: callStats.failed,
              pending: callStats.pending,
            }}
          />
        </div>
      )}

      {/* Report 4: Guardian Response Report */}
      {activeTab === 'responses' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Object.entries(responseStats).map(([label, val]) => (
            <div key={label} className="bg-white border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="font-display text-2xl font-bold text-[#142642] tabular-nums mt-1">
                {val}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
