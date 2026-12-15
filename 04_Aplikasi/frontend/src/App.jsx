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

export function TandaMerek({ ukuran = 34 }) {
  // Tanda RujukGraph: tangga biru = rujukan berjenjang, lengkung hijau = rujukan
  // langsung dari puskesmas ke RS yang kompetensinya cukup (titik hijau bertanda +).
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="#fff" />
      <rect x="3" y="3" width="42" height="42" rx="11" fill="#fff" stroke="#0066B3" strokeWidth="3.4" />
      <path d="M17 38V32.5H23.5V26.5H30V20.5H36.5V38Z" fill="#0066B3" />
      <path d="M11.5 35C11.5 21.5 18 14 28.5 13" fill="none" stroke="#00A859" strokeWidth="4" strokeLinecap="round" />
      <circle cx="11.5" cy="36" r="3.4" fill="#0066B3" />
      <circle cx="35" cy="13" r="6.6" fill="#00A859" stroke="#fff" strokeWidth="2" />
      <path d="M35 9.7v6.6M31.7 13h6.6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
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
          <a className="merek" href="/" aria-label="RujukGraph Jatim, ke beranda"><TandaMerek /><span>Rujuk<span className="merek-graph">Graph</span><span className="merek-daerah">Jatim</span></span></a>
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
