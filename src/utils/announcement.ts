import { CallMode, Student } from '../types';
import { buildDepartmentFullName, formatDisplayDate } from './formatters';

export const DEFAULT_ANNOUNCEMENT_TEMPLATE = `Hello, Good Morning!

We are calling from RVIT College.

This is an automated attendance notification.

We would like to inform you that your child, [Student Name], studying in [Year] Year, [Department], has been marked absent on [Attendance Date].

Kindly check with your child regarding today's absence.

Thank you for your attention.

Have a nice day!`;

export const ACKNOWLEDGEMENT_PROMPT =
  'If you have received this attendance notification, please press 1 to acknowledge.';

export function personalizeAnnouncement(
  template: string,
  student: Pick<Student, 'name' | 'year' | 'department'>,
  attendanceDate?: string,
  mode: CallMode = 'one-way'
): string {
  const deptLabel = buildDepartmentFullName(student.department);
  const formattedDate = attendanceDate ? formatDisplayDate(attendanceDate) : 'today';
  const base = template
    .replaceAll('[Student Name]', student.name)
    .replaceAll('[Year]', student.year)
    .replaceAll('[Department]', deptLabel)
    .replaceAll('[Attendance Date]', formattedDate);

  if (mode === 'acknowledgement' && !base.includes('press 1 to acknowledge')) {
    return `${base.trim()}\n\n${ACKNOWLEDGEMENT_PROMPT}`;
  }
  return base;
}

export function estimateSpeechDurationSeconds(text: string): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const paragraphs = text
    .split(/\n\s*\n/)
    .filter((p) => p.trim().length > 0).length;
  const rawSeconds = (words / 135) * 60 + Math.max(0, paragraphs - 1) * 0.9;
  return Math.max(5, Math.round(rawSeconds));
}
