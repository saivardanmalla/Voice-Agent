import { CallLogRecord, CollegeSettings, Student } from '../types';

export interface PhoneValidationResult {
  valid: boolean;
  normalized: string;
  reason?: string;
}

export function validateGuardianPhone(raw?: string): PhoneValidationResult {
  const cleaned = (raw || '').trim();
  if (!cleaned) {
    return { valid: false, normalized: '', reason: 'Missing guardian mobile number' };
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    return { valid: false, normalized: cleaned, reason: 'Invalid phone length (expected 10–15 digits)' };
  }
  if (/^(\d)\1{9,}$/.test(digits)) {
    return { valid: false, normalized: cleaned, reason: 'Placeholder/repeated phone number rejected' };
  }
  return { valid: true, normalized: cleaned };
}

export function isWithinCallingWindow(
  startHHMM: string,
  endHHMM: string,
  now: Date = new Date()
): { allowed: boolean; currentTime: string } {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const currentTime = `${hh}:${mm}`;

  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map((n) => Number(n) || 0);
    return h * 60 + m;
  };

  const cur = toMinutes(currentTime);
  const start = toMinutes(startHHMM || '09:30');
  const end = toMinutes(endHHMM || '17:00');
  return { allowed: cur >= start && cur <= end, currentTime };
}

export interface ExcludedRecipient {
  studentId: string;
  studentName: string;
  reason: string;
}

export interface EligibilityReport {
  eligible: Student[];
  excluded: ExcludedRecipient[];
  duplicateSkipped: number;
  invalidPhoneSkipped: number;
  consentSkipped: number;
  limitSkipped: number;
}

export function evaluateCallEligibility(params: {
  absentStudents: Student[];
  attendanceDate: string;
  sessionCode: string;
  existingCallLogs: CallLogRecord[];
  settings: CollegeSettings;
}): EligibilityReport {
  const { absentStudents, attendanceDate, sessionCode, existingCallLogs, settings } = params;

  const eligible: Student[] = [];
  const excluded: ExcludedRecipient[] = [];
  let duplicateSkipped = 0;
  let invalidPhoneSkipped = 0;
  let consentSkipped = 0;
  let limitSkipped = 0;

  const seenStudentIds = new Set<string>();
  const existingKeys = new Set(
    existingCallLogs
      .filter((l) => l.status !== 'Cancelled')
      .map((l) => `${l.callDate}|${l.sessionCode || 'MORNING'}|${l.studentId.toUpperCase()}`)
  );

  for (const st of absentStudents) {
    const sid = st.id.toUpperCase();
    if (seenStudentIds.has(sid)) continue;
    seenStudentIds.add(sid);

    const dedupeKey = `${attendanceDate}|${sessionCode}|${sid}`;
    if (existingKeys.has(dedupeKey)) {
      duplicateSkipped++;
      excluded.push({
        studentId: st.id,
        studentName: st.name,
        reason: `Duplicate blocked (already logged for ${attendanceDate} · ${sessionCode})`,
      });
      continue;
    }

    const phoneCheck = validateGuardianPhone(st.guardianPhone);
    if (!phoneCheck.valid) {
      invalidPhoneSkipped++;
      excluded.push({
        studentId: st.id,
        studentName: st.name,
        reason: phoneCheck.reason || 'Invalid guardian mobile number',
      });
      continue;
    }

    if (settings.requireGuardianConsent && st.guardianConsent === false) {
      consentSkipped++;
      excluded.push({
        studentId: st.id,
        studentName: st.name,
        reason: 'Guardian automated-call consent not recorded',
      });
      continue;
    }

    if (eligible.length >= Math.max(1, settings.maxCallsPerCampaign || 100)) {
      limitSkipped++;
      excluded.push({
        studentId: st.id,
        studentName: st.name,
        reason: `Campaign call limit reached (max ${settings.maxCallsPerCampaign})`,
      });
      continue;
    }

    eligible.push(st);
  }

  return {
    eligible,
    excluded,
    duplicateSkipped,
    invalidPhoneSkipped,
    consentSkipped,
    limitSkipped,
  };
}
