/**
 * hashUtils.ts — Hashing canónico para GEMA-Mapeo (delegado al núcleo canonical.ts).
 */
import {
  canonicalEqual as sharedCanonicalEqual,
  canonicalStringify as sharedCanonicalStringify,
  computeCanonicalHash,
  cyrb53Hex,
} from '../persistence/canonical';
import {
  canonicalizePltIrregularRows,
  canonicalizeWindowCore,
  computePltIrregularHash,
  computeWindowCoreHash,
  type WindowCoreLike,
} from '../persistence/mapeoSpecs';

export { computePltIrregularHash, computeWindowCoreHash };

export function fastHashString(str: string): string {
  return cyrb53Hex(str, 0x811c9dc5);
}

export function canonicalStringify(val: any): string {
  return sharedCanonicalStringify(val);
}

export function fastHashObject(obj: any): string {
  if (obj && typeof obj === 'object' && 'header' in obj && 'joints' in obj) {
    return computeWindowCoreHash(obj as WindowCoreLike);
  }
  if (Array.isArray(obj)) {
    return computePltIrregularHash(obj);
  }
  return computeCanonicalHash(obj);
}

export function canonicalEqual(a: any, b: any): boolean {
  if (a && b && typeof a === 'object' && 'header' in a && 'joints' in a && 'header' in b && 'joints' in b) {
    return sharedCanonicalEqual(
      canonicalizeWindowCore(a as WindowCoreLike),
      canonicalizeWindowCore(b as WindowCoreLike)
    );
  }
  return sharedCanonicalEqual(a, b);
}
