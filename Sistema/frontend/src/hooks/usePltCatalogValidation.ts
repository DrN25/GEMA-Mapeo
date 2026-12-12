import { useEffect, useState } from 'react';
import { pltCatalogRows, validatePltCatalogs } from '../services/pltValidationApi';
import type { PltCatalogValidation } from '../services/pltValidationApi';

export function usePltCatalogValidation(apiBase: string, rows: any[], enabled: boolean) {
  const key = enabled && rows.length ? JSON.stringify([apiBase, pltCatalogRows(rows)]) : '';
  const [state, setState] = useState<{key: string; result?: PltCatalogValidation; error?: string}>({key:''});
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    let current = true;
    const [base, draft] = JSON.parse(key);
    const timer = setTimeout(() => {
      validatePltCatalogs(base, draft, controller.signal).then(result => {
        if (current) setState({key, result});
      }).catch((error: unknown) => {
        if (current) setState({key, error:error instanceof Error ? error.message : 'Validación PLT no disponible.'});
      });
    }, 300);
    return () => {current = false; clearTimeout(timer); controller.abort();};
  }, [key]);
  const fresh = !!key && state.key === key;
  return {result:fresh ? state.result : undefined, error:fresh ? state.error : undefined,
    pending:!!key && (!fresh || (!state.result && !state.error))};
}
