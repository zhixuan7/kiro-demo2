import { useCallback, useEffect, useRef, useState } from 'react';
import { getPoll } from './api';
import type { PollView } from './types';

export function usePoll(intervalMs = 2000) {
  const [poll, setPoll] = useState<PollView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const p = await getPoll();
      if (alive.current) { setPoll(p); setError(null); }
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    refresh();
    const t = setInterval(() => { if (!document.hidden) refresh(); }, intervalMs);
    return () => { alive.current = false; clearInterval(t); };
  }, [refresh, intervalMs]);

  return { poll, error, refresh, setPoll };
}
