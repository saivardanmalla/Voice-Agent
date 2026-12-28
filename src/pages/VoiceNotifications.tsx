import { useEffect, useMemo, useRef, useState } from 'react';
import { PhoneCall, RotateCcw, Save } from 'lucide-react';
import {
  AppState,
  CallMode,
  NotificationStatus,
  ResponseStatus,
  VoiceCampaign,
} from '../types';
import {
  DEFAULT_ANNOUNCEMENT_TEMPLATE,
  estimateSpeechDurationSeconds,
  personalizeAnnouncement,
} from '../utils/announcement';
import { formatDisplayDate, formatSessionKey, getTodayISO } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { StatusText } from '../components/common/StatusText';
import { AudioPreviewPlayer } from '../components/notifications/AudioPreviewPlayer';
import { CampaignConfirmModal } from '../components/notifications/CampaignConfirmModal';
import { CampaignProgressPanel } from '../components/notifications/CampaignProgressPanel';

interface VoiceNotificationsProps {
  state: AppState;
  preselectedStudentIds: string[];
  preselectedDate?: string | null;
  onClearPreselected: () => void;
  onSaveTemplate: (template: string) => void;
  onCreateCampaign: (params: {
    name?: string;
    attendanceDate: string;
    studentIds: string[];
    template: string;
    voiceProfile: string;
    language: string;
    mode: CallMode;
    concurrency: number;
    scheduledFor?: string;
    requireApproval?: boolean;
  }) => VoiceCampaign;
  onUpdateCallProgress: (
    campaignId: string,
    studentId: string,
    outcome: 'Initiated' | 'Completed' | 'Failed',
    simulatedResponse?: ResponseStatus
  ) => void;
  getNotificationStatus: (
    studentId: string,
    date: string
  ) => { status: NotificationStatus; count: number };
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

const LANGUAGES = ['English (India)', 'Telugu (Planned TTS)', 'Hindi (Planned TTS)'];
const VOICES = [
  'Priya — Institutional Female (Neutral)',
  'Arjun — Institutional Male (Formal)',
  'Ananya — Warm Female (Academic Office)',
];

export function VoiceNotifications({
  state,
  preselectedStudentIds,
  preselectedDate,
  onClearPreselected,
  onSaveTemplate,
  onCreateCampaign,
  onUpdateCallProgress,
  getNotificationStatus,
  onToast,
}: VoiceNotificationsProps) {
  const [date, setDate] = useState(preselectedDate || getTodayISO());
  const [campaignName, setCampaignName] = useState(`Absentee Batch — ${preselectedDate || getTodayISO()}`);
  const [template, setTemplate] = useState(state.settings.announcementTemplate);
  const [language, setLanguage] = useState(state.settings.defaultLanguage);
  const [voiceProfile, setVoiceProfile] = useState(state.settings.defaultVoice);
  const [mode, setMode] = useState<CallMode>(state.settings.defaultCallMode);
  const [concurrency, setConcurrency] = useState<number>(state.settings.defaultConcurrency);
  const [scheduledFor, setScheduledFor] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewStudentId, setPreviewStudentId] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const finalizedAbsentees = useMemo(() => {
    return state.students.filter((st) => {
      const rec = state.attendanceRecords[`${date}_${st.id}`];
      const sess =
        state.attendanceSessions[formatSessionKey(date, st.year, st.department, st.section)];
      return rec?.status === 'Absent' && sess?.finalized;
    });
  }, [state.students, state.attendanceRecords, state.attendanceSessions, date]);

  useEffect(() => {
    if (preselectedStudentIds.length > 0) {
      if (preselectedDate) {
        setDate(preselectedDate);
        setCampaignName(`Absentee Batch — ${preselectedDate}`);
      }
      setSelectedIds(new Set(preselectedStudentIds));
      setPreviewStudentId(preselectedStudentIds[0]);
      onClearPreselected();
    } else if (!previewStudentId && finalizedAbsentees.length > 0) {
      setPreviewStudentId(finalizedAbsentees[0].id);
    }
  }, [preselectedStudentIds, preselectedDate, onClearPreselected, finalizedAbsentees, previewStudentId]);

  const previewStudent = useMemo(() => {
    return (
      finalizedAbsentees.find((s) => s.id === previewStudentId) ||
      finalizedAbsentees[0] ||
      state.students[0]
    );
  }, [finalizedAbsentees, previewStudentId, state.students]);

