'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MediaDeviceFailure } from 'livekit-client';
import { useAgent, useSessionContext } from '@livekit/components-react';

/**
 * The states the Vidya UI renders. Each maps 1:1 to a screen:
 *  - ready:      not connected yet, show the big "Start" action.
 *  - connecting: room + agent are being connected, action shows a spinner.
 *  - listening:  agent is waiting on the user's voice, show the mic visualizer.
 *  - speaking:   agent audio is playing out, show the speaking visualizer.
 *  - ended:      session finished, show "Start Again" to rejoin cleanly.
 *  - mic-error:  microphone could not be started (eg permission denied).
 */
export type VidyaStatus = 'ready' | 'connecting' | 'listening' | 'speaking' | 'ended' | 'mic-error';

/** Normalized, jargon-free reason a call could not start. */
export type MicErrorKind = 'permission-denied' | 'device-in-use' | 'device-not-found' | 'generic';

/**
 * Vidya's identity: one warm amber on deep charcoal ink. All UI states are just
 * different opacities/shades of this one accent (never unrelated hues) so the
 * product reads as designed rather than templated.
 */
export const VIDYA_PALETTE = {
  ink: '#17130E',
  panel: '#211A12',
  line: '#463A26',
  cream: '#F5E8D0',
  creamDim: '#B4A27C',
  amber: '#E8A33D',
  amberBright: '#F6C061',
  amberDeep: '#C97616',
} as const;

type Phase = 'idle' | 'connecting' | 'active' | 'ended';

function normalizeMicError(error: unknown): MicErrorKind {
  const failure = MediaDeviceFailure.getFailure(error);

  switch (failure) {
    case MediaDeviceFailure.PermissionDenied:
      return 'permission-denied';
    case MediaDeviceFailure.DeviceInUse:
      return 'device-in-use';
    case MediaDeviceFailure.NotFound:
      return 'device-not-found';
    default:
      // Anything else (token fetch, network, unknown mic problem).
      return 'generic';
  }
}

export interface UseVidyaSessionReturn {
  /**
   * Current UI state, semantically derived from the LiveKit session + agent state.
   * `mic-error` -> error message with a "Try Again" action.
   */
  status: VidyaStatus;
  /** Normalized reason the microphone/conn known last failed. */
  micError: MicErrorKind | null;
  /** Start (or restart) a session. Clears any previous error state. */
  start: () => void;
  /** End the current session and land on the "Session ended" screen. */
  stop: () => Promise<void>;
  /** Alias for `start` used by the mic-error retry button. */
  retry: () => void;
}

export function useVidyaSession(): UseVidyaSessionReturn {
  const session = useSessionContext();
  const agent = useAgent(session);

  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<MicErrorKind | null>(null);

  // Derive the lean UI state from the internal phase + agent state.
  const status: VidyaStatus = useMemo(() => {
    if (error) {
      return 'mic-error';
    }

    switch (phase) {
      case 'connecting':
        return 'connecting';
      case 'active':
        return agent.state === 'speaking' ? 'speaking' : 'listening';
      case 'ended':
        return 'ended';
      case 'idle':
      default:
        return 'ready';
    }
  }, [error, phase, agent.state]);

  // Once the agent is reachable (room + participant up), the call is "live".
  // `pre-connect-buffering` and `thinking` both mean the agent is processing the
  // user's voice, set them against the listening screen.
  useEffect(() => {
    if (
      phase === 'connecting' &&
      (agent.state === 'pre-connect-buffering' ||
        agent.state === 'listening' ||
        agent.state === 'thinking' ||
        agent.state === 'speaking')
    ) {
      setPhase('active');
    }
  }, [phase, agent.state]);

  // Detect the call ending: either the agent ran into a fatal error or it has
  // disconnected after we were already in an active call. Also cover a "timeout"
  // where the agent never shows up (`connecting` -> `failed`).
  useEffect(() => {
    if (
      (phase === 'active' && (agent.state === 'failed' || agent.state === 'disconnected')) ||
      (phase === 'connecting' && agent.state === 'failed')
    ) {
      setPhase('ended');
    }
  }, [phase, agent.state]);

  const connect = useCallback(async () => {
    if (phase === 'connecting') {
      return;
    }

    setError(null);
    setPhase('connecting');

    try {
      await session.start();
    } catch (error) {
      setError(normalizeMicError(error));
      // If the call over-carried a half-open room (e.g. usable mic), pull the plug.
      await session.end().catch(() => {});
    }
  }, [phase, session]);

  const start = useCallback(() => {
    void connect();
  }, [connect]);

  const retry = start;

  const stop = useCallback(async () => {
    setPhase('ended');
    await session.end().catch(() => {});
  }, [session]);

  return {
    status,
    micError: error,
    start,
    stop,
    retry,
  };
}
