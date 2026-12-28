import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AcademicYear,
  AppState,
  AttendanceStatus,
  CallMode,
  DepartmentCode,
  PageKey,
  SectionCode,
} from '../types';
import { downloadCsv } from '../utils/csv';
import { isWithinCallingWindow } from '../utils/callingRules';
import { formatDisplayDate, getTodayISO, maskPhoneNumber } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

interface UploadExcelProps {
  state: AppState;
  onImportSheet: (params: {
    fileName: string;
    sheetName: string;
    attendanceDate: string;
    totalRows: number;
    validCount: number;
    invalidCount: number;
    duplicateCount: number;
    missingInfoCount: number;
    entries: {
      studentId: string;
      status: AttendanceStatus;
      attendanceDate?: string;
      studentFallback?: {
        id: string;
        name: string;
        year: AcademicYear;
        department: DepartmentCode;
        section: SectionCode;
        guardianName: string;
        guardianPhone: string;
      };
    }[];
    finalizeImmediately: boolean;
    sessionCode?: string;
    autoStartCampaign?: boolean;
    campaignMode?: CallMode;
    bypassWindowForDemo?: boolean;
  }) => {
    absentCount: number;
    eligibleCount: number;
    excludedCount: number;
    campaignId?: string;
    duplicateSkipped: number;
    invalidPhoneSkipped: number;
  };
  onNavigate: (page: PageKey) => void;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

type FieldKey =
  | 'studentId'
  | 'studentName'
  | 'year'
  | 'department'
  | 'section'
  | 'attendanceDate'
  | 'status'
  | 'guardianName'
  | 'guardianPhone';

const FIELD_META: { key: FieldKey; label: string; required: boolean; hints: string[] }[] = [
  { key: 'studentId', label: 'Student ID', required: true, hints: ['student id', 'student_id', 'id', 'roll'] },
  { key: 'studentName', label: 'Student Name', required: true, hints: ['student name', 'name', 'student_name'] },
  { key: 'year', label: 'Year', required: false, hints: ['year', 'academic year', 'yr'] },
  { key: 'department', label: 'Department', required: false, hints: ['department', 'dept', 'branch'] },
  { key: 'section', label: 'Section', required: false, hints: ['section', 'sec'] },
  { key: 'attendanceDate', label: 'Attendance Date', required: false, hints: ['attendance date', 'date'] },
  { key: 'status', label: 'Attendance Status', required: true, hints: ['attendance status', 'status', 'attendance'] },
  { key: 'guardianName', label: 'Guardian Name', required: false, hints: ['guardian name', 'parent name', 'guardian'] },
  { key: 'guardianPhone', label: 'Guardian Phone', required: false, hints: ['guardian phone', 'phone', 'mobile', 'contact'] },
];

interface ValidatedRow {
  rowIndex: number;
  studentId: string;
  studentName: string;
  year: string;
  department: string;
  section: string;
  attendanceDate: string;
  rawStatus: string;
  resolvedStatus: AttendanceStatus | null;
  guardianName: string;
  guardianPhone: string;
  issues: string[];
  isDuplicate: boolean;
  hasMissingInfo: boolean;
  isValid: boolean;
}

function autoDetectMapping(headers: string[]): Record<FieldKey, string> {
  const result = {} as Record<FieldKey, string>;
  FIELD_META.forEach((f) => {
    const found = headers.find((h) => {
      const low = h.trim().toLowerCase();
      return f.hints.some((hint) => low === hint || low.includes(hint));
    });
    result[f.key] = found || '';
  });
  return result;
}

function normalizeYear(raw: string): AcademicYear {
  if (raw.startsWith('2')) return '2nd';
  if (raw.startsWith('3')) return '3rd';
  if (raw.startsWith('4')) return '4th';
  return '1st';
}

function normalizeDept(raw: string): DepartmentCode {
  const up = raw.toUpperCase().trim();
  const valid: DepartmentCode[] = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'];
  return valid.find((d) => up.includes(d)) || 'CSE';
}

function normalizeSection(raw: string): SectionCode {
  const up = raw.toUpperCase().trim();
  if (up.includes('B')) return 'B';
  if (up.includes('C')) return 'C';
  return 'A';
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function UploadExcel({
  state,
  onImportSheet,
  onNavigate,
  onToast,
}: UploadExcelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fallbackDate, setFallbackDate] = useState(getTodayISO());
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'parsed' | 'processing' | 'processed'>('idle');
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<Record<FieldKey, string>>({} as Record<FieldKey, string>);
  const [finalizeOnImport, setFinalizeOnImport] = useState(true);
  const [sessionCode, setSessionCode] = useState<'MORNING' | 'AFTERNOON'>('MORNING');
  const [autoStartCampaign, setAutoStartCampaign] = useState(state.settings.autoCallingEnabled);
  const [campaignMode, setCampaignMode] = useState<CallMode>(state.settings.defaultCallMode);
  const [bypassWindowForDemo, setBypassWindowForDemo] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processingPct, setProcessingPct] = useState<number | null>(null);

