import { AlertTriangle } from 'lucide-react';
import { Student } from '../../types';
import { formatDisplayDate } from '../../utils/formatters';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

interface CampaignConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  selectedStudents: Student[];
  duplicateStudentIds: string[];
  attendanceDate: string;
  voiceProfile: string;
  language: string;
  estimatedAvgDurationSec: number;
}

export function CampaignConfirmModal({
  open,
  onClose,
  onConfirm,
  selectedStudents,
  duplicateStudentIds,
  attendanceDate,
  voiceProfile,
  language,
  estimatedAvgDurationSec,
}: CampaignConfirmModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Confirm Simulated Voice Campaign"
      subtitle="Review recipient selection before starting the local campaign simulation"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            Start Demo Campaign
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 text-sm bg-slate-50 border border-slate-200 rounded-lg p-4">
          <div>
            <dt className="text-xs text-slate-500">Attendance Date</dt>
            <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
              {formatDisplayDate(attendanceDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Total Recipients</dt>
            <dd className="font-semibold font-mono text-slate-900 mt-0.5 tabular-nums">
              {selectedStudents.length} student(s)
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Voice Profile</dt>
            <dd className="text-xs font-medium text-slate-800 mt-0.5">{voiceProfile}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Language · Est. Duration</dt>
            <dd className="text-xs font-medium text-slate-800 mt-0.5 tabular-nums">
              {language} · ~{estimatedAvgDurationSec}s / call
            </dd>
          </div>
        </dl>

        {duplicateStudentIds.length > 0 && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>{duplicateStudentIds.length} selected student(s)</strong> already have a
              notification logged for {formatDisplayDate(attendanceDate)}. Proceeding will create a
              duplicate demonstration entry.
            </p>
          </div>
        )}

        <div className="text-xs text-slate-600 bg-blue-50/70 border border-blue-200/80 rounded-lg px-3.5 py-3 leading-relaxed">
          <strong className="text-[#0F2744]">Important Notice:</strong> This frontend runs in
          local demonstration mode. Starting this campaign will simulate queue progress and log
          delivery outcomes locally in your browser without dialing any real phone numbers.
        </div>
      </div>
    </Modal>
  );
}
