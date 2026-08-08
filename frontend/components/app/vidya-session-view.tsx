'use client';

import { GraduationCap, PhoneOff, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type TrackReference,
  useMultibandTrackVolume,
  useSessionContext,
  useVoiceAssistant,
} from '@livekit/components-react';
import { AgentAudioVisualizerRadial } from '@/components/agents-ui/agent-audio-visualizer-radial';
import { Button } from '@/components/ui/button';
import { VIDYA_COLORS } from '@/hooks/useVidyaSession';
import { cn } from '@/lib/shadcn/utils';

const STATE_MOTION_PROPS = {
  initial: { opacity: 0, scale: 0.92 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.92 },
  transition: { duration: 0.25, ease: 'easeOut' },
};

const LISTENING_BARS = 9;

/**
 * Simple audio-reactive meter tied to the local user's microphone. Each bar grows
 * with the live mic level so the learner gets warm, immediate feedback that they
 * are being heard.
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
      className={cn('flex h-40 items-end justify-center gap-3', className)}
      style={{ color }}
    >
      {volumeBands.map((level, index) => (
        <div
          key={index}
          className="w-3 rounded-full bg-current transition-[height] duration-100 ease-out"
          style={{
            height: `${8 + Math.min(1, level ?? 0) * 140}px`,
            backgroundColor: 'currentColor',
          }}
        />
      ))}
    </div>
  );
}

interface StatusCueProps {
  color: string;
  text: string;
}

function StatusCue({ color, text }: StatusCueProps) {
  return (
    <span
      className="inline-flex min-h-9 items-center justify-center rounded-full px-5 py-1.5 text-base font-semibold"
      style={{ backgroundColor: `${color}1f`, color }}
    >
      {text}
    </span>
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
  const { audioTrack } = useVoiceAssistant();

  const isLive = status === 'listening' || status === 'speaking';
  const glowColor = isLive ? VIDYA_COLORS[status] : VIDYA_COLORS.ended;

  return (
    <section
      ref={ref}
      data-status={status}
      className={cn('bg-background relative h-full w-full overflow-hidden', className)}
      {...props}
    >
      {/* Soft state-colored glow behind the visualizer. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-colors duration-500"
        style={{
          background: `radial-gradient(58% 55% at 50% 42%, ${glowColor}24, transparent 72%)`,
        }}
      />

      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-8 px-6 pb-10">
        <AnimatePresence mode="wait">
          {status === 'listening' && (
            <motion.div
              key="listening"
              {...STATE_MOTION_PROPS}
              className="flex flex-col items-center gap-7"
            >
              <MicInputVisualizer
                color={VIDYA_COLORS.listening}
                audioTrack={session.local.microphoneTrack}
              />
              <StatusCue color={VIDYA_COLORS.listening} text="Listening to you" />
            </motion.div>
          )}

          {status === 'speaking' && (
            <motion.div
              key="speaking"
              {...STATE_MOTION_PROPS}
              className="flex flex-col items-center gap-7"
            >
              <AgentAudioVisualizerRadial
                state="speaking"
                size="lg"
                barCount={24}
                color={VIDYA_COLORS.speaking}
                audioTrack={audioTrack}
                className="size-[264px]"
              />
              <StatusCue color={VIDYA_COLORS.speaking} text="Vidya is speaking" />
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
                style={{ backgroundColor: `${VIDYA_COLORS.ended}1a`, color: VIDYA_COLORS.ended }}
              >
                <GraduationCap className="size-10" aria-hidden />
              </div>
              <h2 className="mt-5 text-xl font-semibold">Session ended</h2>
              <p className="text-muted-foreground mt-1.5 max-w-[260px] text-sm leading-5">
                Great work today! Tap below whenever you are ready to start again.
              </p>
              <Button
                type="button"
                onClick={onRestart}
                className="mt-7 h-12 w-full max-w-[280px] rounded-full bg-gradient-to-br from-amber-500 to-orange-600 text-base font-semibold hover:from-amber-600 hover:to-orange-700"
              >
                <RotateCcw className="size-4" aria-hidden />
                Start Again
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Single big end-call action while the call is live. */}
      <AnimatePresence>
        {isLive && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ delay: 0.3, duration: 0.25 }}
            className="absolute inset-x-0 bottom-5 z-20 flex justify-center"
          >
            <Button
              type="button"
              aria-label="End call"
              title="End call"
              onClick={onEnd}
              className="flex size-16 items-center justify-center rounded-full bg-red-500 shadow-xl hover:bg-red-600 focus-visible:ring-red-400 [&_svg]:size-6"
            >
              <PhoneOff aria-hidden />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
