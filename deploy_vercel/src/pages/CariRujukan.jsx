import { useEffect, useMemo, useState } from 'react'
import { Halaman } from '../App.jsx'
import { ambil, ambilSekali, durasi, hasilKueri, mnt, strata } from '../api.js'
import { Callout, Galat, Memuat, Strata, Tangga } from '../components/Umum.jsx'
import JalurWaktu, { segmenBerjenjang, segmenKompetensi } from '../components/JalurWaktu.jsx'
import PetaRute from '../components/PetaRute.jsx'
import { DiBalikLayar } from '../components/KartuKueri.jsx'

function kelompok(daftar, kunci) {
  return daftar.reduce((a, x) => ((a[x[kunci]] ||= []).push(x), a), {})
}

export default function CariRujukan() {
  const [opsi, setOpsi] = useState(null)
  const [asal, setAsal] = useState('1032470')
  const [icd, setIcd] = useState('I21.9')
  const [hasil, setHasil] = useState(null)
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')
  const [jangkau, setJangkau] = useState(null)

  useEffect(() => { ambilSekali('/api/opsi').then(setOpsi).catch((e) => setGalat(e.message)) }, [])
  const cari = () => {
    setSibuk(true); setGalat(''); setJangkau(null)
    ambil(`/api/cari?asal=${encodeURIComponent(asal)}&icd=${encodeURIComponent(icd)}`)
      .then(setHasil).catch((e) => setGalat(e.message)).finally(() => setSibuk(false))
    // Kueri D1: apakah puskesmas ini kehilangan RS mampu saat jam sibuk, dan RS jejaring mana untuk stabilisasi.
    hasilKueri('D1', { icd }).then((baris) => setJangkau({ icd, baris })).catch(() => {})
  }
  useEffect(() => { if (opsi) cari() }, [opsi])

  const b = hasil?.berjenjang, k = hasil?.kompetensi?.[0], d = hasil?.diagnosis
  const tempuhB = b?.langkah?.reduce((s, l) => s + l.menit, 0)
  const singgah = b ? b.titik.length - 2 : 0
  const puskesmas = hasil?.asal?.tipe === 'Puskesmas'
  const d1 = jangkau && hasil?.asal && jangkau.icd === icd ? jangkau.baris.find((r) => r.puskesmas === hasil.asal.nama) : undefined

  const garis = useMemo(() => (!hasil ? [] : [
    b && { titik: b.titik, warna: '#D9770B', putus: true },
    k && { titik: [hasil.asal, k.rs], warna: '#00A859' },
  ].filter(Boolean)), [hasil])
  const tanda = !hasil ? [] : [
    { ...hasil.asal, warna: '#0B3D6B', label: 'A', besar: 28 },
    ...(b?.titik.slice(1) || []).map((t, i) => ({ ...t, warna: '#D9770B', label: i + 1 })),
    k && { ...k.rs, warna: '#00A859', label: 'K', besar: 30 },
  ].filter(Boolean)

  return (
    <Halaman judul="Merujuk pasien dari puskesmas"
      keterangan="Untuk petugas puskesmas atau klinik. Pilih faskes asal dan diagnosis pasien, lalu lihat RS tujuan yang stratanya cukup, berapa lama dibanding tangga berjenjang, dan apa yang dilakukan kalau RS mampu terlalu jauh.">
      <section className="formulir" aria-label="Pilih kasus">
        <form className="form-baris" onSubmit={(e) => { e.preventDefault(); cari() }}>
          <label className="kolom">Faskes asal
            <select value={asal} onChange={(e) => setAsal(e.target.value)} disabled={!opsi}>
              {opsi && Object.entries(kelompok(opsi.fktp, 'kab')).map(([kab, xs]) => (
                <optgroup key={kab} label={kab}>{xs.map((f) => <option key={f.kode} value={f.kode}>{f.nama}</option>)}</optgroup>
              ))}
            </select>
          </label>
          <label className="kolom">Diagnosis (ICD-10)
            <select value={icd} onChange={(e) => setIcd(e.target.value)} disabled={!opsi}>
              {opsi && Object.entries(kelompok(opsi.penyakit, 'layanan')).map(([l, xs]) => (
                <optgroup key={l} label={l}>{xs.map((p) => <option key={p.kode} value={p.kode}>{p.kode} {p.nama}</option>)}</optgroup>
              ))}
            </select>
          </label>
          <button className="tombol" type="submit" disabled={sibuk || !opsi}>{sibuk ? 'Menghitung…' : 'Bandingkan rute'}</button>
        </form>
        {d && (
          <dl className="fakta">
            <div><dt>Layanan</dt><dd>{d.layanan}</dd></div>
            <div><dt>Strata minimal</dt><dd><Strata level={d.level_min} kecil /></dd></div>
            <div><dt>Batas waktu tempuh</dt><dd>{durasi(d.batas)}</dd></div>
            <div><dt>Kegawatan</dt><dd>{d.kegawatan}</dd></div>
          </dl>
        )}
      </section>

      <Galat pesan={galat} />
      {!hasil && !galat && <Memuat baris={4} teks="Menghitung rute" />}

      {hasil && b && k && (
        <section className={`bagian ${sibuk ? 'pudar' : ''}`} aria-live="polite" aria-labelledby="judul-hasil">
          <div>
            <h2 id="judul-hasil">{b.total - k.total > 0
              ? `${durasi(b.total - k.total)} lebih cepat bila langsung ke ${k.rs.nama}`
              : b.total === k.total ? `Kedua skema sama cepat sampai ${k.rs.nama}`
              : `Jalur berjenjang ${durasi(k.total - b.total)} lebih cepat untuk kasus ini`}</h2>
            <p className="lead" style={{ marginTop: 8 }}>
              {singgah > 0
                ? <>Jalur berjenjang singgah di {singgah} RS dengan strata {d.layanan.toLowerCase()} yang belum cukup, jadi pasien antre dan dirujuk lagi {singgah} kali.</>
                : <>Kedua skema berakhir di RS yang sama; bedanya hanya pada urutan tangga.</>}
            </p>
          </div>
          <JalurWaktu levelMin={d.level_min} jalur={[
            { nama: 'Berjenjang (sekarang)', warna: 'jingga', segmen: segmenBerjenjang(b) },
            { nama: 'Kompetensi (diusulkan)', warna: 'hijau', segmen: segmenKompetensi(hasil.asal, k) },
          ]} />
          {k.tempuh > d.batas ? (
            <Callout jenis="awas" judul={`Tidak ada RS strata ${strata(d.level_min)} dalam ${durasi(d.batas)} dari ${hasil.asal.nama}.`}>
              Perjalanan ke RS terdekat yang mampu butuh {durasi(k.tempuh)}{k.tempuh_sibuk ? `, atau ${durasi(k.tempuh_sibuk)} saat jam sibuk` : ''}.
              {d1?.rs_jejaring_untuk_stabilisasi
                ? <> Stabilkan dulu pasien di <b>{d1.rs_jejaring_untuk_stabilisasi}</b> ({durasi(d1.menit_ke_jejaring)} saat jam sibuk), RS yang diampu {d1.rs_mampu_terdekat} untuk layanan ini, sambil menyiapkan rujukan lanjutan.</>
                : ' Wilayah ini butuh RS daerah yang stratanya naik atau ambulans rujukan.'}
            </Callout>
          ) : d1 ? (
            <Callout jenis="awas" judul={`Saat jam sibuk, ${k.rs.nama} tidak terjangkau dalam ${durasi(d.batas)}.`}>
              Jam normal {durasi(d1.menit_normal)}, jam sibuk {durasi(d1.menit_sibuk)}.
              {d1.rs_jejaring_untuk_stabilisasi && <> Kalau berangkat di jam sibuk, stabilkan dulu di <b>{d1.rs_jejaring_untuk_stabilisasi}</b> ({durasi(d1.menit_ke_jejaring)}).</>}
            </Callout>
          ) : (
            <Callout jenis="baik" judul={`${k.rs.nama} terjangkau dalam batas waktu klinis.`}>
              Perjalanan {durasi(k.tempuh)}, batasnya {durasi(d.batas)}{k.tempuh_sibuk ? `. Saat jam sibuk ${durasi(k.tempuh_sibuk)}, masih dalam batas` : ''}.
            </Callout>
          )}
          <div className="balik-daftar">
            <DiBalikLayar id="H1" param={{ asal, icd }}
              catatan="Kueri ini memilih RS tujuan di atas dan membandingkannya dengan tangga berjenjang dari faskes yang sama." />
            <DiBalikLayar id="D1" param={{ icd }}
              catatan={puskesmas
                ? `Kueri ini mencari semua puskesmas yang kehilangan RS mampu saat jam sibuk untuk diagnosis ini. ${d1 ? `${hasil.asal.nama} termasuk di dalamnya.` : `${hasil.asal.nama} tidak termasuk.`}`
                : 'Kueri ini mencari semua puskesmas yang kehilangan RS mampu saat jam sibuk untuk diagnosis ini. Klinik pratama tidak termasuk dalam kueri ini.'} />
          </div>
        </section>
      )}

      {hasil && (
        <section className="bagian" aria-labelledby="judul-rincian">
          <h2 id="judul-rincian">Rincian per langkah</h2>
          <div className="dua-kolom rata">
            <div>
              <h3 style={{ color: 'var(--jingga-tua)', marginBottom: 12 }}>Berjenjang: perjalanan {mnt(tempuhB)} dari batas {mnt(d?.batas)}</h3>
              {b ? <Tangga titik={b.titik} langkah={b.langkah} levelMin={d?.level_min} warna="jingga" />
                 : <p className="redup">Tidak ada tangga berjenjang yang sampai ke RS yang mampu.</p>}
            </div>
            <div>
              <h3 style={{ color: 'var(--hijau-tua)', marginBottom: 12 }}>Kompetensi: perjalanan {mnt(k?.tempuh)} dari batas {mnt(d?.batas)}</h3>
              {k ? <Tangga titik={[hasil.asal, { ...k.rs, level: k.level, antre: k.antre }]} langkah={[{ menit: k.tempuh, km: k.km }]} levelMin={d?.level_min} warna="hijau" />
                 : <p className="redup">Tidak ada RS dengan strata layanan yang cukup.</p>}
            </div>
          </div>
        </section>
      )}

      {hasil && (
        <div className="dua-kolom">
          <section className="bagian" aria-labelledby="judul-pilihan">
            <div><h2 id="judul-pilihan">RS lain yang mampu</h2>
              <p className="redup kecil" style={{ marginTop: 4 }}>Diurutkan dari total waktu tercepat. Waktu jalan dibaca dari relasi WAKTU_TEMPUH, antre dan strata dari MENYEDIAKAN.</p></div>
            <div className="tabel-wadah" tabIndex={0} role="region" aria-label="RS lain yang mampu">
              <table>
                <thead><tr><th scope="col">Rumah sakit</th><th scope="col">Strata</th><th className="angka-sel" scope="col">Total waktu</th><th className="angka-sel" scope="col">BOR</th></tr></thead>
                <tbody>
                  {hasil.kompetensi.map((x) => (
                    <tr key={x.rs.kode}>
                      <td className="utama-sel">{x.rs.nama}<span className="sub">Kelas {x.rs.kelas}, {x.km} km, strata {/Kepmenkes/.test(x.sumber_level) ? 'resmi' : 'asumsi'}</span></td>
                      <td><Strata level={x.level} kecil /></td>
                      <td className="angka-sel"><b>{durasi(x.total)}</b><span className="sub">{mnt(x.tempuh)} jalan, {mnt(x.antre)} antre</span></td>
                      <td className="angka-sel">{x.padat ? <span className="status merah">{Math.round(x.rs.bor * 100)}% padat</span> : `${Math.round(x.rs.bor * 100)}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="bagian" aria-labelledby="judul-peta">
            <h2 id="judul-peta">Di peta</h2>
            <PetaRute garis={garis} tanda={tanda} judul="Peta perbandingan rute"
              legenda={[{ warna: '#0B3D6B', titik: 'A', teks: 'Faskes asal' }, { warna: '#D9770B', putus: true, teks: 'Berjenjang, nomor = urutan RS' },
                        { warna: '#00A859', teks: 'Kompetensi' }, { warna: '#00A859', titik: 'K', teks: 'RS tujuan kompetensi' }]} />
          </section>
        </div>
      )}
    </Halaman>
  )
}
