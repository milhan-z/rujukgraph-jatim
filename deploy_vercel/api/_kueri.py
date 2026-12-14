"""Delapan kueri vital Kelompok 9 (revisi kedua, mengikuti masukan Bu Kelly).

Setiap kueri dimulai dari pola relasi dan memfilter atau menjumlah properti yang menempel pada relasi.
Agregasi hanya dipakai untuk merangkum hasil penelusuran, bukan sebagai inti pertanyaan.
Berkas ini satu-satunya sumber kueri untuk aplikasi dan laporan.
"""

KUERI = [
{
 "id": "H1", "anggota": "M. Hilman Azhar", "judul": "RS tujuan dalam batas waktu klinis",
 "pertanyaan": "Untuk pasien dari puskesmas X dengan diagnosis Y, RS mana yang strata layanannya memenuhi kebutuhan diagnosis, "
               "terjangkau dalam batas waktu tempuh diagnosis itu, dan berapa waktu serta transit yang dihemat dibanding jalur berjenjang?",
 "metode": "Shortest path berbobot dengan filter properti relasi",
 "pola": "(FKTP)-[:WAKTU_TEMPUH {menit}]->(RS)-[:MENYEDIAKAN {level, antre_menit}]->(Layanan)<-[:BUTUH {level_min, batas_tempuh_menit}]-(Penyakit), dibanding (FKTP)-[:JALUR_BERJENJANG*1..5 {menit}]->(RS)",
 "properti": ["BUTUH.level_min", "BUTUH.batas_tempuh_menit", "MENYEDIAKAN.level", "MENYEDIAKAN.antre_menit",
              "WAKTU_TEMPUH.menit", "JALUR_BERJENJANG.menit"],
 "kegunaan": "Menentukan RS tujuan per kasus dan menunjukkan kapan tangga berjenjang membuat pasien melewati batas waktu klinis.",
 "param": {"asal": "1032470", "icd": "I21.9"},
 "cypher": """MATCH (p:Faskes:FKTP {kode: $asal}), (d:Penyakit {icd10: $icd})-[b:BUTUH]->(l:Layanan)
// Skema kompetensi: RS yang level layanannya cukup, diurutkan menurut perjalanan + antre layanan
MATCH (p)-[w:WAKTU_TEMPUH]->(rs:RumahSakit)-[m:MENYEDIAKAN]->(l)
WHERE m.level >= b.level_min
WITH p, d, b, l, rs, m, w ORDER BY w.menit + m.antre_menit, rs.kode LIMIT 1
// Skema berjenjang: tangga kelas sampai RS yang level layanannya cukup
MATCH jalur = (p)-[:JALUR_BERJENJANG*1..5]->(t:RumahSakit)
MATCH (t)-[mt:MENYEDIAKAN]->(l) WHERE mt.level >= b.level_min
WITH d, b, rs, m, w, jalur,
     reduce(s = 0, r IN relationships(jalur) | s + r.menit) AS tempuh_berjenjang,
     reduce(s = 0, n IN tail(nodes(jalur)) |
            s + coalesce(head([(n)-[x:MENYEDIAKAN]->(l) | x.antre_menit]), 120)) AS antre_berjenjang
ORDER BY tempuh_berjenjang + antre_berjenjang LIMIT 1
RETURN d.nama AS diagnosis, b.level_min AS level_dibutuhkan, b.batas_tempuh_menit AS batas_tempuh,
       rs.nama AS rs_kompetensi, m.level AS level_rs, w.menit AS tempuh_kompetensi,
       w.menit <= b.batas_tempuh_menit AS kompetensi_dalam_batas,
       w.menit + m.antre_menit AS total_kompetensi,
       [n IN nodes(jalur) | n.nama] AS jalur_berjenjang, tempuh_berjenjang,
       tempuh_berjenjang <= b.batas_tempuh_menit AS berjenjang_dalam_batas,
       tempuh_berjenjang + antre_berjenjang AS total_berjenjang,
       length(jalur) - 1 AS transit_dihindari,
       tempuh_berjenjang + antre_berjenjang - (w.menit + m.antre_menit) AS menit_dihemat"""},
{
 "id": "H2", "anggota": "M. Hilman Azhar", "judul": "Transit sia-sia di tangga berjenjang",
 "pertanyaan": "Pada tangga berjenjang dari tiap puskesmas, RS persinggahan mana yang level layanannya di bawah kebutuhan, "
               "sehingga pasien pasti dirujuk lagi, dan berapa menit yang terbuang di anak tangga itu?",
 "metode": "Pencocokan jalur dengan pemeriksaan properti per langkah",
 "pola": "(Puskesmas)-[:JALUR_BERJENJANG*1..5 {menit}]->(RS akhir), tiap RS singgah diperiksa -[:MENYEDIAKAN {level}]->(Layanan)",
 "properti": ["JALUR_BERJENJANG.menit", "MENYEDIAKAN.level", "MENYEDIAKAN.antre_menit"],
 "kegunaan": "Menunjukkan di langkah mana dan kenapa tangga berjenjang membuang waktu, untuk memprioritaskan puskesmas penerapan.",
 "param": {"layanan": "Jantung", "level_min": 3},
 "cypher": """MATCH (l:Layanan {nama: $layanan})
MATCH jalur = (p:Puskesmas)-[:JALUR_BERJENJANG*1..5]->(t:RumahSakit)
MATCH (t)-[mt:MENYEDIAKAN]->(l)
WHERE mt.level >= $level_min
  AND none(n IN nodes(jalur)[1..-1] WHERE EXISTS {
        MATCH (n)-[x:MENYEDIAKAN]->(l) WHERE x.level >= $level_min })
WITH p, l, jalur, nodes(jalur)[1..-1] AS singgah, relationships(jalur) AS langkah
WITH p, l, jalur, singgah,
     reduce(s = 0, r IN langkah[0..-1] | s + r.menit) +
     reduce(s = 0, n IN singgah | s + coalesce(head([(n)-[x:MENYEDIAKAN]->(l) | x.antre_menit]), 120)) AS menit_terbuang
ORDER BY menit_terbuang
WITH p, l, head(collect({jalur: jalur, singgah: singgah, menit: menit_terbuang})) AS terbaik
WHERE size(terbaik.singgah) > 0
MATCH (p)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(k:KabKota)
RETURN p.nama AS puskesmas, k.nama AS kab_kota,
       [n IN terbaik.singgah | n.nama + ' (level ' +
          toString(coalesce(head([(n)-[x:MENYEDIAKAN]->(l) | x.level]), 0)) + ')'] AS rs_singgah,
       size(terbaik.singgah) AS transit_sia_sia, terbaik.menit AS menit_terbuang,
       last(nodes(terbaik.jalur)).nama AS rs_akhir
ORDER BY menit_terbuang DESC, puskesmas LIMIT 10"""},
{
 "id": "W1", "anggota": "A. Wildan Kevin Assyauqi", "judul": "Beban RS padat dan rute pengalihannya",
 "pertanyaan": "RS padat mana (BOR di atas ambang) yang menerima tambahan rujukan saat skema kompetensi dipakai, untuk layanan apa, "
               "dan dari faskes mana rujukan itu bisa dialihkan ke RS berstrata setara, terutama yang satu jejaring pengampuan?",
 "metode": "Weighted degree dari properti MERUJUK_KE, lalu pencarian RS pengganti per pasangan faskes-RS",
 "pola": "(Faskes)-[:MERUJUK_KE {skema, layanan, jumlah, gagal}]->(RS padat)-[:MENGAMPU {layanan}]-(RS lain)<-[:WAKTU_TEMPUH {menit}]-(Faskes)",
 "properti": ["MERUJUK_KE.skema", "MERUJUK_KE.jumlah", "MERUJUK_KE.gagal", "MENYEDIAKAN.level", "MENYEDIAKAN.antre_menit",
              "WAKTU_TEMPUH.menit", "MENGAMPU.layanan"],
 "kegunaan": "Menentukan RS yang perlu tambahan kapasitas dan ke RS mana sebagian rujukannya bisa diarahkan tanpa menurunkan strata.",
 "param": {"ambang_bor": 0.85, "toleransi_menit": 30},
 "cypher": """// Aliran skema kompetensi ke RS padat, per faskes asal dan layanan (properti MERUJUK_KE)
MATCH (a:Faskes)-[k:MERUJUK_KE {skema: 'kompetensi'}]->(rs:RumahSakit)-[m:MENYEDIAKAN]->(l:Layanan)
WHERE rs.bor >= $ambang_bor AND l.nama = k.layanan
MATCH (a)-[w:WAKTU_TEMPUH]->(rs)
// RS pengalihan dari faskes yang sama: strata setara, belum padat, tambahan waktu dalam toleransi
OPTIONAL MATCH (a)-[w2:WAKTU_TEMPUH]->(alt:RumahSakit)-[m2:MENYEDIAKAN]->(l)
WHERE alt <> rs AND alt.bor < $ambang_bor AND m2.level >= m.level
  AND w2.menit + m2.antre_menit <= w.menit + m.antre_menit + $toleransi_menit
WITH a, k, rs, l, w, alt, w2.menit + m2.antre_menit - w.menit - m.antre_menit AS selisih,
     EXISTS { (rs)-[:MENGAMPU {layanan: l.nama}]-(alt) } AS jejaring
ORDER BY jejaring DESC, selisih
WITH rs, l, a, k, head(collect(CASE WHEN alt IS NULL THEN NULL
       ELSE alt.nama + ' (' + CASE WHEN selisih < 0 THEN toString(-selisih) + ' mnt lebih cepat' ELSE toString(selisih) + ' mnt lebih lama' END
            + CASE WHEN jejaring THEN ', satu jejaring)' ELSE ')' END END)) AS alih
WITH rs, l, sum(k.jumlah) AS kompetensi, sum(k.gagal) AS gagal,
     count(a) AS faskes_asal, collect(CASE WHEN alih IS NULL THEN NULL ELSE a.nama + ' → ' + alih END) AS rute_alih
// Pembanding: semua rujukan berjenjang yang masuk ke RS ini untuk layanan yang sama (dari puskesmas atau RS lain)
WITH rs, l, kompetensi, gagal, faskes_asal, rute_alih,
     reduce(s = 0, n IN [(:Faskes)-[j:MERUJUK_KE {skema: 'berjenjang'}]->(rs) WHERE j.layanan = l.nama | j.jumlah] | s + n) AS berjenjang
WHERE kompetensi > berjenjang
RETURN rs.nama AS rs_padat, rs.bor AS bor, l.nama AS layanan, berjenjang, kompetensi,
       kompetensi - berjenjang AS tambahan, gagal AS gagal_diterima, faskes_asal,
       size(rute_alih) AS faskes_bisa_dialihkan, rute_alih[0..3] AS contoh_rute
ORDER BY tambahan DESC, rs_padat LIMIT 10"""},
{
 "id": "W2", "anggota": "A. Wildan Kevin Assyauqi", "judul": "RS yang hanya jadi persinggahan",
 "pertanyaan": "RS mana yang paling sering hanya jadi persinggahan karena strata layanannya tidak sesuai, "
               "dengan pasien dirujuk lagi dalam 7 hari, dan seberapa sentral RS itu di jaringan berjenjang?",
 "metode": "Rantai rujukan dengan properti LANJUTAN_DARI, digabung betweenness centrality (GDS)",
 "pola": "(Rujukan)-[:LANJUTAN_DARI {alasan, selang_hari}]->(Rujukan)-[:KE]->(RS)-[:MENYEDIAKAN {level}]->(Layanan)<-[:BUTUH]-(Penyakit)",
 "properti": ["LANJUTAN_DARI.selang_hari", "LANJUTAN_DARI.alasan", "MENYEDIAKAN.level", "BUTUH.level_min"],
 "kegunaan": "Mengevaluasi RS yang membebani jalur rujukan tanpa menyelesaikan kasus.",
 "param": {"hari": 7},
 "cypher": """MATCH (r2:Rujukan {skema: 'berjenjang'})-[x:LANJUTAN_DARI]->(r1:Rujukan)-[:KE]->(rs:RumahSakit)
WHERE x.alasan = 'strata tidak sesuai' AND x.selang_hari <= $hari
MATCH (r1)-[:ATAS]->(:Penyakit)-[b:BUTUH]->(l:Layanan)
OPTIONAL MATCH (rs)-[m:MENYEDIAKAN]->(l)
WITH rs, l, count(*) AS singgah, round(avg(x.selang_hari), 1) AS rata_hari,
     coalesce(max(m.level), 0) AS level_rs, max(b.level_min) AS level_dibutuhkan
ORDER BY singgah DESC
WITH rs, sum(singgah) AS total_singgah, max(rata_hari) AS rata_hari_maks,
     collect(l.nama + ' (level ' + toString(level_rs) + ' dari ' + toString(level_dibutuhkan) + ')')[0..3] AS layanan_kurang
RETURN rs.nama AS rumah_sakit, rs.kelas AS kelas, total_singgah, rata_hari_maks AS rata_hari_dirujuk_lagi,
       layanan_kurang, rs.antara_berjenjang AS betweenness
ORDER BY total_singgah DESC, betweenness DESC LIMIT 10"""},
{
 "id": "D1", "anggota": "Denzel Daniels", "judul": "Puskesmas tanpa RS mampu dalam batas waktu klinis",
 "pertanyaan": "Puskesmas mana yang saat jam sibuk tidak bisa mencapai satu pun RS berstrata cukup dalam batas waktu klinis diagnosis Y, "
               "apakah masalahnya hanya di jam sibuk atau sepanjang hari, dan RS jejaring mana yang paling dekat untuk stabilisasi?",
 "metode": "Pola yang tidak ada (NOT EXISTS) dengan dua bobot relasi, lalu penelusuran jejaring pengampuan",
 "pola": "(Puskesmas)-[:WAKTU_TEMPUH {menit, menit_sibuk}]->(RS)-[:MENYEDIAKAN {level}]->(Layanan)<-[:BUTUH {level_min, batas_tempuh_menit}]-(Penyakit), lalu (RS)-[:MENGAMPU]->(RS diampu)",
 "properti": ["WAKTU_TEMPUH.menit", "WAKTU_TEMPUH.menit_sibuk", "BUTUH.batas_tempuh_menit", "BUTUH.level_min",
              "MENYEDIAKAN.level", "MENGAMPU.layanan", "MENGAMPU.level_diampu"],
 "kegunaan": "Memilih puskesmas yang butuh ambulans rujukan atau RS daerah yang perlu dinaikkan stratanya, dan menunjuk RS tempat stabilisasi sementara.",
 "param": {"icd": "I21.9"},
 "cypher": """MATCH (d:Penyakit {icd10: $icd})-[b:BUTUH]->(l:Layanan)
// Puskesmas yang saat jam sibuk tidak punya satu pun RS berstrata cukup dalam batas waktu klinis
MATCH (p:Puskesmas)
WHERE NOT EXISTS { MATCH (p)-[w0:WAKTU_TEMPUH]->(:RumahSakit)-[m0:MENYEDIAKAN]->(l)
                   WHERE m0.level >= b.level_min AND w0.menit_sibuk <= b.batas_tempuh_menit }
// RS berstrata cukup yang paling cepat dicapai saat jam sibuk
MATCH (p)-[w:WAKTU_TEMPUH]->(rs:RumahSakit)-[m:MENYEDIAKAN]->(l)
WHERE m.level >= b.level_min
WITH d, b, l, p, rs, w ORDER BY w.menit_sibuk
WITH d, b, l, p, head(collect(rs)) AS rs, head(collect(w)) AS w
// Tempat stabilisasi: RS yang diampu RS itu untuk layanan yang sama
OPTIONAL MATCH (rs)-[a:MENGAMPU {layanan: l.nama}]->(diampu:RumahSakit)<-[wd:WAKTU_TEMPUH]-(p)
WITH d, b, p, rs, w, diampu, a, wd ORDER BY wd.menit_sibuk
WITH d, b, p, rs, w, head(collect(diampu)) AS diampu, head(collect(a)) AS a, head(collect(wd)) AS wd
MATCH (p)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(k:KabKota)
RETURN k.nama AS kab_kota, p.nama AS puskesmas,
       CASE WHEN w.menit <= b.batas_tempuh_menit THEN 'lepas saat jam sibuk' ELSE 'di luar batas sepanjang hari' END AS kondisi,
       rs.nama AS rs_mampu_terdekat, w.menit AS menit_normal, w.menit_sibuk AS menit_sibuk, b.batas_tempuh_menit AS batas_menit,
       diampu.nama AS rs_jejaring_untuk_stabilisasi, a.level_diampu AS level_jejaring, wd.menit_sibuk AS menit_ke_jejaring
ORDER BY menit_sibuk - batas_menit DESC, puskesmas"""},
{
 "id": "D2", "anggota": "Denzel Daniels", "judul": "Rujukan keluar daerah dan jejaring pengampuannya",
 "pertanyaan": "Untuk layanan apa pasien akhirnya dirawat di RS luar kab/kota asalnya, RS daerah asal mana yang sebenarnya diampu RS tujuan itu, "
               "dan apa yang membuat RS daerah itu dilewati: strata kurang, penuh, atau kalah cepat?",
 "metode": "Penelusuran balik rantai LANJUTAN_DARI ke faskes asal, lalu jalur MENGAMPU bertingkat dengan filter properti",
 "pola": "(Rujukan)-[:LANJUTAN_DARI*0..5]->(Rujukan awal)-[:DARI]->(FKTP)-[:BERADA_DI]->()-[:BAGIAN_DARI]->(Kab asal), (RS tujuan)-[:MENGAMPU*1..3 {layanan}]->(RS lokal)",
 "properti": ["LANJUTAN_DARI", "BUTUH.level_min", "MENYEDIAKAN.level", "MENGAMPU.layanan", "WAKTU_TEMPUH.menit"],
 "kegunaan": "Menentukan RS daerah dan layanan yang paling perlu dinaikkan stratanya lewat program pengampuan, beserta RS pengampunya.",
 "param": {"skema": "kompetensi"},
 "cypher": """// Rujukan yang akhirnya diterima di RS luar kab/kota asal; asal ditelusuri balik lewat rantai LANJUTAN_DARI
MATCH (r:Rujukan {skema: $skema, status: 'diterima'})-[:LANJUTAN_DARI*0..5]->(awal:Rujukan)-[:DARI]->(a:FKTP)
      -[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(asal:KabKota)
MATCH (r)-[:KE]->(tujuan:RumahSakit)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(kt:KabKota)
WHERE kt <> asal
MATCH (r)-[:ATAS]->(:Penyakit)-[b:BUTUH]->(l:Layanan)
MATCH (a)-[w:WAKTU_TEMPUH]->(tujuan)
WITH asal, l, tujuan, count(r) AS rujukan, round(avg(w.menit)) AS rata_menit, max(b.level_min) AS level_dibutuhkan
// RS di daerah asal yang masuk jejaring pengampuan RS tujuan (langsung atau lewat RS perantara)
OPTIONAL MATCH ampu = (tujuan)-[:MENGAMPU*1..3]->(lokal:RumahSakit)
WHERE all(x IN relationships(ampu) WHERE x.layanan = l.nama)
  AND EXISTS { (lokal)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(asal) }
WITH asal, l, tujuan, rujukan, rata_menit, level_dibutuhkan, lokal, ampu ORDER BY length(ampu)
WITH asal, l, tujuan, rujukan, rata_menit, level_dibutuhkan, head(collect(lokal)) AS lokal, head(collect(ampu)) AS ampu
OPTIONAL MATCH (lokal)-[ml:MENYEDIAKAN]->(l)
RETURN asal.nama AS kab_asal, l.nama AS layanan, tujuan.nama AS rs_tujuan, rujukan, rata_menit,
       level_dibutuhkan, lokal.nama AS rs_lokal_jejaring, coalesce(ml.level, 0) AS level_lokal, lokal.bor AS bor_lokal,
       [n IN nodes(ampu) | n.nama] AS rantai_pengampuan,
       CASE WHEN lokal IS NULL THEN 'tidak ada RS lokal di jejaring'
            WHEN coalesce(ml.level, 0) < level_dibutuhkan THEN 'strata RS lokal kurang ' + toString(level_dibutuhkan - coalesce(ml.level, 0)) + ' tingkat'
            WHEN lokal.bor >= 0.9 THEN 'RS lokal penuh'
            ELSE 'RS luar lebih cepat' END AS penyebab
ORDER BY rujukan DESC, rata_menit DESC LIMIT 15"""},
{
 "id": "A1", "anggota": "Addien Zafriyan Al Akhsan", "judul": "RS pengganti saat RS tujuan penuh",
 "pertanyaan": "Kalau RS X penuh, lima RS pengganti mana yang strata layanannya setara atau lebih tinggi, punya dokter spesialis "
               "yang dibutuhkan, BOR di bawah 85%, dan paling cepat dilayani (perjalanan + antre)? Mana yang satu jejaring pengampuan?",
 "metode": "Rekomendasi dari gabungan properti lima relasi",
 "pola": "(RS penuh)-[:WAKTU_TEMPUH]->(RS pengganti)-[:MENYEDIAKAN {level, antre_menit}]->(Layanan)-[:DITANGANI]->(Spesialisasi)<-[:PUNYA_SPESIALIS {jumlah_dokter}]-(RS pengganti), plus -[:MENGAMPU]-",
 "properti": ["MENYEDIAKAN.level", "MENYEDIAKAN.antre_menit", "PUNYA_SPESIALIS.jumlah_dokter", "MENGAMPU.layanan", "WAKTU_TEMPUH.menit"],
 "kegunaan": "Mengalihkan pasien ke RS yang benar-benar siap, bukan sekadar terdekat.",
 "param": {"rs": "RS24", "layanan": "Jantung", "ambang_bor": 0.85},
 "cypher": """MATCH (penuh:Faskes:RumahSakit {kode: $rs})-[m:MENYEDIAKAN]->(l:Layanan {nama: $layanan})
MATCH (penuh)-[w:WAKTU_TEMPUH]->(alt:RumahSakit)-[m2:MENYEDIAKAN]->(l)
WHERE m2.level >= m.level AND alt.bor < $ambang_bor
MATCH (l)-[:DITANGANI]->(s:Spesialisasi)<-[ps:PUNYA_SPESIALIS]-(alt)
WITH penuh, l, alt, m2, w, sum(ps.jumlah_dokter) AS dokter_spesialis, collect(s.kode) AS spesialis
OPTIONAL MATCH (penuh)-[a:MENGAMPU {layanan: l.nama}]-(alt)
RETURN alt.nama AS rs_pengganti, alt.kelas AS kelas, m2.level AS level, alt.bor AS bor,
       dokter_spesialis, spesialis, w.menit AS tempuh, m2.antre_menit AS antre,
       w.menit + m2.antre_menit AS total_menit, a IS NOT NULL AS satu_jejaring
ORDER BY satu_jejaring DESC, total_menit, level DESC LIMIT 5"""},
{
 "id": "A2", "anggota": "Addien Zafriyan Al Akhsan", "judul": "Rantai rujukan terpanjang sampai pasien diterima",
 "pertanyaan": "Pasien mana yang rantai rujukannya paling panjang, lewat RS mana saja, gagal karena apa di tiap langkah, "
               "berapa hari sampai diterima, dan ke RS mana pasien yang sama dikirim pada skema kompetensi?",
 "metode": "Jalur panjang-variabel LANJUTAN_DARI dengan reduce atas properti relasi",
 "pola": "(Rujukan akhir)-[:LANJUTAN_DARI*1..6 {alasan, selang_hari}]->(Rujukan awal)-[:UNTUK]->(Pasien)<-[:UNTUK]-(Rujukan kompetensi)",
 "properti": ["LANJUTAN_DARI.alasan", "LANJUTAN_DARI.selang_hari", "MENYEDIAKAN.level", "BUTUH.level_min"],
 "kegunaan": "Menunjukkan langkah mana dalam rantai rujukan yang membuang hari paling banyak, untuk perbaikan alur di RS persinggahan.",
 "param": {"skema": "berjenjang", "min_langkah": 2},
 "cypher": """// Rantai rujukan utuh: dari rujukan pertama sampai rujukan terakhir untuk satu kasus
MATCH rantai = (akhir:Rujukan {skema: $skema})-[:LANJUTAN_DARI*1..6]->(awal:Rujukan)
WHERE NOT (awal)-[:LANJUTAN_DARI]->() AND NOT ()-[:LANJUTAN_DARI]->(akhir)
  AND length(rantai) >= $min_langkah
MATCH (awal)-[:ATAS]->(d:Penyakit)-[b:BUTUH]->(l:Layanan)
MATCH (awal)-[:UNTUK]->(ps:Pasien)
WITH ps, d, b, l, akhir, reverse(nodes(rantai)) AS urut, reverse(relationships(rantai)) AS langkah
// Kasus yang sama di skema kompetensi, lewat pasien yang sama
OPTIONAL MATCH (ps)<-[:UNTUK]-(rk:Rujukan {skema: 'kompetensi', status: 'diterima'})-[:KE]->(rsk:RumahSakit)
RETURN d.nama AS diagnosis, b.level_min AS level_dibutuhkan,
       [r IN urut | head([(r)-[:KE]->(rs) | rs.nama + ' (level ' +
          toString(coalesce(head([(rs)-[m:MENYEDIAKAN]->(l) | m.level]), 0)) + ')'])] AS rs_dilalui,
       [x IN langkah | x.alasan + ', ' + toString(x.selang_hari) + ' hari'] AS alasan_tiap_langkah,
       size(langkah) AS rujuk_ulang, reduce(h = 0, x IN langkah | h + x.selang_hari) AS hari_sampai_diterima,
       akhir.status AS status_akhir, rsk.nama AS rs_skema_kompetensi
ORDER BY hari_sampai_diterima DESC, rujuk_ulang DESC LIMIT 10"""},
]
PETA = {k["id"]: k for k in KUERI}


