import {
  AcademicYear,
  AppState,
  AttendanceRecord,
  AttendanceSession,
  AuditLogEntry,
  CallLogRecord,
  CallResponseRecord,
  CollegeSettings,
  DepartmentCode,
  ResponseStatus,
  SectionCode,
  Student,
  VoiceCampaign,
} from '../types';
import { DEFAULT_ANNOUNCEMENT_TEMPLATE, personalizeAnnouncement } from '../utils/announcement';
import { formatSessionKey, getOffsetDateISO, getTodayISO, maskPhoneNumber } from '../utils/formatters';

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Karthik', 'Divya', 'Rohan', 'Sneha', 'Vikram', 'Priya',
  'Siddharth', 'Meghana', 'Arjun', 'Kavya', 'Nikhil', 'Pooja', 'Harsha', 'Nandini',
  'Pranav', 'Swathi', 'Adithya', 'Keerthi', 'Varun', 'Shreya', 'Surya', 'Bhavana',
  'Sai', 'Lavanya', 'Abhishek', 'Roshni', 'Manoj', 'Deepika', 'Tarun', 'Aishwarya',
  'Kiran', 'Sindhu', 'Gautam', 'Harika', 'Rakesh', 'Tejaswini', 'Vishal', 'Mounika',
  'Chaitanya', 'Sahithi', 'Dinesh', 'Vennela', 'Naveen', 'Ramya', 'Sathvik', 'Lakshmi',
];

const LAST_NAMES = [
  'Reddy', 'Rao', 'Sharma', 'Naidu', 'Nair', 'Patel', 'Kumar', 'Verma',
  'Chowdary', 'Prasad', 'Iyer', 'Gupta', 'Murthy', 'Desai', 'Menon', 'Raju',
];

const GUARDIAN_TITLES = ['Mr.', 'Mrs.'];

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function generateDemoStudents(): Student[] {
  const departments: DepartmentCode[] = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'];
  const years: AcademicYear[] = ['1st', '2nd', '3rd', '4th'];
  const sections: SectionCode[] = ['A', 'B'];
  const students: Student[] = [];
  const rand = seededRandom(20261228);

  let seq = 1;
  departments.forEach((dept, dIdx) => {
    years.forEach((year, yIdx) => {
      const countPerYear = dIdx < 2 ? 4 : 3;
      for (let i = 0; i < countPerYear; i++) {
        const section: SectionCode = i % 2 === 0 ? sections[0] : sections[1];
        const fName = FIRST_NAMES[(seq * 7 + dIdx * 3) % FIRST_NAMES.length];
        const lName = LAST_NAMES[(seq * 5 + yIdx * 2) % LAST_NAMES.length];
        const title = GUARDIAN_TITLES[seq % 2];
        const guardianFirst =
          title === 'Mr.'
            ? FIRST_NAMES[(seq * 3 + 10) % FIRST_NAMES.length]
            : FIRST_NAMES[(seq * 3 + 11) % FIRST_NAMES.length];
        const intakeYear = 26 - yIdx;
        const rollSuffix = String(yIdx * 100 + i + 1 + dIdx * 10).padStart(3, '0');
        const fakeMiddle = String(1000 + Math.floor(rand() * 8999));
        const fakeLast = String(1000 + seq * 13).slice(-4);

        students.push({
          id: `RVIT${intakeYear}${dept}${String(seq).padStart(3, '0')}`,
          name: `${fName} ${lName}`,
          year,
          department: dept,
          section,
          rollNumber: `${intakeYear}${dept}-${rollSuffix}`,
          guardianName: `${title} ${guardianFirst} ${lName}`,
          guardianPhone: `+91 9000${fakeMiddle.slice(0, 2)}${fakeLast}`,
          guardianConsent: true,
          email: `${fName.toLowerCase()}.${lName.toLowerCase()}.${seq}@demo.rvit.edu.in`,
        });
        seq++;
      }
    });
  });

  return students;
}

