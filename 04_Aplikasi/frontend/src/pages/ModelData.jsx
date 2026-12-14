import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'
import { Halaman } from '../App.jsx'
import { ambil } from '../api.js'
import { Galat, Memuat, Strata } from '../components/Umum.jsx'

/* Jawaban untuk pertanyaan dosen: kenapa property graph, bukan ontologi. Tiap baris memakai contoh dari graph ini. */
const BANDING = [
  {
    butuh: 'Fakta yang menempel pada hubungan',
    contoh: 'RS Kemenkes Surabaya menyediakan layanan jantung pada strata Utama, antre 171 menit, kuota 10 rujukan per hari.',
    graph: 'Satu relasi MENYEDIAKAN dengan empat properti.',
    ontologi: 'Triple RDF hanya menghubungkan dua hal. Strata, antre, dan kuota butuh node perantara atau reifikasi, jadi satu fakta menjadi lima triple atau lebih.',
  },
  {
    butuh: 'Menjumlah bobot sepanjang jalur',
    contoh: 'Total menit tangga berjenjang dari puskesmas ke RS ketiga, termasuk antre di tiap persinggahan.',
    graph: 'Jalur panjang-variabel JALUR_BERJENJANG*1..5 lalu reduce atas properti menit.',
    ontologi: 'Property path SPARQL hanya memeriksa apakah dua node tersambung. Jalurnya tidak dikembalikan dan bobotnya tidak bisa dijumlah.',
  },
  {
    butuh: 'Menelusuri rantai kejadian',
    contoh: 'Rujukan yang ditolak, dirujuk lagi, lalu dialihkan: alasan dan selang hari di tiap langkah.',
    graph: 'LANJUTAN_DARI*1..6, setiap langkah membawa alasan dan selang_hari.',
    ontologi: 'Rantai bisa dicari, tetapi alasan per langkah kembali butuh reifikasi dan urutan langkahnya tidak ikut terbawa.',
  },
  {
    butuh: 'Algoritma graf',
    contoh: 'Betweenness RS pada jaringan berjenjang, Dijkstra untuk rute tercepat.',
    graph: 'Tersedia di Graph Data Science, dijalankan langsung pada data yang sama.',
    ontologi: 'Tidak tersedia di reasoner OWL. Data harus diekspor ke pustaka lain.',
  },
  {
    butuh: 'Klasifikasi dan inferensi konsep',
    contoh: 'Menyimpulkan bahwa RS strata Utama jantung termasuk "RS rujukan jantung".',
    graph: 'Ditulis sebagai aturan di kueri (m.level >= b.level_min) dan label bertumpuk.',
    ontologi: 'Lebih kuat: reasoner menyimpulkan kelas dan memeriksa konsistensi definisi secara otomatis.',
  },
]

const PERAN = [
  ['Petugas puskesmas', '/puskesmas', 'Memilih RS tujuan untuk pasien, lalu RS jejaring untuk stabilisasi kalau RS mampu terlalu jauh saat jam sibuk.', ['H1', 'D1']],
  ['Petugas rujukan RS', '/rumah-sakit', 'Mencari RS pengganti saat RS penuh, dan mengalihkan lonjakan rujukan dari RS padat.', ['A1', 'W1']],
  ['Dinkes dan BPJS', '/dinkes', 'Mengevaluasi tangga berjenjang, RS persinggahan, rujukan keluar daerah, dan rantai rujukan terpanjang.', ['H2', 'W2', 'D2', 'A2']],
]

const SUMBER = [
  ['Nyata', 'Kode, nama, dan penduduk wilayah (Kepmendagri 300.2.2-2430/2025 lewat dataset cahyadsn/wilayah). 48 puskesmas berkode resmi (Kepmenkes HK.01.07/MENKES/190/2019). Nama, kelas, dan lokasi 28 RS. Target strata lima layanan prioritas di delapan RS (Kepmenkes 1277/2024).'],
  ['Turunan', 'Titik koordinat kelurahan atau kecamatan (cahyadsn/wilayah_boundaries). Waktu tempuh = jarak garis lurus × 1,3 dibagi kecepatan 25, 35, atau 45 km/jam menurut jarak. Relasi MERUJUK_KE dihitung dari node Rujukan.'],
  ['Asumsi', 'Antre naik bersama BOR, faktor jam sibuk 1,2–1,6 per kab/kota, batas waktu klinis 60, 120, atau 240 menit menurut kegawatan, kuota rujukan harian, dan strata RS di luar delapan RS utama.'],
  ['Sintetis', 'BOR, jumlah dokter, 200 pasien, dan 637 rujukan dibangkitkan skrip Python dengan seed tetap. Tidak ada data pribadi.'],
]

