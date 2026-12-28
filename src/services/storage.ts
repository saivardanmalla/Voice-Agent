import { AppState } from '../types';
import { createInitialAppState, INITIAL_SETTINGS } from '../data/seedData';

const STORAGE_KEY = 'rvit_voice_attendance_demo_v2';

export function loadPersistedState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialAppState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.students) || !parsed.settings) {
      const seeded = createInitialAppState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const fallback = createInitialAppState();
    return {
      students: parsed.students,
      attendanceRecords: parsed.attendanceRecords || fallback.attendanceRecords,
      attendanceSessions: parsed.attendanceSessions || fallback.attendanceSessions,
      uploadedSheets: Array.isArray(parsed.uploadedSheets)
        ? parsed.uploadedSheets
        : fallback.uploadedSheets,
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : fallback.campaigns,
      callLogs: Array.isArray(parsed.callLogs) ? parsed.callLogs : fallback.callLogs,
      callResponses: Array.isArray(parsed.callResponses)
        ? parsed.callResponses
        : fallback.callResponses,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : fallback.auditLogs,
      alerts: Array.isArray(parsed.alerts)
        ? parsed.alerts.map((a) =>
            (a.targetPage as string) === 'students' ? { ...a, targetPage: 'attendance' } : a
          )
        : fallback.alerts,
      settings: {
        ...INITIAL_SETTINGS,
        ...parsed.settings,
        autoCallingEnabled: parsed.settings.autoCallingEnabled ?? INITIAL_SETTINGS.autoCallingEnabled,
        requireGuardianConsent:
          parsed.settings.requireGuardianConsent ?? INITIAL_SETTINGS.requireGuardianConsent,
        maxCallsPerCampaign:
          parsed.settings.maxCallsPerCampaign ?? INITIAL_SETTINGS.maxCallsPerCampaign,
        maxRetryAttempts: parsed.settings.maxRetryAttempts ?? INITIAL_SETTINGS.maxRetryAttempts,
        retryDelaySeconds: parsed.settings.retryDelaySeconds ?? INITIAL_SETTINGS.retryDelaySeconds,
        statusMapping: parsed.settings.statusMapping || INITIAL_SETTINGS.statusMapping,
      },
    };
  } catch {
    return createInitialAppState();
  }
}

export function savePersistedState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetPersistedState(): AppState {
  const fresh = createInitialAppState();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore storage quota errors
  }
  return fresh;
}
