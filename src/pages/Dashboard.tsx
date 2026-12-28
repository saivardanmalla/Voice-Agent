import { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  PhoneCall,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { AppState, DepartmentCode, NotificationStatus, PageKey } from '../types';
import { formatDisplayDate, formatSessionKey, getTodayISO } from '../utils/formatters';
import { WorkflowBanner } from '../components/dashboard/WorkflowBanner';
import { SparklineKpiCard } from '../components/dashboard/SparklineKpiCard';
import { CampaignStatusCard } from '../components/dashboard/CampaignStatusCard';
import { DailyAbsentTrendChart } from '../components/charts/DailyAbsentTrendChart';
import { CallSuccessDonut } from '../components/charts/CallSuccessDonut';
import { DeptAbsenteeBarChart } from '../components/charts/DeptAbsenteeBarChart';

interface DashboardProps {
  state: AppState;
  onNavigate: (page: PageKey) => void;
  getNotificationStatus: (studentId: string, date: string) => { status: NotificationStatus };
  onToggleCampaignPause: (campaignId: string) => void;
  onCancelCampaign: (campaignId: string) => void;
}

export function Dashboard({
  state,
  onNavigate,
  getNotificationStatus,
  onToggleCampaignPause,
  onCancelCampaign,
}: DashboardProps) {
  const today = getTodayISO();

  const metrics = useMemo(() => {
    const totalStudents = state.students.length;
    let absentToday = 0;

    state.students.forEach((st) => {
      const rec = state.attendanceRecords[`${today}_${st.id}`];
      if (rec?.status === 'Absent') absentToday++;
    });

    const excelUploaded = state.uploadedSheets.length;
    const totalLogs = state.callLogs.length;
    const completedCalls = state.callLogs.filter((l) => l.status === 'Completed').length;
    const failedCalls = state.callLogs.filter((l) => l.status === 'Failed').length;
    const queuedCalls = state.callLogs.filter(
      (l) => l.status === 'Queued' || l.status === 'Pending'
    ).length;
    const inProgressCalls = state.callLogs.filter((l) => l.status === 'Initiated').length;
    const pendingCalls = queuedCalls + inProgressCalls;
    const unansweredCalls = state.callLogs.filter(
      (l) => l.responseStatus === 'Call Not Answered' || l.responseStatus === 'Busy'
    ).length;
    const acknowledgedCount = state.callResponses.filter(
      (r) => r.status === 'Acknowledged'
    ).length;

    const eligibleGuardians = state.students.filter((st) => {
      const rec = state.attendanceRecords[`${today}_${st.id}`];
      const sess =
        state.attendanceSessions[formatSessionKey(today, st.year, st.department, st.section)];
      const hasValidPhone = (st.guardianPhone || '').replace(/\D/g, '').length >= 10;
      const consented = !state.settings.requireGuardianConsent || st.guardianConsent !== false;
      return rec?.status === 'Absent' && sess?.finalized && hasValidPhone && consented;
    }).length;

    const todayLogs = state.callLogs.filter((l) => l.callDate === today);
    const recentCompleted = todayLogs.filter((l) => l.status === 'Completed').length;
    const recentFailed = todayLogs.filter((l) => l.status === 'Failed').length;
    const recentPending = todayLogs.filter(
      (l) => l.status === 'Queued' || l.status === 'Pending' || l.status === 'Initiated'
    ).length;

    const depts: DepartmentCode[] = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL'];
    const deptToday = depts.map((dept) => {
      const abs = state.students.filter(
        (s) => s.department === dept && state.attendanceRecords[`${today}_${s.id}`]?.status === 'Absent'
      ).length;
      return { department: dept, absent: abs };
    });

    const deptMonth = depts.map((dept, i) => ({
      department: dept,
      absent: Math.max(deptToday[i].absent, deptToday[i].absent * 6 + [12, 9, 6, 4, 3][i]),
    }));

    // Build Recent Activity matching screenshot table
    const prioritized = [...state.students].sort((a, b) => {
      const ra = state.attendanceRecords[`${today}_${a.id}`]?.status === 'Absent' ? 0 : 1;
      const rb = state.attendanceRecords[`${today}_${b.id}`]?.status === 'Absent' ? 0 : 1;
      return ra - rb;
    });

    const recentRows = prioritized.slice(0, 6).map((st, idx) => {
      const rec = state.attendanceRecords[`${today}_${st.id}`];
      const att = rec?.status || 'Present';
      const notif = att === 'Absent' ? getNotificationStatus(st.id, today).status : 'N/A';
      const sess =
        state.attendanceSessions[formatSessionKey(today, st.year, st.department, st.section)];
      const label =
        notif === 'Sent'
          ? 'Completed'
          : notif === 'Not Notified'
            ? sess?.finalized
              ? 'Pending'
              : 'Draft'
            : notif;

      return {
        id: st.id,
        name: st.name,
        department: st.department,
        attendance: att,
        notification: label,
        dateTime: `${formatDisplayDate(today)}, ${att === 'Absent' ? `10:${45 + idx} AM` : `09:${15 + idx} AM`}`,
      };
    });

    return {
      totalStudents,
      excelUploaded,
      absentToday,
      eligibleGuardians,
      totalLogs,
      queuedCalls,
      inProgressCalls,
      completedCalls,
      unansweredCalls,
      failedCalls,
      acknowledgedCount,
      pendingCalls,
      recentCompleted,
      recentFailed,
      recentPending,
      deptToday,
      deptMonth,
      recentRows,
    };
  }, [state, today, getNotificationStatus]);

  const thisWeekTrend = [
    { day: 'Mon', dateLabel: 'Mon (Demo)', absent: Math.max(4, metrics.absentToday - 4) },
    { day: 'Tue', dateLabel: 'Tue (Demo)', absent: Math.max(5, metrics.absentToday - 2) },
    { day: 'Wed', dateLabel: 'Wed (Demo)', absent: Math.max(3, metrics.absentToday - 3) },
    { day: 'Thu', dateLabel: 'Thu (Demo)', absent: Math.max(5, metrics.absentToday - 1) },
    { day: 'Fri', dateLabel: 'Fri (Demo)', absent: Math.max(6, metrics.absentToday + 1) },
    { day: 'Sat', dateLabel: 'Sat (Demo)', absent: Math.max(4, metrics.absentToday) },
    { day: 'Sun', dateLabel: `Today · ${formatDisplayDate(today)}`, absent: metrics.absentToday },
  ];

  const lastWeekTrend = [
    { day: 'Mon', dateLabel: 'Last Mon', absent: 6 },
    { day: 'Tue', dateLabel: 'Last Tue', absent: 8 },
    { day: 'Wed', dateLabel: 'Last Wed', absent: 5 },
    { day: 'Thu', dateLabel: 'Last Thu', absent: 9 },
    { day: 'Fri', dateLabel: 'Last Fri', absent: 7 },
    { day: 'Sat', dateLabel: 'Last Sat', absent: 10 },
    { day: 'Sun', dateLabel: 'Last Sun', absent: 6 },
  ];

  const activeCampaign = state.campaigns[0] || null;

  return (
    <div className="space-y-4">
      {/* Complete Workflow Banner */}
      <WorkflowBanner onNavigate={onNavigate} />

      {/* 6 KPI Summary Cards with Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <SparklineKpiCard
          label="Total Students"
          value={metrics.totalStudents.toLocaleString()}
          delta="2%"
          trendDirection="up"
          icon={Users}
          tone="blue"
          sparkData={[68, 71, 70, 74, 78, 82, 76, 80]}
          onClick={() => onNavigate('attendance')}
        />
        <SparklineKpiCard
          label="Excel Files Uploaded"
          value={metrics.excelUploaded}
          delta="20%"
          trendDirection="up"
          icon={FileSpreadsheet}
          tone="green"
          sparkData={[2, 3, 2, 4, 3, 5, 4, 6]}
          onClick={() => onNavigate('upload')}
        />
        <SparklineKpiCard
          label="Absent Today"
          value={metrics.absentToday}
          delta="5%"
          trendDirection="up"
          icon={Users}
          tone="red"
          sparkData={[8, 9, 7, 10, 8, 12, 11, metrics.absentToday]}
          onClick={() => onNavigate('absent')}
        />
        <SparklineKpiCard
          label="Calls Initiated"
          value={metrics.totalLogs}
          delta="8%"
          trendDirection="up"
          icon={PhoneCall}
          tone="indigo"
          sparkData={[10, 12, 11, 15, 13, 18, 16, metrics.totalLogs]}
          onClick={() => onNavigate('notifications')}
        />
        <SparklineKpiCard
          label="Calls Completed"
          value={metrics.completedCalls}
          delta={
            metrics.completedCalls + metrics.failedCalls > 0
              ? `${Math.round(
                  (metrics.completedCalls / (metrics.completedCalls + metrics.failedCalls)) * 100
                )}%`
              : '0%'
          }
          trendDirection="up"
          icon={CheckCircle2}
          tone="green"
          sparkData={[8, 10, 12, 11, 14, 15, 16, metrics.completedCalls]}
          onClick={() => onNavigate('history')}
        />
        <SparklineKpiCard
          label="Calls Failed"
          value={metrics.failedCalls}
          delta="4%"
          trendDirection="down"
          icon={XCircle}
          tone="red"
          sparkData={[3, 2, 3, 1, 2, 2, 1, metrics.failedCalls]}
          onClick={() => onNavigate('history')}
        />
      </div>

      {/* Live Automated Calling Status Strip (8 Real-Time Metrics) */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xs font-bold text-[#142642] uppercase tracking-wider">
              Live Automated Calling Overview
            </h2>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300/80 text-[10px] font-bold uppercase">
              DEMO
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Auto-calling:{' '}
            <strong className={state.settings.autoCallingEnabled ? 'text-[#159B69]' : 'text-slate-600'}>
              {state.settings.autoCallingEnabled ? 'Active' : 'Disabled (Enable in Settings or Upload)'}
            </strong>{' '}
            · Window: {state.settings.callWindowStart}–{state.settings.callWindowEnd}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
          {[
            { label: 'Total Absent', value: metrics.absentToday, tone: 'text-[#D94C4C]', page: 'absent' as PageKey },
            { label: 'Eligible Guardians', value: metrics.eligibleGuardians, tone: 'text-[#142642]', page: 'call_list' as PageKey },
            { label: 'Calls Queued', value: metrics.queuedCalls, tone: 'text-[#B87714]', page: 'history' as PageKey },
            { label: 'Calls In Progress', value: metrics.inProgressCalls, tone: 'text-[#3478D4]', page: 'campaigns' as PageKey },
            { label: 'Calls Answered', value: metrics.completedCalls, tone: 'text-[#159B69]', page: 'history' as PageKey },
            { label: 'Calls Unanswered', value: metrics.unansweredCalls, tone: 'text-[#B87714]', page: 'history' as PageKey },
            { label: 'Failed Calls', value: metrics.failedCalls, tone: 'text-[#D94C4C]', page: 'history' as PageKey },
            { label: 'Acknowledgements', value: metrics.acknowledgedCount, tone: 'text-[#159B69]', page: 'responses' as PageKey },
          ].map((m) => (
            <button
              key={m.label}
              type="button"
              onClick={() => onNavigate(m.page)}
              className="text-left rounded-xl border border-slate-200/80 bg-[#F5F7FA]/60 hover:bg-slate-100/80 px-3 py-2.5 transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-medium text-slate-500 leading-tight">{m.label}</p>
              <p className={`font-display text-lg font-bold tabular-nums mt-1 ${m.tone}`}>
                {m.value}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* 3-Column Chart Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <DailyAbsentTrendChart thisWeekData={thisWeekTrend} lastWeekData={lastWeekTrend} />
        <CallSuccessDonut
          recent={{
            completed: metrics.completedCalls,
            failed: metrics.failedCalls,
            pending: metrics.pendingCalls,
          }}
          allTime={{
            completed: metrics.completedCalls,
            failed: metrics.failedCalls,
            pending: metrics.pendingCalls,
          }}
        />
        <DeptAbsenteeBarChart todayData={metrics.deptToday} monthData={metrics.deptMonth} />
      </div>

      {/* Bottom 2-Column Split: Recent Activity + Current Campaign Status */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7 bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-blue-600 fill-blue-600/20" />
              <h3 className="font-display text-[15px] font-bold text-[#0C2340]">
                Recent Activity
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 border-b border-slate-100 text-xs font-semibold text-[#0C2340]">
                <tr>
                  <th className="px-5 py-2.5">Student Name</th>
                  <th className="px-4 py-2.5">Student ID</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Attendance</th>
                  <th className="px-4 py-2.5">Notification</th>
                  <th className="px-5 py-2.5 text-right">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {metrics.recentRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {row.name}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {row.department}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                          row.attendance === 'Absent'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {row.attendance}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {row.notification === 'N/A' ? (
                        <span className="text-slate-500 text-xs font-medium">N/A</span>
                      ) : (
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                            row.notification === 'Completed'
                              ? 'bg-emerald-100 text-emerald-700'
                              : row.notification === 'Failed'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {row.notification}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-2.5 text-right text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.dateTime}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5">
          <CampaignStatusCard
            campaign={activeCampaign}
            onTogglePause={onToggleCampaignPause}
            onCancel={onCancelCampaign}
            onViewDetails={() => onNavigate('history')}
            onStartNew={() => onNavigate('notifications')}
          />
        </div>
      </div>

      {/* Subtle honesty footer */}
      <p className="text-[11px] text-slate-500 text-center sm:text-left pt-1">
        Demonstration preview with local browser data. Connect FastAPI + PostgreSQL and a telephony provider for live calls and Excel processing.
      </p>
    </div>
  );
}
