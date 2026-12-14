// Pemanggil API backend. Pesan galat dari backend diteruskan apa adanya ke layar.
export async function ambil(jalur, opsi) {
  const r = await fetch(jalur, opsi)
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.detail || `Permintaan gagal (${r.status})`)
  return d
}

// Data yang sama dipakai beberapa halaman (daftar kueri, pilihan faskes); diambil sekali per kunjungan.
const simpanan = {}
export const ambilSekali = (jalur) => (simpanan[jalur] ||= ambil(jalur).catch((e) => { delete simpanan[jalur]; throw e }))

// Hasil kueri vital tanpa perubahan Cypher, lewat GET supaya bisa disimpan cache browser dan CDN.
export const hasilKueri = (id, param = {}) => ambil(`/api/kueri/${id}/hasil?param=${encodeURIComponent(JSON.stringify(param))}`)

export const kirim = (jalur, isi) =>
  ambil(jalur, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi) })

// Durasi ditulis dengan kata, bukan "m", supaya tidak tertukar dengan meter.
export const durasi = (m) => {
  if (m == null || Number.isNaN(m)) return '–'
  const n = Math.round(m), j = Math.floor(n / 60), s = n % 60
  if (!j) return `${s} menit`
  return s ? `${j} jam ${s} menit` : `${j} jam`
}
// Versi pendek untuk sel tabel dan label sempit.
export const mnt = (m) => (m == null ? '–' : `${Math.round(m)} mnt`)
// Untuk headline: angka besar dan satuan dipisah.
export const durasiBagian = (m) => {
  const n = Math.round(m ?? 0), j = Math.floor(n / 60), s = n % 60
  return j ? [[j, 'jam'], [s, 'menit']].filter(([v], i) => i === 0 || v) : [[s, 'menit']]
}

export const persen = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`)
export const angka = (x, d = 0) => (x == null ? '–' : Number(x).toLocaleString('id-ID', { maximumFractionDigits: d }))

// Strata kemampuan layanan RS (Kepmenkes 1277/2024 dan pedoman jejaring pengampuan).
export const STRATA = ['Belum tersedia', 'Dasar', 'Madya', 'Utama', 'Paripurna']
export const strata = (lv) => STRATA[lv ?? 0] ?? `Level ${lv}`
