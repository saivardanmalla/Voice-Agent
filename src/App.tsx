import { useMemo, useState } from 'react';
import { PageKey } from './types';
import { useAppState } from './hooks/useAppState';
import { useAutoCampaignRunner } from './hooks/useAutoCampaignRunner';
import { useToast } from './hooks/useToast';
import { formatSessionKey, getTodayISO } from './utils/formatters';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ConfirmDialog } from './components/common/ConfirmDialog';
import { ToastContainer } from './components/common/ToastContainer';
import { Dashboard } from './pages/Dashboard';
import { UploadExcel } from './pages/UploadExcel';
import { Students } from './pages/Students';
import { Attendance } from './pages/Attendance';
import { AbsentStudents } from './pages/AbsentStudents';
import { CallList } from './pages/CallList';
import { VoiceNotifications } from './pages/VoiceNotifications';
import { CallCampaigns } from './pages/CallCampaigns';
import { CallHistory } from './pages/CallHistory';
import { Responses } from './pages/Responses';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';

export default function App() {
  const {
    state,
    addStudent,
    updateStudent,
    importStudents,
    importAttendanceSheet,
    saveAttendanceDraft,
    finalizeAttendanceSession,
    createSimulatedCampaign,
    approveCampaign,
    updateSimulatedCallProgress,
    toggleCampaignPause,
    cancelCampaign,
    getStudentNotificationStatusForDate,
    updateSettings,
    markAllAlertsRead,
    markAlertRead,
    resetAllDemoData,
  } = useAppState();

  const { toasts, addToast, dismissToast } = useToast();

  useAutoCampaignRunner({
    state,
    onAdvanceCall: updateSimulatedCallProgress,
    onToast: addToast,
  });

  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [attendanceSubTab, setAttendanceSubTab] = useState<'mark' | 'students'>('mark');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [searchStudentId, setSearchStudentId] = useState<string | null>(null);
  const [campaignStudentIds, setCampaignStudentIds] = useState<string[]>([]);
  const [campaignDate, setCampaignDate] = useState<string | null>(null);

  const today = getTodayISO();

  const pendingAbsentCount = useMemo(() => {
    return state.students.filter((st) => {
      const rec = state.attendanceRecords[`${today}_${st.id}`];
      const sess =
        state.attendanceSessions[formatSessionKey(today, st.year, st.department, st.section)];
      if (rec?.status !== 'Absent' || !sess?.finalized) return false;
      return getStudentNotificationStatusForDate(st.id, today).status === 'Not Notified';
    }).length;
  }, [
    state.students,
    state.attendanceRecords,
    state.attendanceSessions,
    today,
    getStudentNotificationStatusForDate,
  ]);

  const handleSelectStudentFromSearch = (studentId: string) => {
    setSearchStudentId(studentId);
    setAttendanceSubTab('students');
    setActivePage('attendance');
  };

  const handleSendToVoiceAgent = (studentIds: string[], date: string) => {
    setCampaignStudentIds(studentIds);
    setCampaignDate(date);
    setActivePage('notifications');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <Dashboard
            state={state}
            onNavigate={setActivePage}
            getNotificationStatus={getStudentNotificationStatusForDate}
            onToggleCampaignPause={(id) => {
              toggleCampaignPause(id);
              addToast('info', 'Campaign state updated', `Updated simulated campaign ${id}.`);
            }}
            onCancelCampaign={(id) => {
              cancelCampaign(id);
              addToast('warning', 'Campaign cancelled', `Remaining queued calls for ${id} cancelled.`);
            }}
          />
        );
      case 'upload':
        return (
          <UploadExcel
            state={state}
            onImportSheet={importAttendanceSheet}
            onNavigate={setActivePage}
            onToast={addToast}
          />
        );
      case 'attendance':
        return (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200/80 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <button
                type="button"
                onClick={() => setAttendanceSubTab('mark')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  attendanceSubTab === 'mark'
                    ? 'bg-[#0C2340] text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Daily Attendance
              </button>
              <button
                type="button"
                onClick={() => setAttendanceSubTab('students')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  attendanceSubTab === 'students'
                    ? 'bg-[#0C2340] text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Student Directory ({state.students.length})
              </button>
            </div>

            {attendanceSubTab === 'mark' ? (
              <Attendance
                state={state}
                onSaveDraft={saveAttendanceDraft}
                onFinalize={finalizeAttendanceSession}
                onToast={addToast}
              />
            ) : (
              <Students
                students={state.students}
                callLogs={state.callLogs}
                attendanceRecords={state.attendanceRecords}
                onAddStudent={addStudent}
                onUpdateStudent={updateStudent}
                onImportSampleStudents={importStudents}
                onToast={addToast}
                preselectedStudentId={searchStudentId}
                onClearPreselected={() => setSearchStudentId(null)}
              />
            )}
          </div>
        );
      case 'absent':
        return (
          <AbsentStudents
            state={state}
            getNotificationStatus={getStudentNotificationStatusForDate}
            onSendSelectedToNotifications={handleSendToVoiceAgent}
          />
        );
      case 'call_list':
        return (
          <CallList
            state={state}
            getNotificationStatus={getStudentNotificationStatusForDate}
            onProceedToVoiceAgent={handleSendToVoiceAgent}
          />
        );
      case 'notifications':
        return (
          <VoiceNotifications
            state={state}
            preselectedStudentIds={campaignStudentIds}
            preselectedDate={campaignDate}
            onClearPreselected={() => {
              setCampaignStudentIds([]);
              setCampaignDate(null);
            }}
            onSaveTemplate={(template) => updateSettings({ announcementTemplate: template })}
            onCreateCampaign={createSimulatedCampaign}
            onUpdateCallProgress={updateSimulatedCallProgress}
            getNotificationStatus={getStudentNotificationStatusForDate}
            onToast={addToast}
          />
        );
      case 'campaigns':
        return (
          <CallCampaigns
            campaigns={state.campaigns}
            onApprove={approveCampaign}
            onTogglePause={(id) => {
              toggleCampaignPause(id);
              addToast('info', 'Campaign updated', `Toggled status for ${id}.`);
            }}
            onCancel={cancelCampaign}
            onToast={addToast}
          />
        );
      case 'history':
        return <CallHistory callLogs={state.callLogs} onToast={addToast} />;
      case 'responses':
        return (
          <Responses
            responses={state.callResponses}
            students={state.students}
            onToast={addToast}
          />
        );
      case 'reports':
        return <Reports state={state} onToast={addToast} />;
      case 'settings':
        return (
          <Settings
            settings={state.settings}
            onUpdateSettings={updateSettings}
            onRequestResetDemo={() => setResetConfirmOpen(true)}
            onToast={addToast}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingAbsentCount={pendingAbsentCount}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActivePage}
          students={state.students}
          callLogs={state.callLogs}
          alerts={state.alerts}
          onMarkAllAlertsRead={markAllAlertsRead}
          onMarkAlertRead={markAlertRead}
          onSelectStudentFromSearch={handleSelectStudentFromSearch}
          onRequestResetDemo={() => setResetConfirmOpen(true)}
        />

        <main className="flex-1 w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-7 pb-8 pt-2">
          {renderPage()}
        </main>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title="Reset Demonstration Data"
        description="This will restore the initial RVIT sample student directory, attendance sessions, uploaded sheets, simulated campaigns, call history, responses, and settings stored in your browser."
        confirmLabel="Reset Demo Data"
        variant="danger"
        onConfirm={() => {
          resetAllDemoData();
          addToast('info', 'Demonstration data reset', 'Initial sample records restored.');
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
