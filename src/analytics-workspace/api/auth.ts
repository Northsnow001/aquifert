import { useCallback, useState } from 'react'

/** Presentation only: FastAPI independently verifies the token and admin role. */
export function hasArgusAdminPresentation(token = localStorage.getItem('aq_token')): boolean {
  if (!token) return false
  try {
    const encoded = token.split('.')[1]
    if (!encoded) return false
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(decodeURIComponent(Array.from(atob(base64), (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''))) as Record<string, unknown>
    const values = [payload.role, payload.roles, payload.groups].flatMap((value) => typeof value === 'string' ? [value] : Array.isArray(value) ? value : [])
    const realm = payload.realm_access
    if (realm && typeof realm === 'object' && 'roles' in realm && Array.isArray(realm.roles)) values.push(...realm.roles)
    return values.some((value) => typeof value === 'string' && ['admin', 'aq_admin', 'aquifert_admin'].includes(value.toLowerCase()))
  } catch {
    return false
  }
}

/** Placeholder for host authentication. Set aq_token after the host signs in. */
export function useLogin() {
  const [token, setToken] = useState(() => localStorage.getItem('aq_token'))
  const login = useCallback((nextToken: string) => {
    localStorage.setItem('aq_token', nextToken)
    setToken(nextToken)
  }, [])
  const logout = useCallback(() => {
    localStorage.removeItem('aq_token')
    setToken(null)
  }, [])
  return { token, login, logout }
}