const ALUR = [
  ['Ambil lampiran PDF', 'Lampiran Kepmenkes 190/2019 (daftar puskesmas) dan 1277/2024 (target strata RS) diunduh manual. Tabelnya tersedia sebagai lampiran dokumen, bukan berkas data, jadi disalin manual.'],
  ['Salin ke CSV', 'Tabel disalin ke data_sumber/puskesmas.csv dan rumah_sakit.csv. Setiap baris mencatat sumbernya: KMK190, SIPPN, atau berita pemkab. Kelas RS yang belum terverifikasi ditandai perlu_cek.'],
  ['Ketik ulang dan bandingkan', 'Strata delapan RS diketik ulang secara terpisah di cek_data.py. Kedua salinan dibandingkan sel per sel, jadi salah ketik di salah satunya langsung terlihat.'],
  ['Periksa isi CSV', 'cek_data.py memeriksa 21 aturan: kode unik, kode wilayah ada di referensi Kemendagri, strata 1 sampai 4, koordinat di daratan Jawa Timur, Pulau Bawean tidak ikut, dan setiap relasi menunjuk faskes yang ada.'],
  ['Bangun dan muat graph', 'buat_data.py menghitung waktu tempuh dan membangkitkan data sintetis. muat_neo4j.py membuat constraint unik lalu memuat node dan relasi.'],
  ['Periksa graph', 'Sepuluh kueri baca di bawah dijalankan langsung ke Neo4j setiap kali halaman ini dibuka, termasuk perbandingan ulang strata delapan RS dengan lampiran Kepmenkes.'],
]