  const personalizedPreviewText = useMemo(() => {
    if (!previewStudent) return template;
    return personalizeAnnouncement(template, previewStudent, date, mode);
  }, [template, previewStudent, date, mode]);

  const estimatedSec = estimateSpeechDurationSeconds(personalizedPreviewText);

  const selectedStudentsList = useMemo(() => {
    return finalizedAbsentees.filter((s) => selectedIds.has(s.id));
  }, [finalizedAbsentees, selectedIds]);

  const duplicateSelectedIds = useMemo(() => {
    return selectedStudentsList
      .filter((s) => getNotificationStatus(s.id, date).count > 0)
      .map((s) => s.id);
  }, [selectedStudentsList, getNotificationStatus, date]);

  const activeCampaign = useMemo(() => {
    if (!activeCampaignId) return state.campaigns[0] || null;
    return state.campaigns.find((c) => c.id === activeCampaignId) || null;
  }, [state.campaigns, activeCampaignId]);

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectUnnotified = () => {
    const ids = finalizedAbsentees
      .filter((s) => getNotificationStatus(s.id, date).status === 'Not Notified')
      .map((s) => s.id);
    setSelectedIds(new Set(ids));
  };

  const handleCreatePendingApproval = () => {
    if (selectedStudentsList.length === 0) return;
    const c = onCreateCampaign({
      name: campaignName.trim() || `Absentee Batch — ${date}`,
      attendanceDate: date,
      studentIds: selectedStudentsList.map((s) => s.id),
      template,
      voiceProfile,
      language,
      mode,
      concurrency,
      scheduledFor: scheduledFor || undefined,
      requireApproval: true,
    });
    setActiveCampaignId(c.id);
    setSelectedIds(new Set());
    onToast('info', 'Saved for approval', `${c.id} added to Call Campaigns as Pending Approval.`);
  };

