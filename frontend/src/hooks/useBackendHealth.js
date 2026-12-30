import { useCallback, useEffect, useRef, useState } from 'react';
import { checkAiHealth, checkBackendHealth } from '../services/api.js';

const POLL_INTERVAL_MS = 15000;

const INITIAL_AI_STATE = {
  status: 'unknown', // 'checking' | 'configured' | 'not_configured' | 'unavailable' | 'error' | 'unknown'
  configured: false,
  verified: false,
  model: null,
  errorCode: null,
  message: 'Waiting for backend connection.',
};

export function useBackendHealth() {
  const [health, setHealth] = useState({
    backendStatus: 'checking', // 'checking' | 'online' | 'offline'
    backendError: null,
    backendErrorCode: null,
    lastCheckedAt: null,
    ai: INITIAL_AI_STATE,
  });

  const mountedRef = useRef(true);
  const seqRef = useRef(0);
  const controllerRef = useRef(null);
  const lastBackendStatusRef = useRef('checking');

  const abortPending = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
  }, []);

  const runCheck = useCallback(
    async ({ showChecking = false, forceAiCheck = false, verifyAi = false } = {}) => {
      abortPending();
      const controller = new AbortController();
      controllerRef.current = controller;
      const seq = ++seqRef.current;

      if (showChecking && mountedRef.current) {
        setHealth((prev) => ({
          ...prev,
          backendStatus: 'checking',
          backendError: null,
          backendErrorCode: null,
        }));
      }

      const backendRes = await checkBackendHealth({ signal: controller.signal });
      if (!mountedRef.current || seq !== seqRef.current || backendRes.status === 'aborted') {
        return;
      }

      const wasOnline = lastBackendStatusRef.current === 'online';
      lastBackendStatusRef.current = backendRes.status;

      if (backendRes.status !== 'online') {
        setHealth({
          backendStatus: 'offline',
          backendError: backendRes.error,
          backendErrorCode: backendRes.errorCode,
          lastCheckedAt: new Date().toISOString(),
          ai: {
            ...INITIAL_AI_STATE,
            message: 'Backend API is offline; Gemini AI status cannot be queried.',
          },
        });
        return;
      }

      // Immediately mark Backend API Online independent of Gemini AI readiness.
      const shouldCheckAi = forceAiCheck || verifyAi || !wasOnline;
      setHealth((prev) => ({
        backendStatus: 'online',
        backendError: null,
        backendErrorCode: null,
        lastCheckedAt: new Date().toISOString(),
        ai: shouldCheckAi
          ? { ...prev.ai, status: 'checking', message: verifyAi ? 'Verifying live Gemini API access...' : 'Checking Gemini configuration...' }
          : prev.ai,
      }));

      if (!shouldCheckAi) return;

      const aiRes = await checkAiHealth({ verify: verifyAi, signal: controller.signal });
      if (!mountedRef.current || seq !== seqRef.current || aiRes.status === 'aborted') {
        return;
      }

      setHealth((prev) => ({
        ...prev,
        ai: aiRes,
      }));
    },
    [abortPending]
  );

  const refreshHealth = useCallback(
    () => runCheck({ showChecking: true, forceAiCheck: true, verifyAi: false }),
    [runCheck]
  );

  const verifyAiStatus = useCallback(
    () => runCheck({ showChecking: false, forceAiCheck: true, verifyAi: true }),
    [runCheck]
  );

  useEffect(() => {
    mountedRef.current = true;
    runCheck({ showChecking: true, forceAiCheck: true, verifyAi: false });

    const intervalId = setInterval(() => {
      if (!document.hidden) {
        // Periodic check hits ONLY lightweight GET /health (never calls Gemini unless transitioning online).
        runCheck({ showChecking: false, forceAiCheck: false, verifyAi: false });
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (!document.hidden) {
        runCheck({ showChecking: false, forceAiCheck: false, verifyAi: false });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      mountedRef.current = false;
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      abortPending();
    };
  }, [runCheck, abortPending]);

  return { health, refreshHealth, verifyAiStatus };
}
