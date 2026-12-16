import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { API_BASE_URL } from "@/config/api"
import { useAuth } from "@/contexts/auth-context"
import { authService } from "@/lib/auth-service"
import { getRoleConfig, resolveUserRole } from "@/lib/rbac-config"
import { FullPageLoader } from "@/components/ui/loading-spinner"

interface SsoExchangeResponse {
  data?: {
    access_token: string
    token_type: string
    expires_in: number
  }
  message?: string
}

/**
 * Halaman SSO dari Gatensi Certification.
 * URL: /auth/sso?ticket=...
 *
 * Tukar tiket sekali pakai ke backend certification, simpan token, lalu
 * arahkan user ke dashboard sesuai role. Token memakai sesi login yang sama
 * dengan aplikasi certification, jadi batas perangkat tidak bertambah.
 */
export default function SsoPage() {
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const run = async () => {
      const ticket = new URLSearchParams(window.location.search).get("ticket")
      if (!ticket) {
        setError("Tiket SSO tidak ditemukan.")
        return
      }

      try {
        const response = await fetch(`${API_BASE_URL}/sso/exchange`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ticket }),
        })

        const result = (await response.json().catch(() => ({}))) as SsoExchangeResponse

        if (!response.ok || !result.data?.access_token) {
          setError(result.message || "Tiket SSO tidak valid atau sudah kedaluwarsa.")
          return
        }

        localStorage.setItem("access_token", result.data.access_token)
        // Bersihkan sisa sesi UUID supaya halaman pra-asesmen tidak memakai
        // id_izin dari sesi lain.
        sessionStorage.removeItem("isUuidFlow")
        sessionStorage.removeItem("praasesmen_uuid_data")

        await refreshUser()
        const user = authService.getUserData()
        const role = resolveUserRole(user?.role)
        const config = role ? getRoleConfig(role) : null
        navigate(config?.defaultRoute || "/dashboard", { replace: true })
      } catch (err) {
        console.error("[SSO] Gagal menukar tiket:", err)
        setError(err instanceof Error ? err.message : "Gagal login melalui SSO.")
      }
    }

    run()
  }, [navigate, refreshUser])

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-800">Login SSO gagal</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate("/login", { replace: true })}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Ke halaman login
          </button>
        </div>
      </div>
    )
  }

  return <FullPageLoader text="Menyiapkan sesi..." />
}
