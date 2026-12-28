import { useEffect, useRef, useState } from 'react';
import { Play, Square, Volume2 } from 'lucide-react';
import {
  isSpeechSynthesisAvailable,
  startVoicePreview,
  VoicePreviewController,
} from '../../services/voicePreview';
import { estimateSpeechDurationSeconds } from '../../utils/announcement';
import { formatDuration } from '../../utils/formatters';
import { Button } from '../common/Button';

interface AudioPreviewPlayerProps {
  announcementText: string;
  studentName: string;
  voiceProfile: string;
  language: string;
}

export function AudioPreviewPlayer({
  announcementText,
  studentName,
  voiceProfile,
  language,
}: AudioPreviewPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [engineUsed, setEngineUsed] = useState<'speech-synthesis' | 'timed-simulation' | null>(
    null
  );
  const controllerRef = useRef<VoicePreviewController | null>(null);

  const estimatedSec = estimateSpeechDurationSeconds(announcementText);
  const hasSpeechApi = isSpeechSynthesisAvailable();

  useEffect(() => {
    return () => {
      controllerRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    // Stop active playback if text or target student changes
    if (playing) {
      controllerRef.current?.stop();
      controllerRef.current = null;
      setPlaying(false);
      setProgress(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcementText, studentName]);

  const handleTogglePlay = () => {
    if (playing) {
      controllerRef.current?.stop();
      controllerRef.current = null;
      setPlaying(false);
      return;
    }

    setProgress(0);
    setPlaying(true);

    const ctrl = startVoicePreview(
      {
        text: announcementText,
        voiceLabel: voiceProfile,
        language,
        onProgress: (pct) => setProgress(pct),
        onComplete: () => {
          setPlaying(false);
          setProgress(100);
          controllerRef.current = null;
        },
      },
      estimatedSec
    );
    setEngineUsed(ctrl.mode);
    controllerRef.current = ctrl;
  };

  const elapsedSec = Math.round((progress / 100) * estimatedSec);

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0F2744] text-white flex items-center justify-center shrink-0">
            <Volume2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              Voice Preview · {studentName}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {voiceProfile} · {language}
            </p>
          </div>
        </div>

        <Button
          variant={playing ? 'danger' : 'primary'}
          size="sm"
          onClick={handleTogglePlay}
        >
          {playing ? (
            <>
              <Square className="w-3.5 h-3.5" />
              Stop Preview
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Play Preview
            </>
          )}
        </Button>
      </div>

      {/* Clean Progress Track */}
      <div className="space-y-1.5">
        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-[width] duration-150 ease-linear"
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500">
          <span>{formatDuration(elapsedSec)}</span>
          <span>Est. {formatDuration(estimatedSec)}</span>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        {hasSpeechApi
          ? engineUsed === 'timed-simulation'
            ? 'Running timed local preview fallback. Future release connects server-side TTS synthesis via FastAPI.'
            : 'Local preview uses your browser’s built-in SpeechSynthesis voice. No external TTS API or outbound phone call is executed.'
          : 'Your browser does not expose SpeechSynthesis; playback runs as a timed local preview simulation.'}
      </p>
    </div>
  );
}
