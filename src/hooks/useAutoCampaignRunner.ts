import { useEffect, useRef } from 'react';
import { AppState, ResponseStatus } from '../types';

interface UseAutoCampaignRunnerParams {
  state: AppState;
  onAdvanceCall: (
    campaignId: string,
    studentId: string,
    outcome: 'Initiated' | 'Completed' | 'Failed',
    simulatedResponse?: ResponseStatus,
    options?: { shouldRetry?: boolean; errorMessage?: string }
  ) => void;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

/**
 * Simulated background queue runner for DEMO mode.
 *
 * Automatically processes approved Running campaigns marked `autoTriggered`
 * so staff do not click individual call buttons per guardian.
 * Produces webhook-equivalent lifecycle events:
 *   Queued -> Initiated (In Progress) -> Completed / Failed / Unanswered
 *   -> DTMF '1' Acknowledged (distinct from answered!) or No Response
 *   -> Automatic retry up to `maxRetries` on Failed / Call Not Answered.
 *
 * In production, Celery + Redis workers (`backend/app/workers/celery_app.py`)
 * and signed provider webhooks (`backend/app/webhooks/telephony.py`) perform this.
 */
export function useAutoCampaignRunner({
  state,
  onAdvanceCall,
  onToast,
}: UseAutoCampaignRunnerParams) {
  const inFlightRef = useRef<Set<string>>(new Set());
  const announcedDoneRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const activeCampaigns = state.campaigns.filter(
      (c) => c.status === 'Running' && c.autoTriggered
    );
    if (activeCampaigns.length === 0) return;

    const timer = window.setInterval(() => {
      for (const campaign of activeCampaigns) {
        const logs = state.callLogs.filter((l) => l.campaignId === campaign.id);
        const queued = logs.filter((l) => l.status === 'Queued' || l.status === 'Pending');
        const inProgress = logs.filter((l) => l.status === 'Initiated');

        if (queued.length === 0 && inProgress.length === 0) {
          if (!announcedDoneRef.current.has(campaign.id)) {
            announcedDoneRef.current.add(campaign.id);
            onToast(
              'success',
              'Automated campaign completed (DEMO)',
              `${campaign.id}: Processed ${campaign.processedCount} call(s). Dashboard, History, and Reports updated.`
            );
          }
          continue;
        }

        const concurrency = Math.max(1, Math.min(4, campaign.concurrency || 2));
        const availableSlots = Math.max(0, concurrency - inProgress.length);

        queued.slice(0, availableSlots).forEach((callLog) => {
          const key = `${campaign.id}|${callLog.studentId}|${callLog.attemptNumber || 1}`;
          if (inFlightRef.current.has(key)) return;
          inFlightRef.current.add(key);

          // Step 1: Mark Initiated (In Progress)
          onAdvanceCall(campaign.id, callLog.studentId, 'Initiated');

          // Step 2: Simulate telephony webhook callback after short delay
          const delayMs = 1500 + Math.floor(Math.random() * 1400);
          window.setTimeout(() => {
            const roll = Math.random();
            const currentRetries = callLog.retryCount || 0;
            const maxRetries = callLog.maxRetries ?? campaign.maxRetries ?? 1;

            if (roll < 0.56) {
              // Answered + guardian explicitly pressed DTMF 1
              onAdvanceCall(campaign.id, callLog.studentId, 'Completed', 'Acknowledged');
            } else if (roll < 0.76) {
              // Answered, but NO DTMF acknowledgement — NEVER count as acknowledged
              onAdvanceCall(campaign.id, callLog.studentId, 'Completed', 'No Response');
            } else if (roll < 0.89) {
              // Unanswered — eligible for automatic retry if under maxRetries
              const willRetry = currentRetries < maxRetries;
              onAdvanceCall(campaign.id, callLog.studentId, 'Failed', 'Call Not Answered', {
                shouldRetry: willRetry,
                errorMessage: willRetry
                  ? `No answer on attempt ${currentRetries + 1}; re-queued for retry.`
                  : 'Recipient did not answer after maximum retry attempts.',
              });
            } else {
              // Carrier/line failure — eligible for retry
              const willRetry = currentRetries < maxRetries;
              onAdvanceCall(campaign.id, callLog.studentId, 'Failed', 'Failed', {
                shouldRetry: willRetry,
                errorMessage: willRetry
                  ? `Carrier busy/timeout on attempt ${currentRetries + 1}; re-queued for retry.`
                  : 'Call delivery failed after maximum retry attempts.',
              });
            }

            inFlightRef.current.delete(key);
          }, delayMs);
        });
      }
    }, 900);

    return () => window.clearInterval(timer);
  }, [state.campaigns, state.callLogs, onAdvanceCall, onToast]);
}
