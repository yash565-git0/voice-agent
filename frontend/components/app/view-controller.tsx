'use client';

import { AnimatePresence, motion } from 'motion/react';
import type { AppConfig } from '@/app-config';
import { VidyaSessionView } from '@/components/app/vidya-session-view';
import { WelcomeView } from '@/components/app/welcome-view';
import { useVidyaSession } from '@/hooks/useVidyaSession';

const MotionWelcomeView = motion.create(WelcomeView);
const MotionSessionView = motion.create(VidyaSessionView);

const VIEW_MOTION_PROPS = {
  variants: {
    visible: {
      opacity: 1,
    },
    hidden: {
      opacity: 0,
    },
  },
  initial: 'hidden',
  animate: 'visible',
  exit: 'hidden',
  transition: {
    duration: 0.5,
    ease: 'linear',
  },
};

interface ViewControllerProps {
  appConfig: AppConfig;
}

export function ViewController({ appConfig }: ViewControllerProps) {
  const { status, micError, start, stop, retry } = useVidyaSession();

  const isEntry = status === 'ready' || status === 'connecting' || status === 'mic-error';
  const isLive = status === 'listening' || status === 'speaking' || status === 'ended';

  return (
    <AnimatePresence mode="wait">
      {/* Ready / Connecting / Mic error — pre-call screens */}
      {isEntry && (
        <MotionWelcomeView
          key="welcome"
          {...VIEW_MOTION_PROPS}
          status={status}
          startButtonText={appConfig.startButtonText}
          micError={micError}
          onStartCall={start}
          onRetryCall={retry}
        />
      )}
      {/* Listening / Speaking / Ended — live call screens */}
      {isLive && (
        <MotionSessionView
          key="session-view"
          {...VIEW_MOTION_PROPS}
          status={status}
          onEnd={stop}
          onRestart={start}
          className="fixed inset-0"
        />
      )}
    </AnimatePresence>
  );
}
