import { useState } from 'react';
import { CheckCircle2, Eye, Pause, Play, Square } from 'lucide-react';
import { VoiceCampaign } from '../types';
import { formatDisplayDate } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';

interface CallCampaignsProps {
  campaigns: VoiceCampaign[];
  onApprove: (campaignId: string) => void;
  onTogglePause: (campaignId: string) => void;
  onCancel: (campaignId: string) => void;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

const STATUS_STYLES: Record<VoiceCampaign['status'], string> = {
  Draft: 'bg-slate-100 text-slate-700',
  'Pending Approval': 'bg-amber-100 text-amber-800',
  Approved: 'bg-blue-100 text-blue-700',
  Queued: 'bg-indigo-100 text-indigo-700',
  Running: 'bg-emerald-100 text-emerald-700',
  Paused: 'bg-amber-100 text-amber-800',
  Completed: 'bg-emerald-100 text-emerald-700',
  Cancelled: 'bg-slate-200 text-slate-700',
  'Partial Failure': 'bg-red-100 text-red-700',
};

export function CallCampaigns({
  campaigns,
  onApprove,
  onTogglePause,
  onCancel,
  onToast,
}: CallCampaignsProps) {
  const [selected, setSelected] = useState<VoiceCampaign | null>(null);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        {campaigns.length === 0 ? (
          <EmptyState
            title="No campaigns yet"
            description="Create and approve a voice campaign from the Call List or Voice Agent page."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 border-b border-slate-100 text-xs font-semibold text-[#0C2340]">
                <tr>
                  <th className="px-5 py-3">Campaign ID</th>
                  <th className="px-4 py-3">Campaign Name</th>
                  <th className="px-4 py-3">Attendance Date</th>
                  <th className="px-4 py-3 text-right">Recipients</th>
                  <th className="px-4 py-3 text-right">Approved</th>
                  <th className="px-4 py-3 text-right">Pending</th>
                  <th className="px-4 py-3 text-right">Completed</th>
                  <th className="px-4 py-3 text-right">Failed</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {campaigns.map((c) => {
                  const total = c.studentIds.length;
                  const pending = Math.max(0, total - c.processedCount);
                  const pct = total > 0 ? Math.round((c.processedCount / total) * 100) : 0;
                  const isActive = c.status === 'Running' || c.status === 'Paused';

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-slate-700 whitespace-nowrap">
                        {c.id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0C2340] whitespace-nowrap">
                        {c.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                        {formatDisplayDate(c.attendanceDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{total}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {c.approvedCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{pending}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                        {c.successCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-red-700 font-semibold">
                        {c.failedCount}
                      </td>
                      <td className="px-4 py-3 min-w-[110px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-slate-600">{pct}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-semibold ${STATUS_STYLES[c.status]}`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {c.status === 'Pending Approval' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                onApprove(c.id);
                                onToast('success', 'Campaign approved', `${c.id} queued for local simulation.`);
                              }}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </Button>
                          )}
                          {(isActive || c.status === 'Approved') && (
                            <button
                              type="button"
                              onClick={() => onTogglePause(c.id)}
                              title={c.status === 'Running' ? 'Pause' : 'Start / Resume'}
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                            >
                              {c.status === 'Running' ? (
                                <Pause className="w-4 h-4" />
                              ) : (
                                <Play className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {(isActive || c.status === 'Pending Approval' || c.status === 'Approved') && (
                            <button
                              type="button"
                              onClick={() => {
                                onCancel(c.id);
                                onToast('warning', 'Campaign cancelled', `${c.id} stopped.`);
                              }}
                              title="Cancel"
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Square className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelected(c)}
                            title="View details"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Campaign Details Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.name : 'Campaign Details'}
        subtitle={selected ? `${selected.id} · Mode: ${selected.mode} · Simulated` : undefined}
        maxWidth="max-w-lg"
        footer={
          <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
            Close
          </Button>
        }
      >
        {selected && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <dt className="text-slate-500">Attendance Date</dt>
                <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                  {formatDisplayDate(selected.attendanceDate)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Calling Mode</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {selected.mode === 'acknowledgement'
                    ? 'Mode B: With Acknowledgement'
                    : 'Mode A: One-Way Announcement'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Concurrency Limit</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {selected.concurrency} parallel line(s) (simulated)
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Voice Profile</dt>
                <dd className="text-slate-800 mt-0.5">{selected.voiceProfile}</dd>
              </div>
            </dl>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Activity History</h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                {(selected.history || []).map((evt, idx) => (
                  <div key={idx} className="px-4 py-2.5 bg-white">
                    <div className="flex justify-between gap-2 text-slate-500 font-mono">
                      <span>{evt.actor}</span>
                      <span>{evt.timestamp}</span>
                    </div>
                    <p className="text-slate-800 mt-0.5">{evt.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
