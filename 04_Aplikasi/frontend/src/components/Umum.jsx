import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { durasi, mnt, strata } from '../api.js'

export const ANTRE_KIRA = 120  // antre bila RS belum menyediakan layanan (sama dengan asumsi di Cypher)

export function Galat({ pesan }) {
  if (!pesan) return null
  return (
    <div className="galat" role="alert">
      <XCircle size={20} aria-hidden="true" />
      <div>
        <strong>Data belum bisa diambil.</strong>
        {pesan}. Muat ulang halaman. Kalau masih gagal, database Neo4j mungkin sedang dijeda.
      </div>
    </div>
  )
}

/* Pesan penting. Ikon dan judul membawa makna, bukan warna saja. */
export function Callout({ jenis = 'info', judul, children }) {
  const Ikon = { info: Info, awas: AlertTriangle, baik: CheckCircle2 }[jenis]
  const kelas = { info: 'info', awas: '', baik: 'baik' }[jenis]
  return (
    <div className={`peringatan ${kelas}`} role={jenis === 'awas' ? 'alert' : 'status'}>
      <Ikon size={20} aria-hidden="true" />
      <div>{judul && <strong>{judul}</strong>}{children}</div>
    </div>
  )
}

/* Strata layanan digambar sebagai tangga empat anak: makin tinggi, makin mampu. */
export function Strata({ level, kecil }) {
  const lv = level ?? 0
  return (
    <span className={`strata ${kecil ? 'kecil' : ''}`} title={`Strata ${strata(lv)} (level ${lv} dari 4)`}>
      <span className="strata-tangga" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => <i key={i} className={i <= lv ? 'penuh' : ''} />)}
      </span>
      {strata(lv)}
    </span>
  )
}

export function Memuat({ baris = 3, teks = 'Mengambil data dari graph' }) {
  return (
    <div className="memuat" role="status" aria-live="polite">
      <span className="sr-only">{teks}</span>
      {Array.from({ length: baris }, (_, i) => <div key={i} className="kerangka-baris" style={{ width: `${92 - i * 14}%` }} />)}
    </div>
  )
}

/* Tangga rujukan per langkah. langkah[i] = perjalanan menuju titik[i + 1].
   RS yang stratanya kurang digambar dengan lingkaran putus-putus. */
