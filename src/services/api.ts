/**
 * FastAPI + PostgreSQL integration blueprint client.
 *
 * NOTE: This frontend operates strictly in local demonstration mode.
 * No live HTTP calls are issued from this client until a real FastAPI
 * backend service and telephony/TTS provider are deployed and configured.
 */

import type { AttendanceRecord, CallLogRecord, Student, VoiceCampaign } from '../types';

export interface ApiConfig {
  baseUrl: string;
  enabled: boolean;
}

export const DEFAULT_API_CONFIG: ApiConfig = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  enabled: false,
};

export interface FastApiEndpointSpec {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  summary: string;
  auth: string;
}

export const PLANNED_FASTAPI_ENDPOINTS: FastApiEndpointSpec[] = [
  { method: 'GET', path: '/students', summary: 'List paginated students with department/year/section filters', auth: 'Bearer JWT' },
  { method: 'POST', path: '/students', summary: 'Create a student record with server-side validation', auth: 'Admin / Coordinator' },
  { method: 'PUT', path: '/students/{student_id}', summary: 'Update student or guardian details', auth: 'Admin / Coordinator' },
  { method: 'POST', path: '/attendance/upload', summary: 'Upload Excel/CSV, validate rows, detect absentees, and optionally auto-create campaign', auth: 'Admin / Coordinator' },
  { method: 'POST', path: '/attendance/sessions', summary: 'Save draft attendance batch for a date/year/department/section', auth: 'Coordinator / HOD' },
  { method: 'POST', path: '/attendance/sessions/{session_id}/finalize', summary: 'Finalize attendance and unlock absent student list', auth: 'Coordinator / HOD' },
  { method: 'GET', path: '/attendance/absent', summary: 'Fetch finalized absent students with notification status', auth: 'Authorized Staff' },
  { method: 'POST', path: '/voice/preview', summary: 'Generate audio preview via Google Cloud TTS server-side adapter', auth: 'Authorized Staff' },
  { method: 'POST', path: '/campaigns', summary: 'Create and optionally approve an automated calling campaign', auth: 'Admin / Coordinator' },
  { method: 'POST', path: '/campaigns/{campaign_id}/approve', summary: 'Approve campaign and enqueue Celery worker calling jobs', auth: 'Admin / Coordinator' },
  { method: 'POST', path: '/campaigns/{campaign_id}/pause', summary: 'Pause an active calling campaign queue', auth: 'Admin / Coordinator' },
  { method: 'POST', path: '/campaigns/{campaign_id}/resume', summary: 'Resume a paused calling campaign queue', auth: 'Admin / Coordinator' },
  { method: 'POST', path: '/campaigns/{campaign_id}/cancel', summary: 'Cancel remaining queued calls in a campaign', auth: 'Admin / Coordinator' },
  { method: 'GET', path: '/dashboard/metrics', summary: 'Fetch live automated calling KPIs (absent, eligible, queued, active, answered, unanswered, failed, ack)', auth: 'Authorized Staff' },
  { method: 'GET', path: '/calls', summary: 'List call delivery logs with retry counts and masked guardian numbers', auth: 'Authorized Staff' },
  { method: 'GET', path: '/responses', summary: 'List captured DTMF guardian acknowledgements and outcomes', auth: 'Authorized Staff' },
  { method: 'POST', path: '/webhooks/telephony/status', summary: 'Receive HMAC-signed carrier status callbacks and schedule retries', auth: 'Signed Webhook' },
  { method: 'POST', path: '/webhooks/telephony/dtmf', summary: 'Receive HMAC-signed DTMF keypad press (1 = Acknowledged)', auth: 'Signed Webhook' },
];

export interface BackendAdapterContract {
  listStudents(): Promise<Student[]>;
  saveAttendance(records: AttendanceRecord[]): Promise<void>;
  createCampaign(campaign: VoiceCampaign): Promise<{ campaignId: string }>;
  listCallLogs(): Promise<CallLogRecord[]>;
}