export const INITIAL_SETTINGS: CollegeSettings = {
  collegeName: 'RVIT College',
  collegeCode: 'RVIT-AP-042',
  address: 'Chebrolu, Guntur District, Andhra Pradesh 522212 (Demo Profile)',
  contactEmail: 'attendance-office@demo.rvit.edu.in',
  academicYear: '2026–2027',
  activeSemester: 'Semester I (Odd)',
  departments: [
    { code: 'CSE', name: 'Computer Science and Engineering', active: true },
    { code: 'ECE', name: 'Electronics and Communication Engineering', active: true },
    { code: 'EEE', name: 'Electrical and Electronics Engineering', active: true },
    { code: 'MECH', name: 'Mechanical Engineering', active: true },
    { code: 'CIVIL', name: 'Civil Engineering', active: true },
    { code: 'IT', name: 'Information Technology', active: true },
  ],
  attendanceThresholdPercent: 75,
  lockAfterFinalization: false,
  autoFlagDuplicateHours: 12,
  allowSecondNotification: false,
  defaultLanguage: 'English (India)',
  defaultVoice: 'Priya — Institutional Female (Neutral)',
  defaultCallMode: 'acknowledgement',
  defaultConcurrency: 4,
  callWindowStart: '09:30',
  callWindowEnd: '17:00',
  autoCallingEnabled: false,
  requireGuardianConsent: true,
  maxCallsPerCampaign: 100,
  maxRetryAttempts: 2,
  retryDelaySeconds: 60,
  announcementTemplate: DEFAULT_ANNOUNCEMENT_TEMPLATE,
  statusMapping: {
    presentValues: ['PRESENT', 'P', 'PRES'],
    absentValues: ['ABSENT', 'A', 'ABS'],
  },
  apiBaseUrl: 'http://localhost:8000/api/v1',
  apiMode: 'demo-local',
  ttsProvider: 'browser-preview',
  telephonyProvider: 'none-demo',
  staffUsers: [
    {
      id: 'USR-01',
      name: 'Dr. Kavitha Subramanian',
      email: 'dean.academics@demo.rvit.edu.in',
      role: 'Administrator',
      department: 'Central Administration',
      active: true,
    },
    {
      id: 'USR-02',
      name: 'Prof. Raghavendra Rao',
      email: 'coord.cse@demo.rvit.edu.in',
      role: 'Attendance Coordinator',
      department: 'CSE',
      active: true,
    },
    {
      id: 'USR-03',
      name: 'Dr. Sujatha Reddy',
      email: 'hod.ece@demo.rvit.edu.in',
      role: 'Department HOD',
      department: 'ECE',
      active: true,
    },
    {
      id: 'USR-04',
      name: 'Mr. Srinivas Murthy',
      email: 'office.records@demo.rvit.edu.in',
      role: 'Viewer',
      department: 'Academic Section',
      active: true,
    },
  ],
};

