import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { recordActivityLog } from '@/lib/admin-store'
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  updatePortalPassword,
  verifyAdminSession,
  verifyPortalPassword,
} from '@/lib/auth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export async function GET() {
  const isAuthenticated = await verifyAdminSession()
  return NextResponse.json({ authenticated: isAuthenticated })
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`auth:admin:${ip}`, 8, 15 * 60 * 1000)
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(rl.retryAfterSeconds / 60)} menit.`,
        },
        { status: 429 }
      )
    }

    const body = await request.json()
    const password = (body?.password || '').toString()

    const isValid = await verifyPortalPassword('admin', password)
    if (!isValid) {
      return NextResponse.json(
        { error: 'Kata sandi / PIN admin salah. Silakan coba lagi.' },
        { status: 401 }
      )
    }

    const token = createSessionToken('admin')
    const cookieStore = await cookies()
    cookieStore.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    })

    await recordActivityLog({
      action: 'ADMIN_LOGIN',
      title: 'Login Admin Berhasil',
      description: 'Sesi admin aktif dibuka pada perangkat ini.',
      adminUser: 'Admin Pusat',
    })

    return NextResponse.json({ success: true, message: 'Login berhasil.' })
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan sistem saat proses login.' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request) {
  const isAuth = await verifyAdminSession()
  if (!isAuth) {
    return NextResponse.json({ error: 'Akses tidak diizinkan. Silakan login.' }, { status: 401 })
  }

  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`pwchange:admin:${ip}`, 5, 15 * 60 * 1000)
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Terlalu sering mencoba ganti password. Tunggu beberapa menit.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const currentPassword = (body?.currentPassword || '').toString()
    const newPassword = (body?.newPassword || '').toString()
    const confirmPassword = (body?.confirmPassword || '').toString()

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

    const result = await updatePortalPassword('admin', currentPassword, newPassword)
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    await recordActivityLog({
      action: 'SETTINGS_UPDATE',
      title: 'Perubahan Password Admin',
      description: 'Password akses portal Admin / POS berhasil diperbarui.',
      adminUser: 'Admin Pusat',
    })

    return NextResponse.json({
      success: true,
      message: 'Password Admin berhasil diubah dan langsung aktif.',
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
  cookieStore.delete(ADMIN_COOKIE_NAME)
  return NextResponse.json({ success: true, message: 'Logout berhasil.' })
}
