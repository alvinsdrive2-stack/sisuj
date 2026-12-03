import { useEffect, useState } from "react"
import { FolderOpen, FileText, ExternalLink, Download, X, ChevronLeft, ChevronDown } from "lucide-react"
import { API_BASE_URL } from "@/config/api"

export interface PengalamanKerjaItem {
  nama_proyek: string | null
  jabatan: string | null
  lokasi_proyek: string | null
  pemberi_kerja: string | null
  tanggal_awal: string | null
  tanggal_akhir: string | null
  url: string
}

interface PengalamanKerjaPanelProps {
  items: PengalamanKerjaItem[]
  /**
   * true  → panel dirender sebagai drawer melayang (layar sempit / HP).
   * false → panel dirender menempel di kolom kanan halaman (rail).
   */
  overlay?: boolean
}

/**
 * Panel referensi "Surat Keterangan Kerja" di samping formulir APL-01.
 *
 * PENTING: panel ini berada DI LUAR kartu formulir APL-01 — kartu formulir
 * sengaja diformat menyerupai output live dokumen di `bukti_asesmens`, jadi
 * tidak boleh disisipi apa pun. Panel ini murni bantuan baca (tidak masuk PDF).
 *
 * Tertutup = chip horizontal "Lihat pengalaman kerja"; terbuka = daftar surat
 * dengan pratinjau PDF inline (accordion, satu terbuka).
 */
