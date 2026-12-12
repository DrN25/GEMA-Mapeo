import { useEffect, useState } from 'react';
import { pltMaterialCatalogReady, pltMappingHeader, pltIdentityRows, validatePltIdentityPrepared } from '../services/pltIdentityValidationApi';
import type { PltCatalogValidation } from '../services/pltValidationApi';

export function usePltIdentityValidation(apiBase:string,rows:any[],enabled:boolean,mappingHeader:any=null) {
  const key = enabled && rows.length ? JSON.stringify([apiBase,pltIdentityRows(rows),pltMappingHeader(mappingHeader),pltMaterialCatalogReady()]) : '';
  const [state,setState] = useState<{key:string;result?:PltCatalogValidation;error?:string}>({key:''});
  useEffect(() => {
    if (!key) return;
    let current = true;
    const controller = new AbortController();
    const [base,draft,header,catalogReady] = JSON.parse(key);
    const timer = setTimeout(() => {
      validatePltIdentityPrepared(base,draft,controller.signal,'plt_preview',header,catalogReady).then(result => {
        if (current) setState({key,result});
      }).catch((error:unknown) => {
        if (current) setState({key,error:error instanceof Error ? error.message : 'Identidad PLT no disponible.'});
      });
    },300);
    return () => {current=false;clearTimeout(timer);controller.abort();};
  },[key]);
  const fresh = !!key && state.key === key;
  return {result:fresh ? state.result : undefined,error:fresh ? state.error : undefined,
    pending:!!key && (!fresh || (!state.result && !state.error))};
}
