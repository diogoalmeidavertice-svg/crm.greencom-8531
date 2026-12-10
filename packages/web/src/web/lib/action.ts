import { useState } from 'react';
import { errMessage } from '../components/crm-ui';
import { useRefresh } from '../queries/crm';

export function useAction(onComplete?: (message: string) => void) {
  const refresh = useRefresh();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return { busy, error, run: async (work: () => Promise<unknown>, message?: string) => {
    setBusy(true); setError('');
    try { await work(); if (message) { await refresh(); onComplete?.(message); } }
    catch (err) { setError(errMessage(err)); }
    finally { setBusy(false); }
  }};
}
export const str = (data: FormData, name: string) => String(data.get(name) ?? '').trim();
