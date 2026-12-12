import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  FINANCE_COOKIE_NAME,
  createSessionToken,
  updatePortalPassword,
  verifyFinanceSession,
  verifyPortalPassword,
} from '@/lib/auth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export async function GET() {
  const isAuthenticated = await verifyFinanceSession()
  return NextResponse.json({ authenticated: isAuthenticated })
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`auth:finance:${ip}`, 8, 15 * 60 * 1000)
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(rl.retryAfterSeconds / 60)} menit.`,
        },
        { status: 429 }
      )
    }

    const body = await request.json()
    const password = (body.password || body.pin || '').toString().trim()

    const isValid = await verifyPortalPassword('finance', password)
    if (!isValid) {
      return NextResponse.json(
        { error: 'Kata sandi / PIN Keuangan salah. Silakan periksa kembali.' },
        { status: 401 }
      )
    }

    const token = createSessionToken('finance')
    const cookieStore = await cookies()
    cookieStore.set(FINANCE_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    })

    return NextResponse.json({ success: true, message: 'Login Finance & ERP berhasil.' })
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan sistem saat proses login keuangan.' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request) {
  const isAuth = await verifyFinanceSession()
  if (!isAuth) {
    return NextResponse.json({ error: 'Akses tidak diizinkan. Silakan login.' }, { status: 401 })
  }

  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`pwchange:finance:${ip}`, 5, 15 * 60 * 1000)
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Terlalu sering mencoba ganti password. Tunggu beberapa menit.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const currentPassword = (body?.currentPassword || '').toString().trim()
    const newPassword = (body?.newPassword || '').toString().trim()
    const confirmPassword = (body?.confirmPassword || '').toString().trim()

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { error: 'Password saat ini, password baru, dan verifikasi password wajib diisi.' },
        { status: 400 }
      )
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'Verifikasi password baru tidak cocok.' },
        { status: 400 }
      )
    }

    const result = await updatePortalPassword('finance', currentPassword, newPassword)
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      message: 'Password Portal Keuangan berhasil diubah dan langsung aktif.',
    })
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan sistem saat mengganti password.' },
      { status: 500 }
    )
  }
}

export async function DELETE() {
  const cookieStore = await cookies()
  cookieStore.delete(FINANCE_COOKIE_NAME)
  return NextResponse.json({ success: true, message: 'Logout berhasil.' })
}