export function Tangga({ titik = [], langkah = [], levelMin, warna = 'jingga' }) {
  return (
    <ol className={`tangga ${warna}`}>
      {titik.map((t, i) => {
        const awal = i === 0
        const kurang = !awal && levelMin != null && (t.level ?? 0) < levelMin
        const l = langkah[i - 1]
        const antre = awal ? 0 : (t.antre ?? ANTRE_KIRA)
        return (
          <li className="anak-tangga" key={t.kode + i}>
            <div className={`titik-tangga ${kurang ? 'lewat' : ''}`} aria-hidden="true" />
            <div>
              <div className="nama">{t.nama}</div>
              <div className="ket">{awal ? 'Faskes asal' : <>Kelas {t.kelas} <Strata level={t.level} kecil /></>}</div>
              {kurang && <div className="ket-kurang">Strata belum cukup, pasien dirujuk lagi</div>}
            </div>
            {!awal && (
              <div className="waktu">
                {durasi((l?.menit ?? 0) + antre)}
                <span>{mnt(l?.menit)} jalan, {mnt(antre)} antre{t.antre == null ? ' (perkiraan)' : ''}</span>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/* Label kolom yang ramah dibaca. Kolom yang tidak terdaftar diubah dari snake_case. */
const LABEL = {
  rs_kompetensi: 'RS kompetensi', level_rs: 'Strata RS', level_dibutuhkan: 'Strata dibutuhkan', level_lokal: 'Strata terbaik lokal',
  level: 'Strata', tempuh_kompetensi: 'Tempuh kompetensi', tempuh_berjenjang: 'Tempuh berjenjang', batas_tempuh: 'Batas tempuh',
  batas_menit: 'Batas tempuh', kompetensi_dalam_batas: 'Kompetensi dalam batas', berjenjang_dalam_batas: 'Berjenjang dalam batas',
  total_kompetensi: 'Total kompetensi', total_berjenjang: 'Total berjenjang', jalur_berjenjang: 'Jalur berjenjang',
  transit_dihindari: 'Transit dihindari', menit_dihemat: 'Waktu dihemat', rs_singgah: 'RS persinggahan', transit_sia_sia: 'Transit sia-sia',
  menit_terbuang: 'Waktu terbuang', rs_akhir: 'RS akhir', kab_kota: 'Kab/kota', bor: 'BOR', rata_hari_dirujuk_lagi: 'Rata-rata hari sampai dirujuk lagi',
  layanan_kurang: 'Layanan yang kurang', rata_normal: 'Rata-rata normal', rata_sibuk: 'Rata-rata jam sibuk', hilang_saat_sibuk: 'Hilang saat sibuk',
  terjangkau_normal: 'Terjangkau (normal)', terjangkau_sibuk: 'Terjangkau (sibuk)', rata_km: 'Rata-rata jarak', rata_menit: 'Rata-rata tempuh',
  kekurangan_level: 'Kekurangan strata', kab_tujuan: 'Kab/kota tujuan', rs_pengganti: 'RS pengganti', dokter_spesialis: 'Dokter spesialis',
  total_menit: 'Total', satu_jejaring: 'Satu jejaring', rincian_alasan: 'Alasan', hari_tambahan_per_kasus: 'Hari tambahan per kasus',
  total_lanjutan: 'Rujukan lanjutan', asal_punya_alternatif: 'Asal punya alternatif', contoh_alternatif: 'Contoh alternatif',
  tambahan_rujukan: 'Tambahan rujukan', faskes_asal: 'Faskes asal', total_singgah: 'Kali disinggahi', rumah_sakit: 'Rumah sakit',
  rs_padat: 'RS padat', tambahan: 'Tambahan', gagal_diterima: 'Gagal diterima', faskes_bisa_dialihkan: 'Faskes bisa dialihkan',
  contoh_rute: 'Contoh rute pengalihan', kondisi: 'Kondisi', rs_mampu_terdekat: 'RS mampu tercepat', menit_normal: 'Tempuh normal',
  menit_sibuk: 'Tempuh jam sibuk', rs_jejaring_untuk_stabilisasi: 'RS jejaring untuk stabilisasi', level_jejaring: 'Strata RS jejaring',
  menit_ke_jejaring: 'Tempuh ke RS jejaring', kab_asal: 'Kab/kota asal', rs_tujuan: 'RS tujuan', rujukan: 'Rujukan',
  rs_lokal_jejaring: 'RS daerah asal di jejaring', bor_lokal: 'BOR RS daerah', rantai_pengampuan: 'Rantai pengampuan', penyebab: 'Penyebab',
  rs_dilalui: 'RS yang dilalui', alasan_tiap_langkah: 'Alasan tiap langkah', rujuk_ulang: 'Dirujuk ulang', hari_sampai_diterima: 'Hari sampai diterima',
  status_akhir: 'Status akhir', rs_skema_kompetensi: 'RS pada skema kompetensi', layanan: 'Layanan', diagnosis: 'Diagnosis', puskesmas: 'Puskesmas',
}
/* Teks hasil Cypher seperti "(level 1 dari 3)" diubah ke nama strata. */
export const namaiLevel = (t) => typeof t !== 'string' ? t : t
  .replace(/\(level (\d) dari (\d)\)/g, (_, a, b) => `(strata ${strata(+a)}, butuh ${strata(+b)})`)
  .replace(/\(level (\d)\)/g, (_, a) => `(${strata(+a)})`)
const judul = (k) => LABEL[k] || k.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())

/* Satuan ditebak dari nama kolom: menit, km, hari, persen. */
function satuan(k) {
  if (/^bor/.test(k)) return 'persen'
  if (/^(level|level_.*)$/.test(k)) return 'strata'
  if (/km/.test(k)) return 'km'
  if (/hari/.test(k)) return 'hari'
  if (/(menit|tempuh|total_kompetensi|total_berjenjang|rata_normal|rata_sibuk|^antre$|batas)/.test(k)) return 'menit'
  return null
}

function Sel({ k, v }) {
  if (v === true) return <span className="ya-tidak ya"><CheckCircle2 size={14} aria-hidden="true" />Ya</span>
  if (v === false) return <span className="ya-tidak tidak"><XCircle size={14} aria-hidden="true" />Tidak</span>
  if (v == null) return <span className="redup">–</span>
  if (Array.isArray(v)) {
    if (/jalur|dilalui|rantai/.test(k)) return <span className="jalur-teks">{v.map(namaiLevel).join(' → ')}</span>
    if (/rute|alasan_tiap/.test(k)) return <ol className="sel-daftar">{v.map((x, i) => <li key={i}>{namaiLevel(x)}</li>)}</ol>
    return <span>{v.map(namaiLevel).join('; ')}</span>
  }
  if (typeof v === 'object') return JSON.stringify(v)
  if (typeof v === 'number') {
    const s = satuan(k)
    if (s === 'persen') return `${Math.round(v * 100)}%`
    if (s === 'strata') return <Strata level={v} kecil />
    if (s === 'menit') return mnt(v)
    if (s === 'km') return `${v.toLocaleString('id-ID')} km`
    if (s === 'hari') return `${v.toLocaleString('id-ID')} hari`
    return v.toLocaleString('id-ID')
  }
  return namaiLevel(String(v))
}

const RINGKAS = 10
const sederhana = (v) => v == null || ['string', 'number', 'boolean'].includes(typeof v)

export function TabelHasil({ baris }) {
  const [semua, setSemua] = useState(false)
  if (!baris) return null
  if (!baris.length) return <div className="kosong">Kueri berjalan, tetapi tidak ada baris yang cocok dengan parameter ini. Coba ubah parameternya.</div>
  const semuaKolom = Object.keys(baris[0])
  // Kolom yang nilainya sama di semua baris dipindah ke satu kalimat di atas tabel, supaya tabel hanya berisi yang berbeda.
  const tetap = baris.length >= 4
    ? semuaKolom.filter((k) => sederhana(baris[0][k]) && baris[0][k] != null && baris.every((b) => b[k] === baris[0][k]))
    : []
  const kolom = semuaKolom.filter((k) => !tetap.includes(k))
  const kanan = (k) => typeof baris[0][k] === 'number' && satuan(k) !== 'strata'
  const teks = (k) => typeof baris[0][k] === 'string' && baris.some((b) => String(b[k] ?? '').length > 14)
  const tampil = semua ? baris : baris.slice(0, RINGKAS)
  return (
    <>
      {tetap.length > 0 && (
        <p className="sama-semua">Sama di semua baris: {tetap.map((k, i) => (
          <span key={k}>{i > 0 && '; '}{judul(k).toLowerCase()} <b><Sel k={k} v={baris[0][k]} /></b></span>
        ))}.</p>
      )}
      <div className="tabel-wadah" tabIndex={0} role="region" aria-label="Hasil kueri">
        <table>
          <thead><tr>{kolom.map((k) => <th key={k} className={kanan(k) ? 'angka-sel' : ''} scope="col">{judul(k)}</th>)}</tr></thead>
          <tbody>
            {tampil.map((b, i) => (
              <tr key={i}>
                {kolom.map((k) => <td key={k} className={kanan(k) ? 'angka-sel' : teks(k) ? 'teks-sel' : ''}><Sel k={k} v={b[k]} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {baris.length > RINGKAS && (
        <button type="button" className="tombol kedua tombol-kecil" onClick={() => setSemua(!semua)} aria-expanded={semua}>
          {semua ? `Tampilkan ${RINGKAS} baris pertama saja` : `Tampilkan semua ${baris.length} baris`}
        </button>
      )}
    </>
  )
}