export function createInitialAppState(): AppState {
  const students = generateDemoStudents();
  const today = getTodayISO();
  const yesterday = getOffsetDateISO(-1);
  const twoDaysAgo = getOffsetDateISO(-2);

  const attendanceRecords: Record<string, AttendanceRecord> = {};
  const attendanceSessions: Record<string, AttendanceSession> = {};
  const rand = seededRandom(88421);

  const days = [twoDaysAgo, yesterday, today];
  const groups = new Map<string, Student[]>();
  students.forEach((s) => {
    const gk = `${s.year}|${s.department}|${s.section}`;
    const arr = groups.get(gk) || [];
    arr.push(s);
    groups.set(gk, arr);
  });

  days.forEach((date, dayIdx) => {
    groups.forEach((groupStudents, gk) => {
      const [year, department, section] = gk.split('|') as [
        AcademicYear,
        DepartmentCode,
        SectionCode,
      ];
      let presentCount = 0;
      let absentCount = 0;

      groupStudents.forEach((st, idx) => {
        const r = rand();
        const isAbsent =
          r < (date === today ? 0.14 : 0.11) ||
          (date === today && idx === 1 && department === 'CSE' && year === '3rd');
        const status = isAbsent ? 'Absent' : 'Present';
        if (isAbsent) absentCount++;
        else presentCount++;

        const recKey = `${date}_${st.id}`;
        attendanceRecords[recKey] = {
          id: recKey,
          date,
          studentId: st.id,
          status,
          updatedAt: `${date}T09:${String(15 + (idx % 30)).padStart(2, '0')}:00.000Z`,
        };
      });

      const isDraftToday = date === today && department === 'IT' && year === '4th';
      const sKey = formatSessionKey(date, year, department, section);
      attendanceSessions[sKey] = {
        key: sKey,
        date,
        year,
        department,
        section,
        finalized: !isDraftToday,
        finalizedAt: !isDraftToday ? `${date}T09:42:00.000Z` : undefined,
        finalizedBy: !isDraftToday
          ? dayIdx === 2
            ? 'Prof. Raghavendra Rao'
            : 'Dr. Kavitha Subramanian'
          : undefined,
        totalCount: groupStudents.length,
        presentCount,
        absentCount,
      };
    });
  });

  const todayAbsentees = students.filter((st) => {
    const rec = attendanceRecords[`${today}_${st.id}`];
    const sess = attendanceSessions[formatSessionKey(today, st.year, st.department, st.section)];
    return rec?.status === 'Absent' && sess?.finalized;
  });

  const yesterdayAbsentees = students.filter((st) => {
    const rec = attendanceRecords[`${yesterday}_${st.id}`];
    const sess = attendanceSessions[formatSessionKey(yesterday, st.year, st.department, st.section)];
    return rec?.status === 'Absent' && sess?.finalized;
  });

  const callLogs: CallLogRecord[] = [];
  const callResponses: CallResponseRecord[] = [];
  const campaigns: VoiceCampaign[] = [];

  // Campaign 1: Yesterday completed (Mode B: acknowledgement)
  const yCampaignId = `CMP-${yesterday.replace(/-/g, '')}-001`;
  let ySuccess = 0;
  let yFail = 0;
  yesterdayAbsentees.forEach((st, idx) => {
    const isFailed = idx % 6 === 4;
    if (isFailed) yFail++;
    else ySuccess++;

    const callId = `CALL-Y-${String(idx + 1).padStart(3, '0')}`;
    const callTime = `10:${String(12 + ((idx * 3) % 42)).padStart(2, '0')}`;
    const duration = isFailed ? 0 : 30 + (idx % 10);

    let responseStatus: ResponseStatus = 'Acknowledged';
    let responseType: CallResponseRecord['responseType'] = 'DTMF';
    let responseValue = '1';

    if (isFailed) {
      responseStatus = idx % 2 === 0 ? 'Call Not Answered' : 'Busy';
      responseType = 'None';
      responseValue = '—';
    } else if (idx % 5 === 3) {
      responseStatus = 'No Response';
      responseType = 'None';
      responseValue = 'timeout';
    } else if (idx % 9 === 7) {
      responseStatus = 'Invalid Input';
      responseType = 'DTMF';
      responseValue = '9';
    }

    callLogs.push({
      id: callId,
      campaignId: yCampaignId,
      studentId: st.id,
      studentName: st.name,
      year: st.year,
      department: st.department,
      section: st.section,
      guardianName: st.guardianName,
      guardianContactMasked: maskPhoneNumber(st.guardianPhone),
      callDate: yesterday,
      callTime,
      durationSeconds: duration,
      status: isFailed ? 'Failed' : 'Completed',
      responseStatus,
      mode: 'acknowledgement',
      voiceProfile: INITIAL_SETTINGS.defaultVoice,
      language: INITIAL_SETTINGS.defaultLanguage,
      announcementText: personalizeAnnouncement(
        DEFAULT_ANNOUNCEMENT_TEMPLATE,
        st,
        yesterday,
        'acknowledgement'
      ),
      providerCallId: `SIM-PROV-${yesterday.replace(/-/g, '')}-${idx + 1}`,
      notes: isFailed
        ? 'Simulated delivery failure: recipient unreachable (demo record).'
        : 'Simulated call completed (demo record).',
      isSimulation: true,
    });

    callResponses.push({
      id: `RSP-Y-${String(idx + 1).padStart(3, '0')}`,
      callId,
      campaignId: yCampaignId,
      studentId: st.id,
      studentName: st.name,
      department: st.department,
      guardianContactMasked: maskPhoneNumber(st.guardianPhone),
      responseType,
      responseValue,
      status: responseStatus,
      recordedAt: `${yesterday} ${callTime}`,
      durationSeconds: duration,
      isSimulation: true,
    });
  });

  campaigns.push({
    id: yCampaignId,
    name: `Morning Absentee Batch — ${yesterday}`,
    createdAt: `${yesterday}T10:10:00.000Z`,
    attendanceDate: yesterday,
    templateSnapshot: DEFAULT_ANNOUNCEMENT_TEMPLATE,
    voiceProfile: INITIAL_SETTINGS.defaultVoice,
    language: INITIAL_SETTINGS.defaultLanguage,
    mode: 'acknowledgement',
    concurrency: 4,
    studentIds: yesterdayAbsentees.map((s) => s.id),
    approvedCount: yesterdayAbsentees.length,
    status: yFail > 0 ? 'Partial Failure' : 'Completed',
    processedCount: yesterdayAbsentees.length,
    successCount: ySuccess,
    failedCount: yFail,
    history: [
      { timestamp: `${yesterday} 10:02`, message: 'Campaign created from finalized absent list.', actor: 'Prof. Raghavendra Rao' },
      { timestamp: `${yesterday} 10:08`, message: `Approved ${yesterdayAbsentees.length} recipient(s).`, actor: 'Dr. Kavitha Subramanian' },
      { timestamp: `${yesterday} 10:55`, message: `Simulated dispatch finished (${ySuccess} completed, ${yFail} failed).`, actor: 'System (Demo)' },
    ],
    isSimulation: true,
  });

  // Campaign 2: Today partial (leave a few absent students unnotified so user can try Call List -> Voice Agent)
  const notifiedTodaySubset = todayAbsentees.slice(
    0,
    Math.max(2, Math.floor(todayAbsentees.length * 0.6))
  );
  const tCampaignId = `CMP-${today.replace(/-/g, '')}-001`;
  let tSuccess = 0;
  let tFail = 0;
  notifiedTodaySubset.forEach((st, idx) => {
    const isFailed = idx === 2;
    const isQueued = idx === notifiedTodaySubset.length - 1 && notifiedTodaySubset.length > 4;
    if (isFailed) tFail++;
    else if (!isQueued) tSuccess++;

    const callId = `CALL-T-${String(idx + 1).padStart(3, '0')}`;
    const callTime = `10:${String(24 + ((idx * 2) % 30)).padStart(2, '0')}`;
    const duration = isFailed || isQueued ? 0 : 32 + (idx % 7);

    const responseStatus: ResponseStatus = isFailed
      ? 'Failed'
      : isQueued
        ? 'No Response'
        : idx % 4 === 1
          ? 'No Response'
          : 'Acknowledged';

    callLogs.push({
      id: callId,
      campaignId: tCampaignId,
      studentId: st.id,
      studentName: st.name,
      year: st.year,
      department: st.department,
      section: st.section,
      guardianName: st.guardianName,
      guardianContactMasked: maskPhoneNumber(st.guardianPhone),
      callDate: today,
      callTime,
      durationSeconds: duration,
      status: isFailed ? 'Failed' : isQueued ? 'Queued' : 'Completed',
      responseStatus: isQueued ? 'Not Requested' : responseStatus,
      mode: 'acknowledgement',
      voiceProfile: INITIAL_SETTINGS.defaultVoice,
      language: INITIAL_SETTINGS.defaultLanguage,
      announcementText: personalizeAnnouncement(
        DEFAULT_ANNOUNCEMENT_TEMPLATE,
        st,
        today,
        'acknowledgement'
      ),
      providerCallId: `SIM-PROV-${today.replace(/-/g, '')}-${idx + 1}`,
      notes: isFailed
        ? 'Simulated delivery failure: busy line (demo record).'
        : isQueued
          ? 'Awaiting simulated dispatch slot.'
          : 'Simulated announcement playback completed (demo record).',
      isSimulation: true,
    });

    if (!isQueued) {
      callResponses.unshift({
        id: `RSP-T-${String(idx + 1).padStart(3, '0')}`,
        callId,
        campaignId: tCampaignId,
        studentId: st.id,
        studentName: st.name,
        department: st.department,
        guardianContactMasked: maskPhoneNumber(st.guardianPhone),
        responseType: isFailed || responseStatus === 'No Response' ? 'None' : 'DTMF',
        responseValue: isFailed || responseStatus === 'No Response' ? '—' : '1',
        status: responseStatus,
        recordedAt: `${today} ${callTime}`,
        durationSeconds: duration,
        isSimulation: true,
      });
    }
  });

  if (notifiedTodaySubset.length > 0) {
    campaigns.unshift({
      id: tCampaignId,
      name: `Morning Absentee Batch — ${today}`,
      createdAt: `${today}T10:20:00.000Z`,
      attendanceDate: today,
      templateSnapshot: DEFAULT_ANNOUNCEMENT_TEMPLATE,
      voiceProfile: INITIAL_SETTINGS.defaultVoice,
      language: INITIAL_SETTINGS.defaultLanguage,
      mode: 'acknowledgement',
      concurrency: 4,
      studentIds: notifiedTodaySubset.map((s) => s.id),
      approvedCount: notifiedTodaySubset.length,
      status: tFail > 0 ? 'Partial Failure' : 'Completed',
      processedCount: tSuccess + tFail,
      successCount: tSuccess,
      failedCount: tFail,
      history: [
        { timestamp: `${today} 10:18`, message: 'Campaign created from approved call list.', actor: 'Prof. Raghavendra Rao' },
        { timestamp: `${today} 10:20`, message: `Approved ${notifiedTodaySubset.length} recipient(s) for simulation.`, actor: 'Dr. Kavitha Subramanian' },
      ],
      isSimulation: true,
    });
  }

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'AUD-001',
      timestamp: `${today} 09:35`,
      actor: 'Prof. Raghavendra Rao',
      action: 'EXCEL_IMPORTED',
      detail: 'Imported RVIT_Attendance_CSE_ECE_Today.csv (finalized).',
    },
    {
      id: 'AUD-002',
      timestamp: `${today} 10:20`,
      actor: 'Dr. Kavitha Subramanian',
      action: 'CAMPAIGN_APPROVED',
      detail: `Approved simulated campaign ${tCampaignId}.`,
    },
    {
      id: 'AUD-003',
      timestamp: `${yesterday} 10:08`,
      actor: 'Dr. Kavitha Subramanian',
      action: 'CAMPAIGN_COMPLETED',
      detail: `Completed simulated campaign ${yCampaignId}.`,
    },
  ];

  const todayCseEce = students.filter((s) => s.department === 'CSE' || s.department === 'ECE');

  return {
    students,
    attendanceRecords,
    attendanceSessions,
    uploadedSheets: [
      {
        id: 'UPL-001',
        fileName: 'RVIT_Attendance_CSE_ECE_Today.xlsx',
        sheetName: 'Morning_Session',
        uploadedAt: `${today}T09:35:00.000Z`,
        attendanceDate: today,
        totalRows: todayCseEce.length,
        validCount: todayCseEce.length,
        invalidCount: 0,
        duplicateCount: 0,
        missingInfoCount: 0,
        presentCount: todayCseEce.filter(
          (s) => attendanceRecords[`${today}_${s.id}`]?.status !== 'Absent'
        ).length,
        absentCount: todayCseEce.filter(
          (s) => attendanceRecords[`${today}_${s.id}`]?.status === 'Absent'
        ).length,
        departments: ['CSE', 'ECE'],
        finalized: true,
      },
      {
        id: 'UPL-002',
        fileName: 'RVIT_Attendance_All_Depts_Yesterday.xlsx',
        sheetName: 'All_Branches',
        uploadedAt: `${yesterday}T09:40:00.000Z`,
        attendanceDate: yesterday,
        totalRows: students.length + 2,
        validCount: students.length,
        invalidCount: 1,
        duplicateCount: 1,
        missingInfoCount: 1,
        presentCount: students.filter(
          (s) => attendanceRecords[`${yesterday}_${s.id}`]?.status !== 'Absent'
        ).length,
        absentCount: students.filter(
          (s) => attendanceRecords[`${yesterday}_${s.id}`]?.status === 'Absent'
        ).length,
        departments: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
        finalized: true,
      },
      {
        id: 'UPL-003',
        fileName: 'RVIT_Attendance_Core_Depts.csv',
        sheetName: 'CSV_Import',
        uploadedAt: `${twoDaysAgo}T09:38:00.000Z`,
        attendanceDate: twoDaysAgo,
        totalRows: students.length,
        validCount: students.length,
        invalidCount: 0,
        duplicateCount: 0,
        missingInfoCount: 0,
        presentCount: students.filter(
          (s) => attendanceRecords[`${twoDaysAgo}_${s.id}`]?.status !== 'Absent'
        ).length,
        absentCount: students.filter(
          (s) => attendanceRecords[`${twoDaysAgo}_${s.id}`]?.status === 'Absent'
        ).length,
        departments: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
        finalized: true,
      },
    ],
    campaigns,
    callLogs,
    callResponses,
    auditLogs,
    alerts: [
      {
        id: 'ALT-1',
        title: 'Morning attendance finalized',
        detail: `${todayAbsentees.length} absent students identified across finalized sections today.`,
        timestamp: '09:42 AM',
        read: false,
        targetPage: 'absent',
      },
      {
        id: 'ALT-2',
        title: 'Guardian acknowledgements logged',
        detail: `${callResponses.filter((r) => r.status === 'Acknowledged').length} simulated acknowledgement(s) recorded.`,
        timestamp: '10:35 AM',
        read: false,
        targetPage: 'responses',
      },
      {
        id: 'ALT-3',
        title: 'Pending draft attendance',
        detail: 'IT · 4th Year sections have attendance saved in draft and await finalization.',
        timestamp: '10:48 AM',
        read: true,
        targetPage: 'attendance',
      },
    ],
    settings: INITIAL_SETTINGS,
  };
}

