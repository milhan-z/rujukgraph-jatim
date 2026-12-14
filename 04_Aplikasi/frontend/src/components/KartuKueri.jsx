import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ambilSekali, durasi, hasilKueri, kirim, persen, strata } from '../api.js'
import { Memuat, TabelHasil, namaiLevel } from './Umum.jsx'

/* Jawaban satu kalimat per pertanyaan, dibaca dari baris hasil. Ditampilkan sebelum tabel. */
export const JAWAB = {
  H1: ([r]) => {
    const asal = r.jalur_berjenjang?.[0], transit = r.transit_dihindari
    const batas = r.kompetensi_dalam_batas
      ? (r.berjenjang_dalam_batas ? 'Keduanya masih dalam batas klinis.' : `Hanya skema kompetensi yang masih dalam batas ${r.batas_tempuh} menit.`)
      : `Keduanya melewati batas ${r.batas_tempuh} menit, jadi wilayah ini butuh RS strata ${strata(r.level_dibutuhkan)} yang lebih dekat.`
    return `Untuk ${r.diagnosis.toLowerCase()} dari ${asal}, RS tujuan yang tepat adalah ${r.rs_kompetensi}. Jalur berjenjang singgah di ${transit} RS dulu dan butuh ${durasi(r.menit_dihemat)} lebih lama. ${batas}`
  },
  H2: (b) => `Paling boros: ${b[0].puskesmas} (${b[0].kab_kota}) kehilangan ${durasi(b[0].menit_terbuang)} di ${b[0].transit_sia_sia} RS persinggahan yang stratanya belum cukup, sebelum sampai ${b[0].rs_akhir}.`,
  W1: (b) => {
    const r = b[0], rute = r.contoh_rute?.[0]
    return `Rujukan ${r.layanan.toLowerCase()} ke ${r.rs_padat} (BOR ${persen(r.bor)}) naik dari ${r.berjenjang} menjadi ${r.kompetensi} pada skema kompetensi, dan ${r.gagal_diterima} gagal diterima. ${r.faskes_bisa_dialihkan} dari ${r.faskes_asal} faskes asal punya RS lain berstrata setara dalam toleransi waktu${rute ? `, misalnya ${rute}` : ''}.`
  },
  W2: (b) => `${b[0].rumah_sakit} paling sering hanya jadi persinggahan: ${b[0].total_singgah} kali, dan pasien dirujuk lagi rata-rata ${String(b[0].rata_hari_dirujuk_lagi).replace('.', ',')} hari kemudian. Layanan yang paling kurang: ${namaiLevel(b[0].layanan_kurang?.[0])}.`,
  D1: (b) => {
    const kab = {}
    b.forEach((r) => { kab[r.kab_kota] = (kab[r.kab_kota] || 0) + 1 })
    const [k1, n1] = Object.entries(kab).sort((x, y) => y[1] - x[1])[0]
    const sepanjang = b.filter((r) => r.kondisi.startsWith('di luar')).length
    const r = b[0]
    return `${b.length} puskesmas tidak punya RS mampu dalam ${r.batas_menit} menit saat jam sibuk, ${n1} di antaranya di ${k1}. ${sepanjang} sudah di luar batas sepanjang hari. Yang terjauh, ${r.puskesmas}, butuh ${durasi(r.menit_sibuk)} ke ${r.rs_mampu_terdekat}${r.rs_jejaring_untuk_stabilisasi ? `; RS jejaring terdekat untuk stabilisasi adalah ${r.rs_jejaring_untuk_stabilisasi} (${durasi(r.menit_ke_jejaring)})` : ''}.`
  },
  D2: (b) => {
    const r = b[0]
    const lokal = r.rs_lokal_jejaring ? `${r.rs_lokal_jejaring} sebenarnya diampu ${r.rs_tujuan}, tetapi dilewati karena ${r.penyebab}.` : 'Belum ada RS di daerah asal yang masuk jejaring pengampuannya.'
    return `${r.kab_asal} paling banyak merujuk ${r.layanan.toLowerCase()} ke luar daerah: ${r.rujukan} pasien ke ${r.rs_tujuan}, rata-rata ${durasi(r.rata_menit)} perjalanan. ${lokal}`
  },
  A1: (b) => `Pengganti terbaik: ${b[0].rs_pengganti} (strata ${strata(b[0].level)}, BOR ${persen(b[0].bor)}), total ${durasi(b[0].total_menit)} perjalanan dan antre${b[0].satu_jejaring ? ', dan masih satu jejaring pengampuan' : ''}.`,
  A2: (b) => {
    const r = b[0]
    return `Rantai terpanjang: pasien ${r.diagnosis.toLowerCase()} dirujuk ulang ${r.rujuk_ulang} kali selama ${r.hari_sampai_diterima} hari, mulai dari ${namaiLevel(r.rs_dilalui[0])}. Penyebab pertamanya ${r.alasan_tiap_langkah[0].split(',')[0]}. Pada skema kompetensi, pasien yang sama langsung diterima di ${r.rs_skema_kompetensi}.`
  },
}

