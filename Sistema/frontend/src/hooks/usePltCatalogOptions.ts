import { useEffect, useState, useMemo } from 'react';
import { loadPltCatalogs, pltCatalogOptions } from '../services/pltValidationApi';
import type { PltCatalogData } from '../services/pltValidationApi';

export function usePltCatalogOptions(apiBase: string) {
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([apiBase, attempt]);
  const [state, setState] = useState<{key: string; data?: PltCatalogData; error?: string}>({key:''});
  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    loadPltCatalogs(apiBase, controller.signal).then(data => {
      if (current) setState({key,data});
    }).catch((error: unknown) => {
      if (current) setState({key,error:error instanceof Error ? error.message : 'Opciones PLT no disponibles.'});
    });
    return () => {current = false; controller.abort();};
  }, [key, apiBase]);
  const fresh = state.key === key;
  const data = fresh ? state.data : undefined;
  const options = useMemo(() => data ? pltCatalogOptions(data) : undefined, [data]);
  return {data, options,
    error:fresh ? state.error : undefined, pending:!fresh || (!data && !state.error),
    retry:() => setAttempt(value => value + 1)};
}