export default function PengalamanKerjaPanel({ items, overlay = false }: PengalamanKerjaPanelProps) {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  if (!items || items.length === 0) return null

  const resolveUrl = (raw: string) => {
    if (/^https?:\/\//i.test(raw)) return raw
    if (raw.startsWith("/")) return `${API_BASE_URL.replace(/\/api\/?$/i, "")}${raw}`
    return raw
  }

  const fmtDate = (value: string | null) => {
    if (!value) return ""
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
    if (iso) {
      const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
      return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
    }
    return value
  }

  const periode = (item: PengalamanKerjaItem) => {
    const awal = fmtDate(item.tanggal_awal)
    const akhir = fmtDate(item.tanggal_akhir)
    if (awal && akhir) return `${awal} – ${akhir}`
    return awal || akhir || ""
  }

  const isImage = (url: string) => /\.(jpe?g|png|gif|webp)(\?|$)/i.test(url)

  // ---------- chip (panel tertutup) ----------
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        title="Lihat pengalaman kerja"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "9px",
          width: "100%",
          background: "#fff",
          border: "1px solid #dbe3ec",
          borderLeft: "3px solid #0066cc",
          borderRadius: "8px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
          padding: "9px 11px",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <span
          style={{
            width: "24px",
            height: "24px",
            borderRadius: "6px",
            background: "#e8f1fb",
            color: "#0066cc",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flex: "0 0 24px",
          }}
        >
          <FolderOpen size={13} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#0d2137", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            Lihat pengalaman kerja
          </span>
          <span style={{ display: "block", fontSize: "10.5px", color: "#7b8794", marginTop: "1px" }}>
            {items.length} surat keterangan kerja tersedia
          </span>
        </span>
        <span
          style={{
            background: "#0066cc",
            color: "#fff",
            fontSize: "10px",
            fontWeight: 700,
            borderRadius: "999px",
            padding: "1px 6px",
            flex: "0 0 auto",
          }}
        >
          {items.length}
        </span>
        <ChevronLeft size={13} style={{ color: "#94a3b8", flex: "0 0 auto" }} />
      </button>
    )
  }

  // ---------- rail / drawer (panel terbuka) ----------
  const panel = (
    <div
      style={{
        width: overlay ? "100%" : "330px",
        background: "#fff",
        border: "1px solid #e3e8ee",
        borderRadius: "10px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.09)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        maxHeight: overlay ? "calc(100vh - 100px)" : "calc(100vh - 160px)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "11px 12px",
          background: "#f8fafc",
          borderBottom: "1px solid #e9eef4",
        }}
      >
        <span
          style={{
            width: "26px",
            height: "26px",
            borderRadius: "7px",
            background: "#e8f1fb",
            color: "#0066cc",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flex: "0 0 26px",
          }}
        >
          <FolderOpen size={14} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.03em", color: "#0d2137" }}>
            PENGALAMAN KERJA
          </div>
          <div style={{ fontSize: "9.5px", color: "#7b8794", marginTop: "1px" }}>
            Surat keterangan &middot; referensi di luar formulir
          </div>
        </div>
        <span
          style={{
            background: "#0066cc",
            color: "#fff",
            fontSize: "9.5px",
            fontWeight: 700,
            borderRadius: "999px",
            padding: "1px 6px",
            flex: "0 0 auto",
          }}
        >
          {items.length}
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Sembunyikan pengalaman kerja"
          style={{ border: "none", background: "transparent", color: "#94a3b8", cursor: "pointer", padding: "2px", display: "flex" }}
        >
          <X size={14} />
        </button>
      </div>

      <div style={{ overflowY: "auto" }}>
        {items.map((item, index) => {
          const url = resolveUrl(item.url)
          const isOpen = expanded === index
          const period = periode(item)
          return (
            <div key={`${item.nama_proyek}-${index}`} style={{ borderBottom: "1px solid #f1f4f8" }}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setExpanded(isOpen ? null : index)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    setExpanded(isOpen ? null : index)
                  }
                }}
                aria-expanded={isOpen}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                  padding: "10px 12px",
                  cursor: "pointer",
                  background: isOpen ? "#f1f7fe" : "#fff",
                }}
              >
                <span
                  style={{
                    width: "24px",
                    height: "24px",
                    borderRadius: "6px",
                    background: "#eef4fb",
                    color: "#0066cc",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "0 0 24px",
                    marginTop: "1px",
                  }}
                >
                  <FileText size={12} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 700,
                      color: "#1f2937",
                      lineHeight: 1.35,
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {item.nama_proyek || "Pengalaman kerja"}
                  </div>
                  {item.jabatan && (
                    <div style={{ fontSize: "10px", color: "#4b5563", marginTop: "3px", lineHeight: 1.4 }}>{item.jabatan}</div>
                  )}
                  {period && <div style={{ fontSize: "10px", color: "#6b7280", marginTop: "1px" }}>{period}</div>}
                </div>
                <ChevronDown
                  size={13}
                  style={{
                    color: "#9ca3af",
                    flex: "0 0 auto",
                    marginTop: "3px",
                    transform: isOpen ? "rotate(180deg)" : "none",
                    transition: "transform 0.2s",
                  }}
                />
              </div>

              {isOpen && (
                <div style={{ padding: "0 12px 12px" }}>
                  <div style={{ borderRadius: "6px", overflow: "hidden", border: "1px solid #e5e7eb", background: "#fbfcfe" }}>
                    {isImage(url) ? (
                      <img src={url} alt={item.nama_proyek || "Surat keterangan kerja"} style={{ width: "100%", display: "block" }} />
                    ) : (
                      <iframe
                        src={`${url}#toolbar=0&navpanes=0`}
                        title={item.nama_proyek || "Surat keterangan kerja"}
                        style={{ width: "100%", height: "260px", border: "none", display: "block" }}
                      />
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "6px", marginTop: "7px" }}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "10px",
                        fontWeight: 600,
                        color: "#0066cc",
                        border: "1px solid #bcd7f0",
                        borderRadius: "5px",
                        padding: "4px 7px",
                        textDecoration: "none",
                        background: "#fff",
                      }}
                    >
                      <ExternalLink size={11} /> Buka tab baru
                    </a>
                    <a
                      href={url}
                      download
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "10px",
                        fontWeight: 600,
                        color: "#4b5563",
                        border: "1px solid #d1d5db",
                        borderRadius: "5px",
                        padding: "4px 7px",
                        textDecoration: "none",
                        background: "#fff",
                      }}
                    >
                      <Download size={11} /> Unduh
                    </a>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )

  if (!overlay) return panel

  return (
    <>
      <div
        onClick={() => setOpen(false)}
        style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.35)", zIndex: 55 }}
      />
      <div style={{ position: "fixed", right: "12px", top: "76px", width: "min(340px, calc(100vw - 24px))", zIndex: 56 }}>
        {panel}
      </div>
    </>
  )
}
