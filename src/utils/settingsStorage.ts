const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Parses a raw `document.cookie` string and returns the decoded value for `key`,
 * or `null` when the cookie is not present.
 */
export function parseCookieValue(cookieHeader: string, key: string): string | null {
  if (!cookieHeader || !key) return null;
  const encodedKey = encodeURIComponent(key);
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const name = trimmed.slice(0, eqIndex).trim();
    if (name === encodedKey || name === key) {
      const rawVal = trimmed.slice(eqIndex + 1);
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

/**
 * Builds a `Set-Cookie` / `document.cookie` assignment string with a 1-year
 * persistent expiry (or immediate expiry when `value === null`).
 * Uses `SameSite=None; Secure` on HTTPS so cookies persist both on standalone
 * TV browsers (e.g. GitHub Pages) and inside embedded HTTPS preview frames,
 * and `SameSite=Lax` on local HTTP development servers.
 */
export function buildCookieAssignment(
  key: string,
  value: string | null,
  options: { isHttps?: boolean; maxAgeSeconds?: number } = {},
): string {
  const { isHttps = false, maxAgeSeconds = ONE_YEAR_SECONDS } = options;
  const encodedKey = encodeURIComponent(key);
  const sameSite = isHttps ? 'SameSite=None; Secure' : 'SameSite=Lax';
  if (value === null) {
    return `${encodedKey}=; path=/; max-age=0; ${sameSite}`;
  }
  const encodedVal = encodeURIComponent(value);
  return `${encodedKey}=${encodedVal}; path=/; max-age=${maxAgeSeconds}; ${sameSite}`;
}

function isHttpsContext(): boolean {
  try {
    return typeof window !== 'undefined' && window.location.protocol === 'https:';
  } catch {
    return false;
  }
}

function readCookie(key: string): string | null {
  try {
    if (typeof document === 'undefined') return null;
    return parseCookieValue(document.cookie || '', key);
  } catch {
    return null;
  }
}

function writeCookie(key: string, value: string | null): boolean {
  try {
    if (typeof document === 'undefined') return false;
    document.cookie = buildCookieAssignment(key, value, {
      isHttps: isHttpsContext(),
    });
    return true;
  } catch {
    return false;
  }
}

export function readLocalStorageItem(key: string): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocalStorageItem(key: string, value: string | null): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads a persisted signage setting from browser cookies first, falling back to
 * localStorage (and migrating any legacy localStorage value into a cookie).
 */
export function readSetting(key: string): string | null {
  const fromCookie = readCookie(key);
  if (fromCookie !== null) {
    return fromCookie;
  }
  const fromStorage = readLocalStorageItem(key);
  if (fromStorage !== null) {
    writeCookie(key, fromStorage);
  }
  return fromStorage;
}

/**
 * Saves a signage setting to a persistent 1-year browser cookie and mirrors it
 * in localStorage for resilience across kiosk browser policies.
 */
export function writeSetting(key: string, value: string | null): boolean {
  const cookieOk = writeCookie(key, value);
  const storageOk = writeLocalStorageItem(key, value);
  return cookieOk || storageOk;
}
