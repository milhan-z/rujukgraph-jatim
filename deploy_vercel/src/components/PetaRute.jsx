import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect } from 'react'

function Bingkai({ titik }) {
  const map = useMap()
  useEffect(() => {
    const t = titik.filter((x) => x?.lat)
    if (t.length) map.fitBounds(t.map((x) => [x.lat, x.lon]), { padding: [40, 40], maxZoom: 12 })
  }, [JSON.stringify(titik.map((x) => x?.kode || x?.nama))])
  return null
}

/* Penanda berbentuk bulat berisi nomor atau huruf, jadi urutan terbaca tanpa warna. */
const ikon = ({ warna = '#0066B3', label = '', besar = 26 }) => L.divIcon({
  className: 'penanda',
  html: `<span style="--w:${warna};--b:${besar}px">${label}</span>`,
  iconSize: [besar, besar], iconAnchor: [besar / 2, besar / 2],
})

/* garis: [{titik: [...], warna, putus}], tanda: [{lat, lon, nama, warna, label, besar}], legenda: [{warna, teks, putus, titik}] */
export default function PetaRute({ garis = [], tanda = [], legenda = [], tinggi, judul = 'Peta rute' }) {
  const semua = [...garis.flatMap((g) => g.titik), ...tanda]
  return (
    <figure className="peta-wadah" aria-label={judul}>
      <div className={`peta ${tinggi ? 'tinggi' : ''}`}>
        <MapContainer center={[-7.6, 112.3]} zoom={8} scrollWheelZoom={false} style={{ height: '100%' }}>
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {garis.map((g, i) => (
            <Polyline key={i} positions={g.titik.filter((t) => t?.lat).map((t) => [t.lat, t.lon])}
              pathOptions={{ color: g.warna, weight: 5, opacity: .9, dashArray: g.putus ? '10 8' : null }} />
          ))}
          {tanda.filter((t) => t?.lat).map((t, i) => (
            <Marker key={i} position={[t.lat, t.lon]} icon={ikon(t)}>
              <Tooltip direction="top" offset={[0, -10]}>{t.nama}</Tooltip>
            </Marker>
          ))}
          <Bingkai titik={semua} />
        </MapContainer>
      </div>
      {legenda.length > 0 && (
        <figcaption className="legenda peta-legenda">
          {legenda.map((l) => (
            <span key={l.teks}>
              {l.titik
                ? <i className="legenda-titik" style={{ borderColor: l.warna, color: l.warna }}>{l.titik}</i>
                : <svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" stroke={l.warna} strokeWidth="4" strokeDasharray={l.putus ? '6 4' : ''} /></svg>}
              {l.teks}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  )
}
