export type PageKey =
  | 'dashboard'
  | 'upload'
  | 'attendance'
  | 'absent'
  | 'call_list'
  | 'notifications'
  | 'campaigns'
  | 'history'
  | 'responses'
  | 'reports'
  | 'settings';

export type AcademicYear = '1st' | '2nd' | '3rd' | '4th';
export type DepartmentCode = 'CSE' | 'ECE' | 'EEE' | 'MECH' | 'CIVIL' | 'IT';
export type SectionCode = 'A' | 'B' | 'C';

export type AttendanceStatus = 'Present' | 'Absent';

export type CallMode = 'one-way' | 'acknowledgement';

export type CallStatus =
  | 'Pending'
  | 'Queued'
  | 'Initiated'
  | 'Completed'
  | 'Failed'
  | 'Cancelled';

export type ResponseStatus =
  | 'Acknowledged'
  | 'No Response'
  | 'Call Not Answered'
  | 'Busy'
  | 'Failed'
  | 'Invalid Input'
  | 'Not Requested';

export type CampaignStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Queued'
  | 'Running'
  | 'Paused'
  | 'Completed'
  | 'Cancelled'
  | 'Partial Failure';

export type NotificationStatus =
  | 'Not Notified'
  | 'Queued'
  | 'Initiated'
  | 'Sent'
  | 'Failed';

export interface Student {
  id: string;
  name: string;
  year: AcademicYear;
  department: DepartmentCode;
  section: SectionCode;
  rollNumber: string;
  guardianName: string;
  guardianPhone: string;
  guardianConsent?: boolean;
  email?: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  studentId: string;
  status: AttendanceStatus;
  updatedAt: string;
}

export interface AttendanceSession {
  key: string;
  date: string;
  year: AcademicYear;
  department: DepartmentCode;
  section: SectionCode;
  finalized: boolean;
  finalizedAt?: string;
  finalizedBy?: string;
  totalCount: number;
  presentCount: number;
  absentCount: number;
}

export interface UploadedSheetRecord {
  id: string;
  fileName: string;
  sheetName: string;
  uploadedAt: string;
  attendanceDate: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  missingInfoCount: number;
  presentCount: number;
  absentCount: number;
  departments: string[];
  finalized: boolean;
}

export interface CampaignActivityEvent {
  timestamp: string;
  message: string;
  actor: string;
}

export interface VoiceCampaign {
  id: string;
  name: string;
  createdAt: string;
  attendanceDate: string;
  sessionCode?: string;
  templateSnapshot: string;
  voiceProfile: string;
  language: string;
  mode: CallMode;
  concurrency: number;
  maxRetries?: number;
  maxCallsLimit?: number;
  autoTriggered?: boolean;
  scheduledFor?: string;
  studentIds: string[];
  excludedCount?: number;
  excludedReasons?: { studentId: string; studentName: string; reason: string }[];
  approvedCount: number;
  status: CampaignStatus;
  processedCount: number;
  successCount: number;
  failedCount: number;
  history: CampaignActivityEvent[];
  isSimulation: true;
}

export interface CallLogRecord {
  id: string;
  campaignId: string;
  studentId: string;
  studentName: string;
  year: AcademicYear;
  department: DepartmentCode;
  section: SectionCode;
  sessionCode?: string;
  guardianName: string;
  guardianContactMasked: string;
  callDate: string;
  callTime: string;
  durationSeconds: number;
  status: CallStatus;
  responseStatus: ResponseStatus;
  retryCount?: number;
  maxRetries?: number;
  attemptNumber?: number;
  errorMessage?: string;
  mode: CallMode;
  voiceProfile: string;
  language: string;
  announcementText: string;
  providerCallId: string;
  notes?: string;
  isSimulation: true;
}

export interface CallResponseRecord {
  id: string;
  callId: string;
  campaignId: string;
  studentId: string;
  studentName: string;
  department: DepartmentCode;
  guardianContactMasked: string;
  responseType: 'DTMF' | 'Speech-to-Text' | 'None';
  responseValue: string;
  status: ResponseStatus;
  recordedAt: string;
  durationSeconds: number;
  isSimulation: true;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
}

export interface AppAlert {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
  targetPage: PageKey;
}

export interface StatusCodeMapping {
  presentValues: string[];
  absentValues: string[];
}

export interface CollegeSettings {
  collegeName: string;
  collegeCode: string;
  address: string;
  contactEmail: string;
  academicYear: string;
  activeSemester: string;
  departments: { code: DepartmentCode; name: string; active: boolean }[];
  attendanceThresholdPercent: number;
  lockAfterFinalization: boolean;
  autoFlagDuplicateHours: number;
  allowSecondNotification: boolean;
  defaultLanguage: string;
  defaultVoice: string;
  defaultCallMode: CallMode;
  defaultConcurrency: number;
  callWindowStart: string;
  callWindowEnd: string;
  autoCallingEnabled: boolean;
  requireGuardianConsent: boolean;
  maxCallsPerCampaign: number;
  maxRetryAttempts: number;
  retryDelaySeconds: number;
  announcementTemplate: string;
  statusMapping: StatusCodeMapping;
  apiBaseUrl: string;
  apiMode: 'demo-local' | 'fastapi-planned';
  ttsProvider: 'browser-preview' | 'elevenlabs-planned' | 'google-tts-planned';
  telephonyProvider: 'none-demo' | 'twilio-planned' | 'exotel-planned';
  staffUsers: {
    id: string;
    name: string;
    email: string;
    role: 'Administrator' | 'Attendance Coordinator' | 'Department HOD' | 'Viewer';
    department: string;
    active: boolean;
  }[];
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

export interface AppState {
  students: Student[];
  attendanceRecords: Record<string, AttendanceRecord>;
  attendanceSessions: Record<string, AttendanceSession>;
  uploadedSheets: UploadedSheetRecord[];
  campaigns: VoiceCampaign[];
  callLogs: CallLogRecord[];
  callResponses: CallResponseRecord[];
  auditLogs: AuditLogEntry[];
  alerts: AppAlert[];
  settings: CollegeSettings;
}