# ---------- Pemeriksaan graph setelah dimuat (dipakai halaman Model data) ----------
# Target strata Kepmenkes HK.01.07/MENKES/1277/2024, diketik ulang terpisah dari CSV (entri ganda).
REFERENSI_1277 = [
    {"rs": rs, "layanan": l, "level": v}
    for rs, nilai in {
        "RSUD Dr. Soetomo": (4, 4, 4, 4, 4), "RS Kemenkes Surabaya": (3, 3, 3, 3, 3),
        "RSUD Dr. Saiful Anwar": (3, 3, 3, 4, 4), "RSUD R.T. Notopuro Sidoarjo": (2, 2, 2, 2, 3),
        "RSUD dr. Iskak Tulungagung": (2, 2, 2, 2, 2), "RSUD Ibnu Sina Gresik": (2, 2, 2, 2, 2),
        "RSUD Bhakti Dharma Husada": (2, 2, 2, 2, 2), "RSUD Kota Malang": (2, 2, 2, 2, 2),
    }.items()
    for l, v in zip(["Kanker", "Jantung", "Stroke", "Uronefrologi", "KIA"], nilai)
]

CEK = [
 {"nama": "Strata delapan RS sama dengan lampiran Kepmenkes 1277/2024", "param": {"ref": REFERENSI_1277},
  "cypher": """UNWIND $ref AS x
MATCH (r:RumahSakit {nama: x.rs})
OPTIONAL MATCH (r)-[m:MENYEDIAKAN]->(:Layanan {nama: x.layanan})
WITH count(*) AS ketemu, collect(CASE WHEN m IS NULL OR m.level <> x.level OR m.sumber_data <> 'target Kepmenkes 1277/2024'
                                   THEN x.rs + ' ' + x.layanan END) AS c
RETURN size(c) + size($ref) - ketemu AS salah, c[0..3] AS contoh, size($ref) AS diperiksa"""},
 {"nama": "Setiap MENYEDIAKAN berlevel 1 sampai 4 dan mencatat sumber datanya",
  "cypher": """MATCH (r)-[m:MENYEDIAKAN]->(l)
WITH count(*) AS diperiksa, collect(CASE WHEN NOT m.level IN [1, 2, 3, 4] OR coalesce(m.sumber_data, '') = '' THEN r.nama + ' ' + l.nama END) AS c
RETURN size(c) AS salah, c[0..3] AS contoh, diperiksa"""},
 {"nama": "Setiap FKTP punya waktu tempuh ke semua RS, dan jam sibuk tidak lebih cepat dari jam normal",
  "cypher": """MATCH (f:FKTP)
WITH f, COUNT { (f)-[:WAKTU_TEMPUH]->(:RumahSakit) } AS n, COUNT { MATCH (:RumahSakit) } AS rs,
     COUNT { (f)-[w:WAKTU_TEMPUH]->() WHERE w.menit_sibuk < w.menit } AS terbalik
WITH count(*) AS diperiksa, collect(CASE WHEN n <> rs OR terbalik > 0 THEN f.nama END) AS c
RETURN size(c) AS salah, c[0..3] AS contoh, diperiksa"""},
 {"nama": "Tangga JALUR_BERJENJANG tidak berputar kembali ke faskes yang sama",
  "cypher": """MATCH (a:Faskes) WHERE (a)-[:JALUR_BERJENJANG]->()
WITH count(*) AS diperiksa
OPTIONAL MATCH (a:Faskes) WHERE EXISTS { (a)-[:JALUR_BERJENJANG*1..6]->(a) }
RETURN count(a) AS salah, collect(a.nama)[0..3] AS contoh, diperiksa"""},
 {"nama": "Setiap Rujukan terhubung ke asal, tujuan, diagnosis, dan pasien",
  "cypher": """MATCH (r:Rujukan)
WITH count(*) AS diperiksa, collect(CASE WHEN NOT ((r)-[:DARI]->() AND (r)-[:KE]->() AND (r)-[:ATAS]->() AND (r)-[:UNTUK]->()) THEN r.id END) AS c
RETURN size(c) AS salah, c[0..3] AS contoh, diperiksa"""},
 {"nama": "LANJUTAN_DARI hanya menyambung rujukan pasien yang sama, dengan selang hari tidak negatif",
  "cypher": """MATCH (b:Rujukan)-[x:LANJUTAN_DARI]->(a:Rujukan)
WITH count(*) AS diperiksa, collect(CASE WHEN x.selang_hari < 0 OR NOT EXISTS { (b)-[:UNTUK]->(:Pasien)<-[:UNTUK]-(a) } THEN b.id END) AS c
RETURN size(c) AS salah, c[0..3] AS contoh, diperiksa"""},
 {"nama": "Properti MENGAMPU cocok dengan strata MENYEDIAKAN kedua RS, dan pengampu selalu lebih tinggi",
  "cypher": """MATCH (p:RumahSakit)-[a:MENGAMPU]->(d:RumahSakit)
OPTIONAL MATCH (p)-[mp:MENYEDIAKAN]->(:Layanan {nama: a.layanan})
OPTIONAL MATCH (d)-[md:MENYEDIAKAN]->(:Layanan {nama: a.layanan})
WITH count(*) AS diperiksa, collect(CASE WHEN a.level_pengampu <= a.level_diampu OR mp.level <> a.level_pengampu OR md.level <> a.level_diampu
                                      THEN p.nama + ' → ' + d.nama + ' ' + a.layanan END) AS c
RETURN size(c) AS salah, c[0..3] AS contoh, diperiksa"""},
 {"nama": "Relasi turunan MERUJUK_KE menjumlah tepat semua node Rujukan",
  "cypher": """MATCH ()-[m:MERUJUK_KE]->() WITH count(m) AS diperiksa, sum(m.jumlah) AS total
MATCH (r:Rujukan) WITH diperiksa, total, count(r) AS rujukan
RETURN abs(total - rujukan) AS salah, CASE WHEN total = rujukan THEN [] ELSE [toString(total) + ' vs ' + toString(rujukan)] END AS contoh, diperiksa"""},
 {"nama": "Setiap diagnosis punya minimal satu RS yang stratanya cukup",
  "cypher": """MATCH (d:Penyakit)-[b:BUTUH]->(l:Layanan)
WITH count(*) AS diperiksa, collect(CASE WHEN NOT EXISTS { (:RumahSakit)-[m:MENYEDIAKAN]->(l) WHERE m.level >= b.level_min } THEN d.nama END) AS c
RETURN size(c) AS salah, c[0..3] AS contoh, diperiksa"""},
 {"nama": "RS strata Utama ke atas punya dokter spesialis untuk layanan itu",
  "cypher": """MATCH (r:RumahSakit)-[m:MENYEDIAKAN]->(l:Layanan)-[:DITANGANI]->(s:Spesialisasi) WHERE m.level >= 3
WITH count(*) AS diperiksa, collect(CASE WHEN NOT (r)-[:PUNYA_SPESIALIS]->(s) THEN r.nama + ' ' + s.kode END) AS c
RETURN size(c) AS salah, c[0..3] AS contoh, diperiksa"""},
]
