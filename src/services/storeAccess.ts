import type { StoreItem } from '../data/stores';

const STORAGE_KEY = 'rua_viva_vitrine_auth_v1';

export type StoreAuthorizationMap = Record<string, boolean>;

export function loadStoreAuthorizationMap(): StoreAuthorizationMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: StoreAuthorizationMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'boolean') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveStoreAuthorizationMap(map: StoreAuthorizationMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function isStoreVitrineAuthorized(
  store: StoreItem,
  authMap: StoreAuthorizationMap
): boolean {
  const effectivePlan = store.plan ?? store.planTier ?? 'basico';
  if (effectivePlan === 'free') {
    return false;
  }
  if (store.vitrineAutorizada === true) {
    return true;
  }
  if (typeof authMap[store.id] === 'boolean') {
    return authMap[store.id];
  }
  return store.vitrineAutorizada !== false;
}

const INSTAGRAM_STORAGE_KEY = 'rua_viva_store_instagram_v1';

export type StoreInstagramMap = Record<string, string | null>;

export function loadStoreInstagramMap(): StoreInstagramMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(INSTAGRAM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: StoreInstagramMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' || v === null) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveStoreInstagramMap(map: StoreInstagramMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INSTAGRAM_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}