export const PARAM = {
  asal: { label: 'Faskes asal', jenis: 'fktp' }, icd: { label: 'Diagnosis', jenis: 'penyakit' }, layanan: { label: 'Layanan', jenis: 'layanan' },
  level_min: { label: 'Strata minimal', jenis: 'strata' }, rs: { label: 'RS yang penuh', jenis: 'rs' },
  skema: { label: 'Skema', jenis: 'skema' }, ambang_bor: { label: 'Ambang BOR padat', jenis: 'angka', bantu: '0,85 = 85%' },
  toleransi_menit: { label: 'Toleransi tambahan', jenis: 'angka', bantu: 'menit' }, hari: { label: 'Dirujuk lagi dalam', jenis: 'angka', bantu: 'hari' },
  min_kasus: { label: 'Minimal kejadian', jenis: 'angka' }, min_langkah: { label: 'Minimal rujukan ulang', jenis: 'angka', bantu: 'kali' },
}

function Isian({ nama, nilai, ubah, opsi }) {
  const p = PARAM[nama] || { label: nama, jenis: typeof nilai === 'number' ? 'angka' : 'teks' }
  const pilih = {
    fktp: opsi?.fktp.map((f) => [f.kode, `${f.nama} (${f.kab})`]),
    penyakit: opsi?.penyakit.map((d) => [d.kode, `${d.kode} ${d.nama}`]),
    layanan: opsi?.layanan.map((l) => [l, l]),
    rs: opsi?.rs.map((r) => [r.kode, r.nama]),
    strata: [1, 2, 3, 4].map((i) => [i, strata(i)]),
    skema: [['berjenjang', 'Berjenjang'], ['kompetensi', 'Kompetensi']],
  }[p.jenis]
  return (
    <label className="kolom">{p.label}{p.bantu && <span className="bantu"> ({p.bantu})</span>}
      {pilih ? (
        <select value={nilai} onChange={(e) => ubah(typeof nilai === 'number' ? Number(e.target.value) : e.target.value)}>
          {pilih.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      ) : (
        <input type={p.jenis === 'angka' ? 'number' : 'text'} step="any" value={nilai}
          onChange={(e) => ubah(p.jenis === 'angka' ? Number(e.target.value) : e.target.value)} />
      )}
    </label>
  )
}

export function KartuKueri({ k, opsi, paramAwal, ringkas = false, catatan }) {
  const awal = { ...k.param, ...(paramAwal || {}) }
  const [cypher, setCypher] = useState(k.cypher)
  const [param, setParam] = useState(awal)
  const [baris, setBaris] = useState(null)
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [waktu, setWaktu] = useState(null)
  const asli = cypher === k.cypher

  const jalankan = () => {
    setSibuk(true); setGalat('')
    const mulai = performance.now()
    ;(asli ? hasilKueri(k.id, param) : kirim('/api/jalankan', { cypher, param }))
      .then((b) => { setBaris(b); setWaktu(Math.round(performance.now() - mulai)) })
      .catch((e) => setGalat(e.message)).finally(() => setSibuk(false))
  }
  useEffect(() => { jalankan() }, [])

  let jawaban = null
  try { if (asli && baris?.length) jawaban = JAWAB[k.id]?.(baris) } catch { jawaban = null }

  return (
    <section className={ringkas ? 'kueri ringkas' : 'kueri'} id={ringkas ? undefined : k.id} aria-labelledby={ringkas ? undefined : `judul-${k.id}`}>
      <div>
        {!ringkas && <div className="kueri-judul"><span className="kode">{k.id}</span><h2 id={`judul-${k.id}`}>{k.judul}</h2></div>}
        {ringkas && catatan && <p className="catatan-panel">{catatan}</p>}
        {!ringkas && <p className="anggota-kueri">Dibuat oleh {k.anggota}</p>}
        <p className="pertanyaan" style={{ marginTop: 8 }}>{k.pertanyaan}</p>
        {k.pola && <p className="pola"><span>Pola yang ditelusuri</span><code>{k.pola}</code></p>}
      </div>

      <div className="jawaban" aria-live="polite">
        <span className="label">Jawaban dari graph</span>
        {sibuk && !baris ? <Memuat baris={2} teks="Menjalankan kueri" />
          : jawaban ? <p>{jawaban}</p>
          : baris && !baris.length ? <p>Tidak ada baris yang cocok dengan parameter ini.</p>
          : !asli ? <p>Kueri sudah diubah, jadi ringkasan otomatis tidak ditampilkan. Baca tabel di bawah.</p>
          : galat ? <p>Kueri gagal dijalankan.</p> : <p>…</p>}
        <p className="kegunaan">Dipakai untuk {k.kegunaan.charAt(0).toLowerCase() + k.kegunaan.slice(1)}</p>
      </div>

      <form className="param-baris" onSubmit={(e) => { e.preventDefault(); jalankan() }}>
        {Object.entries(param).map(([n, v]) => (
          <Isian key={n} nama={n} nilai={v} opsi={opsi} ubah={(x) => setParam({ ...param, [n]: x })} />
        ))}
        <button className="tombol" type="submit" disabled={sibuk}>{sibuk ? 'Menjalankan…' : 'Jalankan ulang'}</button>
      </form>

      {galat && <div className="galat" role="alert"><div><strong>Kueri tidak dijalankan.</strong>{galat}</div></div>}
      {baris && <p className="meta-hasil">{baris.length} baris dalam {waktu} ms. Hanya kueri baca yang diizinkan.</p>}
      <div className={sibuk ? 'pudar' : ''}><TabelHasil baris={baris} /></div>

      <details className="lipat" open={ringkas}>
        <summary>Lihat dan ubah Cypher <span className="redup">({k.metode.toLowerCase()})</span></summary>
        <div className="lipat-isi">
          <p className="kecil">Properti relasi yang dipakai: <span className="properti">{k.properti.map((p) => <code key={p}>{p}</code>)}</span></p>
          <textarea className="editor" spellCheck={false} value={cypher} onChange={(e) => setCypher(e.target.value)}
            aria-label={`Cypher ${k.id}`} rows={Math.min(24, cypher.split('\n').length + 1)} />
          <div className="aksi">
            <button className="tombol" type="button" onClick={jalankan} disabled={sibuk}>Jalankan Cypher ini</button>
            {!asli && <button className="tombol kedua" type="button" onClick={() => { setCypher(k.cypher); setParam(awal) }}>Kembalikan kueri asli</button>}
          </div>
        </div>
      </details>
    </section>
  )
}

/* Panel "Di balik layar": kueri vital yang menjalankan sebuah fitur, bisa dibaca, diubah, dan dijalankan ulang.
   Kueri baru dijalankan saat panel dibuka. Parameter mengikuti pilihan pengguna di fitur di atasnya. */
export function DiBalikLayar({ id, param, catatan }) {
  const [buka, setBuka] = useState(false)
  const [kueri, setKueri] = useState(null)
  const [opsi, setOpsi] = useState(null)
  useEffect(() => {
    ambilSekali('/api/kueri').then(setKueri).catch(() => {})
    ambilSekali('/api/opsi').then(setOpsi).catch(() => {})
  }, [])
  const k = kueri?.find((x) => x.id === id)
  return (
    <details className="balik-layar" onToggle={(e) => setBuka(e.currentTarget.open)}>
      <summary>
        <span className="balik-judul"><span className="kode">{id}</span>{k ? k.judul : 'Kueri'}</span>
        <span className="balik-anggota">Lihat cara graph menjawab{k ? `, kueri ${k.anggota}` : ''}</span>
      </summary>
      {buka && (k
        ? <div className="balik-isi">
            <KartuKueri key={JSON.stringify(param)} k={k} opsi={opsi} paramAwal={param} ringkas catatan={catatan} />
            <Link to={`/kebijakan#${id}`}>Buka {id} di halaman kueri per anggota</Link>
          </div>
        : <Memuat baris={3} teks="Mengambil kueri" />)}
    </details>
  )
}
