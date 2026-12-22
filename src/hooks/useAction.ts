import { useCallback, useState } from 'react';

import { errorMessage } from '@/lib/errors';

/**
 * Ejecuta acciones contra el servidor de a una: `busy` dice cuál está en curso (para su spinner
 * y para no mandar dos veces la misma) y `error` guarda el mensaje de la última que falló.
 * Tras cada acción se llama a `after` (recargar la sala), haya salido bien o no.
 */
export function useAction(after?: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (key: string, fn: () => Promise<unknown>): Promise<boolean> => {
      if (busy) return false;
      setBusy(key);
      setError(null);
      try {
        await fn();
        return true;
      } catch (e) {
        setError(errorMessage(e));
        return false;
      } finally {
        setBusy(null);
        after?.();
      }
    },
    [busy, after],
  );

  return { busy, error, run, clearError: () => setError(null) };
}