export const WEEKLY_ATTENDANCE_DEMO = [
  { day: 'Mon', present: 72, absent: 8, rate: 90.0 },
  { day: 'Tue', present: 70, absent: 10, rate: 87.5 },
  { day: 'Wed', present: 74, absent: 6, rate: 92.5 },
  { day: 'Thu', present: 69, absent: 11, rate: 86.3 },
  { day: 'Fri', present: 71, absent: 9, rate: 88.8 },
  { day: 'Sat', present: 66, absent: 14, rate: 82.5 },
];

export const MONTHLY_TREND_DEMO = [
  { month: 'Jul', attendance: 91.2, notified: 94.0 },
  { month: 'Aug', attendance: 89.6, notified: 95.2 },
  { month: 'Sep', attendance: 88.4, notified: 92.8 },
  { month: 'Oct', attendance: 90.1, notified: 96.1 },
  { month: 'Nov', attendance: 87.9, notified: 94.5 },
  { month: 'Dec', attendance: 89.0, notified: 95.8 },
];

export const IMPORT_SAMPLE_STUDENTS_CSV: Omit<Student, 'email'>[] = [
  {
    id: 'RVIT26CSE901',
    name: 'Aarav Deshmukh',
    year: '1st',
    department: 'CSE',
    section: 'A',
    rollNumber: '26CSE-901',
    guardianName: 'Mr. Rajesh Deshmukh',
    guardianPhone: '+91 9000110901',
  },
  {
    id: 'RVIT25ECE902',
    name: 'Meghana Kulkarni',
    year: '2nd',
    department: 'ECE',
    section: 'B',
    rollNumber: '25ECE-902',
    guardianName: 'Mrs. Radha Kulkarni',
    guardianPhone: '+91 9000110902',
  },
  {
    id: 'RVIT24IT903',
    name: 'Rohan Varma',
    year: '3rd',
    department: 'IT',
    section: 'A',
    rollNumber: '24IT-903',
    guardianName: 'Mr. Suresh Varma',
    guardianPhone: '+91 9000110903',
  },
];
