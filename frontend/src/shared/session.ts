// Which side this device opened last: customer (subscriber) or generator owner.
// No login: README has demo identities only (X-Customer-Id: 1, X-Owner-Id: 1).
export type Role = 'customer' | 'owner'

const KEY = 'amperi-role'
let memory: Role | null = null // used when storage is blocked
export const HOME: Record<Role, string> = { customer: '/customer', owner: '/owner' }

export function getRole(): Role | null {
  try {
    const r = localStorage.getItem(KEY)
    return r === 'customer' || r === 'owner' ? r : memory
  } catch {
    return memory
  }
}

export function setRole(role: Role) {
  memory = role
  try { localStorage.setItem(KEY, role) } catch { /* memory only, until reload */ }
}

export function clearRole() {
  memory = null
  try { localStorage.removeItem(KEY) } catch { /* nothing stored */ }
}
