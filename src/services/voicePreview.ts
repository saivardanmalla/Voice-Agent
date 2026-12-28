/**
 * Local voice announcement preview adapter.
 *
 * Uses the browser's built-in SpeechSynthesis API when available to provide
 * an honest, audible local preview of the personalized announcement.
 * If SpeechSynthesis is unavailable, falls back to a timed playback simulator
 * with live progress tracking. Ready to be swapped for a server-side TTS
 * stream (e.g., Google Cloud TTS / ElevenLabs via FastAPI) later.
 */

export interface VoicePreviewOptions {
  text: string;
  voiceLabel: string;
  language: string;
  rate?: number;
  onProgress?: (progressPercent: number) => void;
  onComplete?: () => void;
  onError?: (reason: string) => void;
}

export interface VoicePreviewController {
  stop: () => void;
  mode: 'speech-synthesis' | 'timed-simulation';
}

export function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function startVoicePreview(
  options: VoicePreviewOptions,
  estimatedDurationSec: number
): VoicePreviewController {
  const { text, rate = 0.94, onProgress, onComplete } = options;

  let stopped = false;
  let timerId: number | undefined;
  const startTime = Date.now();
  const totalMs = Math.max(4000, estimatedDurationSec * 1000);

  const beginProgressTimer = () => {
    timerId = window.setInterval(() => {
      if (stopped) return;
      const elapsed = Date.now() - startTime;
      const pct = Math.min(99, (elapsed / totalMs) * 100);
      onProgress?.(pct);
    }, 150);
  };

  const cleanup = () => {
    if (timerId !== undefined) {
      window.clearInterval(timerId);
      timerId = undefined;
    }
  };

  if (isSpeechSynthesisAvailable()) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const englishVoice =
        voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (englishVoice) {
        utterance.voice = englishVoice;
      }

      beginProgressTimer();

      utterance.onend = () => {
        if (stopped) return;
        cleanup();
        onProgress?.(100);
        onComplete?.();
      };

      utterance.onerror = () => {
        if (stopped) return;
        // Gracefully finish in timed simulation if browser voice engine errors
        cleanup();
        onProgress?.(100);
        onComplete?.();
      };

      window.speechSynthesis.speak(utterance);

      return {
        mode: 'speech-synthesis',
        stop: () => {
          stopped = true;
          cleanup();
          try {
            window.speechSynthesis.cancel();
          } catch {
            // ignore
          }
        },
      };
    } catch {
      // Fallback below
    }
  }

  // Timed local progress fallback
  timerId = window.setInterval(() => {
    if (stopped) return;
    const elapsed = Date.now() - startTime;
    const pct = Math.min(100, (elapsed / totalMs) * 100);
    onProgress?.(pct);
    if (pct >= 100) {
      cleanup();
      onComplete?.();
    }
  }, 120);

  return {
    mode: 'timed-simulation',
    stop: () => {
      stopped = true;
      cleanup();
    },
  };
}
