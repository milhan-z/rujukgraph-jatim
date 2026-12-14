import { durasi, strata } from '../api.js'
import { ANTRE_KIRA } from './Umum.jsx'

/* Ubah hasil /api/cari menjadi potongan waktu: jalan, lalu antre di tiap RS yang disinggahi. */
export function segmenBerjenjang(b) {
  return b.titik.slice(1).flatMap((t, i) => [
    { jenis: 'jalan', menit: b.langkah[i]?.menit ?? 0 },
    { jenis: 'antre', menit: t.antre ?? ANTRE_KIRA, kira: t.antre == null, rs: t },
  ])
}
export function segmenKompetensi(asal, k) {
  return [{ jenis: 'jalan', menit: k.tempuh }, { jenis: 'antre', menit: k.antre, rs: { ...k.rs, level: k.level } }]
}

/* Lintasan waktu: tiap skema satu garis, panjangnya sebanding dengan total waktu pada skala yang sama.
   Garis penuh = perjalanan, garis berarsir = antre. Lingkaran bernomor = RS yang disinggahi. */
export default function JalurWaktu({ jalur, levelMin }) {
  const total = jalur.map((j) => j.segmen.reduce((s, x) => s + x.menit, 0))
  const maks = Math.max(1, ...total)
  const langkahJam = maks > 720 ? 180 : maks > 360 ? 120 : 60
  const tanda = []
  for (let m = 0; m <= maks; m += langkahJam) tanda.push(m)

  return (
    <div className="jalur-waktu">
      {jalur.map((j, ji) => {
        let no = 0
        const halte = j.segmen.filter((s) => s.jenis === 'antre')
        return (
          <div className={`jw-baris ${j.warna}`} key={j.nama}>
            <div className="jw-label">
              <span className="jw-nama">{j.nama}</span>
              <b>{durasi(total[ji])}</b>
              <span className="jw-catatan">{halte.length} RS dikunjungi</span>
            </div>
            <div className="jw-lintasan">
              <span className="jw-asal" title="Faskes asal" />
              <div className="jw-batang" style={{ '--lebar-jw': `${(total[ji] / maks) * 100}%`, animationDelay: `${ji * 120}ms` }}
                role="img" aria-label={`${j.nama}: ${durasi(total[ji])}, singgah di ${halte.length} RS`}>
                {j.segmen.map((s, i) => {
                  const lebar = `${(s.menit / total[ji]) * 100}%`
                  if (s.jenis === 'jalan') return <span key={i} className="jw-jalan" style={{ width: lebar }} title={`Perjalanan ${durasi(s.menit)}`} />
                  no += 1
                  const kurang = levelMin != null && (s.rs.level ?? 0) < levelMin
                  return (
                    <span key={i} className={`jw-antre ${kurang ? 'kurang' : ''}`} style={{ width: lebar }}
                      title={`${s.rs.nama}: antre ${durasi(s.menit)}${s.kira ? ' (perkiraan)' : ''}`}>
                      <i className="jw-halte">{no}</i>
                      {i === j.segmen.length - 1 && <span className="jw-akhir" />}
                    </span>
                  )
                })}
              </div>
              <ol className="jw-halte-daftar">
                {halte.map((s, i) => {
                  const kurang = levelMin != null && (s.rs.level ?? 0) < levelMin
                  return (
                    <li key={i} className={kurang ? 'kurang' : ''}>
                      <span className="nomor">{i + 1}</span>
                      {s.rs.nama}{kurang ? `, strata ${strata(s.rs.level).toLowerCase()}` : ''}
                    </li>
                  )
                })}
              </ol>
            </div>
          </div>
        )
      })}
      <div className="jw-sumbu" aria-hidden="true">
        {tanda.map((m) => <span key={m} style={{ left: `${(m / maks) * 100}%` }}>{m === 0 ? '0' : `${m / 60} jam`}</span>)}
      </div>
      <div className="jw-kunci">
        <span><i className="k-asal" />Faskes asal</span>
        <span><i className="k-jalan" />Perjalanan</span>
        <span><i className="k-antre" />Antre di RS</span>
        <span><i className="k-halte" />RS yang mampu</span>
        <span><i className="k-kurang" />Strata belum cukup, dirujuk lagi</span>
      </div>
    </div>
  )
}
