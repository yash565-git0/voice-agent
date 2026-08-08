'use client';

import { Loader, LockKeyhole, Mic2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { type MicErrorKind, VIDYA_COLORS } from '@/hooks/useVidyaSession';

type WelcomeStatus = 'ready' | 'connecting' | 'mic-error';

interface MicErrorCopy {
  title: string;
  description: string;
  steps: string[];
  hint: string;
}

const MIC_ERROR_COPY: Record<MicErrorKind, MicErrorCopy> = {
  'permission-denied': {
    title: "Vidya can't reach your microphone",
    description:
      'Your browser is keeping the microphone turned off, so Vidya cannot hear you yet. It is easy and safe to turn it back on.',
    steps: [
      'Tap the tiny padlock or camera icon in the top bar of your browser.',
      'Choose “Microphone” in the list and switch it to “Allow”.',
      'Refresh the page, then press the button below.',
    ],
    hint: 'On a computer, this icon sits to the left of the website address.',
  },
  'device-in-use': {
    title: 'Your microphone is busy',
    description:
      'Another app (like a video call or a voice chat) is using the microphone right now.',
    steps: [
      'Close any other app that is using the microphone.',
      'Open this page again and press the button below.',
    ],
    hint: 'Only one app can use the microphone at a time.',
  },
  'device-not-found': {
    title: 'We could not find a microphone',
    description: 'Vidya needs a microphone to hear you, but we could not see one on this device.',
    steps: [
      'Use the built-in microphone on your phone, or plug one in.',
      'Refresh the page, then press the button below.',
    ],
    hint: 'Connected headphones with a mic also work.',
  },
  generic: {
    title: 'Something went wrong',
    description: 'We could not start the call. This is usually a temporary internet problem.',
    steps: [
      'Make sure you have a working internet or Wi-Fi connection.',
      'Refresh the page, then press the button below.',
    ],
    hint: 'If it keeps happening, try again in a minute.',
  },
};

interface WelcomeViewProps {
  status: WelcomeStatus;
  startButtonText: string;
  micError: MicErrorKind | null;
  onStartCall: () => void;
  onRetryCall: () => void;
}

export function WelcomeView({
  status,
  startButtonText,
  micError,
  onStartCall,
  onRetryCall,
  ref,
}: React.ComponentProps<'div'> & WelcomeViewProps) {
  if (status === 'mic-error') {
    const copy = MIC_ERROR_COPY[micError ?? 'generic'];

    return (
      <div
        ref={ref}
        className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-6 py-8"
      >
        <div className="bg-card text-card-foreground w-full max-w-sm rounded-3xl border p-6 text-center shadow-sm">
          <div
            className="mx-auto flex size-16 items-center justify-center rounded-full"
            style={{ backgroundColor: `${VIDYA_COLORS.micError}1a`, color: VIDYA_COLORS.micError }}
          >
            <Mic2 className="size-8" aria-hidden />
          </div>

          <h2 className="mt-4 text-lg leading-6 font-semibold">{copy.title}</h2>
          <p className="text-muted-foreground mt-2 text-sm leading-5">{copy.description}</p>

          <ol className="mt-5 space-y-3 text-left">
            {copy.steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={{ backgroundColor: `${VIDYA_COLORS.connecting}1f`, color: '#92400E' }}
                >
                  {index + 1}
                </span>
                <span className="text-muted-foreground text-sm leading-5">{step}</span>
              </li>
            ))}
          </ol>

          <p className="text-muted-foreground mx-auto mt-5 flex max-w-[260px] items-start gap-2 text-xs">
            <LockKeyhole className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {copy.hint}
          </p>

          <Button
            type="button"
            onClick={onRetryCall}
            className="mt-7 h-12 w-full rounded-full bg-gradient-to-br from-amber-500 to-orange-600 text-base font-semibold hover:from-amber-600 hover:to-orange-700"
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-8" ref={ref}>
      <motion.button
        type="button"
        onClick={onStartCall}
        disabled={status === 'connecting'}
        aria-live="polite"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={
          status === 'connecting' ? { opacity: 1, scale: 1 } : { opacity: 1, scale: [1, 1.03, 1] }
        }
        transition={
          status === 'connecting'
            ? { duration: 0.25 }
            : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
        }
        className="flex min-h-15 w-full max-w-sm cursor-pointer items-center justify-center gap-3 rounded-full px-8 text-center text-lg font-semibold text-white shadow-2xl transition-transform focus-visible:ring-4 focus-visible:ring-amber-300 focus-visible:ring-offset-2 active:scale-95 disabled:cursor-wait disabled:opacity-90 disabled:active:scale-100"
        style={{
          background:
            status === 'connecting'
              ? `linear-gradient(135deg, ${VIDYA_COLORS.connecting}, #B45309)`
              : 'linear-gradient(135deg, #F59E0B, #D97706)',
        }}
      >
        {status === 'connecting' ? (
          <>
            <Loader className="size-5 animate-spin" aria-hidden />
            Connecting to Vidya…
          </>
        ) : (
          startButtonText
        )}
      </motion.button>
    </div>
  );
}
