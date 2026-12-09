import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Camera, Upload, X, Image as ImageIcon, ExternalLink, AlertCircle, UserCheck } from "lucide-react"
import { SimpleSpinner } from "@/components/ui/loading-spinner"
import { toast } from "@/components/ui/toast"
import { API_BASE_URL } from "@/config/api"
import { apiFetch } from "@/lib/api-fetch"

type AbsenPhase = 'praasesmen' | 'asesmen'

interface AbsenSlot {
  label: string
  url: string | null
}

interface FotoKegiatanModalProps {
  isOpen: boolean
  idIzin: string
  nama: string
  existingUrl?: string | null
  phase: AbsenPhase
  absenAwalUrl: string | null
  absenAkhirUrl: string | null
  onClose: () => void
  onSuccess: () => void
}

const ACCEPT = "image/jpeg,image/jpg,image/png,image/webp"

export function FotoKegiatanModal({
  isOpen,
  idIzin,
  nama,
  existingUrl,
  phase,
  absenAwalUrl,
  absenAkhirUrl,
  onClose,
  onSuccess,
}: FotoKegiatanModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null)
  const [dragKey, setDragKey] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setFile(null)
      setPreview(null)
      setUploading(false)
      setUploadingSlot(null)
      setDragKey(null)
    }
  }, [isOpen, idIzin])

  if (!isOpen) return null

  const phaseLabel = phase === 'asesmen' ? 'Asesmen' : 'Pra-Asesmen'

  const slots: AbsenSlot[] = [
    { label: `Absen Masuk — ${phaseLabel}`, url: absenAwalUrl },
    { label: `Absen Selesai — ${phaseLabel}`, url: absenAkhirUrl },
  ]

  const FOTO_MAX_MB = 10
  const ABSEN_MAX_MB = 2

  const handlePick = (picked: File) => {
    if (picked.size > FOTO_MAX_MB * 1024 * 1024) {
      toast(`Ukuran foto maksimal ${FOTO_MAX_MB}MB`, "error")
      return
    }
    setFile(picked)
    const reader = new FileReader()
    reader.onload = () => setPreview(reader.result as string)
    reader.readAsDataURL(picked)
  }

  // Drag & drop helpers — key dipakai untuk menandai zona mana yang sedang di-hover
  const dragProps = (key: string, onFile: (f: File) => void) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      if (dragKey !== key) setDragKey(key)
    },
    onDragLeave: (e: React.DragEvent) => {
      const next = e.relatedTarget as Node | null
      if (!next || !e.currentTarget.contains(next)) {
        setDragKey(prev => (prev === key ? null : prev))
      }
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setDragKey(null)
      const picked = e.dataTransfer.files?.[0]
      if (picked) onFile(picked)
    },
  })

  const handleSubmit = async () => {
    if (!file) {
      toast("Pilih foto terlebih dahulu", "error")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('image', file)

      const res = await apiFetch(`${API_BASE_URL}/bukti/${idIzin}/foto-kegiatan`, {
        method: 'POST',
        body: formData,
      })

      if (res.redirected) {
        toast("Upload gagal: file ditolak server (kemungkinan terlalu besar)", "error")
        return
      }

      if (!res.ok) {
        const err = await res.json().catch(() => null) as { message?: string; errors?: Record<string, string[]> } | null
        const firstValidation = err?.errors ? Object.values(err.errors)[0]?.[0] : undefined
        if (res.status === 422) {
          throw new Error(firstValidation || 'Foto ditolak server. Pastikan JPG/PNG/WebP maksimal 10MB.')
        }
        throw new Error(err?.message || 'Gagal upload foto kegiatan')
      }

      toast('Foto kegiatan berhasil disimpan!', 'success')
      onSuccess()
      onClose()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mengupload foto kegiatan', 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleAbsenUpload = async (kind: 'awal' | 'akhir', picked: File) => {
    if (picked.size > ABSEN_MAX_MB * 1024 * 1024) {
      toast(`Ukuran foto absen maksimal ${ABSEN_MAX_MB}MB`, "error")
      return
    }
    setUploadingSlot(kind)
    try {
      const formData = new FormData()
      formData.append('image', picked, `absen-${kind}.jpg`)

      const res = await apiFetch(`${API_BASE_URL}/${phase}/${idIzin}/absen-${kind}`, {
        method: 'POST',
        body: formData,
      })

      if (res.redirected) {
        toast("Upload gagal: file ditolak server (kemungkinan terlalu besar)", "error")
        return
      }

      const result = await res.json().catch(() => null) as { message?: string; errors?: Record<string, string[]> } | null

      if (!res.ok) {
        const firstValidation = result?.errors ? Object.values(result.errors)[0]?.[0] : undefined
        throw new Error(firstValidation || result?.message || 'Gagal menyimpan foto absen')
      }

      toast(`Foto ${kind === 'awal' ? 'absen masuk' : 'absen selesai'} berhasil disimpan!`, 'success')
      onSuccess()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mengupload foto absen', 'error')
    } finally {
      setUploadingSlot(null)
    }
  }

  const renderPreview = (url: string, alt: string, height = 'max-h-[300px]') => {
    if (url.toLowerCase().endsWith('.pdf')) {
      return (
        <div style={{ textAlign: 'center', padding: '24px' }}>
          <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '12px' }}>File tersimpan sebagai PDF</p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '8px 16px', background: '#3b82f6', color: '#fff',
              borderRadius: '6px', fontSize: '13px', fontWeight: '600', textDecoration: 'none',
            }}
          >
            <ExternalLink style={{ width: '12px', height: '12px' }} />
            Buka File
          </a>
        </div>
      )
    }

    return (
      <img
        src={url}
        alt={alt}
        style={{ width: '100%', objectFit: 'contain' }}
        className={height}
      />
    )
  }

  return createPortal(
    <div
      onClick={onClose}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: '#fff',
          borderRadius: '16px',
          maxWidth: '640px',
          width: '100%',
          maxHeight: '92vh',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ImageIcon style={{ width: '20px', height: '20px', color: '#059669' }} />
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#111827', margin: 0 }}>Foto Kegiatan</h3>
              <p style={{ fontSize: '12px', color: '#6b7280', margin: '2px 0 0' }}>{nama} • {idIzin}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '8px', borderRadius: '8px', color: '#6b7280' }}
          >
            <X style={{ width: '18px', height: '18px' }} />
          </button>
        </div>

        <div style={{ padding: '20px', flex: 1, overflowY: 'auto' }}>
          {/* Foto kegiatan asesi */}
          <div
            {...dragProps('kegiatan', handlePick)}
            style={{
              border: dragKey === 'kegiatan' ? '2px dashed #059669' : '1px solid #e5e7eb',
              borderRadius: '12px',
              background: dragKey === 'kegiatan' ? '#ecfdf5' : '#f9fafb',
              minHeight: '200px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              position: 'relative',
              transition: 'all 0.15s ease',
            }}
          >
            {dragKey === 'kegiatan' && (
              <div style={{
                position: 'absolute', inset: 0, zIndex: 2,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: '8px',
                background: 'rgba(236, 253, 245, 0.92)',
                color: '#059669', fontSize: '13px', fontWeight: '600',
                pointerEvents: 'none',
              }}>
                <Upload style={{ width: '28px', height: '28px' }} />
                Lepaskan foto di sini
              </div>
            )}
            {preview ? (
              <img src={preview} alt="Preview foto kegiatan" style={{ width: '100%', maxHeight: '320px', objectFit: 'contain' }} />
            ) : existingUrl ? (
              renderPreview(existingUrl, 'Foto kegiatan', 'max-h-[320px]')
            ) : (
              <label
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  justifyContent: 'center', gap: '8px', width: '100%', height: '200px',
                  cursor: 'pointer', color: '#6b7280', fontSize: '13px', fontWeight: '500',
                }}
              >
                <Camera style={{ width: '36px', height: '36px', color: '#9ca3af' }} />
                Belum ada foto kegiatan
                <span style={{ fontSize: '11px', fontWeight: '400', color: '#9ca3af' }}>
                  Drag &amp; drop atau klik untuk pilih
                </span>
                <input
                  type="file"
                  accept={ACCEPT}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const picked = e.target.files?.[0]
                    if (picked) handlePick(picked)
                  }}
                />
              </label>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '12px', gap: '10px' }}>
            <span style={{ fontSize: '11px', color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file ? `${file.name} (${(file.size / 1024 / 1024).toFixed(1)}MB)` : existingUrl ? 'Foto sudah tersimpan' : 'Belum dipilih'}
            </span>
            <label
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '8px',
                padding: '8px 16px', borderRadius: '8px', border: '1px solid #d1d5db',
                background: '#fff', color: '#374151', fontSize: '13px',
                fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap',
              }}
            >
              <Upload style={{ width: '14px', height: '14px' }} />
              {existingUrl || preview ? 'Ganti Foto' : 'Pilih Foto'}
              <input
                type="file"
                accept={ACCEPT}
                style={{ display: 'none' }}
                onChange={(e) => {
                  const picked = e.target.files?.[0]
                  if (picked) handlePick(picked)
                }}
              />
            </label>
          </div>

          {/* Absen asesor sendiri */}
          <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #e5e7eb' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <UserCheck style={{ width: '16px', height: '16px', color: '#4f46e5' }} />
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#111827' }}>Absen Saya (Asesor)</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              {slots.map((slot, index) => {
                const kind = index === 0 ? 'awal' : 'akhir'
                const isUploading = uploadingSlot === kind
                return (
                  <div
                    key={slot.label}
                    {...dragProps(kind, (f) => handleAbsenUpload(kind, f))}
                    style={{
                      border: dragKey === kind ? '2px dashed #4f46e5' : `1px solid ${slot.url ? '#d1fae5' : '#e5e7eb'}`,
                      borderRadius: '12px',
                      padding: '12px',
                      background: dragKey === kind ? '#eef2ff' : slot.url ? '#f0fdf4' : '#f9fafb',
                      position: 'relative',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '600', color: '#374151' }}>{slot.label}</span>
                    </div>

                    <div style={{
                      height: '140px', borderRadius: '8px', overflow: 'hidden',
                      background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      position: 'relative',
                    }}>
                      {dragKey === kind && (
                        <div style={{
                          position: 'absolute', inset: 0, zIndex: 2,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: 'rgba(238, 242, 255, 0.94)',
                          color: '#4f46e5', fontSize: '12px', fontWeight: '600',
                          pointerEvents: 'none',
                        }}>
                          Lepaskan di sini
                        </div>
                      )}
                      {slot.url ? (
                        renderPreview(slot.url, slot.label, 'max-h-[140px]')
                      ) : (
                        <Camera style={{ width: '28px', height: '28px', color: '#d1d5db' }} />
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', gap: '8px' }}>
                      <span style={{ fontSize: '11px', color: '#6b7280' }}>
                        {slot.url ? 'Sudah diupload' : 'Belum ada foto'}
                      </span>
                      <label
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '6px',
                          padding: '6px 12px', borderRadius: '8px',
                          border: '1px solid #d1d5db', background: '#fff',
                          color: '#374151', fontSize: '12px', fontWeight: '600',
                          cursor: isUploading ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
                        }}
                      >
                        {isUploading ? (
                          <>
                            <SimpleSpinner size="sm" className="text-slate-600" />
                            Mengupload...
                          </>
                        ) : (
                          <>
                            <Upload style={{ width: '12px', height: '12px' }} />
                            {slot.url ? 'Ganti' : 'Upload'}
                          </>
                        )}
                        <input
                          type="file"
                          accept={ACCEPT}
                          style={{ display: 'none' }}
                          disabled={isUploading || !!uploadingSlot}
                          onChange={(e) => {
                            const picked = e.target.files?.[0]
                            if (picked) handleAbsenUpload(kind, picked)
                            e.target.value = ''
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '16px', padding: '10px 12px', background: '#fef3c7', borderRadius: '8px' }}>
            <AlertCircle style={{ width: '14px', height: '14px', color: '#d97706', marginTop: '2px', flexShrink: 0 }} />
            <p style={{ fontSize: '11px', color: '#92400e', margin: 0 }}>
              Drag &amp; drop atau klik untuk pilih. Foto kegiatan maksimal 10MB, foto absen maksimal 2MB (JPG/PNG/WebP).
            </p>
          </div>
        </div>

        <div style={{ padding: '14px 20px', borderTop: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' }}>
          <button
            onClick={onClose}
            disabled={uploading}
            style={{
              padding: '8px 16px', borderRadius: '8px', border: '1px solid #d1d5db',
              background: '#fff', color: '#374151', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            }}
          >
            Tutup
          </button>
          <button
            onClick={handleSubmit}
            disabled={uploading || !file}
            style={{
              padding: '8px 18px', borderRadius: '8px', border: 'none',
              background: '#059669',
              color: '#fff', fontSize: '13px', fontWeight: '600',
              cursor: uploading || !file ? 'not-allowed' : 'pointer',
              opacity: uploading || !file ? 0.6 : 1,
              display: 'flex', alignItems: 'center', gap: '8px',
            }}
          >
            {uploading ? (
              <>
                <SimpleSpinner size="sm" className="text-white" />
                Mengupload...
              </>
            ) : (
              <>
                <Upload style={{ width: '14px', height: '14px' }} />
                Simpan Foto Kegiatan
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
