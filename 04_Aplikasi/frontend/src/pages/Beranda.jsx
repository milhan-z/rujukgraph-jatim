import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Hospital, Landmark, Stethoscope } from 'lucide-react'
import { Halaman } from '../App.jsx'
import { ambil, durasi } from '../api.js'
import { Galat, Memuat } from '../components/Umum.jsx'
import JalurWaktu, { segmenBerjenjang, segmenKompetensi } from '../components/JalurWaktu.jsx'

/* Temuan dari simulasi (seed tetap, jadi angkanya stabil). Tiap baris membuka kueri yang menghasilkannya. */
const TEMUAN = [
  { id: 'H1', isi: <>Pasien serangan jantung dari Puskesmas Tanggunggunung tiba <b>5 jam 45 menit lebih cepat</b> bila langsung dirujuk ke RSUD Dr. Saiful Anwar, tanpa singgah di dua RS yang belum mampu.</> },
  { id: 'D1', isi: <>Saat jam sibuk, <b>31 puskesmas</b> tidak bisa mencapai RS jantung strata Utama dalam 60 menit. Ke-16 puskesmas Tulungagung sudah di luar batas itu sepanjang hari.</> },
  { id: 'D2', isi: <><b>9 pasien kanker</b> dari Tulungagung dirawat di Malang karena RSUD dr. Iskak, yang diampu RSUD Dr. Saiful Anwar, baru ditargetkan strata Madya untuk kanker.</> },
  { id: 'W1', isi: <>Pada skema kompetensi, rujukan kanker ke RS Kemenkes Surabaya yang sudah padat naik <b>dari 4 menjadi 11</b>. Kesepuluh faskes asalnya bisa dialihkan ke RSUD Dr. Soetomo, satu jejaring pengampuan.</> },
  { id: 'A2', isi: <>Satu pasien kanker rektum <b>dirujuk ulang 3 kali selama 20 hari</b> di tangga berjenjang. Pada skema kompetensi, pasien yang sama langsung diterima.</> },
]

/* Tiga pintu masuk sesuai siapa yang memakai: yang merujuk, yang menerima, yang mengevaluasi. */
const PERAN = [
  { ke: '/puskesmas', ikon: Stethoscope, siapa: 'Petugas puskesmas', tugas: 'Pilih RS tujuan untuk pasien dan tahu apa yang dilakukan kalau RS mampu terlalu jauh.', kueri: 'H1, D1', aksi: 'Rujuk pasien' },
  { ke: '/rumah-sakit', ikon: Hospital, siapa: 'Petugas rujukan RS', tugas: 'Cari RS pengganti saat penuh dan alihkan lonjakan rujukan ke RS satu jejaring.', kueri: 'A1, W1', aksi: 'Atur rujukan masuk' },
  { ke: '/dinkes', ikon: Landmark, siapa: 'Dinkes dan BPJS', tugas: 'Lihat di mana tangga berjenjang membuang waktu dan RS daerah mana yang perlu naik strata.', kueri: 'H2, W2, D2, A2', aksi: 'Evaluasi jaringan' },
]

