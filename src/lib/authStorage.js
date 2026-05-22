const KEYS = {
  accessToken: 'ottcms.accessToken',
  tenantKey: 'ottcms.tenantKey',
  userEmail: 'ottcms.userEmail',
}

function readFrom(storage) {
  const accessToken = storage.getItem(KEYS.accessToken)
  if (!accessToken) return null
  return {
    accessToken,
    tenantKey: storage.getItem(KEYS.tenantKey) ?? 'demo',
    userEmail: storage.getItem(KEYS.userEmail) ?? '',
  }
}

/** Returns stored session from sessionStorage (tab) or localStorage (remember me). */
export function getStoredAuth() {
  if (typeof window === 'undefined') return null
  return readFrom(sessionStorage) ?? readFrom(localStorage)
}

export function setStoredAuth({ accessToken, tenant, email, remember = true }) {
  const primary = remember ? localStorage : sessionStorage
  const other = remember ? sessionStorage : localStorage
  for (const storage of [primary, other]) {
    storage.removeItem(KEYS.accessToken)
    storage.removeItem(KEYS.tenantKey)
    storage.removeItem(KEYS.userEmail)
  }
  primary.setItem(KEYS.accessToken, accessToken)
  primary.setItem(KEYS.tenantKey, tenant)
  primary.setItem(KEYS.userEmail, email)
}

export function clearStoredAuth() {
  if (typeof window === 'undefined') return
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(KEYS.accessToken)
    storage.removeItem(KEYS.tenantKey)
    storage.removeItem(KEYS.userEmail)
  }
}
