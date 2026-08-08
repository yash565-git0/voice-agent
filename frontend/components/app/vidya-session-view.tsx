'use client';

import { GraduationCap, PhoneOff, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type AgentState,
  type TrackReference,
  useMultibandTrackVolume,
  useSessionContext,
  useSessionMessages,
  useVoiceAssistant,
} from '@livekit/components-react';
import { AgentAudioVisualizerRadial } from '@/components/agents-ui/agent-audio-visualizer-radial';
import { AgentChatTranscript } from '@/components/agents-ui/agent-chat-transcript';
import { Button } from '@/components/ui/button';
import { VIDYA_PALETTE } from '@/hooks/useVidyaSession';
import { cn } from '@/lib/shadcn/utils';

const STATE_MOTION_PROPS = {
  initial: { opacity: 0, scale: 0.92, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.92, y: 8 },
  transition: { duration: 0.28, ease: 'easeOut' },
};

const LISTENING_BARS = 9;

/** Per-state look, all derived from the single amber accent. */
const STATE_META = {
  listening: {
    label: 'Listening',
    cue: 'Listening to you',
    accent: VIDYA_PALETTE.amber,
    accentSoft: '#E8A33D',
  },
  speaking: {
    label: 'Speaking',
    cue: 'Vidya is speaking',
    accent: VIDYA_PALETTE.amberBright,
    accentSoft: '#F6C061',
  },
  ended: {
    label: 'Ended',
    cue: 'Session ended',
    accent: '#C99B52',
    accentSoft: '#8A6B35',
  },
} as const;

/**
 * Live audio-reactive meter tied to the local user's microphone. Bars grow with
 * the hop mic level, giving the learner immediate proof they're being heard.
 */