  const callingWindow = useMemo(
    () => isWithinCallingWindow(state.settings.callWindowStart, state.settings.callWindowEnd),
    [state.settings.callWindowStart, state.settings.callWindowEnd]
  );

  const presentTokens = useMemo(
    () => new Set(state.settings.statusMapping.presentValues.map((v) => v.trim().toUpperCase())),
    [state.settings.statusMapping.presentValues]
  );
  const absentTokens = useMemo(
    () => new Set(state.settings.statusMapping.absentValues.map((v) => v.trim().toUpperCase())),
    [state.settings.statusMapping.absentValues]
  );

  const studentById = useMemo(() => {
    const map = new Map<string, (typeof state.students)[number]>();
    state.students.forEach((s) => map.set(s.id.toUpperCase(), s));
    return map;
  }, [state.students]);

  const loadSheetRows = (wb: XLSX.WorkBook, sName: string) => {
    const ws = wb.Sheets[sName];
    if (!ws) return;
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
    if (rows.length === 0) {
      setRawHeaders([]);
      setRawRows([]);
      onToast('warning', 'Empty sheet selected', `No data rows found in "${sName}".`);
      return;
    }
    const headers = Object.keys(rows[0]);
    setRawHeaders(headers);
    setRawRows(rows);
    setMapping(autoDetectMapping(headers));
  };

