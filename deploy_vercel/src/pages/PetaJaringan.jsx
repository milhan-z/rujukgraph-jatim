import { useEffect, useRef, useState } from 'react'
import { Network } from 'vis-network/standalone'
import { X } from 'lucide-react'
import { Halaman } from '../App.jsx'
import { ambil } from '../api.js'
import { Galat, Memuat } from '../components/Umum.jsx'

const warnaBor = (bor) => (bor == null ? '#9FB3C8' : bor >= 0.85 ? '#C93C3C' : bor >= 0.7 ? '#E0A100' : '#00A859')
const labelBor = (bor) => (bor >= 0.85 ? 'padat' : bor >= 0.7 ? 'ramai' : 'longgar')
const SKEMA = { berjenjang: 'Berjenjang', kompetensi: 'Kompetensi' }

export default function PetaJaringan() {
  const [skema, setSkema] = useState('kompetensi')
  const [layanan, setLayanan] = useState('')
  const [daftarLayanan, setDaftarLayanan] = useState([])
  const [d, setD] = useState(null)
  const [pilih, setPilih] = useState(null)
  const [galat, setGalat] = useState('')
  const wadah = useRef(null)

  useEffect(() => { ambil('/api/opsi').then((o) => setDaftarLayanan(o.layanan)).catch(() => {}) }, [])
  useEffect(() => {
    setGalat(''); setPilih(null)
    ambil(`/api/jaringan?skema=${skema}&layanan=${encodeURIComponent(layanan)}`).then(setD).catch((e) => setGalat(e.message))
  }, [skema, layanan])

  useEffect(() => {
    if (!d || !wadah.current) return
    const masukMaks = Math.max(1, ...d.node.map((n) => n.masuk))
    const dipakai = new Set(d.relasi.flatMap((r) => [r.dari, r.ke]))
    const nodes = d.node.filter((n) => dipakai.has(n.kode)).map((n) => {
      const rs = n.tipe === 'Rumah Sakit'
      return {
        id: n.kode, x: (n.lon - 112.3) * 700, y: -(n.lat + 7.6) * 700,
        label: rs && n.masuk > 0 ? n.nama.replace(/^(RSUD|RS|RSI|RSPAL)\s*/, '') : undefined,
        shape: rs ? 'dot' : 'square', size: rs ? 9 + 26 * Math.sqrt(n.masuk / masukMaks) : 4,
        color: { background: rs ? warnaBor(n.bor) : '#9FB3C8', border: '#fff', highlight: { background: rs ? warnaBor(n.bor) : '#9FB3C8', border: '#0B3D6B' } },
        borderWidth: rs ? 2 : 1, borderWidthSelected: 4,
        font: { size: 22, color: '#142B44', face: 'Plus Jakarta Sans', strokeWidth: 5, strokeColor: '#ffffff' },
      }
    })
    const edges = d.relasi.map((r, i) => ({
      id: i, from: r.dari, to: r.ke, arrows: { to: { enabled: true, scaleFactor: .4 } },
      width: Math.min(7, .6 + r.jumlah * .5),
      color: { color: skema === 'kompetensi' ? '#00A859' : '#D9770B', opacity: .4, highlight: '#0B3D6B' }, smooth: { type: 'curvedCW', roundness: .12 },
    }))
    const jaring = new Network(wadah.current, { nodes, edges }, {
      physics: { solver: 'forceAtlas2Based', forceAtlas2Based: { gravitationalConstant: -60, springLength: 70, avoidOverlap: .6 },
                 stabilization: { iterations: 400, fit: true } },
      interaction: { hover: true, zoomView: true, navigationButtons: false, keyboard: false, tooltipDelay: 999999 },
    })
    jaring.once('stabilizationIterationsDone', () => { jaring.setOptions({ physics: false }); jaring.fit({ animation: false }) })
    const pas = new ResizeObserver(() => { jaring.redraw(); jaring.fit({ animation: false }) })
    pas.observe(wadah.current)
    const peta = Object.fromEntries(d.node.map((n) => [n.kode, n]))
    jaring.on('click', (e) => {
      const id = e.nodes[0]
      if (!id) return setPilih(null)
      const n = peta[id]
      const masuk = d.relasi.filter((r) => r.ke === id), keluar = d.relasi.filter((r) => r.dari === id)
      setPilih({ ...n, dari: masuk.length, keKe: keluar.map((r) => peta[r.ke]?.nama).filter(Boolean),
                 rincian: masuk.flatMap((r) => r.rincian).reduce((a, s) => { const [l, j] = s.split(': '); a[l] = (a[l] || 0) + Number(j); return a }, {}),
                 gagal: masuk.reduce((s, r) => s + r.gagal, 0) })
    })
    return () => { pas.disconnect(); jaring.destroy() }
  }, [d])

  const borRs = Object.fromEntries((d?.node || []).map((n) => [n.kode, n.bor]))
  const rsDituju = new Set((d?.relasi || []).map((r) => r.ke)).size
  const total = (d?.relasi || []).reduce((s, r) => s + r.jumlah, 0)
  const padat = (d?.relasi || []).filter((r) => borRs[r.ke] >= 0.85).reduce((s, r) => s + r.jumlah, 0)

  return (
    <Halaman judul="Peta jaringan rujukan"
      keterangan="Setiap panah adalah aliran rujukan dari faskes ke RS (relasi MERUJUK_KE). Pilih skema dan layanan, lalu klik lingkaran RS untuk melihat rinciannya.">
      <section className="formulir" aria-label="Filter jaringan">
        <div className="filter-baris">
          <div className="segmen" role="radiogroup" aria-label="Skema">
            {Object.entries(SKEMA).map(([s, t]) => (
              <button key={s} role="radio" aria-checked={skema === s} onClick={() => setSkema(s)}>Skema {t.toLowerCase()}</button>
            ))}
          </div>
          <label className="kolom">Layanan
            <select value={layanan} onChange={(e) => setLayanan(e.target.value)}>
              <option value="">Semua layanan</option>
              {daftarLayanan.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
        </div>
      </section>
      <Galat pesan={galat} />
      <div className="jaringan-tata">
        <section className="bagian" aria-label="Graph jaringan rujukan">
          {!d && !galat && <Memuat baris={5} teks="Menyusun graph" />}
          <div ref={wadah} className="graf" />
          <div className="legenda graf-legenda">
            <span><i style={{ background: '#00A859' }} />BOR di bawah 70%</span>
            <span><i style={{ background: '#E0A100' }} />70–84%</span>
            <span><i style={{ background: '#C93C3C' }} />85% ke atas</span>
            <span><i className="kotak" style={{ background: '#9FB3C8' }} />FKTP</span>
            <span>Makin besar lingkaran, makin banyak rujukan yang masuk. Makin tebal panah, makin banyak rujukan di jalur itu.</span>
          </div>
        </section>
        <aside className="bagian" aria-labelledby="judul-samping">
          {pilih ? (
            <div className="detail-node" aria-live="polite">
              <div className="detail-kepala">
                <div><p className="redup kecil">{pilih.tipe}, {pilih.kab}</p><h2 id="judul-samping">{pilih.nama}</h2></div>
                <button className="tombol-ikon" onClick={() => setPilih(null)} aria-label="Tutup rincian"><X size={18} /></button>
              </div>
              {pilih.tipe === 'Rumah Sakit' ? (
                <>
                  <dl className="fakta dua">
                    <div><dt>Rujukan masuk</dt><dd>{pilih.masuk}</dd></div>
                    <div><dt>Gagal diterima</dt><dd>{pilih.gagal}</dd></div>
                    <div><dt>BOR</dt><dd>{Math.round(pilih.bor * 100)}% ({labelBor(pilih.bor)})</dd></div>
                    <div><dt>Betweenness</dt><dd>{pilih.antara}</dd></div>
                  </dl>
                  <p className="kecil redup" style={{ marginTop: 14 }}>Rujukan masuk per layanan</p>
                  <p className="kecil">{Object.entries(pilih.rincian).sort((a, b) => b[1] - a[1]).map(([l, j]) => `${l} ${j}`).join(', ')}</p>
                </>
              ) : (
                <p className="kecil">Merujuk ke: {pilih.keKe.join(', ') || '–'}</p>
              )}
            </div>
          ) : (
            <>
              <h2 id="judul-samping">RS paling banyak dituju</h2>
              {d && <p className="redup kecil" style={{ margin: '4px 0 14px' }}>
                Skema {SKEMA[skema].toLowerCase()}: {total} rujukan ke {rsDituju} RS. {padat} di antaranya ({Math.round(100 * padat / Math.max(1, total))}%) masuk ke RS dengan BOR 85% ke atas.
              </p>}
              {!d && <Memuat baris={4} />}
              <div className="tabel-wadah">
                <table>
                  <thead><tr><th scope="col">Rumah sakit</th><th className="angka-sel" scope="col">Masuk</th><th className="angka-sel" scope="col">BOR</th></tr></thead>
                  <tbody>
                    {d?.teratas.map((r) => (
                      <tr key={r.kode}>
                        <td className="utama-sel">{r.nama}<span className="sub">Kelas {r.kelas}{r.gagal > 0 ? `, ${r.gagal} gagal diterima` : ''}{r.antara > 0 ? `, perantara ${r.antara}` : ''}</span></td>
                        <td className="angka-sel"><b>{r.masuk}</b></td>
                        <td className="angka-sel">{r.bor >= .85 ? <span className="status merah">{Math.round(r.bor * 100)}% padat</span> : `${Math.round(r.bor * 100)}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </aside>
      </div>
    </Halaman>
  )
}
