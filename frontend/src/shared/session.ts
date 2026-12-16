// Who is signed in: a customer (subscriber) or a generator owner.
// ponytail: demo accounts checked in the browser, no password. The API contract has no
// login endpoint yet; when the backend adds one, signIn calls it and stores its token.
export type Role = 'customer' | 'owner'

const KEY = 'amperi-session'
let memory: Role | null = null // used when storage is blocked
export const DEMO_ACCOUNTS: { phone: string; role: Role; label: string }[] = [
  { phone: '07701234567', role: 'customer', label: 'مشترك' },
  { phone: '07801234567', role: 'owner', label: 'صاحب مولدة' },
]
export const HOME: Record<Role, string> = { customer: '/customer', owner: '/owner' }

/** 07xx…, +9647xx…, 9647xx… and Arabic-Indic digits all become 07xxxxxxxxx. */
export function normalizePhone(input: string) {
  const digits = input.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/\D/g, '')
  return digits.startsWith('964') ? '0' + digits.slice(3) : digits
}

export function getRole(): Role | null {
  try {
    const r = localStorage.getItem(KEY)
    return r === 'customer' || r === 'owner' ? r : memory // memory: storage full or read-only
  } catch {
    return memory
  }
}

export function signIn(phone: string): Role | null {
  const role = DEMO_ACCOUNTS.find((a) => a.phone === normalizePhone(phone))?.role ?? null
  if (!role) return null
  memory = role
  try { localStorage.setItem(KEY, role) } catch { /* memory only, until reload */ }
  return role
}

export function signOut() {
  memory = null
  try { localStorage.removeItem(KEY) } catch { /* nothing stored */ }
}
