/**
 * draftStore.ts — Administrador unificado y desacoplado de borradores locales por módulo ('core' | 'plt').
 *
 * Principios clave:
 *  - Write-on-Dirty: solo persiste un borrador en localStorage cuando existe diferencia real
 *    respecto al snapshot baseline de BD (o cuando origin === 'new' / hay delta externo como fotos).
 *  - Auto-limpieza: si el usuario edita y luego revierte al valor original (o guarda / descarta),
 *    el borrador y la entrada en pendientes se eliminan automáticamente.
 *  - Aislamiento total entre 'core' (Logueo/Mapeo) y 'plt' (Ensayos PLT).
 */

import {
  canonicalEqual,
  computeCanonicalHash,
  type PersistenceOrigin,
  type PersistenceScope,
} from './canonical';

export interface DraftEnvelope<T = unknown> {
  schemaVersion: 1;
  app: string;
  scope: PersistenceScope;
  entityId: string;
  origin: PersistenceOrigin;
  baseline: T | null;
  baselineHash: string | null;
  draft: T;
  draftHash: string;
  updatedAt: number;
}

export interface SyncDraftParams<T, C = unknown> {
  entityId: string;
  scope: PersistenceScope;
  origin: PersistenceOrigin;
  baseline: T | null;
  draft: T;
  canonicalize: (value: T) => C;
  hasExternalDelta?: boolean;
}

export interface SyncDraftResult {
  isDirty: boolean;
  draftHash: string;
  baselineHash: string | null;
}

export interface DraftStore {
  getPendingIds: (scope: PersistenceScope) => string[];
  getDraft: <T = unknown>(scope: PersistenceScope, entityId: string) => DraftEnvelope<T> | null;
  syncDraft: <T, C = unknown>(params: SyncDraftParams<T, C>) => SyncDraftResult;
  markCleanSaved: <T, C = unknown>(
    scope: PersistenceScope,
    entityId: string,
    canonicalSource: T,
    canonicalize: (value: T) => C
  ) => { snapshotHash: string };
  discardDraft: (scope: PersistenceScope, entityId: string) => DraftEnvelope | null;
  discardAllDrafts: (scope: PersistenceScope) => DraftEnvelope[];
  renameEntityDraft: (scope: PersistenceScope, oldId: string, newId: string) => void;
}

const normEntityId = (id: string): string => String(id || '').trim().toUpperCase();

function readJson<T>(key: string): T | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeKey(key: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function createDraftStore(appNamespace: string): DraftStore {
  const ns = appNamespace.trim().toLowerCase();
  const pendingKey = (scope: PersistenceScope) => `${ns}_pending_${scope}_v1`;
  const draftKey = (scope: PersistenceScope, entityId: string) =>
    `${ns}_draft_${scope}_${normEntityId(entityId)}`;

  const readPendingList = (scope: PersistenceScope): string[] => {
    const parsed = readJson<unknown>(pendingKey(scope));
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const item of parsed) {
      const id = normEntityId(String(item || ''));
      if (id && !seen.has(id)) {
        seen.add(id);
        clean.push(id);
      }
    }
    return clean;
  };

  const addPending = (scope: PersistenceScope, entityId: string) => {
    const id = normEntityId(entityId);
    if (!id) return;
    const list = readPendingList(scope);
    if (!list.includes(id)) {
      writeJson(pendingKey(scope), [...list, id]);
    }
  };

  const removePending = (scope: PersistenceScope, entityId: string) => {
    const id = normEntityId(entityId);
    if (!id) return;
    const list = readPendingList(scope);
    if (list.includes(id)) {
      const next = list.filter((x) => x !== id);
      if (next.length === 0) {
        removeKey(pendingKey(scope));
      } else {
        writeJson(pendingKey(scope), next);
      }
    }
  };

  const getDraft = <T = unknown>(scope: PersistenceScope, entityId: string): DraftEnvelope<T> | null => {
    const id = normEntityId(entityId);
    if (!id) return null;
    const env = readJson<DraftEnvelope<T>>(draftKey(scope, id));
    if (!env || env.schemaVersion !== 1 || env.scope !== scope) return null;
    return env;
  };

  const syncDraft = <T, C = unknown>({
    entityId,
    scope,
    origin,
    baseline,
    draft,
    canonicalize,
    hasExternalDelta = false,
  }: SyncDraftParams<T, C>): SyncDraftResult => {
    const id = normEntityId(entityId);
    if (!id) {
      return { isDirty: false, draftHash: 'null', baselineHash: null };
    }

    const canonDraft = canonicalize(draft);
    const draftHash = computeCanonicalHash(canonDraft);
    const canonBase = baseline !== null ? canonicalize(baseline) : null;
    const baselineHash = canonBase !== null ? computeCanonicalHash(canonBase) : null;

    const dataChanged =
      origin === 'new' && baselineHash === null
        ? true
        : baselineHash !== null
          ? draftHash !== baselineHash && !canonicalEqual(canonDraft, canonBase)
          : false;

    const isDirty = dataChanged || hasExternalDelta;

    if (isDirty) {
      const envelope: DraftEnvelope<T> = {
        schemaVersion: 1,
        app: ns,
        scope,
        entityId: id,
        origin,
        baseline,
        baselineHash,
        draft,
        draftHash,
        updatedAt: Date.now(),
      };
      writeJson(draftKey(scope, id), envelope);
      addPending(scope, id);
    } else {
      removeKey(draftKey(scope, id));
      removePending(scope, id);
    }

    return { isDirty, draftHash, baselineHash };
  };

  const markCleanSaved = <T, C = unknown>(
    scope: PersistenceScope,
    entityId: string,
    canonicalSource: T,
    canonicalize: (value: T) => C
  ) => {
    const id = normEntityId(entityId);
    const snapshotHash = computeCanonicalHash(canonicalize(canonicalSource));
    if (id) {
      removeKey(draftKey(scope, id));
      removePending(scope, id);
    }
    return { snapshotHash };
  };

  const discardDraft = (scope: PersistenceScope, entityId: string): DraftEnvelope | null => {
    const id = normEntityId(entityId);
    if (!id) return null;
    const existing = getDraft(scope, id);
    removeKey(draftKey(scope, id));
    removePending(scope, id);
    return existing;
  };

  const discardAllDrafts = (scope: PersistenceScope): DraftEnvelope[] => {
    const ids = readPendingList(scope);
    const removed: DraftEnvelope[] = [];
    for (const id of ids) {
      const env = getDraft(scope, id);
      if (env) removed.push(env);
      removeKey(draftKey(scope, id));
    }
    removeKey(pendingKey(scope));
    return removed;
  };

  const renameEntityDraft = (scope: PersistenceScope, oldId: string, newId: string) => {
    const cleanOld = normEntityId(oldId);
    const cleanNew = normEntityId(newId);
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) return;
    const oldDraft = getDraft(scope, cleanOld);
    if (oldDraft) {
      writeJson(draftKey(scope, cleanNew), { ...oldDraft, entityId: cleanNew, updatedAt: Date.now() });
      removeKey(draftKey(scope, cleanOld));
      removePending(scope, cleanOld);
      addPending(scope, cleanNew);
    }
  };

  return {
    getPendingIds: readPendingList,
    getDraft,
    syncDraft,
    markCleanSaved,
    discardDraft,
    discardAllDrafts,
    renameEntityDraft,
  };
}
