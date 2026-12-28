import { ArrowRight, Clock, Pause, PhoneCall, Play, Radio, Square } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { VoiceCampaign } from '../../types';

interface CampaignStatusCardProps {
  campaign: VoiceCampaign | null;
  onTogglePause: (campaignId: string) => void;
  onCancel: (campaignId: string) => void;
  onViewDetails: () => void;
  onStartNew: () => void;
}

export function CampaignStatusCard({
  campaign,
  onTogglePause,
  onCancel,
  onViewDetails,
  onStartNew,
}: CampaignStatusCardProps) {
  if (!campaign) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-blue-600" />
            <h3 className="font-display text-sm font-bold text-[#0C2340]">
              Current Campaign Status
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            No voice notification campaign has been started yet. Prepare a call list and launch a simulated campaign.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="mt-4 w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
        >
          Open Voice Agent
        </button>
      </div>
    );
  }

  const total = Math.max(1, campaign.studentIds.length);
  const processed = campaign.processedCount;
  const pending = Math.max(0, campaign.studentIds.length - processed);
  const pct = Math.round((processed / total) * 100);
  const estMins = Math.max(1, Math.ceil((pending * 30) / 60));

  const ringColor =
    campaign.status === 'Cancelled'
      ? '#64748B'
      : campaign.status === 'Partial Failure'
        ? '#D97706'
        : '#16A34A';

  const statusTextColor =
    campaign.status === 'Running'
      ? 'text-emerald-700'
      : campaign.status === 'Paused'
        ? 'text-amber-700'
        : campaign.status === 'Cancelled'
          ? 'text-slate-600'
          : 'text-emerald-700';

  const statusBg =
    campaign.status === 'Running'
      ? 'bg-emerald-50 border-emerald-200'
      : campaign.status === 'Paused'
        ? 'bg-amber-50 border-amber-200'
        : campaign.status === 'Cancelled'
          ? 'bg-slate-100 border-slate-200'
          : 'bg-emerald-50 border-emerald-200';

  const pieData = [
    { name: 'Processed', value: Math.max(0.01, pct) },
    { name: 'Remaining', value: Math.max(0, 100 - pct) },
  ];

  const isActive = campaign.status === 'Running' || campaign.status === 'Paused';

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4 h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Radio className={`w-4 h-4 shrink-0 ${campaign.status === 'Running' ? 'text-[#159B69] animate-pulse' : 'text-[#3478D4]'}`} />
          <h3 className="font-display text-[15px] font-bold text-[#142642] truncate">
            Current Campaign Status
          </h3>
          {campaign.autoTriggered && (
            <span className="px-1.5 py-0.5 rounded bg-[#3478D4]/10 text-[#3478D4] text-[10px] font-bold uppercase shrink-0">
              Auto
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300/80 text-[10px] font-bold uppercase">
            DEMO
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-md border text-xs font-semibold whitespace-nowrap ${statusBg} ${statusTextColor}`}
          >
            {campaign.status}
          </span>
        </div>
      </div>

      {/* Ring + Progress Info */}
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="relative w-28 h-28 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                cx="50%"
                cy="50%"
                startAngle={90}
                endAngle={-270}
                innerRadius={38}
                outerRadius={50}
                stroke="none"
                isAnimationActive={false}
              >
                <Cell fill={ringColor} />
                <Cell fill="#E2E8F0" />
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-display text-lg font-bold text-[#0C2340] tabular-nums">
              {pct}%
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <p className="text-sm text-slate-700">
            {campaign.status === 'Completed' || campaign.status === 'Partial Failure'
              ? 'Processed '
              : 'Calling '}
            <strong className="text-[#0C2340] tabular-nums">{processed}</strong> of{' '}
            <strong className="text-[#0C2340] tabular-nums">
              {campaign.studentIds.length}
            </strong>{' '}
            Students
          </p>

          <div className="h-2.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              {pending > 0
                ? `Estimated Time: ${estMins} min (demo simulation)`
                : `Campaign ID: ${campaign.id}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600 tabular-nums">
            <PhoneCall className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              Answered: <strong className="text-slate-900">{campaign.successCount}</strong> | Failed:{' '}
              <strong className="text-slate-900">{campaign.failedCount}</strong> | Pending:{' '}
              <strong className="text-slate-900">{pending}</strong>
              {typeof campaign.excludedCount === 'number' && campaign.excludedCount > 0 && (
                <>
                  {' '}| Skipped: <strong className="text-amber-700">{campaign.excludedCount}</strong>
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom 3 Action Buttons */}
      <div className="grid grid-cols-3 gap-2.5 pt-1">
        <button
          type="button"
          disabled={!isActive}
          onClick={() => onTogglePause(campaign.id)}
          className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          {campaign.status === 'Paused' ? (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              Resume
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 fill-current" />
              Pause
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!isActive}
          onClick={() => onCancel(campaign.id)}
          className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200/80 text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          <Square className="w-3 h-3 fill-current" />
          Cancel
        </button>

        <button
          type="button"
          onClick={onViewDetails}
          className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-white hover:bg-slate-50 text-[#0C2340] border border-slate-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          View Details
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