function HasilCek() {
  const [cek, setCek] = useState(null)
  const [galat, setGalat] = useState('')
  useEffect(() => { ambil('/api/cek').then(setCek).catch((e) => setGalat(e.message)) }, [])
  if (galat) return <Galat pesan={galat} />
  if (!cek) return <Memuat baris={4} teks="Memeriksa graph" />
  const lulus = cek.filter((c) => c.salah === 0).length
  return (
    <>
      <p className="ringkas-cek">{lulus} dari {cek.length} pemeriksaan lulus pada graph yang sedang dipakai aplikasi ini.</p>
      <div className="tabel-wadah" tabIndex={0} role="region" aria-label="Hasil pemeriksaan graph">
        <table>
          <thead><tr><th scope="col">Pemeriksaan</th><th className="angka-sel" scope="col">Diperiksa</th><th scope="col">Hasil</th></tr></thead>
          <tbody>
            {cek.map((c) => (
              <tr key={c.nama}>
                <td>{c.nama}</td>
                <td className="angka-sel">{c.diperiksa.toLocaleString('id-ID')}</td>
                <td>{c.salah === 0
                  ? <span className="ya-tidak ya"><CheckCircle2 size={14} aria-hidden="true" />Lulus</span>
                  : <span className="ya-tidak tidak"><XCircle size={14} aria-hidden="true" />{c.salah} tidak sesuai: {c.contoh.join('; ')}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default function ModelData() {
  const [d, setD] = useState(null)
  const [galat, setGalat] = useState('')
  useEffect(() => { ambil('/api/ringkasan').then(setD).catch((e) => setGalat(e.message)) }, [])

  return (
    <Halaman judul="Cara sistem bekerja"
      keterangan="Isi graph Neo4j, alasan memakai property graph, cara data dari lampiran PDF diperiksa, dan di mana delapan kueri vital dipakai. Angka di halaman ini dibaca langsung dari Neo4j.">
      <Galat pesan={galat} />
      {d && (
        <section className="bagian" aria-labelledby="judul-relasi">
          <div><h2 id="judul-relasi">Relasi dan propertinya</h2>
            <p className="redup" style={{ marginTop: 4, maxWidth: '70ch' }}>Hampir semua aturan rujukan disimpan di relasi, bukan di node: syarat strata, waktu tempuh, antre, dan alasan rujukan gagal.</p></div>
          <div className="tabel-wadah" tabIndex={0} role="region" aria-label="Tipe relasi">
            <table>
              <thead><tr><th scope="col">Tipe relasi</th><th className="angka-sel" scope="col">Jumlah</th><th scope="col">Properti</th></tr></thead>
              <tbody>
                {d.relasi_tipe.map((r) => (
                  <tr key={r.tipe}>
                    <td><code>{r.tipe}</code></td>
                    <td className="angka-sel">{r.jumlah.toLocaleString('id-ID')}</td>
                    <td>{r.properti.length ? <span className="properti">{r.properti.map((p) => <code key={p}>{p}</code>)}</span> : <span className="redup">penghubung struktur, tanpa properti</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="bagian" aria-labelledby="judul-peran">
        <div><h2 id="judul-peran">Kueri vital di balik tiap fitur</h2>
          <p className="redup" style={{ marginTop: 4, maxWidth: '72ch' }}>
            Setiap fitur memanggil kueri Cypher yang ditulis satu anggota. Di halaman peran, kueri itu bisa dibuka lewat panel "Cara graph menjawab", diubah, dan dijalankan ulang.
          </p></div>
        <div className="tabel-wadah" tabIndex={0} role="region" aria-label="Kueri per fitur">
          <table>
            <thead><tr><th scope="col">Pengguna</th><th scope="col">Fitur</th><th scope="col">Kueri</th></tr></thead>
            <tbody>
              {PERAN.map(([peran, ke, fitur, ids]) => (
                <tr key={peran}>
                  <td className="utama-sel"><Link to={ke}>{peran}</Link></td>
                  <td>{fitur}</td>
                  <td className="kueri-sel">{ids.map((id) => <Link key={id} to={`/kebijakan#${id}`}>{id}</Link>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bagian" aria-labelledby="judul-ontologi">
        <div><h2 id="judul-ontologi">Kenapa property graph, bukan ontologi</h2>
          <p className="redup" style={{ marginTop: 4, maxWidth: '72ch' }}>
            Pertanyaan proyek ini hampir semuanya berbentuk "lewat jalur mana, dengan syarat apa di tiap hubungan". Untuk itu property graph lebih cocok.
            Ontologi lebih cocok kalau inti masalahnya adalah klasifikasi konsep dan inferensi, dan bagian itu kecil di proyek ini.
          </p></div>
        <div className="tabel-wadah" tabIndex={0} role="region" aria-label="Perbandingan property graph dan ontologi">
          <table className="banding">
            <thead><tr><th scope="col">Kebutuhan</th><th scope="col">Neo4j (property graph)</th><th scope="col">Ontologi (OWL, RDF, SPARQL)</th></tr></thead>
            <tbody>
              {BANDING.map((b) => (
                <tr key={b.butuh}>
                  <td><b>{b.butuh}</b><span className="sub">{b.contoh}</span></td>
                  <td>{b.graph}</td>
                  <td>{b.ontologi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bagian" aria-labelledby="judul-alur">
        <div><h2 id="judul-alur">Dari lampiran PDF ke graph</h2>
          <p className="redup" style={{ marginTop: 4, maxWidth: '72ch' }}>
            Bagian yang paling rawan salah adalah penyalinan manual dari PDF. Karena itu setiap tahap punya pemeriksaan sendiri.
          </p></div>
        <ol className="alur">
          {ALUR.map(([j, isi]) => <li key={j}><h3>{j}</h3><p>{isi}</p></li>)}
        </ol>
        <HasilCek />
      </section>

      <div className="dua-kolom">
        <section className="bagian" aria-labelledby="judul-sumber">
          <h2 id="judul-sumber">Asal data</h2>
          <div className="sumber-daftar">
            {SUMBER.map(([n, isi]) => (
              <div key={n} className="sumber"><b className={n === 'Nyata' ? '' : 'redup'}>{n}</b><p>{isi}</p></div>
            ))}
          </div>
        </section>
        {d && (
          <section className="bagian" aria-labelledby="judul-label">
            <h2 id="judul-label">Label node</h2>
            <p className="redup kecil">Label bertumpuk: satu puskesmas sekaligus berlabel Faskes, FKTP, dan Puskesmas.</p>
            <dl className="label-daftar">
              {d.label.map((l) => <div key={l.label}><dt>{l.label}</dt><dd>{l.jumlah.toLocaleString('id-ID')}</dd></div>)}
            </dl>
          </section>
        )}
      </div>

      <section className="bagian" aria-labelledby="judul-strata">
        <div><h2 id="judul-strata">Cara membaca strata layanan</h2>
          <p className="redup" style={{ marginTop: 4, maxWidth: '70ch' }}>
            <code>MENYEDIAKAN.level</code> dan <code>BUTUH.level_min</code> memakai angka 0 sampai 4, mengikuti strata kemampuan RS dalam jejaring pengampuan.
            Ikon tangga kecil di seluruh aplikasi menunjukkan strata ini. Level 0 berarti RS belum menyediakan layanan itu.
          </p></div>
        <div className="strata-daftar">
          {[[1, 'Kemampuan layanan paling dasar.'], [2, 'Target minimal satu RS di tiap kab/kota.'],
            [3, 'Target RS rujukan provinsi; bisa mengampu atau diampu.'], [4, 'Kemampuan tertinggi; berperan sebagai RS pengampu.']].map(([lv, isi]) => (
            <div key={lv}><Strata level={lv} /><p>{isi}</p></div>
          ))}
        </div>
      </section>
    </Halaman>
  )
}
