import crypto from 'crypto'
import { cookies } from 'next/headers'
import { supabaseAdmin, HATOBA_BUCKET } from './supabase'

export type PortalRole = 'admin' | 'finance'

export const ADMIN_COOKIE_NAME = 'hatoba_admin_session'
export const FINANCE_COOKIE_NAME = 'hatoba_finance_session'
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7 // 7 days
const PASSWORD_CONFIG_PATH = 'config/auth-passwords.json'

interface StoredPasswordRecord {
  salt: string
  hash: string
  updatedAt: string
}

interface StoredPasswordConfig {
  admin?: StoredPasswordRecord
  finance?: StoredPasswordRecord
}

let cachedPasswordConfig: { data: StoredPasswordConfig; fetchedAt: number } | null = null
const PASSWORD_CACHE_TTL_MS = 30_000 // 30s cache to minimize Supabase Storage calls

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.ADMIN_PASSWORD ||
    'hatoba-session-signing-secret-2026'
  )
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function hashPassword(password: string, salt?: string): StoredPasswordRecord {
  const useSalt = salt || crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex')
  return {
    salt: useSalt,
    hash: derived,
    updatedAt: new Date().toISOString(),
  }
}

function verifyPasswordHash(password: string, record: StoredPasswordRecord): boolean {
  try {
    const derived = crypto.scryptSync(password, record.salt, 64).toString('hex')
    return safeEqualStrings(derived, record.hash)
  } catch {
    return false
  }
}

async function getStoredPasswordConfig(forceRefresh = false): Promise<StoredPasswordConfig> {
  const now = Date.now()
  if (!forceRefresh && cachedPasswordConfig && now - cachedPasswordConfig.fetchedAt < PASSWORD_CACHE_TTL_MS) {
    return cachedPasswordConfig.data
  }

  try {
    const { data, error } = await supabaseAdmin.storage
      .from(HATOBA_BUCKET)
      .download(PASSWORD_CONFIG_PATH)

    if (!error && data) {
      const text = await data.text()
      const parsed = JSON.parse(text) as StoredPasswordConfig
      cachedPasswordConfig = { data: parsed, fetchedAt: now }
      return parsed
    }
  } catch {
    // Fallback cleanly to env var passwords if file doesn't exist yet
  }

  return cachedPasswordConfig?.data || {}
}

export async function verifyPortalPassword(role: PortalRole, candidate: string): Promise<boolean> {
  const clean = (candidate || '').toString()
  if (!clean) return false

  const config = await getStoredPasswordConfig()
  const stored = config[role]
  if (stored && stored.hash && stored.salt) {
    return verifyPasswordHash(clean, stored)
  }

  const fallback =
    role === 'admin'
      ? process.env.ADMIN_PASSWORD || 'hatoba2026'
      : process.env.FINANCE_PASSWORD || 'hatoba.finance2026'

  return safeEqualStrings(clean, fallback)
}

export async function updatePortalPassword(
  role: PortalRole,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const isValidCurrent = await verifyPortalPassword(role, currentPassword)
  if (!isValidCurrent) {
    return { success: false, error: 'Password saat ini salah.' }
  }

  const cleanNew = newPassword.trim()
  if (cleanNew.length < 8) {
    return { success: false, error: 'Password baru minimal 8 karakter.' }
  }
  if (cleanNew.length > 128) {
    return { success: false, error: 'Password baru maksimal 128 karakter.' }
  }
  if (cleanNew === currentPassword) {
    return { success: false, error: 'Password baru tidak boleh sama dengan password saat ini.' }
  }

  const currentConfig = await getStoredPasswordConfig(true)
  const nextConfig: StoredPasswordConfig = {
    ...currentConfig,
    [role]: hashPassword(cleanNew),
  }

  const payload = Buffer.from(JSON.stringify(nextConfig, null, 2), 'utf8')
  const { error } = await supabaseAdmin.storage
    .from(HATOBA_BUCKET)
    .upload(PASSWORD_CONFIG_PATH, payload, {
      contentType: 'application/json',
      upsert: true,
    })

  if (error) {
    return { success: false, error: `Gagal menyimpan perubahan password: ${error.message}` }
  }

  cachedPasswordConfig = { data: nextConfig, fetchedAt: Date.now() }
  return { success: true }
}

export function createSessionToken(role: PortalRole): string {
  const issuedAt = Date.now().toString()
  const nonce = crypto.randomBytes(8).toString('hex')
  const payload = `${role}.${issuedAt}.${nonce}`
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex')
  return `${payload}.${sig}`
}

export function verifySessionToken(token: string | undefined, expectedRole: PortalRole): boolean {
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 4) return false

  const [role, issuedAtStr, nonce, sig] = parts
  if (role !== expectedRole || !issuedAtStr || !nonce || !sig) return false

  const issuedAt = Number(issuedAtStr)
  if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > SESSION_MAX_AGE_MS) {
    return false
  }

  const payload = `${role}.${issuedAtStr}.${nonce}`
  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex')
  return safeEqualStrings(sig, expectedSig)
}

export async function verifyAdminSession(): Promise<boolean> {
  const cookieStore = await cookies()
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value
  return verifySessionToken(token, 'admin')
}

export async function verifyFinanceSession(): Promise<boolean> {
  const cookieStore = await cookies()
  const token = cookieStore.get(FINANCE_COOKIE_NAME)?.value
  return verifySessionToken(token, 'finance')
}
