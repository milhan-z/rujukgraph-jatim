import { useEffect, useState } from 'react'
import { Halaman } from '../App.jsx'
import { ambil, ambilSekali, durasi, hasilKueri, mnt, persen } from '../api.js'
import { Callout, Galat, Memuat, Strata } from '../components/Umum.jsx'
import PetaRute from '../components/PetaRute.jsx'
import { DiBalikLayar } from '../components/KartuKueri.jsx'

export default function Pengganti() {
  const [opsi, setOpsi] = useState(null)
  const [rs, setRs] = useState('RS24')
  const [layanan, setLayanan] = useState('Jantung')
  const [urut, setUrut] = useState('jejaring')
  const [hasil, setHasil] = useState(null)
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')

  const [lonjakan, setLonjakan] = useState(null)
  useEffect(() => {
    ambilSekali('/api/opsi').then(setOpsi).catch((e) => setGalat(e.message))
    // Kueri W1: RS padat yang bebannya naik saat skema kompetensi dipakai, dan rute pengalihannya.
    hasilKueri('W1').then(setLonjakan).catch(() => setLonjakan([]))
  }, [])
  const cari = () => {
    setSibuk(true); setGalat('')
    ambil(`/api/pengganti?rs=${rs}&layanan=${encodeURIComponent(layanan)}`)
      .then(setHasil).catch((e) => setGalat(e.message)).finally(() => setSibuk(false))
  }
  useEffect(() => { if (opsi) cari() }, [opsi])

  const posisi = Object.fromEntries((hasil?.titik || []).map((t) => [t.nama, t]))
  const asal = hasil?.asal
  const alt = [...(hasil?.alternatif || [])].sort((a, b) =>
    urut === 'cepat' ? a.total_menit - b.total_menit : (b.satu_jejaring - a.satu_jejaring) || a.total_menit - b.total_menit)

  return (
    <Halaman judul="Mengatur rujukan masuk di rumah sakit"
      keterangan="Untuk petugas rujukan RS. Saat RS penuh, cari RS lain yang strata layanannya setara, punya dokter spesialis yang dibutuhkan, dan paling cepat melayani. Di bawahnya, daftar RS padat yang menerima lonjakan rujukan dan ke mana sebagian bisa dialihkan.">
      <section className="formulir" aria-label="Pilih RS">
        <form className="form-baris" onSubmit={(e) => { e.preventDefault(); cari() }}>
          <label className="kolom">RS yang penuh
            <select value={rs} onChange={(e) => setRs(e.target.value)} disabled={!opsi}>
              {opsi?.rs.map((r) => <option key={r.kode} value={r.kode}>{r.nama} (BOR {Math.round(r.bor * 100)}%)</option>)}
            </select>
          </label>
          <label className="kolom">Layanan yang dibutuhkan
            <select value={layanan} onChange={(e) => setLayanan(e.target.value)} disabled={!opsi}>
              {opsi?.layanan.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
          <button className="tombol" type="submit" disabled={sibuk || !opsi}>{sibuk ? 'Mencari…' : 'Cari pengganti'}</button>
        </form>
        {asal && (
          <dl className="fakta">
            <div><dt>Kelas</dt><dd>{asal.kelas}</dd></div>
            <div><dt>BOR</dt><dd>{Math.round(asal.bor * 100)}%</dd></div>
            <div><dt>Strata {layanan.toLowerCase()}</dt><dd><Strata level={asal.level} kecil /></dd></div>
            <div><dt>Antre layanan</dt><dd>{asal.antre ? durasi(asal.antre) : '–'}</dd></div>
          </dl>
        )}
      </section>
      <Galat pesan={galat} />
      {!hasil && !galat && <Memuat baris={4} />}
      {hasil && !asal?.level && (
        <Callout jenis="info" judul={`${asal?.nama} tidak menyediakan layanan ${layanan.toLowerCase()}.`}>
          Pilih layanan lain, atau pilih RS yang memang menyediakan layanan ini.
        </Callout>
      )}
      {hasil && (
        <div className={`dua-kolom ${sibuk ? 'pudar' : ''}`}>
          <section className="bagian" aria-labelledby="judul-pilihan">
            <div className="bagian-kepala">
              <div><h2 id="judul-pilihan">Lima pilihan pengganti</h2>
                <p>Semua punya strata setara atau lebih tinggi, dokter spesialis yang dibutuhkan, dan BOR di bawah 85%.</p></div>
              <div className="segmen" role="radiogroup" aria-label="Urutkan">
                <button role="radio" aria-checked={urut === 'jejaring'} onClick={() => setUrut('jejaring')}>Satu jejaring dulu</button>
                <button role="radio" aria-checked={urut === 'cepat'} onClick={() => setUrut('cepat')}>Tercepat</button>
              </div>
            </div>
            {!alt.length ? <p className="kosong">Tidak ada RS lain dengan strata setara dan BOR di bawah 85% untuk layanan ini.</p> : (
              <div className="tabel-wadah" tabIndex={0} role="region" aria-label="Pilihan RS pengganti">
                <table>
                  <thead><tr><th scope="col">No.</th><th scope="col">Rumah sakit</th><th scope="col">Strata</th><th className="angka-sel" scope="col">Total</th></tr></thead>
                  <tbody>
                    {alt.map((a, i) => (
                      <tr key={a.rs_pengganti}>
                        <td className="urut-sel">{i + 1}</td>
                        <td className="utama-sel">{a.rs_pengganti}
                          <span className="sub">Kelas {a.kelas}, BOR {Math.round(a.bor * 100)}%, {a.dokter_spesialis} dokter {a.spesialis.join(', ')}</span>
                          {a.satu_jejaring && <span className="status jingga" style={{ marginTop: 4 }}>Satu jejaring pengampuan</span>}
                        </td>
                        <td><Strata level={a.level} kecil /></td>
                        <td className="angka-sel"><b>{durasi(a.total_menit)}</b><span className="sub">{mnt(a.tempuh)} jalan, {mnt(a.antre)} antre</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="bagian" aria-labelledby="judul-lokasi">
            <h2 id="judul-lokasi">Lokasi</h2>
            <PetaRute judul="Peta RS pengganti"
              garis={alt.slice(0, 1).map((a) => ({ titik: [asal, posisi[a.rs_pengganti]], warna: '#00A859' }))}
              tanda={[{ ...asal, warna: '#B3261E', label: '!', besar: 30 },
                      ...alt.map((a, i) => ({ ...posisi[a.rs_pengganti], nama: `${i + 1}. ${a.rs_pengganti}`, warna: '#00A859', label: i + 1 }))]}
              legenda={[{ warna: '#B3261E', titik: '!', teks: 'RS yang penuh' }, { warna: '#00A859', titik: '1', teks: 'Pengganti, nomor sesuai tabel' }]} />
          </section>
        </div>
      )}
      {hasil && <DiBalikLayar id="A1" param={{ rs, layanan }}
        catatan="Kueri ini menghasilkan lima pilihan pengganti di atas dari gabungan relasi MENYEDIAKAN, PUNYA_SPESIALIS, WAKTU_TEMPUH, dan MENGAMPU." />}

      <section className="bagian" aria-labelledby="judul-lonjakan">
        <div><h2 id="judul-lonjakan">RS padat yang menerima lonjakan rujukan</h2>
          <p className="redup" style={{ marginTop: 4, maxWidth: '72ch' }}>
            Kalau rujukan dikirim langsung ke RS yang stratanya cukup, sebagian RS besar kebanjiran pasien. Daftar ini menunjukkan RS dengan BOR 85% ke atas
            yang rujukannya naik, dan RS pengganti berstrata setara dari faskes asal yang sama, paling lama 30 menit lebih lambat.
          </p></div>
        {!lonjakan ? <Memuat baris={3} teks="Menghitung lonjakan" /> : !lonjakan.length ? <p className="kosong">Tidak ada RS padat yang rujukannya naik.</p> : (
          <div className="tabel-wadah" tabIndex={0} role="region" aria-label="RS padat dan rute pengalihan">
            <table>
              <thead><tr><th scope="col">RS padat dan layanan</th><th className="angka-sel" scope="col">Rujukan masuk</th><th className="angka-sel" scope="col">Gagal diterima</th><th scope="col">Contoh rute pengalihan</th></tr></thead>
              <tbody>
                {lonjakan.map((r) => (
                  <tr key={r.rs_padat + r.layanan}>
                    <td className="utama-sel">{r.rs_padat}<span className="sub">{r.layanan}, BOR {persen(r.bor)}</span></td>
                    <td className="angka-sel"><b>{r.berjenjang} → {r.kompetensi}</b><span className="sub">berjenjang → kompetensi</span></td>
                    <td className="angka-sel">{r.gagal_diterima}</td>
                    <td><span className="kecil redup">{r.faskes_bisa_dialihkan} dari {r.faskes_asal} faskes asal bisa dialihkan</span>
                      <ol className="sel-daftar">{r.contoh_rute.map((x) => <li key={x}>{x}</li>)}</ol></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DiBalikLayar id="W1" catatan="Kueri ini menghasilkan daftar lonjakan di atas: bobot relasi MERUJUK_KE per skema, lalu RS pengganti per pasangan faskes dan RS padat." />
      </section>
    </Halaman>
  )
}
