import { NextResponse } from 'next/server'
import { getActivityLogs } from '@/lib/admin-store'
import { verifyAdminSession as checkAuth } from '@/lib/auth'

export async function GET() {
  const isAuth = await checkAuth()
  if (!isAuth) {
    return NextResponse.json({ error: 'Akses tidak diizinkan. Silakan login.' }, { status: 401 })
  }

  const logs = await getActivityLogs()
  return NextResponse.json({ success: true, logs })
}

