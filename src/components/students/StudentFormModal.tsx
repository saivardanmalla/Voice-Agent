import React, { useEffect, useState } from 'react';
import { AcademicYear, DepartmentCode, SectionCode, Student } from '../../types';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

interface StudentFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (student: Student) => void;
  initialStudent?: Student | null;
  existingIds: string[];
}

const YEARS: AcademicYear[] = ['1st', '2nd', '3rd', '4th'];
const DEPARTMENTS: DepartmentCode[] = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'];
const SECTIONS: SectionCode[] = ['A', 'B', 'C'];

export function StudentFormModal({
  open,
  onClose,
  onSubmit,
  initialStudent,
  existingIds,
}: StudentFormModalProps) {
  const isEditing = Boolean(initialStudent);

  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [year, setYear] = useState<AcademicYear>('1st');
  const [department, setDepartment] = useState<DepartmentCode>('CSE');
  const [section, setSection] = useState<SectionCode>('A');
  const [rollNumber, setRollNumber] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (initialStudent) {
      setId(initialStudent.id);
      setName(initialStudent.name);
      setYear(initialStudent.year);
      setDepartment(initialStudent.department);
      setSection(initialStudent.section);
      setRollNumber(initialStudent.rollNumber);
      setGuardianName(initialStudent.guardianName);
      setGuardianPhone(initialStudent.guardianPhone);
    } else {
      setId('');
      setName('');
      setYear('1st');
      setDepartment('CSE');
      setSection('A');
      setRollNumber('');
      setGuardianName('');
      setGuardianPhone('+91 9000');
    }
    setErrors({});
  }, [open, initialStudent]);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    const trimmedId = id.trim().toUpperCase();
    if (!trimmedId) next.id = 'Student ID is required.';
    else if (!isEditing && existingIds.includes(trimmedId)) {
      next.id = 'A student with this ID already exists.';
    }
    if (!name.trim() || name.trim().length < 2) next.name = 'Full student name is required.';
    if (!rollNumber.trim()) next.rollNumber = 'Roll number is required.';
    if (!guardianName.trim()) next.guardianName = 'Guardian name is required.';
    const digits = guardianPhone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      next.guardianPhone = 'Enter a valid 10-digit demonstration contact number.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      id: id.trim().toUpperCase(),
      name: name.trim(),
      year,
      department,
      section,
      rollNumber: rollNumber.trim().toUpperCase(),
      guardianName: guardianName.trim(),
      guardianPhone: guardianPhone.trim(),
      email: initialStudent?.email,
    });
    onClose();
  };

  const inputClass = (field: string) =>
    `w-full h-10 px-3 text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
      errors[field]
        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
        : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
    }`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Student Record' : 'Add New Student'}
      subtitle="Use synthetic demonstration contact numbers only. All fields marked * are required."
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit}>
            {isEditing ? 'Save Changes' : 'Add Student'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Student ID *
            </label>
            <input
              type="text"
              value={id}
              onChange={(e) => setId(e.target.value)}
              disabled={isEditing}
              placeholder="e.g., RVIT26CSE105"
              className={`${inputClass('id')} font-mono disabled:bg-slate-50 disabled:text-slate-500`}
            />
            {errors.id && <p className="text-xs text-red-600 mt-1">{errors.id}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Roll Number *
            </label>
            <input
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g., 26CSE-105"
              className={`${inputClass('rollNumber')} font-mono`}
            />
            {errors.rollNumber && (
              <p className="text-xs text-red-600 mt-1">{errors.rollNumber}</p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Student Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter full name"
            className={inputClass('name')}
          />
          {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Year *</label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value as AcademicYear)}
              className={inputClass('year')}
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y} Year
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Department *
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
              className={inputClass('department')}
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Section *</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value as SectionCode)}
              className={inputClass('section')}
            >
              {SECTIONS.map((s) => (
                <option key={s} value={s}>
                  Section {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Guardian Name *
            </label>
            <input
              type="text"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="e.g., Mr. Suresh Reddy"
              className={inputClass('guardianName')}
            />
            {errors.guardianName && (
              <p className="text-xs text-red-600 mt-1">{errors.guardianName}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Guardian Contact (Demo) *
            </label>
            <input
              type="tel"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              placeholder="+91 9000000000"
              className={`${inputClass('guardianPhone')} font-mono`}
            />
            {errors.guardianPhone && (
              <p className="text-xs text-red-600 mt-1">{errors.guardianPhone}</p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
