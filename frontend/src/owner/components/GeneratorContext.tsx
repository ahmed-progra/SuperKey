import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../api/services';
import { ApiError } from '../api/client';
import type { Generator } from '../api/types';
import { errText } from '../hooks/useAsync';

interface Ctx {
  generator: Generator | null;
  loading: boolean;
  error: string | null;
  unread: number;
  reload: () => void;
  setGenerator: (g: Generator) => void;
  refreshUnread: () => void;
}
const C = createContext<Ctx>(null as unknown as Ctx);
export const useGenerator = () => useContext(C);

export function GeneratorProvider({ children }: { children: ReactNode }) {
  const [generator, setGenerator] = useState<Generator | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);

  const refreshUnread = useCallback(() => {
    api.getNotifications().then((n) => setUnread(n.filter((x) => !x.read).length)).catch(() => setUnread(0));
  }, []);
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    api.getMyGenerator()
      .then((g) => { setGenerator(g); refreshUnread(); })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setGenerator(null); // not registered yet
        else setError(errText(e));
      })
      .finally(() => setLoading(false));
  }, [refreshUnread]);
  useEffect(reload, [reload]);

  return <C.Provider value={{ generator, loading, error, unread, reload, setGenerator, refreshUnread }}>{children}</C.Provider>;
}
