import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Home, Stethoscope, Network, Hospital, Landmark, Database } from 'lucide-react'
import Beranda from './pages/Beranda.jsx'
import { Memuat } from './components/Umum.jsx'

// Halaman dimuat saat dibuka. Peta (Leaflet) dan graph (vis-network) berat, jadi tidak ikut dimuat di beranda.
const CariRujukan = lazy(() => import('./pages/CariRujukan.jsx'))
const PetaJaringan = lazy(() => import('./pages/PetaJaringan.jsx'))
const Pengganti = lazy(() => import('./pages/Pengganti.jsx'))
const Kebijakan = lazy(() => import('./pages/Kebijakan.jsx'))
const Dinkes = lazy(() => import('./pages/Dinkes.jsx'))
const ModelData = lazy(() => import('./pages/ModelData.jsx'))

/* Menu disusun per peran pengguna: puskesmas merujuk, RS menerima, Dinkes dan BPJS mengevaluasi. */
export const MENU = [
  { ke: '/', label: 'Beranda', ikon: Home },
  { ke: '/puskesmas', label: 'Puskesmas', ikon: Stethoscope },
  { ke: '/rumah-sakit', label: 'Rumah Sakit', ikon: Hospital },
  { ke: '/dinkes', label: 'Dinkes & BPJS', ikon: Landmark },
  { ke: '/jaringan', label: 'Peta Jaringan', ikon: Network },
  { ke: '/data', label: 'Sistem', ikon: Database },
]

export function TandaMerek({ ukuran = 30 }) {
  // Tanda RujukGraph: tangga rujukan yang berakhir di titik hijau (RS yang tepat).
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="6" fill="#fff" />
      <path d="M9 30v-7h7v-7h7V9" stroke="#0066B3" strokeWidth="3.6" fill="none" strokeLinecap="square" strokeLinejoin="miter" />
      <circle cx="29" cy="28" r="5" fill="#00A859" />
    </svg>
  )
}

export function Halaman({ judul, keterangan, children }) {
  return (
    <>
      <header className="kepala-halaman">
        <div>
          <h1>{judul}</h1>
          {keterangan && <p>{keterangan}</p>}
        </div>
      </header>
      <div className="isi">{children}</div>
    </>
  )
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { if (!window.location.hash) window.scrollTo(0, 0) }, [pathname])
  return (
    <>
      <a href="#isi-utama" className="lewati">Langsung ke isi</a>
      <div className="atas">
        <div className="atas-isi">
          <a className="merek" href="/"><TandaMerek />RujukGraph Jatim</a>
          <nav className="navigasi" aria-label="Menu utama">
            {MENU.map(({ ke, label, ikon: Ikon }) => (
              <NavLink key={ke} to={ke} end={ke === '/'}><Ikon size={20} strokeWidth={2} aria-hidden="true" />{label}</NavLink>
            ))}
          </nav>
        </div>
      </div>
      <main className="utama" id="isi-utama" tabIndex={-1}>
        <Suspense fallback={<div className="isi"><Memuat baris={4} teks="Membuka halaman" /></div>}>
        <Routes>
          <Route path="/" element={<Beranda />} />
          <Route path="/puskesmas" element={<CariRujukan />} />
          <Route path="/rumah-sakit" element={<Pengganti />} />
          <Route path="/dinkes" element={<Dinkes />} />
          <Route path="/cari" element={<Navigate to="/puskesmas" replace />} />
          <Route path="/pengganti" element={<Navigate to="/rumah-sakit" replace />} />
          <Route path="/jaringan" element={<PetaJaringan />} />
          <Route path="/kebijakan" element={<Kebijakan />} />
          <Route path="/data" element={<ModelData />} />
          <Route path="*" element={<Beranda />} />
        </Routes>
        </Suspense>
      </main>
      <footer className="kaki">
        <p>Simulasi akademik Kelompok 9 RSBP, Teknik Informatika ITS 2026. Bukan layanan resmi BPJS Kesehatan dan bukan alat keputusan klinis. Sebagian data sintetis; asal tiap data ada di halaman <Link to="/data">Sistem</Link>. Kedelapan kueri vital juga dikumpulkan di <Link to="/kebijakan">kueri per anggota</Link>.</p>
      </footer>
    </>
  )
}
