import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Halaman } from '../App.jsx'
import { ambilSekali } from '../api.js'
import { Galat, Memuat } from '../components/Umum.jsx'
import { KartuKueri } from '../components/KartuKueri.jsx'

/* Pertanyaan evaluasi jaringan untuk Dinkes provinsi dan BPJS Kesehatan, diurutkan dari tangga berjenjang ke alur pasien. */
const URUTAN = ['H2', 'W2', 'D2', 'A2']

export default function Dinkes() {
  const [kueri, setKueri] = useState(null)
  const [opsi, setOpsi] = useState(null)
  const [galat, setGalat] = useState('')
  useEffect(() => {
    ambilSekali('/api/kueri').then(setKueri).catch((e) => setGalat(e.message))
    ambilSekali('/api/opsi').then(setOpsi).catch(() => {})
  }, [])
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (kueri && URUTAN.includes(id)) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 120)
  }, [kueri])
  const daftar = kueri ? URUTAN.map((id) => kueri.find((k) => k.id === id)).filter(Boolean) : []

  return (
    <Halaman judul="Mengevaluasi jaringan rujukan"
      keterangan="Untuk Dinas Kesehatan provinsi dan BPJS Kesehatan. Empat pertanyaan di bawah menunjukkan di mana tangga berjenjang membuang waktu pasien dan RS daerah mana yang perlu dinaikkan stratanya. Setiap jawaban dihitung langsung dari graph.">
      <Galat pesan={galat} />
      <nav className="daftar-tanya" aria-label="Pertanyaan di halaman ini">
        <ol>
          {daftar.map((k) => <li key={k.id}><a href={`#${k.id}`}><span className="kode">{k.id}</span>{k.judul}</a></li>)}
        </ol>
        <p className="kecil redup">Untuk melihat aliran rujukan per RS, buka <Link to="/jaringan">peta jaringan</Link>.</p>
      </nav>
      {!kueri && !galat && <Memuat baris={4} />}
      {daftar.map((k) => <KartuKueri key={k.id} k={k} opsi={opsi} />)}
    </Halaman>
  )
}