  const handleStartCampaign = () => {
    if (selectedStudentsList.length === 0) return;
    const campaign = onCreateCampaign({
      name: campaignName.trim() || `Absentee Batch — ${date}`,
      attendanceDate: date,
      studentIds: selectedStudentsList.map((s) => s.id),
      template,
      voiceProfile,
      language,
      mode,
      concurrency,
      scheduledFor: scheduledFor || undefined,
      requireApproval: false,
    });
    setActiveCampaignId(campaign.id);
    setSelectedIds(new Set());
    onToast(
      'info',
      `Simulated campaign ${campaign.id} running`,
      `Mode: ${mode === 'acknowledgement' ? 'With DTMF Acknowledgement' : 'One-Way Announcement'}.`
    );

    campaign.studentIds.forEach((studentId, index) => {
      const startDelay = index * 1000 + 350;
      const finishDelay = startDelay + 800;

      const t1 = window.setTimeout(() => {
        onUpdateCallProgress(campaign.id, studentId, 'Initiated');
      }, startDelay);

      const t2 = window.setTimeout(() => {
        const simulatedFail = campaign.studentIds.length >= 3 && index % 5 === 3;
        let response: ResponseStatus = 'Not Requested';
        if (mode === 'acknowledgement') {
          if (simulatedFail) response = index % 2 === 0 ? 'Call Not Answered' : 'Busy';
          else if (index % 4 === 2) response = 'No Response';
          else if (index % 7 === 5) response = 'Invalid Input';
          else response = 'Acknowledged';
        } else {
          response = simulatedFail ? 'Failed' : 'Not Requested';
        }
        onUpdateCallProgress(
          campaign.id,
          studentId,
          simulatedFail ? 'Failed' : 'Completed',
          response
        );
      }, finishDelay);

      timersRef.current.push(t1, t2);
    });
  };

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('one-way')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              mode === 'one-way'
                ? 'bg-[#0C2340] text-white border-[#0C2340]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Mode A: One-Way Announcement
          </button>
          <button
            type="button"
            onClick={() => setMode('acknowledgement')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              mode === 'acknowledgement'
                ? 'bg-[#0C2340] text-white border-[#0C2340]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Mode B: With Acknowledgement (Press 1)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            disabled={selectedStudentsList.length === 0}
            onClick={handleCreatePendingApproval}
          >
            Save Pending Approval
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={selectedStudentsList.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            <PhoneCall className="w-4 h-4" />
            Review &amp; Start ({selectedStudentsList.length})
          </Button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Template + Voice Controls + Preview */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0C2340] font-display">
                  Announcement Template Editor
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Placeholders: <code className="font-mono text-slate-700">[Student Name]</code>,{' '}
                  <code className="font-mono text-slate-700">[Year]</code>,{' '}
                  <code className="font-mono text-slate-700">[Department]</code>,{' '}
                  <code className="font-mono text-slate-700">[Attendance Date]</code>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTemplate(DEFAULT_ANNOUNCEMENT_TEMPLATE)}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Default
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onSaveTemplate(template);
                    onToast('success', 'Template saved', 'Updated announcement template stored locally.');
                  }}
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </Button>
              </div>
            </div>

            <textarea
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              rows={8}
              className="w-full p-3.5 text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Campaign Name
                </label>
                <input
                  type="text"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Schedule (Optional Placeholder)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Language Selection (TTS Placeholder)
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Voice Profile
                  </label>
                  <select
                    value={voiceProfile}
                    onChange={(e) => setVoiceProfile(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {VOICES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Concurrency
                  </label>
                  <select
                    value={concurrency}
                    onChange={(e) => setConcurrency(Number(e.target.value))}
                    className="w-full h-9 px-2 text-xs bg-white border border-slate-200 rounded-lg font-mono"
                  >
                    {[1, 2, 4, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} lines
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0C2340] font-display">
                  Personalized Preview
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Est. duration <span className="font-mono tabular-nums">{estimatedSec}s</span> ·{' '}
                  {mode === 'acknowledgement' ? 'DTMF Press 1 enabled' : 'One-way only'}
                </p>
              </div>
              {finalizedAbsentees.length > 0 && (
                <select
                  aria-label="Choose student to preview"
                  value={previewStudent?.id || ''}
                  onChange={(e) => setPreviewStudentId(e.target.value)}
                  className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  {finalizedAbsentees.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.department} {st.year})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="bg-slate-50/70 border border-slate-200/80 rounded-lg p-4 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              {personalizedPreviewText}
            </div>

            <AudioPreviewPlayer
              announcementText={personalizedPreviewText}
              studentName={previewStudent?.name || 'Sample Student'}
              voiceProfile={voiceProfile}
              language={language}
            />
          </div>
        </div>

        {/* Right: Recipients & Progress */}
        <div className="xl:col-span-5 space-y-5">
          {activeCampaign && <CampaignProgressPanel campaign={activeCampaign} />}

          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0C2340] font-display">
                    Eligible Recipients
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Finalized absentees · {formatDisplayDate(date)}
                  </p>
                </div>
                <input
                  type="date"
                  aria-label="Campaign attendance date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setCampaignName(`Absentee Batch — ${e.target.value}`);
                    setSelectedIds(new Set());
                  }}
                  className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={selectUnnotified}
                  className="font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Select unnotified
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Clear selection
                </button>
              </div>
            </div>

            {finalizedAbsentees.length === 0 ? (
              <EmptyState
                title="No finalized absent students"
                description="Upload and finalize attendance first before creating a calling campaign."
              />
            ) : (
              <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
                {finalizedAbsentees.map((st) => {
                  const notif = getNotificationStatus(st.id, date);
                  const checked = selectedIds.has(st.id);
                  return (
                    <label
                      key={st.id}
                      className={`flex items-center justify-between gap-3 px-5 py-3 cursor-pointer ${
                        checked ? 'bg-blue-50/45' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            toggleStudent(st.id);
                            setPreviewStudentId(st.id);
                          }}
                          className="mt-1 rounded border-slate-300 text-blue-600 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{st.name}</p>
                          <p className="text-xs text-slate-500 font-mono truncate">
                            {st.year} · {st.department} · Sec {st.section}
                          </p>
                        </div>
                      </div>
                      <StatusText status={notif.status} />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <CampaignConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleStartCampaign}
        selectedStudents={selectedStudentsList}
        duplicateStudentIds={duplicateSelectedIds}
        attendanceDate={date}
        voiceProfile={voiceProfile}
        language={language}
        estimatedAvgDurationSec={estimatedSec}
      />
    </div>
  );
}
