'use client';

import { Loader, LockKeyhole, Mic2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { type MicErrorKind, VIDYA_PALETTE } from '@/hooks/useVidyaSession';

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

function BrandHeader() {
  return (
    <header className="flex items-center justify-between px-4 pt-4 md:px-6">
      <span
        className="font-mono text-sm font-bold tracking-[0.26em] uppercase"
        style={{ color: VIDYA_PALETTE.amber }}
      >
        Vidya
      </span>
      <span
        className="font-mono text-[11px] tracking-[0.22em] uppercase"
        style={{ color: VIDYA_PALETTE.creamDim }}
      >
        voice tutor
      </span>
    </header>
  );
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
      <div ref={ref} className="relative flex h-full w-full flex-col overflow-y-auto">
        {/* Asymmetric background structure */}
        <div
          aria-hidden
          className="pointer-events-none absolute -top-28 -right-20 size-64 rounded-full border-[3px]"
          style={{ borderColor: `${VIDYA_PALETTE.amber}1f` }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-36 -left-24 size-80 rounded-full border"
          style={{ borderColor: `${VIDYA_PALETTE.amber}14` }}
        />

        <BrandHeader />

        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-6">
          <div
            className="w-full max-w-sm rounded-3xl border p-6"
            style={{
              backgroundColor: `${VIDYA_PALETTE.panel}`,
              borderColor: `${VIDYA_PALETTE.amber}2e`,
            }}
          >
            <div
              className="mx-auto flex size-16 items-center justify-center rounded-full"
              style={{ backgroundColor: `${VIDYA_PALETTE.amber}1f`, color: VIDYA_PALETTE.amber }}
            >
              <Mic2 className="size-8" aria-hidden />
            </div>

            <h2
              className="mt-4 text-lg leading-6 font-semibold"
              style={{ color: VIDYA_PALETTE.cream }}
            >
              {copy.title}
            </h2>
            <p className="mt-2 text-sm leading-5" style={{ color: VIDYA_PALETTE.creamDim }}>
              {copy.description}
            </p>

            <ol className="mt-5 space-y-3 text-left">
              {copy.steps.map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span
                    className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold"
                    style={{
                      backgroundColor: `${VIDYA_PALETTE.amber}2b`,
                      color: VIDYA_PALETTE.amber,
                    }}
                  >
                    {index + 1}
                  </span>
                  <span className="text-sm leading-5" style={{ color: VIDYA_PALETTE.creamDim }}>
                    {step}
                  </span>
                </li>
              ))}
            </ol>

            <p
              className="mx-auto mt-5 flex max-w-[260px] items-start gap-2 text-xs"
              style={{ color: VIDYA_PALETTE.creamDim }}
            >
              <LockKeyhole className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {copy.hint}
            </p>

            <Button
              type="button"
              onClick={onRetryCall}
              className="mt-7 h-12 w-full rounded-full font-mono text-sm font-bold tracking-[0.14em] uppercase"
            >
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative flex h-full w-full flex-col">
      {/* Asymmetric background structure */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-28 -left-24 size-64 rounded-full border-[3px]"
        style={{ borderColor: `${VIDYA_PALETTE.amber}1f` }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-28 -bottom-40 size-96 rounded-full border"
        style={{ borderColor: `${VIDYA_PALETTE.amber}12` }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 size-80 -translate-x-1/2 -translate-y-[70%] rounded-full blur-3xl"
        style={{ backgroundColor: `${VIDYA_PALETTE.amber}17` }}
      />

      <BrandHeader />

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-10">
        <motion.button
          type="button"
          onClick={onStartCall}
          disabled={status === 'connecting'}
          aria-live="polite"
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={
            status === 'connecting'
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 1, y: 0, scale: [1, 1.015, 1] }
          }
          transition={
            status === 'connecting'
              ? { duration: 0.25 }
              : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
          }
          className="focus-visible:ring-offset-background flex min-h-16 w-full max-w-md cursor-pointer items-center justify-center gap-3 rounded-full px-8 text-center font-mono text-base font-bold tracking-[0.12em] uppercase shadow-2xl transition-[filter,transform] duration-200 focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-wait disabled:active:scale-100 sm:text-lg"
          style={{
            backgroundColor: VIDYA_PALETTE.amber,
            color: VIDYA_PALETTE.ink,
            boxShadow: `0 0 0 1px ${VIDYA_PALETTE.amber}4d, 0 12px 44px -10px ${VIDYA_PALETTE.amber}99`,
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

        {status === 'ready' && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.6 }}
            className="mt-5 max-w-xs text-center font-mono text-[11px] tracking-[0.18em] uppercase"
            style={{ color: VIDYA_PALETTE.creamDim }}
          >
            talk · listen · learn
          </motion.p>
        )}
      </div>
    </div>
  );
}
