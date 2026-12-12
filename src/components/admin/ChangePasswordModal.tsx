'use client'

import React, { useState } from 'react'
import { KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, X, ShieldCheck } from 'lucide-react'

interface ChangePasswordModalProps {
  isOpen: boolean
  onClose: () => void
  endpoint: '/api/admin/auth' | '/api/finance/auth'
  portalLabel: string
}

export default function ChangePasswordModal({
  isOpen,
  onClose,
  endpoint,
  portalLabel,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  if (!isOpen) return null

  const isLengthValid = newPassword.trim().length >= 8
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword

  const handleClose = () => {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setShowCurrent(false)
    setShowNew(false)
    setShowConfirm(false)
    setErrorMsg('')
    setSuccessMsg('')
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg('Semua kolom wajib diisi.')
      return
    }
    if (!isLengthValid) {
      setErrorMsg('Password baru minimal 8 karakter.')
      return
    }
    if (!isMatch) {
      setErrorMsg('Verifikasi password baru tidak cocok.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memperbarui password.')
        return
      }
      setSuccessMsg(data.message || 'Password berhasil diperbarui!')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => {
        handleClose()
      }, 1500)
    } catch {
      setErrorMsg('Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E3D9CC] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FAF6F0] border border-[#E2D6C5] flex items-center justify-center text-[#8C6B24]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-title font-bold text-lg text-[#111613]">
                Pengaturan Password
              </h3>
              <p className="text-[11px] text-[#5C6E65]">{portalLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span className="font-medium">{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span className="font-semibold">{successMsg}</span>
            </div>
          )}

          {/* 1. Password Saat Ini */}
          <div>
            <label className="block font-bold text-gray-700 mb-1">
              Password Saat Ini *
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan password saat ini"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#D8CEBE] text-[#111613] focus:outline-none focus:border-[#C59B47] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
                title={showCurrent ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 2. Password Baru */}
          <div>
            <label className="block font-bold text-gray-700 mb-1">
              Password Baru *
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#D8CEBE] text-[#111613] focus:outline-none focus:border-[#C59B47] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
                title={showNew ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {newPassword.length > 0 && (
              <p className={`text-[10px] mt-1 font-medium ${isLengthValid ? 'text-emerald-700' : 'text-amber-700'}`}>
                {isLengthValid ? '✓ Panjang password memenuhi syarat (≥ 8 karakter)' : 'Minimal 8 karakter diperlukan'}
              </p>
            )}
          </div>

          {/* 3. Verifikasi Password Baru */}
          <div>
            <label className="block font-bold text-gray-700 mb-1">
              Verifikasi Password Baru *
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ketik ulang password baru"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#D8CEBE] text-[#111613] focus:outline-none focus:border-[#C59B47] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
                title={showConfirm ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && (
              <p className={`text-[10px] mt-1 font-medium ${isMatch ? 'text-emerald-700' : 'text-red-600'}`}>
                {isMatch ? '✓ Verifikasi password cocok' : '✗ Password verifikasi belum sama'}
              </p>
            )}
          </div>

          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] text-[10px] text-gray-600 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#8C6B24] flex-shrink-0 mt-0.5" />
            <span>
              Password baru dienkripsi secara aman (scrypt + salt) dan langsung aktif di seluruh sesi login berikutnya.
            </span>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || !isLengthValid || !isMatch}
              className="flex-1 py-2.5 rounded-xl bg-[#111613] hover:bg-[#1E2822] disabled:opacity-40 text-white font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {loading ? 'Menyimpan...' : 'Simpan Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
