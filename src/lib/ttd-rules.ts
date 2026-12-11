/**
 * Aturan kelengkapan TTD per dokumen asesmen.
 *
 * Sumber data dua lapis, karena tanda tangan tidak selalu tersimpan di tabel
 * yang sama di backend:
 *
 * 1. `barcodes` (lewat GET /api/ttd-status/{idIzin})
 *    → slot `asesi`, `asesor1`, `asesor2`, `admin`.
 *    Dokumen: APL01, APL02, AK01, AK02, AK04, AK05, AK06, AK07, IA01..IA06,
 *    IA08, IA09, IA10.
 *
 * 2. `jabatan_config_a` (lewat GET /api/asesmen/{idIzin}/data-dokumen)
 *    → `barcode_penyusun`, `barcode_validator`, `barcode_manajer`.
 *    Dokumen: MAPA01, MAPA02. Ini TTD statis per jabatan, bukan per jadwal.
 *
 * Asesor 2 hanya wajib kalau jadwal benar-benar punya asesor 2
 * (`ttd-status.has_asesor_2`). Kalau tidak ada, slot asesor2 tidak dihitung.
 */

export type TtdSlot = 'asesi' | 'asesor1' | 'asesor2' | 'admin' | 'penyusun' | 'validator' | 'manajer'

/** Slot yang selalu wajib, terlepas dari ada/tidaknya asesor 2. */
const BASE_SLOTS: Record<string, TtdSlot[]> = {
  apl01: ['asesi', 'admin'],
  apl02: ['asesi', 'asesor1'],
  ak01: ['asesi', 'asesor1'],
  ak02: ['asesi', 'asesor1'],
  ak04: ['asesi'],
  ak05: ['asesor1'],
  ak06: ['asesor1'],
  ak07: ['asesi', 'asesor1'],
  ia01: ['asesi', 'asesor1'],
  ia02: ['asesi', 'asesor1'],
  ia03: ['asesi', 'asesor1'],
  ia04a: ['asesi', 'asesor1'],
  ia04b: ['asesi', 'asesor1'],
  ia05: ['asesi', 'asesor1'],
  ia06: ['asesi', 'asesor1'],
  ia08: ['asesi', 'asesor1'],
  ia09: ['asesi', 'asesor1'],
  ia10: ['asesor1'],
  mapa01: ['penyusun', 'validator', 'manajer'],
  mapa02: ['penyusun', 'validator'],
}

/**
 * Dokumen yang tidak memakai QR/TTD sama sekali di blade PDF:
 * AK03 (umpan balik, tanpa barcode) dan K3 (PDF statis tata tertib).
 */
const NO_TTD_DOCS = new Set(['ak03', 'k3', 'tugas', 'foto_kegiatan'])

/**
 * Dokumen yang boleh punya slot asesor2 bila jadwal punya 2 asesor.
 * Dokumen tanpa asesor (APL01, AK04, MAPA*) tidak masuk.
 */
const ASESOR2_ELIGIBLE = new Set([
  'apl02', 'ak01', 'ak02', 'ak05', 'ak06', 'ak07',
  'ia01', 'ia02', 'ia03', 'ia04a', 'ia04b', 'ia05', 'ia06',
  'ia08', 'ia09', 'ia10',
])

/** Bentuk data dari GET /api/ttd-status/{idIzin}. */
export interface TtdStatusData {
  has_asesor_2: boolean
  /** Key = canonical docType (APL02, IA04A, ...), value = slot → 0|1 */
  docs: Record<string, Partial<Record<TtdSlot, 0 | 1>>>
  /** Dokumen di luar rantai wajib (mis. AK04 tanpa banding) — jangan divalidasi. */
  not_required: string[]
}

/** Bentuk subset dari GET /api/asesmen/{idIzin}/data-dokumen yang kita pakai. */
export interface DokumenHeaderNames {
  asesor_1?: string | null
  asesor_2?: string | null
  nama_asesi?: string | null
  nama_penyusun?: string | null
  nama_validator?: string | null
  nama_manajer?: string | null
  barcode_penyusun?: string | null
  barcode_validator?: string | null
  barcode_manajer?: string | null
}

export interface TtdGap {
  /** Slot yang belum tanda tangan. */
  slot: TtdSlot
  /** Label baku untuk ditampilkan. */
  slotLabel: string
  /** Nama orangnya bila diketahui. */
  nama?: string
}

export const SLOT_LABEL: Record<TtdSlot, string> = {
  asesi: 'Asesi',
  asesor1: 'Asesor 1',
  asesor2: 'Asesor 2',
  admin: 'Admin LSP',
  penyusun: 'Penyusun',
  validator: 'Validator',
  manajer: 'Manajer Sertifikasi',
}

/** MAPA mensyaratkan TTD dari jabatan_config_a, bukan barcodes. */
const MAPA_DOCS = new Set(['mapa01', 'mapa02'])

/**
 * Hitung slot yang belum TTD untuk satu dokumen.
 *
 * MAPA: sumbernya barcode_penyusun/validator/manajer dari data-dokumen.
 * Selain itu: dari ttd-status.docs.
 *
 * Fail-open: bila `status` null (fetch gagal / belum selesai), kembalikan [].
 */
export function getMissingSignatures(
  docType: string,
  status: TtdStatusData | null,
  header: DokumenHeaderNames | null,
): TtdGap[] {
  const key = docType.toLowerCase()
  if (NO_TTD_DOCS.has(key)) return []
  if (!status) return []
  if (status.not_required?.includes(key.toUpperCase())) return []

  const hasAsesor2 = !!status.has_asesor_2

  // MAPA — TTD statis per jabatan.
  if (MAPA_DOCS.has(key)) {
    const required = BASE_SLOTS[key] ?? []
    const gaps: TtdGap[] = []
    const map = {
      penyusun: header?.barcode_penyusun,
      validator: header?.barcode_validator,
      manajer: header?.barcode_manajer,
    } as const
    const namaMap = {
      penyusun: header?.nama_penyusun,
      validator: header?.nama_validator,
      manajer: header?.nama_manajer,
    } as const
    for (const slot of required) {
      if (!map[slot as keyof typeof map]) {
        gaps.push({ slot, slotLabel: SLOT_LABEL[slot], nama: namaMap[slot as keyof typeof namaMap] ?? undefined })
      }
    }
    return gaps
  }

  const base = BASE_SLOTS[key]
  if (!base) return []

  const slots: TtdSlot[] = [...base]
  if (ASESOR2_ELIGIBLE.has(key) && hasAsesor2) slots.push('asesor2')

  // ttd-status mengirim docType kanonik tanpa pemisah, huruf besar ('APL02').
  const canonical = key.replace(/_/g, '').toUpperCase()
  const signed = status.docs?.[canonical] ?? {}

  const namaSlot: Partial<Record<TtdSlot, string | null | undefined>> = {
    asesi: header?.nama_asesi,
    asesor1: header?.asesor_1,
    asesor2: header?.asesor_2,
  }

  const gaps: TtdGap[] = []
  for (const slot of slots) {
    if (!signed[slot]) {
      gaps.push({ slot, slotLabel: SLOT_LABEL[slot], nama: namaSlot[slot] ?? undefined })
    }
  }
  return gaps
}

/** Format "Radinal Efendy (Asesor 2)" / "Asesor 2" bila nama tidak diketahui. */
export function formatGap(gap: TtdGap): string {
  return gap.nama ? `${gap.nama} (${gap.slotLabel})` : gap.slotLabel
}