  const handleFile = (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.xlsx') && !ext.endsWith('.xls') && !ext.endsWith('.csv')) {
      onToast('error', 'Unsupported file format', 'Upload an .xlsx, .xls, or .csv attendance file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result;
        const wb = XLSX.read(buffer, { type: 'array' });
        const firstSheet = wb.SheetNames[0];
        if (!firstSheet) {
          onToast('error', 'Empty workbook', 'No worksheets found in this file.');
          return;
        }
        setWorkbook(wb);
        setSheetNames(wb.SheetNames);
        setSelectedSheet(firstSheet);
        setFileName(file.name);
        setFileSizeLabel(formatBytes(file.size));
        setUploadStatus('parsed');
        loadSheetRows(wb, firstSheet);
        onToast(
          'success',
          'File parsed',
          `Loaded "${file.name}" (${formatBytes(file.size)}, ${wb.SheetNames.length} sheet(s)). Review mapping before processing.`
        );
      } catch {
        onToast('error', 'Failed to parse file', 'Ensure the file is a valid Excel or CSV spreadsheet.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleLoadSample = () => {
    const sampleData: Record<string, string>[] = [
      ...state.students.slice(0, 14).map((st, idx) => ({
        'Student ID': st.id,
        'Student Name': st.name,
        Year: st.year,
        Department: st.department,
        Section: st.section,
        'Attendance Date': fallbackDate,
        'Attendance Status': idx % 4 === 1 ? 'A' : idx % 3 === 0 ? 'Present' : 'P',
        'Guardian Name': st.guardianName,
        'Guardian Phone Number': st.guardianPhone,
      })),
      // Duplicate row for validation showcase
      {
        'Student ID': state.students[1].id,
        'Student Name': state.students[1].name,
        Year: state.students[1].year,
        Department: state.students[1].department,
        Section: state.students[1].section,
        'Attendance Date': fallbackDate,
        'Attendance Status': 'ABS',
        'Guardian Name': state.students[1].guardianName,
        'Guardian Phone Number': state.students[1].guardianPhone,
      },
      // Invalid status row (unknown status must NEVER default to Absent)
      {
        'Student ID': state.students[15].id,
        'Student Name': state.students[15].name,
        Year: state.students[15].year,
        Department: state.students[15].department,
        Section: state.students[15].section,
        'Attendance Date': fallbackDate,
        'Attendance Status': 'LATE?',
        'Guardian Name': state.students[15].guardianName,
        'Guardian Phone Number': state.students[15].guardianPhone,
      },
      // Missing ID row
      {
        'Student ID': '',
        'Student Name': 'Missing ID Sample',
        Year: '2nd',
        Department: 'CSE',
        Section: 'A',
        'Attendance Date': fallbackDate,
        'Attendance Status': 'Absent',
        'Guardian Name': 'Mr. Demo Parent',
        'Guardian Phone Number': '+91 9000123456',
      },
    ];

    setWorkbook(null);
    setSheetNames(['Sample_Morning']);
    setSelectedSheet('Sample_Morning');
    setFileName(`RVIT_Attendance_Sample_${fallbackDate}.xlsx`);
    setFileSizeLabel('14.2 KB (Sample)');
    setUploadStatus('parsed');
    const headers = Object.keys(sampleData[0]);
    setRawHeaders(headers);
    setRawRows(sampleData);
    setMapping(autoDetectMapping(headers));
    onToast(
      'info',
      'Sample workbook loaded',
      'Includes Present/Absent/P/A/ABS codes plus 1 duplicate, 1 unknown status, and 1 missing ID row for validation testing.'
    );
  };

  const handleDownloadTemplate = () => {
    const templateRows = state.students.slice(0, 12).map((s, idx) => ({
      'Student ID': s.id,
      'Student Name': s.name,
      Year: s.year,
      Department: s.department,
      Section: s.section,
      'Attendance Date': fallbackDate,
      'Attendance Status': idx % 4 === 2 ? 'Absent' : 'Present',
      'Guardian Name': s.guardianName,
      'Guardian Phone Number': s.guardianPhone,
    }));
    const ws = XLSX.utils.json_to_sheet(templateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.writeFile(wb, `RVIT_Attendance_Template_${fallbackDate}.xlsx`);
    onToast('success', 'Excel template downloaded', 'Fill Present/Absent (or P/A/PRES/ABS) and upload here.');
  };

  const validatedRows: ValidatedRow[] = useMemo(() => {
    const seenKeys = new Set<string>();
    return rawRows.map((raw, idx) => {
      const getVal = (key: FieldKey) => {
        const col = mapping[key];
        if (!col) return '';
        return String(raw[col] ?? '').trim();
      };

      const studentId = getVal('studentId').toUpperCase();
      const matchedStudent = studentId ? studentById.get(studentId) : undefined;
      const studentName = getVal('studentName') || matchedStudent?.name || '';
      const year = getVal('year') || matchedStudent?.year || '';
      const department = getVal('department') || matchedStudent?.department || '';
      const section = getVal('section') || matchedStudent?.section || '';
      const rawDate = getVal('attendanceDate') || fallbackDate;
      const attendanceDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : fallbackDate;
      const rawStatus = getVal('status');
      const statusUpper = rawStatus.toUpperCase();
      const guardianName = getVal('guardianName') || matchedStudent?.guardianName || '';
      const guardianPhone = getVal('guardianPhone') || matchedStudent?.guardianPhone || '';

      const issues: string[] = [];
      let hasMissingInfo = false;
      if (!studentId) {
        issues.push('Missing Student ID');
        hasMissingInfo = true;
      }
      if (!studentName) {
        issues.push('Missing Student Name');
        hasMissingInfo = true;
      }
      if (!guardianPhone) {
        hasMissingInfo = true;
        issues.push('Missing Guardian Phone');
      } else if (guardianPhone.replace(/\D/g, '').length < 10) {
        issues.push('Invalid Guardian Phone');
      }

      // Strict mapping: never assume unknown/blank means absent
      let resolvedStatus: AttendanceStatus | null = null;
      if (presentTokens.has(statusUpper)) resolvedStatus = 'Present';
      else if (absentTokens.has(statusUpper)) resolvedStatus = 'Absent';
      else {
        issues.push(
          rawStatus ? `Unrecognized status "${rawStatus}"` : 'Blank attendance status'
        );
      }

      const dupKey = `${attendanceDate}|${studentId}`;
      const isDuplicate = Boolean(studentId && seenKeys.has(dupKey));
      if (studentId) seenKeys.add(dupKey);
      if (isDuplicate) issues.push('Duplicate student record for date');

      const isValid =
        Boolean(studentId) &&
        Boolean(studentName) &&
        resolvedStatus !== null &&
        !isDuplicate &&
        issues.length === 0;

      return {
        rowIndex: idx + 2,
        studentId,
        studentName,
        year,
        department,
        section,
        attendanceDate,
        rawStatus,
        resolvedStatus,
        guardianName,
        guardianPhone,
        issues,
        isDuplicate,
        hasMissingInfo,
        isValid,
      };
    });
  }, [rawRows, mapping, studentById, fallbackDate, presentTokens, absentTokens]);

  const stats = useMemo(() => {
    const total = validatedRows.length;
    const valid = validatedRows.filter((r) => r.isValid).length;
    const duplicate = validatedRows.filter((r) => r.isDuplicate).length;
    const missing = validatedRows.filter((r) => r.hasMissingInfo).length;
    const invalid = validatedRows.filter((r) => !r.isValid && !r.isDuplicate).length;
    const absent = validatedRows.filter((r) => r.isValid && r.resolvedStatus === 'Absent').length;
    const present = validatedRows.filter((r) => r.isValid && r.resolvedStatus === 'Present').length;
    return { total, valid, invalid, duplicate, missing, absent, present };
  }, [validatedRows]);

  const handleDownloadErrorReport = () => {
    const problemRows = validatedRows.filter((r) => !r.isValid);
    if (problemRows.length === 0) return;
    downloadCsv(
      `rvit-upload-error-report-${fallbackDate}.csv`,
      ['Row #', 'Student ID', 'Student Name', 'Raw Status', 'Guardian Phone', 'Issues'],
      problemRows.map((r) => [
        r.rowIndex,
        r.studentId || '(blank)',
        r.studentName || '(blank)',
        r.rawStatus || '(blank)',
        maskPhoneNumber(r.guardianPhone),
        r.issues.join(' | '),
      ])
    );
    onToast('success', 'Error report downloaded', `Exported ${problemRows.length} flagged row(s).`);
  };

  const handleConfirmProcess = () => {
    const validRows = validatedRows.filter((r) => r.isValid && r.resolvedStatus !== null);
    if (validRows.length === 0) return;

    setProcessingPct(15);
    setUploadStatus('processing');
    window.setTimeout(() => setProcessingPct(55), 180);
    window.setTimeout(() => setProcessingPct(90), 380);
    window.setTimeout(() => {
      const result = onImportSheet({
        fileName,
        sheetName: selectedSheet || 'Sheet1',
        attendanceDate: fallbackDate,
        sessionCode,
        totalRows: stats.total,
        validCount: stats.valid,
        invalidCount: stats.invalid,
        duplicateCount: stats.duplicate,
        missingInfoCount: stats.missing,
        entries: validRows.map((r) => ({
          studentId: r.studentId,
          status: r.resolvedStatus!,
          attendanceDate: r.attendanceDate,
          studentFallback: {
            id: r.studentId,
            name: r.studentName,
            year: normalizeYear(r.year),
            department: normalizeDept(r.department),
            section: normalizeSection(r.section),
            guardianName: r.guardianName || 'Guardian',
            guardianPhone: r.guardianPhone,
            guardianConsent: true,
          },
        })),
        finalizeImmediately: finalizeOnImport,
        autoStartCampaign: finalizeOnImport && autoStartCampaign && (callingWindow.allowed || bypassWindowForDemo),
        campaignMode,
        bypassWindowForDemo: !callingWindow.allowed && bypassWindowForDemo,
      });

      setProcessingPct(null);
      setRawRows([]);
      setRawHeaders([]);
      setUploadStatus('processed');
      if (result.campaignId) {
        onToast(
          'success',
          'Automated campaign started (DEMO)',
          `${result.campaignId}: ${result.eligibleCount} guardian(s) queued automatically (${result.excludedCount} skipped).`
        );
        onNavigate('dashboard');
      } else {
        onToast(
          'success',
          'Attendance file processed',
          `${stats.valid} valid record(s) processed · ${stats.absent} absent detected.`
        );
      }
    }, 550);
  };

  const clearUpload = () => {
    setWorkbook(null);
    setSheetNames([]);
    setSelectedSheet('');
    setFileName('');
    setFileSizeLabel('');
    setUploadStatus('idle');
    setRawHeaders([]);
    setRawRows([]);
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-slate-600">Default Attendance Date</label>
          <input
            type="date"
            value={fallbackDate}
            onChange={(e) => setFallbackDate(e.target.value)}
            className="h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
            <Download className="w-4 h-4" />
            Download .xlsx Template
          </Button>
          <Button variant="secondary" size="sm" onClick={handleLoadSample}>
            <Sparkles className="w-4 h-4" />
            Load Sample Workbook
          </Button>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          dragActive
            ? 'border-blue-500 bg-blue-50/70'
            : 'border-blue-200 bg-white hover:border-blue-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
        <div className="w-14 h-14 mx-auto rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
          <CloudUpload className="w-7 h-7" />
        </div>
        <h2 className="font-display text-base font-bold text-[#0C2340]">
          Drag and drop attendance Excel (.xlsx, .xls) or .csv
        </h2>
        <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
          Supports multi-sheet workbooks, custom column mapping, duplicate detection, and strict attendance status validation. Files are never processed before your confirmation.
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="primary" size="md" onClick={() => fileInputRef.current?.click()}>
            <FileSpreadsheet className="w-4 h-4" />
            Browse Files
          </Button>
        </div>
      </div>

      {/* Processing Progress */}
      {processingPct !== null && (
        <div className="bg-white border border-blue-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#0C2340]">
            <span>Processing validated attendance records...</span>
            <span className="font-mono tabular-nums">{processingPct}%</span>
          </div>
          <div className="h-2 bg-blue-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-[width] duration-200"
              style={{ width: `${processingPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Uploaded File Status Bar */}
      {fileName && uploadStatus !== 'idle' && (
        <div className="bg-white border border-slate-200/80 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#159B69]/10 text-[#159B69] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#142642] truncate">{fileName}</p>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Size: {fileSizeLabel || '—'} · Sheet: {selectedSheet || 'Sheet1'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                uploadStatus === 'processed'
                  ? 'bg-[#159B69]/10 text-[#159B69]'
                  : uploadStatus === 'processing'
                    ? 'bg-[#3478D4]/10 text-[#3478D4]'
                    : 'bg-[#E8A33A]/15 text-[#9A630F]'
              }`}
            >
              {uploadStatus === 'processed'
                ? 'Processed'
                : uploadStatus === 'processing'
                  ? 'Processing'
                  : 'Ready for Validation'}
            </span>
            {uploadStatus === 'processed' && (
              <Button variant="ghost" size="sm" onClick={clearUpload}>
                Dismiss
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Mapping, Validation KPIs, & Preview */}
      {rawRows.length > 0 && (
        <>
          {/* Sheet Selection & Column Mapping */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-[#142642]">
                    Sheet Selection &amp; Column Mapping · {fileName}
                  </h3>
                  {fileSizeLabel && (
                    <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
                      {fileSizeLabel}
                    </span>
                  )}
                  <span className="text-[11px] font-semibold bg-[#E8A33A]/15 text-[#9A630F] px-2 py-0.5 rounded-full">
                    {uploadStatus === 'processing' ? 'Processing' : 'Parsed'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Match spreadsheet headers to RVIT fields. Active codes: Present (
                  {state.settings.statusMapping.presentValues.join(', ')}) · Absent (
                  {state.settings.statusMapping.absentValues.join(', ')})
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                {sheetNames.length > 1 && workbook && (
                  <select
                    aria-label="Select worksheet"
                    value={selectedSheet}
                    onChange={(e) => {
                      setSelectedSheet(e.target.value);
                      loadSheetRows(workbook, e.target.value);
                    }}
                    className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg"
                  >
                    {sheetNames.map((sn) => (
                      <option key={sn} value={sn}>
                        Sheet: {sn}
                      </option>
                    ))}
                  </select>
                )}
                <Button variant="ghost" size="sm" onClick={clearUpload}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {FIELD_META.map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {field.label} {field.required && <span className="text-red-600">*</span>}
                  </label>
                  <select
                    value={mapping[field.key] || ''}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-500"
                  >
                    <option value="">— Not mapped —</option>
                    {rawHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Validation Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Rows</p>
              <p className="font-display text-xl font-bold text-[#0C2340] tabular-nums mt-0.5">
                {stats.total}
              </p>
            </div>
            <div className="bg-white border border-emerald-200 rounded-xl p-4">
              <p className="text-xs text-emerald-700">Valid Records</p>
              <p className="font-display text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                {stats.valid}
              </p>
            </div>
            <div className="bg-white border border-red-200 rounded-xl p-4">
              <p className="text-xs text-red-700">Invalid Records</p>
              <p className="font-display text-xl font-bold text-red-700 tabular-nums mt-0.5">
                {stats.invalid}
              </p>
            </div>
            <div className="bg-white border border-amber-200 rounded-xl p-4">
              <p className="text-xs text-amber-700">Duplicate Records</p>
              <p className="font-display text-xl font-bold text-amber-700 tabular-nums mt-0.5">
                {stats.duplicate}
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-500">Missing Info</p>
              <p className="font-display text-xl font-bold text-slate-800 tabular-nums mt-0.5">
                {stats.missing}
              </p>
            </div>
          </div>

          {/* Preview Table + Confirm */}
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0C2340]">
                  Data Preview &amp; Validation
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {stats.present} Present · {stats.absent} Absent detected among valid rows. Flagged rows are skipped on import.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Attendance session"
                  value={sessionCode}
                  onChange={(e) => setSessionCode(e.target.value as 'MORNING' | 'AFTERNOON')}
                  className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
                >
                  <option value="MORNING">Session: Morning</option>
                  <option value="AFTERNOON">Session: Afternoon</option>
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={finalizeOnImport}
                    onChange={(e) => {
                      setFinalizeOnImport(e.target.checked);
                      if (!e.target.checked) setAutoStartCampaign(false);
                    }}
                    className="rounded border-slate-300 text-[#3478D4] cursor-pointer"
                  />
                  Finalize affected sections
                </label>
                {stats.total - stats.valid > 0 && (
                  <Button variant="outline" size="sm" onClick={handleDownloadErrorReport}>
                    <Download className="w-3.5 h-3.5" />
                    Download Error Report
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  disabled={stats.valid === 0}
                  onClick={() => setConfirmOpen(true)}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {finalizeOnImport && autoStartCampaign
                    ? `Approve & Auto-Call (${stats.absent})`
                    : `Confirm and Process (${stats.valid})`}
                </Button>
              </div>
            </div>

            {/* Automated Guardian Voice-Calling Activation Panel */}
            <div className="px-5 py-3.5 bg-[#F5F7FA] border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!finalizeOnImport}
                  checked={autoStartCampaign && finalizeOnImport}
                  onChange={(e) => setAutoStartCampaign(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#3478D4] cursor-pointer"
                />
                <div className="text-xs">
                  <span className="font-semibold text-[#142642]">
                    Automatically create &amp; start approved guardian voice campaign
                  </span>{' '}
                  <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300/80 text-[10px] font-bold uppercase">
                    DEMO
                  </span>
                  <p className="text-slate-500 mt-0.5">
                    Deduplicates by student + date + session ({sessionCode}), skips invalid/missing phones, applies max {state.settings.maxCallsPerCampaign} calls and {state.settings.maxRetryAttempts} retries, and tracks DTMF 1 acknowledgements separately from answered calls.
                  </p>
                </div>
              </label>

              {autoStartCampaign && finalizeOnImport && (
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <select
                    aria-label="Campaign voice mode"
                    value={campaignMode}
                    onChange={(e) => setCampaignMode(e.target.value as CallMode)}
                    className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="acknowledgement">Mode: Press 1 to Acknowledge</option>
                    <option value="one-way">Mode: One-Way Announcement</option>
                  </select>
                  {!callingWindow.allowed && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bypassWindowForDemo}
                        onChange={(e) => setBypassWindowForDemo(e.target.checked)}
                        className="rounded border-amber-400 cursor-pointer"
                      />
                      DEMO: Override window ({state.settings.callWindowStart}–{state.settings.callWindowEnd})
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="max-h-96 overflow-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 sticky top-0 text-xs font-semibold text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-2.5">Row</th>
                    <th className="px-4 py-2.5">Student ID</th>
                    <th className="px-4 py-2.5">Student Name</th>
                    <th className="px-4 py-2.5">Dept / Yr</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Guardian Phone</th>
                    <th className="px-4 py-2.5">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {validatedRows.map((row) => (
                    <tr
                      key={row.rowIndex}
                      className={
                        !row.isValid
                          ? row.isDuplicate
                            ? 'bg-amber-50/60'
                            : 'bg-red-50/60'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-4 py-2.5 font-mono text-slate-500">{row.rowIndex}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                        {row.studentId || <span className="text-red-600 font-semibold">Missing</span>}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {row.studentName || <span className="text-red-600">Missing</span>}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {row.department || '—'} · {row.year || '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                        {row.attendanceDate}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {row.resolvedStatus ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full font-semibold ${
                              row.resolvedStatus === 'Absent'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {row.resolvedStatus}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-semibold">
                            {row.rawStatus || 'Blank'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                        {row.guardianPhone ? maskPhoneNumber(row.guardianPhone) : 'Missing'}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {row.issues.join(', ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Upload History */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0C2340]">
              Recent Excel Uploads
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {state.uploadedSheets.length} file(s) logged in local demonstration storage
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('absent')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            Absent Students
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/80 text-xs font-medium text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-5 py-3">File Name</th>
                <th className="px-4 py-3">Sheet</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Valid</th>
                <th className="px-4 py-3 text-right">Invalid</th>
                <th className="px-4 py-3 text-right">Duplicates</th>
                <th className="px-5 py-3 text-right">Absent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {state.uploadedSheets.map((sheet) => (
                <tr key={sheet.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-[#0C2340] flex items-center gap-2 whitespace-nowrap text-sm">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{sheet.fileName}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                    {sheet.sheetName || 'Sheet1'}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                    {formatDisplayDate(sheet.attendanceDate)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {sheet.totalRows}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    {sheet.validCount ?? sheet.totalRows}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-red-700">
                    {sheet.invalidCount ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                    {sheet.duplicateCount ?? 0}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold text-red-700">
                    {sheet.absentCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={
          finalizeOnImport && autoStartCampaign
            ? 'Approve Processing & Automated Voice Campaign (DEMO)'
            : 'Confirm and Process Attendance Upload'
        }
        description={`Process ${stats.valid} valid record(s) from "${fileName}" (${stats.present} Present, ${stats.absent} Absent). ${stats.invalid + stats.duplicate} invalid or duplicate row(s) will be excluded.`}
        note={
          finalizeOnImport && autoStartCampaign
            ? `DEMO SIMULATION: Up to ${stats.absent} absent student(s) will be checked for valid phone numbers, consent, and duplicate suppression for ${fallbackDate} (${sessionCode}), then automatically queued and processed in the background without placing real calls.`
            : finalizeOnImport
              ? 'Affected sections will be marked Finalized so detected absent students become available for the Calling List.'
              : 'Records will remain in Draft state inside Attendance Data until finalized.'
        }
        confirmLabel={
          finalizeOnImport && autoStartCampaign ? 'Approve & Start Campaign' : 'Confirm and Process'
        }
        onConfirm={handleConfirmProcess}
      />
    </div>
  );
}
