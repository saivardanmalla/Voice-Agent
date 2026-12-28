import { useCallback, useEffect, useState } from 'react';
import {
  AcademicYear,
  AppState,
  AttendanceStatus,
  CallLogRecord,
  CallMode,
  CallResponseRecord,
  CollegeSettings,
  DepartmentCode,
  NotificationStatus,
  ResponseStatus,
  SectionCode,
  Student,
  UploadedSheetRecord,
  VoiceCampaign,
} from '../types';
import { loadPersistedState, resetPersistedState, savePersistedState } from '../services/storage';
import { formatSessionKey, getTimeNowHHMM, getTodayISO, maskPhoneNumber } from '../utils/formatters';
import { estimateSpeechDurationSeconds, personalizeAnnouncement } from '../utils/announcement';
import { evaluateCallEligibility } from '../utils/callingRules';

export function useAppState() {
  const [state, setState] = useState<AppState>(() => loadPersistedState());

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  const addStudent = useCallback((student: Student) => {
    setState((prev) => ({
      ...prev,
      students: [student, ...prev.students],
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          timestamp: `${getTodayISO()} ${getTimeNowHHMM()}`,
          actor: 'Dr. Kavitha Subramanian',
          action: 'STUDENT_ADDED',
          detail: `Added student ${student.name} (${student.id}).`,
        },
        ...prev.auditLogs,
      ],
      alerts: [
        {
          id: `ALT-${Date.now()}`,
          title: 'Student record added',
          detail: `${student.name} (${student.id}) added to ${student.department} ${student.year} Year.`,
          timestamp: getTimeNowHHMM(),
          read: false,
          targetPage: 'attendance',
        },
        ...prev.alerts,
      ],
    }));
  }, []);

  const updateStudent = useCallback((updated: Student) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === updated.id ? updated : s)),
      auditLogs: [
        {
          id: `AUD-${Date.now()}`,
          timestamp: `${getTodayISO()} ${getTimeNowHHMM()}`,
          actor: 'Dr. Kavitha Subramanian',
          action: 'STUDENT_UPDATED',
          detail: `Updated student ${updated.name} (${updated.id}).`,
        },
        ...prev.auditLogs,
      ],
    }));
  }, []);

  const importStudents = useCallback((incoming: Student[]) => {
    let addedCount = 0;
    setState((prev) => {
      const existingIds = new Set(prev.students.map((s) => s.id));
      const newStudents = incoming.filter((s) => !existingIds.has(s.id));
      addedCount = newStudents.length;
      if (newStudents.length === 0) return prev;
      return {
        ...prev,
        students: [...newStudents, ...prev.students],
        alerts: [
          {
            id: `ALT-${Date.now()}`,
            title: 'Sample CSV students imported',
            detail: `${newStudents.length} new student record(s) imported into local demo storage.`,
            timestamp: getTimeNowHHMM(),
            read: false,
            targetPage: 'attendance',
          },
          ...prev.alerts,
        ],
      };
    });
    return addedCount;
  }, []);

  const saveAttendanceDraft = useCallback(
    (
      date: string,
      year: AcademicYear,
      department: DepartmentCode,
      section: SectionCode,
      statusMap: Record<string, AttendanceStatus>,
      studentIds: string[]
    ) => {
      setState((prev) => {
        const nextRecords = { ...prev.attendanceRecords };
        const nowIso = new Date().toISOString();
        let presentCount = 0;
        let absentCount = 0;

        studentIds.forEach((studentId) => {
          const st = statusMap[studentId] || 'Present';
          if (st === 'Absent') absentCount++;
          else presentCount++;
          nextRecords[`${date}_${studentId}`] = {
            id: `${date}_${studentId}`,
            date,
            studentId,
            status: st,
            updatedAt: nowIso,
          };
        });

        const key = formatSessionKey(date, year, department, section);
        const existingSession = prev.attendanceSessions[key];
        return {
          ...prev,
          attendanceRecords: nextRecords,
          attendanceSessions: {
            ...prev.attendanceSessions,
            [key]: {
              key,
              date,
              year,
              department,
              section,
              finalized: existingSession?.finalized ?? false,
              finalizedAt: existingSession?.finalizedAt,
              finalizedBy: existingSession?.finalizedBy,
              totalCount: studentIds.length,
              presentCount,
              absentCount,
            },
          },
        };
      });
    },
    []
  );

  const finalizeAttendanceSession = useCallback(
    (
      date: string,
      year: AcademicYear,
      department: DepartmentCode,
      section: SectionCode,
      statusMap: Record<string, AttendanceStatus>,
      studentIds: string[],
      finalizedBy = 'Dr. Kavitha Subramanian'
    ) => {
      setState((prev) => {
        const nextRecords = { ...prev.attendanceRecords };
        const nowIso = new Date().toISOString();
        let presentCount = 0;
        let absentCount = 0;

        studentIds.forEach((studentId) => {
          const st = statusMap[studentId] || 'Present';
          if (st === 'Absent') absentCount++;
          else presentCount++;
          nextRecords[`${date}_${studentId}`] = {
            id: `${date}_${studentId}`,
            date,
            studentId,
            status: st,
            updatedAt: nowIso,
          };
        });

        const key = formatSessionKey(date, year, department, section);
        return {
          ...prev,
          attendanceRecords: nextRecords,
          attendanceSessions: {
            ...prev.attendanceSessions,
            [key]: {
              key,
              date,
              year,
              department,
              section,
              finalized: true,
              finalizedAt: nowIso,
              finalizedBy,
              totalCount: studentIds.length,
              presentCount,
              absentCount,
            },
          },
          auditLogs: [
            {
              id: `AUD-${Date.now()}`,
              timestamp: `${getTodayISO()} ${getTimeNowHHMM()}`,
              actor: finalizedBy,
              action: 'ATTENDANCE_FINALIZED',
              detail: `${department} ${year} Sec ${section} (${date}): ${presentCount} P, ${absentCount} A.`,
            },
            ...prev.auditLogs,
          ],
          alerts: [
            {
              id: `ALT-${Date.now()}`,
              title: 'Attendance finalized',
              detail: `${department} ${year} Year · Sec ${section} (${date}): ${absentCount} absent student(s) ready for review.`,
              timestamp: getTimeNowHHMM(),
              read: false,
              targetPage: 'absent',
            },
            ...prev.alerts,
          ],
        };
      });
    },
    []
  );

  const importAttendanceSheet = useCallback(
    (params: {
      fileName: string;
      sheetName: string;
      attendanceDate: string;
      sessionCode?: string;
      totalRows: number;
      validCount: number;
      invalidCount: number;
      duplicateCount: number;
      missingInfoCount: number;
      entries: {
        studentId: string;
        status: AttendanceStatus;
        attendanceDate?: string;
        studentFallback?: Omit<Student, 'rollNumber' | 'email'>;
      }[];
      finalizeImmediately: boolean;
      autoStartCampaign?: boolean;
      campaignMode?: CallMode;
      bypassWindowForDemo?: boolean;
    }): {
      absentCount: number;
      eligibleCount: number;
      excludedCount: number;
      campaignId?: string;
      duplicateSkipped: number;
      invalidPhoneSkipped: number;
    } => {
      const sessionCode = params.sessionCode || 'MORNING';
      let resultSummary = {
        absentCount: 0,
        eligibleCount: 0,
        excludedCount: 0,
        campaignId: undefined as string | undefined,
        duplicateSkipped: 0,
        invalidPhoneSkipped: 0,
      };

      setState((prev) => {
        const nowIso = new Date().toISOString();
        const nowLabel = `${getTodayISO()} ${getTimeNowHHMM()}`;
        const nextStudents = [...prev.students];
        const studentMap = new Map(nextStudents.map((s) => [s.id.toUpperCase(), s]));
        const nextRecords = { ...prev.attendanceRecords };
        const touchedSessions = new Map<
          string,
          { date: string; year: AcademicYear; department: DepartmentCode; section: SectionCode }
        >();
        const depts = new Set<string>();
        const absentStudents: Student[] = [];
        let presentCount = 0;
        let absentCount = 0;

        params.entries.forEach((entry) => {
          let st = studentMap.get(entry.studentId.toUpperCase());
          if (!st && entry.studentFallback) {
            const newSt: Student = {
              id: entry.studentFallback.id.toUpperCase(),
              name: entry.studentFallback.name,
              year: entry.studentFallback.year,
              department: entry.studentFallback.department,
              section: entry.studentFallback.section,
              rollNumber: entry.studentFallback.id.toUpperCase(),
              guardianName: entry.studentFallback.guardianName,
              guardianPhone: entry.studentFallback.guardianPhone,
              guardianConsent: entry.studentFallback.guardianConsent ?? true,
            };
            nextStudents.unshift(newSt);
            studentMap.set(newSt.id, newSt);
            st = newSt;
          }
          if (!st) return;

          const rowDate = entry.attendanceDate || params.attendanceDate;
          depts.add(st.department);
          if (entry.status === 'Absent') {
            absentCount++;
            absentStudents.push(st);
          } else {
            presentCount++;
          }

          nextRecords[`${rowDate}_${st.id}`] = {
            id: `${rowDate}_${st.id}`,
            date: rowDate,
            studentId: st.id,
            status: entry.status,
            updatedAt: nowIso,
          };

          const sk = formatSessionKey(rowDate, st.year, st.department, st.section);
          touchedSessions.set(sk, {
            date: rowDate,
            year: st.year,
            department: st.department,
            section: st.section,
          });
        });

        const nextSessions = { ...prev.attendanceSessions };
        touchedSessions.forEach(({ date, year, department, section }, sk) => {
          const groupStudents = nextStudents.filter(
            (s) => s.year === year && s.department === department && s.section === section
          );
          let p = 0;
          let a = 0;
          groupStudents.forEach((gs) => {
            if (nextRecords[`${date}_${gs.id}`]?.status === 'Absent') a++;
            else p++;
          });
          nextSessions[sk] = {
            key: sk,
            date,
            year,
            department,
            section,
            finalized: params.finalizeImmediately || Boolean(nextSessions[sk]?.finalized),
            finalizedAt: params.finalizeImmediately
              ? nowIso
              : nextSessions[sk]?.finalizedAt,
            finalizedBy: params.finalizeImmediately
              ? 'Dr. Kavitha Subramanian'
              : nextSessions[sk]?.finalizedBy,
            totalCount: groupStudents.length,
            presentCount: p,
            absentCount: a,
          };
        });

        const newUpload: UploadedSheetRecord = {
          id: `UPL-${String(prev.uploadedSheets.length + 1).padStart(3, '0')}`,
          fileName: params.fileName,
          sheetName: params.sheetName,
          uploadedAt: nowIso,
          attendanceDate: params.attendanceDate,
          totalRows: params.totalRows,
          validCount: params.validCount,
          invalidCount: params.invalidCount,
          duplicateCount: params.duplicateCount,
          missingInfoCount: params.missingInfoCount,
          presentCount,
          absentCount,
          departments: Array.from(depts),
          finalized: params.finalizeImmediately,
        };

        let nextCampaigns = prev.campaigns;
        let nextCallLogs = prev.callLogs;
        const extraAudit = [];
        const extraAlerts = [];

        resultSummary.absentCount = absentCount;

        // Automatic Excel-to-Campaign creation when authorized & finalized
        if (params.finalizeImmediately && params.autoStartCampaign && absentStudents.length > 0) {
          const eligibility = evaluateCallEligibility({
            absentStudents,
            attendanceDate: params.attendanceDate,
            sessionCode,
            existingCallLogs: prev.callLogs,
            settings: prev.settings,
          });

          resultSummary.eligibleCount = eligibility.eligible.length;
          resultSummary.excludedCount = eligibility.excluded.length;
          resultSummary.duplicateSkipped = eligibility.duplicateSkipped;
          resultSummary.invalidPhoneSkipped = eligibility.invalidPhoneSkipped;

          if (eligibility.eligible.length > 0) {
            const dateCompact = params.attendanceDate.replace(/-/g, '');
            const seq = String(prev.campaigns.length + 1).padStart(3, '0');
            const campaignId = `AUTO-${dateCompact}-${seq}`;
            const mode: CallMode = params.campaignMode || prev.settings.defaultCallMode;
            const maxRetries = prev.settings.maxRetryAttempts ?? 2;

            resultSummary.campaignId = campaignId;

            const autoCampaign: VoiceCampaign = {
              id: campaignId,
              name: `Auto Absentee Campaign — ${params.fileName}`,
              createdAt: nowIso,
              attendanceDate: params.attendanceDate,
              sessionCode,
              templateSnapshot: prev.settings.announcementTemplate,
              voiceProfile: prev.settings.defaultVoice,
              language: prev.settings.defaultLanguage,
              mode,
              concurrency: prev.settings.defaultConcurrency,
              maxRetries,
              maxCallsLimit: prev.settings.maxCallsPerCampaign,
              autoTriggered: true,
              studentIds: eligibility.eligible.map((s) => s.id),
              excludedCount: eligibility.excluded.length,
              excludedReasons: eligibility.excluded,
              approvedCount: eligibility.eligible.length,
              status: 'Running',
              processedCount: 0,
              successCount: 0,
              failedCount: 0,
              history: [
                {
                  timestamp: nowLabel,
                  message: `Auto-created & approved from Excel upload (${eligibility.eligible.length} eligible, ${eligibility.excluded.length} skipped).${params.bypassWindowForDemo ? ' [DEMO: calling window override]' : ''}`,
                  actor: 'Dr. Kavitha Subramanian',
                },
              ],
              isSimulation: true,
            };

            const queuedLogs: CallLogRecord[] = eligibility.eligible.map((st, idx) => ({
              id: `CALL-${campaignId}-${String(idx + 1).padStart(3, '0')}`,
              campaignId,
              studentId: st.id,
              studentName: st.name,
              year: st.year,
              department: st.department,
              section: st.section,
              sessionCode,
              guardianName: st.guardianName,
              guardianContactMasked: maskPhoneNumber(st.guardianPhone),
              callDate: params.attendanceDate,
              callTime: getTimeNowHHMM(),
              durationSeconds: 0,
              status: 'Queued',
              responseStatus: mode === 'acknowledgement' ? 'No Response' : 'Not Requested',
              retryCount: 0,
              maxRetries,
              attemptNumber: 1,
              mode,
              voiceProfile: prev.settings.defaultVoice,
              language: prev.settings.defaultLanguage,
              announcementText: personalizeAnnouncement(
                prev.settings.announcementTemplate,
                st,
                params.attendanceDate,
                mode
              ),
              providerCallId: `SIM-${campaignId}-${idx + 1}`,
              notes: 'DEMO: Auto-queued from validated Excel upload. Waiting for background queue runner.',
              isSimulation: true,
            }));

            nextCampaigns = [autoCampaign, ...prev.campaigns];
            nextCallLogs = [...queuedLogs, ...prev.callLogs];
            extraAudit.push({
              id: `AUD-${Date.now() + 1}`,
              timestamp: nowLabel,
              actor: 'System (Auto-Calling DEMO)',
              action: 'AUTO_CAMPAIGN_STARTED',
              detail: `${campaignId}: Queued ${eligibility.eligible.length} eligible guardian(s); skipped ${eligibility.excluded.length} (${eligibility.duplicateSkipped} duplicate, ${eligibility.invalidPhoneSkipped} invalid phone).`,
            });
            extraAlerts.push({
              id: `ALT-${Date.now() + 1}`,
              title: 'Auto-calling campaign started (DEMO)',
              detail: `${campaignId} queued ${eligibility.eligible.length} eligible guardian(s) automatically from ${params.fileName}.`,
              timestamp: getTimeNowHHMM(),
              read: false,
              targetPage: 'dashboard' as const,
            });
          }
        }

        return {
          ...prev,
          students: nextStudents,
          attendanceRecords: nextRecords,
          attendanceSessions: nextSessions,
          uploadedSheets: [newUpload, ...prev.uploadedSheets],
          campaigns: nextCampaigns,
          callLogs: nextCallLogs,
          auditLogs: [
            ...extraAudit,
            {
              id: `AUD-${Date.now()}`,
              timestamp: nowLabel,
              actor: 'Dr. Kavitha Subramanian',
              action: 'EXCEL_IMPORTED',
              detail: `${params.fileName} (${params.validCount} valid, ${params.invalidCount} invalid, ${params.duplicateCount} duplicates).`,
            },
            ...prev.auditLogs,
          ],
          alerts: [
            ...extraAlerts,
            {
              id: `ALT-${Date.now()}`,
              title: 'Attendance file processed',
              detail: `${params.fileName}: ${presentCount} present, ${absentCount} absent (${params.finalizeImmediately ? 'finalized' : 'draft'}).`,
              timestamp: getTimeNowHHMM(),
              read: false,
              targetPage: params.finalizeImmediately ? 'absent' : 'attendance',
            },
            ...prev.alerts,
          ],
        };
      });

      return resultSummary;
    },
    []
  );


  const createSimulatedCampaign = useCallback(
    (params: {
      name?: string;
      attendanceDate: string;
      studentIds: string[];
      template: string;
      voiceProfile: string;
      language: string;
      mode?: CallMode;
      concurrency?: number;
      scheduledFor?: string;
      requireApproval?: boolean;
    }): VoiceCampaign => {
      const dateCompact = params.attendanceDate.replace(/-/g, '');
      const seq = String(state.campaigns.length + 1).padStart(3, '0');
      const campaignId = `CMP-${dateCompact}-${seq}`;
      const mode: CallMode = params.mode || state.settings.defaultCallMode;
      const status = params.requireApproval ? 'Pending Approval' : 'Running';
      const nowLabel = `${getTodayISO()} ${getTimeNowHHMM()}`;

      const newCampaign: VoiceCampaign = {
        id: campaignId,
        name: params.name || `Absentee Batch — ${params.attendanceDate}`,
        createdAt: new Date().toISOString(),
        attendanceDate: params.attendanceDate,
        templateSnapshot: params.template,
        voiceProfile: params.voiceProfile,
        language: params.language,
        mode,
        concurrency: params.concurrency || state.settings.defaultConcurrency,
        scheduledFor: params.scheduledFor,
        studentIds: params.studentIds,
        approvedCount: params.requireApproval ? 0 : params.studentIds.length,
        status,
        processedCount: 0,
        successCount: 0,
        failedCount: 0,
        history: [
          {
            timestamp: nowLabel,
            message: params.requireApproval
              ? `Campaign created awaiting approval (${params.studentIds.length} recipients).`
              : `Campaign approved & queued (${params.studentIds.length} recipients, ${mode}).`,
            actor: 'Dr. Kavitha Subramanian',
          },
        ],
        isSimulation: true,
      };

      setState((prev) => {
        const queuedLogs: CallLogRecord[] = params.requireApproval
          ? []
          : (params.studentIds
              .map((sid, idx) => {
                const st = prev.students.find((s) => s.id === sid);
                if (!st) return null;
                return {
                  id: `CALL-${campaignId}-${String(idx + 1).padStart(3, '0')}`,
                  campaignId,
                  studentId: st.id,
                  studentName: st.name,
                  year: st.year,
                  department: st.department,
                  section: st.section,
                  guardianName: st.guardianName,
                  guardianContactMasked: maskPhoneNumber(st.guardianPhone),
                  callDate: params.attendanceDate,
                  callTime: getTimeNowHHMM(),
                  durationSeconds: 0,
                  status: 'Queued',
                  responseStatus: mode === 'acknowledgement' ? 'No Response' : 'Not Requested',
                  mode,
                  voiceProfile: params.voiceProfile,
                  language: params.language,
                  announcementText: personalizeAnnouncement(
                    params.template,
                    st,
                    params.attendanceDate,
                    mode
                  ),
                  providerCallId: `SIM-${campaignId}-${idx + 1}`,
                  notes: 'Queued in local demonstration simulation (no real call dispatched).',
                  isSimulation: true,
                } as CallLogRecord;
              })
              .filter(Boolean) as CallLogRecord[]);

        return {
          ...prev,
          campaigns: [newCampaign, ...prev.campaigns],
          callLogs: [...queuedLogs, ...prev.callLogs],
          auditLogs: [
            {
              id: `AUD-${Date.now()}`,
              timestamp: nowLabel,
              actor: 'Dr. Kavitha Subramanian',
              action: params.requireApproval ? 'CAMPAIGN_DRAFTED' : 'CAMPAIGN_STARTED',
              detail: `${campaignId}: ${params.studentIds.length} recipient(s) (${mode}).`,
            },
            ...prev.auditLogs,
          ],
        };
      });

      return newCampaign;
    },
    [state.campaigns.length, state.settings.defaultCallMode, state.settings.defaultConcurrency]
  );

  const approveCampaign = useCallback((campaignId: string) => {
    setState((prev) => {
      const target = prev.campaigns.find((c) => c.id === campaignId);
      if (!target) return prev;
      const nowLabel = `${getTodayISO()} ${getTimeNowHHMM()}`;

      const queuedLogs: CallLogRecord[] = target.studentIds
        .map((sid, idx) => {
          const st = prev.students.find((s) => s.id === sid);
          if (!st) return null;
          return {
            id: `CALL-${campaignId}-${String(idx + 1).padStart(3, '0')}`,
            campaignId,
            studentId: st.id,
            studentName: st.name,
            year: st.year,
            department: st.department,
            section: st.section,
            guardianName: st.guardianName,
            guardianContactMasked: maskPhoneNumber(st.guardianPhone),
            callDate: target.attendanceDate,
            callTime: getTimeNowHHMM(),
            durationSeconds: 0,
            status: 'Queued',
            responseStatus: target.mode === 'acknowledgement' ? 'No Response' : 'Not Requested',
            mode: target.mode,
            voiceProfile: target.voiceProfile,
            language: target.language,
            announcementText: personalizeAnnouncement(
              target.templateSnapshot,
              st,
              target.attendanceDate,
              target.mode
            ),
            providerCallId: `SIM-${campaignId}-${idx + 1}`,
            notes: 'Approved and queued in local simulation.',
            isSimulation: true,
          } as CallLogRecord;
        })
        .filter(Boolean) as CallLogRecord[];

      const alreadyHasLogs = prev.callLogs.some((l) => l.campaignId === campaignId);

      return {
        ...prev,
        campaigns: prev.campaigns.map((c) =>
          c.id === campaignId
            ? {
                ...c,
                status: 'Approved',
                approvedCount: c.studentIds.length,
                history: [
                  {
                    timestamp: nowLabel,
                    message: `Approved ${c.studentIds.length} recipient(s) for calling queue.`,
                    actor: 'Dr. Kavitha Subramanian',
                  },
                  ...c.history,
                ],
              }
            : c
        ),
        callLogs: alreadyHasLogs ? prev.callLogs : [...queuedLogs, ...prev.callLogs],
        auditLogs: [
          {
            id: `AUD-${Date.now()}`,
            timestamp: nowLabel,
            actor: 'Dr. Kavitha Subramanian',
            action: 'CAMPAIGN_APPROVED',
            detail: `Approved campaign ${campaignId}.`,
          },
          ...prev.auditLogs,
        ],
      };
    });
  }, []);

  const updateSimulatedCallProgress = useCallback(
    (
      campaignId: string,
      studentId: string,
      outcome: 'Initiated' | 'Completed' | 'Failed',
      simulatedResponse?: ResponseStatus,
      options?: { shouldRetry?: boolean; errorMessage?: string }
    ) => {
      setState((prev) => {
        const campaign = prev.campaigns.find((c) => c.id === campaignId);
        if (!campaign || campaign.status === 'Cancelled' || campaign.status === 'Paused') {
          return prev;
        }

        const timeNow = getTimeNowHHMM();
        const dateNow = getTodayISO();
        let addedResponse: CallResponseRecord | null = null;
        const shouldRetry = outcome === 'Failed' && Boolean(options?.shouldRetry);

        const nextLogs = prev.callLogs.map((log) => {
          if (log.campaignId === campaignId && log.studentId === studentId) {
            const est = estimateSpeechDurationSeconds(log.announcementText);
            const resp: ResponseStatus =
              outcome === 'Initiated'
                ? log.responseStatus
                : log.mode === 'one-way'
                  ? outcome === 'Failed'
                    ? 'Failed'
                    : 'Not Requested'
                  : simulatedResponse || (outcome === 'Failed' ? 'Call Not Answered' : 'No Response');

            if (shouldRetry) {
              const nextRetry = (log.retryCount || 0) + 1;
              return {
                ...log,
                status: 'Queued' as const,
                responseStatus: resp,
                retryCount: nextRetry,
                attemptNumber: (log.attemptNumber || 1) + 1,
                callTime: timeNow,
                errorMessage: options?.errorMessage,
                notes: `DEMO: Retry #${nextRetry} scheduled after ${resp}.`,
              };
            }

            if (outcome === 'Completed' || outcome === 'Failed') {
              addedResponse = {
                id: `RSP-${log.id}`,
                callId: log.id,
                campaignId,
                studentId: log.studentId,
                studentName: log.studentName,
                department: log.department,
                guardianContactMasked: log.guardianContactMasked,
                responseType:
                  resp === 'Acknowledged' || resp === 'Invalid Input' ? 'DTMF' : 'None',
                responseValue:
                  resp === 'Acknowledged' ? '1' : resp === 'Invalid Input' ? '9' : '—',
                status: resp,
                recordedAt: `${dateNow} ${timeNow}`,
                durationSeconds: outcome === 'Completed' ? est : 0,
                isSimulation: true,
              };
            }

            return {
              ...log,
              status: outcome,
              responseStatus: resp,
              callTime: timeNow,
              durationSeconds: outcome === 'Completed' ? est : 0,
              errorMessage: outcome === 'Failed' ? options?.errorMessage : undefined,
              notes:
                outcome === 'Initiated'
                  ? `DEMO: Simulating outbound voice stream (Attempt #${log.attemptNumber || 1}).`
                  : outcome === 'Completed'
                    ? `DEMO: Call answered & playback finished. Outcome: ${resp}.`
                    : `DEMO: Delivery failure (${resp}).`,
            };
          }
          return log;
        });

        const campaignLogs = nextLogs.filter((l) => l.campaignId === campaignId);
        const successCount = campaignLogs.filter((l) => l.status === 'Completed').length;
        const failedCount = campaignLogs.filter((l) => l.status === 'Failed').length;
        const processedCount = successCount + failedCount;
        const done = campaignLogs.length > 0 && processedCount >= campaignLogs.length;

        const nextCampaigns = prev.campaigns.map((c) => {
          if (c.id === campaignId) {
            return {
              ...c,
              processedCount,
              successCount,
              failedCount,
              status: done
                ? failedCount > 0
                  ? ('Partial Failure' as const)
                  : ('Completed' as const)
                : ('Running' as const),
              history: done
                ? [
                    {
                      timestamp: `${dateNow} ${timeNow}`,
                      message: `Simulation finished: ${successCount} answered/completed, ${failedCount} failed/unanswered.`,
                      actor: 'System (DEMO)',
                    },
                    ...c.history,
                  ]
                : c.history,
            };
          }
          return c;
        });

        const nextResponses =
          addedResponse && (addedResponse as CallResponseRecord).status !== 'Not Requested'
            ? [
                addedResponse as CallResponseRecord,
                ...prev.callResponses.filter(
                  (r) => r.id !== (addedResponse as CallResponseRecord).id
                ),
              ]
            : prev.callResponses;

        const nextAlerts = done
          ? [
              {
                id: `ALT-${Date.now()}`,
                title: 'Simulated campaign finished (DEMO)',
                detail: `${campaignId}: ${successCount} answered, ${failedCount} failed/unanswered.`,
                timestamp: timeNow,
                read: false,
                targetPage: 'responses' as const,
              },
              ...prev.alerts,
            ]
          : prev.alerts;

        return {
          ...prev,
          callLogs: nextLogs,
          callResponses: nextResponses,
          campaigns: nextCampaigns,
          alerts: nextAlerts,
        };
      });
    },
    []
  );

  const toggleCampaignPause = useCallback((campaignId: string) => {
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => {
        if (c.id !== campaignId) return c;
        if (c.status === 'Running') {
          return {
            ...c,
            status: 'Paused',
            history: [
              {
                timestamp: `${getTodayISO()} ${getTimeNowHHMM()}`,
                message: 'Campaign paused by administrator.',
                actor: 'Dr. Kavitha Subramanian',
              },
              ...c.history,
            ],
          };
        }
        if (c.status === 'Paused' || c.status === 'Approved') {
          return {
            ...c,
            status: 'Running',
            history: [
              {
                timestamp: `${getTodayISO()} ${getTimeNowHHMM()}`,
                message: 'Campaign resumed/started.',
                actor: 'Dr. Kavitha Subramanian',
              },
              ...c.history,
            ],
          };
        }
        return c;
      }),
    }));
  }, []);

  const cancelCampaign = useCallback((campaignId: string) => {
    setState((prev) => {
      const nextLogs = prev.callLogs.map((l) => {
        if (
          l.campaignId === campaignId &&
          (l.status === 'Queued' || l.status === 'Pending' || l.status === 'Initiated')
        ) {
          return {
            ...l,
            status: 'Cancelled' as const,
            notes: 'Cancelled by administrator before simulated dispatch completed.',
          };
        }
        return l;
      });
      const nextCampaigns = prev.campaigns.map((c) =>
        c.id === campaignId &&
        (c.status === 'Running' ||
          c.status === 'Paused' ||
          c.status === 'Pending Approval' ||
          c.status === 'Approved' ||
          c.status === 'Queued')
          ? {
              ...c,
              status: 'Cancelled' as const,
              history: [
                {
                  timestamp: `${getTodayISO()} ${getTimeNowHHMM()}`,
                  message: 'Campaign cancelled by administrator.',
                  actor: 'Dr. Kavitha Subramanian',
                },
                ...c.history,
              ],
            }
          : c
      );
      return { ...prev, callLogs: nextLogs, campaigns: nextCampaigns };
    });
  }, []);

  const getStudentNotificationStatusForDate = useCallback(
    (
      studentId: string,
      date: string
    ): { status: NotificationStatus; count: number; latestLog?: CallLogRecord } => {
      const matching = state.callLogs.filter(
        (l) => l.studentId === studentId && l.callDate === date
      );
      if (matching.length === 0) return { status: 'Not Notified', count: 0 };
      const latest = matching[0];
      if (latest.status === 'Completed')
        return { status: 'Sent', count: matching.length, latestLog: latest };
      if (latest.status === 'Failed')
        return { status: 'Failed', count: matching.length, latestLog: latest };
      if (latest.status === 'Initiated')
        return { status: 'Initiated', count: matching.length, latestLog: latest };
      return { status: 'Queued', count: matching.length, latestLog: latest };
    },
    [state.callLogs]
  );

  const updateSettings = useCallback((partial: Partial<CollegeSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => ({ ...a, read: true })),
    }));
  }, []);

  const markAlertRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, read: true } : a)),
    }));
  }, []);

  const resetAllDemoData = useCallback(() => {
    const fresh = resetPersistedState();
    setState(fresh);
  }, []);

  return {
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
  };
}
