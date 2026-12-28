import { useState } from 'react';
import { RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { CollegeSettings } from '../types';
import { PLANNED_FASTAPI_ENDPOINTS } from '../services/api';
import { DEFAULT_ANNOUNCEMENT_TEMPLATE } from '../utils/announcement';
import { Button } from '../components/common/Button';
import { StatusText } from '../components/common/StatusText';

interface SettingsProps {
  settings: CollegeSettings;
  onUpdateSettings: (partial: Partial<CollegeSettings>) => void;
  onRequestResetDemo: () => void;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

type SettingsSection =
  | 'college'
  | 'academic'
  | 'attendance'
  | 'templates'
  | 'notifications'
  | 'users'
  | 'api';

export function Settings({
  settings,
  onUpdateSettings,
  onRequestResetDemo,
  onToast,
}: SettingsProps) {
  const [section, setSection] = useState<SettingsSection>('college');
  const [draft, setDraft] = useState<CollegeSettings>(settings);

  const handleSave = () => {
    onUpdateSettings(draft);
    onToast('success', 'Settings saved', 'Configuration updated in local browser storage.');
  };

  const navItems: { id: SettingsSection; label: string }[] = [
    { id: 'college', label: 'College Information' },
    { id: 'academic', label: 'Academic Year & Departments' },
    { id: 'attendance', label: 'Attendance Configuration' },
    { id: 'templates', label: 'Announcement Templates' },
    { id: 'notifications', label: 'Notification Preferences' },
    { id: 'users', label: 'User Management' },
    { id: 'api', label: 'API Integration Settings' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 font-display tracking-tight">
            Settings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure institutional profile, attendance policies, voice preferences, and FastAPI readiness
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="md" onClick={onRequestResetDemo}>
            <RotateCcw className="w-4 h-4" />
            Reset Demo Data
          </Button>
          <Button variant="primary" size="md" onClick={handleSave}>
            <Save className="w-4 h-4" />
            Save Settings
          </Button>
        </div>
      </div>

      {/* Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside className="lg:col-span-3 bg-white border border-slate-200/80 rounded-xl p-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-0.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                section === item.id
                  ? 'bg-[#0F2744] text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </aside>

        <div className="lg:col-span-9 bg-white border border-slate-200/80 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5">
          {section === 'college' && (
            <>
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900 font-display">
                  College Information
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Institution details used on exported reports and voice announcement headers
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    College Name
                  </label>
                  <input
                    type="text"
                    value={draft.collegeName}
                    onChange={(e) => setDraft({ ...draft, collegeName: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Institution Code
                  </label>
                  <input
                    type="text"
                    value={draft.collegeCode}
                    onChange={(e) => setDraft({ ...draft, collegeCode: e.target.value })}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Campus Address
                  </label>
                  <input
                    type="text"
                    value={draft.address}
                    onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Office Contact Email
                  </label>
                  <input
                    type="email"
                    value={draft.contactEmail}
                    onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </>
          )}

          {section === 'academic' && (
            <>
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900 font-display">
                  Academic Year &amp; Departments
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Active academic session and participating engineering departments
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    value={draft.academicYear}
                    onChange={(e) => setDraft({ ...draft, academicYear: e.target.value })}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Active Semester
                  </label>
                  <select
                    value={draft.activeSemester}
                    onChange={(e) => setDraft({ ...draft, activeSemester: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    <option value="Semester I (Odd)">Semester I (Odd)</option>
                    <option value="Semester II (Even)">Semester II (Even)</option>
                  </select>
                </div>
              </div>
              <div className="pt-2">
                <p className="text-xs font-medium text-slate-500 mb-2">Departments</p>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {draft.departments.map((dept, idx) => (
                    <div
                      key={dept.code}
                      className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <span className="font-mono text-xs font-semibold text-slate-900 mr-2">
                          {dept.code}
                        </span>
                        <span className="text-slate-600">{dept.name}</span>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={dept.active}
                          onChange={(e) => {
                            const updated = [...draft.departments];
                            updated[idx] = { ...dept, active: e.target.checked };
                            setDraft({ ...draft, departments: updated });
                          }}
                          className="rounded border-slate-300 text-blue-600 cursor-pointer"
                        />
                        Active
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {section === 'attendance' && (
            <>
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900 font-display">
                  Attendance Configuration
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Control finalization rules and minimum attendance thresholds
                </p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Minimum Attendance Threshold (%)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={95}
                    value={draft.attendanceThresholdPercent}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        attendanceThresholdPercent: Number(e.target.value) || 75,
                      })
                    }
                    className="w-40 h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <label className="flex items-start gap-3 cursor-pointer p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={draft.lockAfterFinalization}
                    onChange={(e) =>
                      setDraft({ ...draft, lockAfterFinalization: e.target.checked })
                    }
                    className="mt-0.5 rounded border-slate-300 text-blue-600 cursor-pointer"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Lock attendance edits after finalization
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      When enabled, finalized sections cannot be modified directly from the daily attendance page.
                    </p>
                  </div>
                </label>
              </div>
            </>
          )}

          {section === 'templates' && (
            <>
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 font-display">
                    Announcement Templates
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Default one-way voice notification script used for absent students
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setDraft({ ...draft, announcementTemplate: DEFAULT_ANNOUNCEMENT_TEMPLATE })
                  }
                >
                  Restore Default
                </Button>
              </div>
              <textarea
                rows={10}
                value={draft.announcementTemplate}
                onChange={(e) => setDraft({ ...draft, announcementTemplate: e.target.value })}
                className="w-full p-3.5 text-sm leading-relaxed border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </>
          )}

          {section === 'notifications' && (
            <>
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900 font-display">
                  Notification &amp; Automated Calling Rules
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure automated Excel-to-campaign calling policy, consent checks, retry rules, and calling windows
                </p>
              </div>
              <div className="space-y-4">
                <label className="flex items-start gap-3 cursor-pointer p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={draft.autoCallingEnabled}
                    onChange={(e) =>
                      setDraft({ ...draft, autoCallingEnabled: e.target.checked })
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#3478D4] cursor-pointer"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Enable Automatic Calling After Excel Upload{' '}
                      <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold uppercase">
                        DEMO
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pre-selects automated campaign creation whenever authorized staff confirms a finalized attendance Excel upload. Still requires explicit staff confirmation on each upload.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={draft.requireGuardianConsent}
                    onChange={(e) =>
                      setDraft({ ...draft, requireGuardianConsent: e.target.checked })
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#3478D4] cursor-pointer"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Require Recorded Guardian Consent
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Skips guardians without automated-call consent recorded to comply with institutional and telecom requirements.
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Permitted Call Window Start
                    </label>
                    <input
                      type="time"
                      value={draft.callWindowStart}
                      onChange={(e) => setDraft({ ...draft, callWindowStart: e.target.value })}
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Permitted Call Window End
                    </label>
                    <input
                      type="time"
                      value={draft.callWindowEnd}
                      onChange={(e) => setDraft({ ...draft, callWindowEnd: e.target.value })}
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Duplicate Block Window (hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={48}
                      value={draft.autoFlagDuplicateHours}
                      onChange={(e) =>
                        setDraft({ ...draft, autoFlagDuplicateHours: Number(e.target.value) || 12 })
                      }
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Max Calls Per Campaign
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={draft.maxCallsPerCampaign}
                      onChange={(e) =>
                        setDraft({ ...draft, maxCallsPerCampaign: Number(e.target.value) || 100 })
                      }
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Max Retry Attempts
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      value={draft.maxRetryAttempts}
                      onChange={(e) =>
                        setDraft({ ...draft, maxRetryAttempts: Number(e.target.value) || 0 })
                      }
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Retry Delay (seconds)
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={3600}
                      value={draft.retryDelaySeconds}
                      onChange={(e) =>
                        setDraft({ ...draft, retryDelaySeconds: Number(e.target.value) || 60 })
                      }
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'users' && (
            <>
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900 font-display">
                  User Management
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Authorized college staff accounts (demonstration roster)
                </p>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-100 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Department</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draft.staffUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{u.role}</td>
                        <td className="px-4 py-3 text-slate-600">{u.department}</td>
                        <td className="px-4 py-3">
                          <StatusText status={u.active ? 'Active' : 'Inactive'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {section === 'api' && (
            <>
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900 font-display">
                  API Integration Settings (Backend Blueprint)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clean REST integration configuration for future Python FastAPI + PostgreSQL deployment
                </p>
              </div>

              <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <ShieldCheck className="w-4 h-4 text-[#0F2744] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Security &amp; Honesty Notice:</strong> API keys, database passwords, and
                  telephony secrets are never stored or displayed in the frontend. Currently running
                  in <strong>local demonstration mode</strong> with zero outbound network or phone calls.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Planned FastAPI Base URL
                  </label>
                  <input
                    type="url"
                    value={draft.apiBaseUrl}
                    onChange={(e) => setDraft({ ...draft, apiBaseUrl: e.target.value })}
                    className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Runtime Mode
                  </label>
                  <select
                    value={draft.apiMode}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        apiMode: e.target.value as CollegeSettings['apiMode'],
                      })
                    }
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="demo-local">Local Demonstration Data (Active)</option>
                    <option value="fastapi-planned">FastAPI Backend (Not Connected)</option>
                  </select>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-2">
                  Planned FastAPI REST Endpoints
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100 text-xs">
                  {PLANNED_FASTAPI_ENDPOINTS.map((ep) => (
                    <div
                      key={`${ep.method}-${ep.path}`}
                      className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono font-semibold text-[#0F2744] w-12 shrink-0">
                          {ep.method}
                        </span>
                        <code className="font-mono text-slate-700 truncate">{ep.path}</code>
                      </div>
                      <span className="text-slate-500 sm:text-right">{ep.summary}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
