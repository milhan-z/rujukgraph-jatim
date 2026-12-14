import { useEffect, useState } from 'react'
import { Halaman } from '../App.jsx'
import { ambilSekali } from '../api.js'
import { Galat, Memuat } from '../components/Umum.jsx'
import { KartuKueri } from '../components/KartuKueri.jsx'

export default function Kebijakan() {
  const [kueri, setKueri] = useState(null)
  const [opsi, setOpsi] = useState(null)
  const [anggota, setAnggota] = useState('')
  const [galat, setGalat] = useState('')
  useEffect(() => {
    ambilSekali('/api/kueri').then((k) => {
      setKueri(k)
      const dariHash = k.find((x) => x.id === window.location.hash.slice(1))
      setAnggota((dariHash || k[0]).anggota)
    }).catch((e) => setGalat(e.message))
    ambilSekali('/api/opsi').then(setOpsi).catch(() => {})
  }, [])
  useEffect(() => {
    if (!kueri) return
    const ke = () => {
      const id = window.location.hash.slice(1), k = kueri.find((x) => x.id === id)
      if (!k) return
      setAnggota(k.anggota)
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 80)
    }
    ke()
    window.addEventListener('hashchange', ke)
    return () => window.removeEventListener('hashchange', ke)
  }, [kueri])
  const daftar = kueri ? [...new Set(kueri.map((k) => k.anggota))] : []

  return (
    <Halaman judul="Kueri per anggota"
      keterangan="Delapan kueri vital, dua per anggota, dikumpulkan di satu tempat. Setiap kueri juga dipakai di halaman peran: petugas puskesmas, petugas rujukan RS, atau Dinkes dan BPJS. Cypher bisa diubah dan dijalankan ulang di sini.">
      <Galat pesan={galat} />
      <nav aria-label="Pilih anggota">
        <div className="tab-anggota" role="tablist">
          {daftar.map((a) => (
            <button key={a} role="tab" aria-selected={anggota === a} onClick={() => setAnggota(a)}>
              {a}<span>{kueri.filter((k) => k.anggota === a).map((k) => k.id).join(' dan ')}</span>
            </button>
          ))}
        </div>
      </nav>
      {!kueri && !galat && <Memuat baris={4} />}
      {kueri?.filter((k) => k.anggota === anggota).map((k) => <KartuKueri key={k.id} k={k} opsi={opsi} />)}
    </Halaman>
  )
}
