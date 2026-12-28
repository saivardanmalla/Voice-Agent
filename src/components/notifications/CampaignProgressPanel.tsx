import { VoiceCampaign } from '../../types';
import { StatusText } from '../common/StatusText';

interface CampaignProgressPanelProps {
  campaign: VoiceCampaign;
}

export function CampaignProgressPanel({ campaign }: CampaignProgressPanelProps) {
  const total = campaign.studentIds.length;
  const pct = total > 0 ? Math.round((campaign.processedCount / total) * 100) : 0;

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono text-slate-500">{campaign.id} · Local Simulation</p>
          <h4 className="text-sm font-semibold text-slate-900 font-display mt-0.5">
            Campaign Progress
          </h4>
        </div>
        <StatusText status={campaign.status} />
      </div>

      <div className="space-y-1.5">
        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-[width] duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
          <span>
            {campaign.processedCount} / {total} processed
          </span>
          <span>{pct}%</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
        <div>
          <p className="text-slate-500">Completed</p>
          <p className="text-base font-semibold font-mono text-emerald-700 tabular-nums mt-0.5">
            {campaign.successCount}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Failed</p>
          <p className="text-base font-semibold font-mono text-red-700 tabular-nums mt-0.5">
            {campaign.failedCount}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Pending</p>
          <p className="text-base font-semibold font-mono text-slate-700 tabular-nums mt-0.5">
            {Math.max(0, total - campaign.processedCount)}
          </p>
        </div>
      </div>
    </div>
  );
}