function GrafikAntre({ sens }) {
  const skenario = [60, 120, 180]
  const maks = Math.max(...sens.map((s) => s.rata_menit))
  return (
    <figure className="grafik">
      <figcaption>Rata-rata waktu per kasus menurut lama antre di tiap RS (200 kasus, 10 kali simulasi)</figcaption>
      <div style={{ display: 'grid', gap: 14 }}>
        {skenario.map((a) => (
          <div key={a} style={{ display: 'grid', gap: 4 }}>
            <span className="kecil" style={{ fontWeight: 700 }}>Antre {a} menit</span>
            {['berjenjang', 'kompetensi'].map((sk) => {
              const r = sens.find((s) => s.antre_menit === a && s.skema === sk)
              if (!r) return null
              return (
                <div key={sk} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ height: 10, width: `${(r.rata_menit / maks) * 72}%`, background: sk === 'berjenjang' ? 'var(--jingga)' : 'var(--hijau)' }} />
                  <span className="kecil" style={{ whiteSpace: 'nowrap' }}>{durasi(r.rata_menit)} <span className="redup">{sk}</span></span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </figure>
  )
}

export default function Beranda() {
  const [d, setD] = useState(null)
  const [contoh, setContoh] = useState(null)
  const [galat, setGalat] = useState('')
  useEffect(() => {
    ambil('/api/ringkasan').then(setD).catch((e) => setGalat(e.message))
    ambil('/api/cari?asal=1032470&icd=I21.9').then(setContoh).catch(() => {})
  }, [])

  const sens = d?.sensitivitas || []
  const b120 = sens.find((s) => s.antre_menit === 120 && s.skema === 'berjenjang')
  const k120 = sens.find((s) => s.antre_menit === 120 && s.skema === 'kompetensi')
  const b = contoh?.berjenjang, k = contoh?.kompetensi?.[0]

  return (
    <Halaman judul="Rujukan JKN: naik tangga atau langsung ke RS yang mampu?"
      keterangan="RujukGraph mensimulasikan rujukan di lima kab/kota Jawa Timur sebagai graph Neo4j, lalu membandingkan rujukan berjenjang sekarang dengan rujukan berbasis kompetensi RS.">
      <section className="bagian" aria-labelledby="judul-contoh">
        <div>
          <h2 id="judul-contoh">Satu pasien, dua jalan</h2>
          <p className="lead" style={{ marginTop: 8 }}>
            Pasien infark miokard akut dari Puskesmas Tanggunggunung, Tulungagung, butuh RS jantung strata Utama.
            Lewat tangga berjenjang ia singgah di dua RS yang belum mampu sebelum sampai ke tujuan.
          </p>
        </div>
        {b && k
          ? <JalurWaktu levelMin={3} jalur={[
              { nama: 'Berjenjang (sekarang)', warna: 'jingga', segmen: segmenBerjenjang(b) },
              { nama: 'Kompetensi (diusulkan)', warna: 'hijau', segmen: segmenKompetensi(contoh.asal, k) },
            ]} />
          : !galat && <Memuat baris={3} teks="Menghitung contoh rute" />}
        <div className="aksi">
          <Link className="tombol" to="/puskesmas">Coba faskes dan diagnosis lain</Link>
        </div>
      </section>

      <section className="bagian" aria-labelledby="judul-peran">
        <h2 id="judul-peran">Masuk sesuai peran</h2>
        <ul className="peran-daftar">
          {PERAN.map(({ ke, ikon: Ikon, siapa, tugas, kueri, aksi }) => (
            <li key={ke}>
              <Ikon size={26} strokeWidth={1.8} aria-hidden="true" />
              <h3>{siapa}</h3>
              <p>{tugas}</p>
              <p className="kecil redup">Kueri vital: {kueri}</p>
              <Link className="tombol kedua" to={ke}>{aksi}</Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="bagian" aria-labelledby="judul-rata">
        <h2 id="judul-rata">Rata-rata dari 2.000 kasus simulasi</h2>
        <div className="dua-kolom">
          <div style={{ display: 'grid', gap: 18 }}>
            {b120 && k120 ? (
              <dl className="rata-rata">
                <div className="jingga"><dt>Berjenjang</dt><dd>{durasi(b120.rata_menit)}</dd><dd className="sub">{String(b120.rata_kunjungan_rs).replace('.', ',')} RS dikunjungi per kasus</dd></div>
                <div className="hijau"><dt>Kompetensi</dt><dd>{durasi(k120.rata_menit)}</dd><dd className="sub">{String(k120.rata_kunjungan_rs).replace('.', ',')} RS dikunjungi per kasus</dd></div>
              </dl>
            ) : !galat && <Memuat baris={2} />}
            <p className="redup" style={{ maxWidth: '58ch' }}>
              Angka di atas memakai antre 120 menit di tiap RS. Selisihnya makin besar saat antre makin lama, karena setiap
              persinggahan menambah satu antrean. Konsekuensinya, porsi kasus yang langsung masuk RS strata Utama atau Paripurna
              naik dari {String(b120?.persen_kasus_ke_rs_utama_paripurna ?? '–').replace('.', ',')}% menjadi {String(k120?.persen_kasus_ke_rs_utama_paripurna ?? '–').replace('.', ',')}%,
              jadi RS besar perlu dijaga agar tidak penuh.
            </p>
          </div>
          {sens.length > 0 && <GrafikAntre sens={sens} />}
        </div>
      </section>

      <section className="bagian" aria-labelledby="judul-temuan">
        <h2 id="judul-temuan">Yang ditemukan graph</h2>
        <ul className="temuan-daftar">
          {TEMUAN.map((t) => (
            <li key={t.id}>
              <span className="kode">{t.id}</span>
              <p>{t.isi}</p>
              <Link to={`/kebijakan#${t.id}`}>Buka kueri {t.id}</Link>
            </li>
          ))}
        </ul>
      </section>

      <Galat pesan={galat} />
      {d && (
        <p className="isi-graph">
          Graph saat ini berisi {d.node.toLocaleString('id-ID')} node dan {d.relasi.toLocaleString('id-ID')} relasi dengan {d.label.length} label
          dan {d.relasi_tipe.length} tipe relasi, {d.relasi_tipe.filter((r) => r.properti.length).length} di antaranya membawa properti.
          Mencakup {d.kab.map((x) => `${x.nama} (${x.faskes} faskes)`).join(', ')}. <Link to="/data">Lihat cara sistem bekerja</Link>.
        </p>
      )}
    </Halaman>
  )
}