function MicInputVisualizer({
  audioTrack,
  color,
  className,
}: {
  audioTrack?: TrackReference;
  color: string;
  className?: string;
}) {
  const volumeBands = useMultibandTrackVolume(audioTrack, {
    bands: LISTENING_BARS,
    loPass: 100,
    hiPass: 600,
  });

  return (
    <div
      aria-hidden
      className={cn('flex h-44 items-end justify-center gap-3', className)}
      style={{ color }}
    >
      {volumeBands.map((level, index) => (
        <motion.div
          key={index}
          initial={false}
          animate={{ height: `${8 + Math.min(1, level ?? 0) * 150}px` }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
          className="w-3 rounded-full"
          style={{ backgroundColor: 'currentColor' }}
        />
      ))}
    </div>
  );
}

function StateWordmark({ text, live }: { text: string; live?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      {live && (
        <span
          className="size-2 animate-pulse rounded-full"
          style={{ backgroundColor: VIDYA_PALETTE.amber }}
        />
      )}
      <span
        className="font-mono text-[11px] tracking-[0.22em] uppercase"
        style={{ color: VIDYA_PALETTE.creamDim }}
      >
        {text}
      </span>
    </span>
  );
}

function LiveTranscript({ agentState }: { agentState: AgentState }) {
  const session = useSessionContext();
  const { messages } = useSessionMessages(session);

  return (
    <div
      className="rounded-2xl border px-2.5 pt-2 pb-1.5"
      style={{ borderColor: `${VIDYA_PALETTE.amber}26`, backgroundColor: `${VIDYA_PALETTE.panel}` }}
    >
      <StateWordmark text="Live transcript" />
      <div className="mt-1.5 flex h-36 flex-col md:h-40">
        {messages.length > 0 ? (
          <AgentChatTranscript
            agentState={agentState}
            messages={messages}
            className="[&_.is-user>div]:!bg-primary/15 min-h-0 [&_.is-user>div]:!rounded-xl [&_.is-user>div]:!px-3 [&_.is-user>div]:!py-2 [&>div]:!gap-2 [&>div]:!p-2"
          />
        ) : (
          <p
            className="flex h-full items-center justify-center font-mono text-[11px] tracking-[0.18em] uppercase"
            style={{ color: VIDYA_PALETTE.creamDim }}
          >
            watch the conversation here
          </p>
        )}
      </div>
    </div>
  );
}

interface VidyaSessionViewProps {
  status: 'listening' | 'speaking' | 'ended';
  onEnd: () => void;
  onRestart: () => void;
  className?: string;
}

export function VidyaSessionView({
  status,
  onEnd,
  onRestart,
  ref,
  className,
  ...props
}: React.ComponentProps<'section'> & VidyaSessionViewProps) {
  const session = useSessionContext();
  const { audioTrack, state } = useVoiceAssistant();

  const isLive = status === 'listening' || status === 'speaking';
  const meta = STATE_META[status];
  const glowColor = isLive ? meta.accent : STATE_META.ended.accentSoft;

  return (
    <section
      ref={ref}
      data-status={status}
      className={cn('bg-background relative h-full w-full overflow-hidden', className)}
      {...props}
    >
      {/* Ambient state glow, in the one accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-colors duration-700"
        style={{
          background: `radial-gradient(58% 52% at 50% 40%, ${glowColor}2b, transparent 72%)`,
        }}
      />
      {/* Asymmetric background structure */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-16 size-56 rounded-full border-[3px]"
        style={{ borderColor: `${meta.accent}1c` }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full border"
        style={{ borderColor: `${meta.accent}14` }}
      />

      {/* Header */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-3.5 md:px-6">
        <span
          className="font-mono text-sm font-bold tracking-[0.26em] uppercase"
          style={{ color: VIDYA_PALETTE.amber }}
        >
          Vidya
        </span>
        <StateWordmark text={meta.label} live={isLive} />
      </header>

      {/* Central stage */}
      <div className="absolute inset-x-0 top-16 bottom-44 flex items-center justify-center px-6">
        <AnimatePresence mode="wait">
          {status === 'listening' && (
            <motion.div
              key="listening"
              {...STATE_MOTION_PROPS}
              className="flex flex-col items-center gap-6"
            >
              <MicInputVisualizer
                color={VIDYA_PALETTE.amber}
                audioTrack={session.local.microphoneTrack}
              />
              <StatusCue label={STATE_META.listening.cue} color={VIDYA_PALETTE.amber} />
            </motion.div>
          )}

          {status === 'speaking' && (
            <motion.div
              key="speaking"
              {...STATE_MOTION_PROPS}
              className="flex flex-col items-center gap-6"
            >
              <motion.div
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                className="relative"
              >
                <div
                  aria-hidden
                  className="absolute inset-0 -m-3 rounded-full border"
                  style={{ borderColor: `${VIDYA_PALETTE.amberBright}30` }}
                />
                <AgentAudioVisualizerRadial
                  state="speaking"
                  size="lg"
                  barCount={24}
                  color={VIDYA_PALETTE.amberBright}
                  audioTrack={audioTrack}
                  className="size-[240px] md:size-[300px]"
                />
              </motion.div>
              <StatusCue label={STATE_META.speaking.cue} color={VIDYA_PALETTE.amberBright} />
            </motion.div>
          )}

          {status === 'ended' && (
            <motion.div
              key="ended"
              {...STATE_MOTION_PROPS}
              className="flex flex-col items-center text-center"
            >
              <div
                className="flex size-20 items-center justify-center rounded-full"
                style={{
                  backgroundColor: `${STATE_META.ended.accent}1a`,
                  color: STATE_META.ended.accent,
                }}
              >
                <GraduationCap className="size-10" aria-hidden />
              </div>
              <span
                className="mt-5 font-mono text-sm font-bold tracking-[0.2em] uppercase"
                style={{ color: VIDYA_PALETTE.cream }}
              >
                Session ended
              </span>
              <p
                className="mt-2 max-w-[260px] text-sm leading-5"
                style={{ color: VIDYA_PALETTE.creamDim }}
              >
                Great work today! Tap below whenever you are ready to start again.
              </p>
              <Button
                type="button"
                onClick={onRestart}
                className="mt-7 h-12 w-full max-w-[280px] rounded-full font-mono text-sm font-bold tracking-[0.14em] uppercase"
              >
                <RotateCcw className="size-4" aria-hidden />
                Start Again
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Live transcript — secondary panel, never the hero */}
      <AnimatePresence>
        {isLive && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ delay: 0.2, duration: 0.3 }}
            className="absolute inset-x-3 bottom-24 z-10 md:inset-x-6"
          >
            <LiveTranscript agentState={state} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* End-call action */}
      <AnimatePresence>
        {isLive && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ delay: 0.3, duration: 0.25 }}
            className="absolute inset-x-0 bottom-4 z-20 flex flex-col items-center gap-1.5"
          >
            <button
              type="button"
              aria-label="End call"
              title="End call"
              onClick={onEnd}
              className="focus-visible:ring-offset-background flex size-16 items-center justify-center rounded-full font-mono text-[11px] font-bold uppercase shadow-xl transition-[filter,transform] duration-150 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-95"
              style={{
                backgroundColor: VIDYA_PALETTE.amber,
                color: VIDYA_PALETTE.ink,
                boxShadow: `0 8px 28px -8px ${VIDYA_PALETTE.amber}8c`,
              }}
            >
              <PhoneOff className="size-6" aria-hidden />
            </button>
            <span
              className="font-mono text-[10px] tracking-[0.2em] uppercase"
              style={{ color: VIDYA_PALETTE.creamDim }}
            >
              End call
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function StatusCue({ label, color }: { label: string; color: string }) {
  return (
    <span
      className="inline-flex min-h-10 items-center justify-center rounded-full px-6 font-mono text-sm font-bold tracking-[0.16em] uppercase"
      style={{ backgroundColor: `${color}1f`, color }}
    >
      {label}
    </span>
  );
}
