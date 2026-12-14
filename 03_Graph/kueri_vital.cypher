// Delapan kueri vital Kelompok 9 (revisi kedua, mengikuti masukan Bu Kelly).
// Tiap kueri dimulai dari pola relasi dan memakai properti relasi; agregasi hanya merangkum hasil penelusuran.
// Jalankan di Neo4j Browser: salin baris :params dulu, lalu kuerinya.

// ===== H1 | M. Hilman Azhar | RS tujuan dalam batas waktu klinis
// Untuk pasien dari puskesmas X dengan diagnosis Y, RS mana yang strata layanannya memenuhi kebutuhan diagnosis, terjangkau dalam batas waktu tempuh diagnosis itu, dan berapa waktu serta transit yang dihemat dibanding jalur berjenjang?
// Pola: (FKTP)-[:WAKTU_TEMPUH {menit}]->(RS)-[:MENYEDIAKAN {level, antre_menit}]->(Layanan)<-[:BUTUH {level_min, batas_tempuh_menit}]-(Penyakit), dibanding (FKTP)-[:JALUR_BERJENJANG*1..5 {menit}]->(RS)
// Properti relasi: BUTUH.level_min, BUTUH.batas_tempuh_menit, MENYEDIAKAN.level, MENYEDIAKAN.antre_menit, WAKTU_TEMPUH.menit, JALUR_BERJENJANG.menit
:params {asal: "1032470", icd: "I21.9"}
MATCH (p:Faskes:FKTP {kode: $asal}), (d:Penyakit {icd10: $icd})-[b:BUTUH]->(l:Layanan)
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
       tempuh_berjenjang + antre_berjenjang - (w.menit + m.antre_menit) AS menit_dihemat;

// ===== H2 | M. Hilman Azhar | Transit sia-sia di tangga berjenjang
// Pada tangga berjenjang dari tiap puskesmas, RS persinggahan mana yang level layanannya di bawah kebutuhan, sehingga pasien pasti dirujuk lagi, dan berapa menit yang terbuang di anak tangga itu?
// Pola: (Puskesmas)-[:JALUR_BERJENJANG*1..5 {menit}]->(RS akhir), tiap RS singgah diperiksa -[:MENYEDIAKAN {level}]->(Layanan)
// Properti relasi: JALUR_BERJENJANG.menit, MENYEDIAKAN.level, MENYEDIAKAN.antre_menit
:params {layanan: "Jantung", level_min: 3}
MATCH (l:Layanan {nama: $layanan})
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
ORDER BY menit_terbuang DESC, puskesmas LIMIT 10;

// ===== W1 | A. Wildan Kevin Assyauqi | Beban RS padat dan rute pengalihannya
// RS padat mana (BOR di atas ambang) yang menerima tambahan rujukan saat skema kompetensi dipakai, untuk layanan apa, dan dari faskes mana rujukan itu bisa dialihkan ke RS berstrata setara, terutama yang satu jejaring pengampuan?
// Pola: (Faskes)-[:MERUJUK_KE {skema, layanan, jumlah, gagal}]->(RS padat)-[:MENGAMPU {layanan}]-(RS lain)<-[:WAKTU_TEMPUH {menit}]-(Faskes)
// Properti relasi: MERUJUK_KE.skema, MERUJUK_KE.jumlah, MERUJUK_KE.gagal, MENYEDIAKAN.level, MENYEDIAKAN.antre_menit, WAKTU_TEMPUH.menit, MENGAMPU.layanan
:params {ambang_bor: 0.85, toleransi_menit: 30}
// Aliran skema kompetensi ke RS padat, per faskes asal dan layanan (properti MERUJUK_KE)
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
ORDER BY tambahan DESC, rs_padat LIMIT 10;

// ===== W2 | A. Wildan Kevin Assyauqi | RS yang hanya jadi persinggahan
// RS mana yang paling sering hanya jadi persinggahan karena strata layanannya tidak sesuai, dengan pasien dirujuk lagi dalam 7 hari, dan seberapa sentral RS itu di jaringan berjenjang?
// Pola: (Rujukan)-[:LANJUTAN_DARI {alasan, selang_hari}]->(Rujukan)-[:KE]->(RS)-[:MENYEDIAKAN {level}]->(Layanan)<-[:BUTUH]-(Penyakit)
// Properti relasi: LANJUTAN_DARI.selang_hari, LANJUTAN_DARI.alasan, MENYEDIAKAN.level, BUTUH.level_min
:params {hari: 7}
MATCH (r2:Rujukan {skema: 'berjenjang'})-[x:LANJUTAN_DARI]->(r1:Rujukan)-[:KE]->(rs:RumahSakit)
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
ORDER BY total_singgah DESC, betweenness DESC LIMIT 10;

// ===== D1 | Denzel Daniels | Puskesmas tanpa RS mampu dalam batas waktu klinis
// Puskesmas mana yang saat jam sibuk tidak bisa mencapai satu pun RS berstrata cukup dalam batas waktu klinis diagnosis Y, apakah masalahnya hanya di jam sibuk atau sepanjang hari, dan RS jejaring mana yang paling dekat untuk stabilisasi?
// Pola: (Puskesmas)-[:WAKTU_TEMPUH {menit, menit_sibuk}]->(RS)-[:MENYEDIAKAN {level}]->(Layanan)<-[:BUTUH {level_min, batas_tempuh_menit}]-(Penyakit), lalu (RS)-[:MENGAMPU]->(RS diampu)
// Properti relasi: WAKTU_TEMPUH.menit, WAKTU_TEMPUH.menit_sibuk, BUTUH.batas_tempuh_menit, BUTUH.level_min, MENYEDIAKAN.level, MENGAMPU.layanan, MENGAMPU.level_diampu
:params {icd: "I21.9"}
MATCH (d:Penyakit {icd10: $icd})-[b:BUTUH]->(l:Layanan)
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
ORDER BY menit_sibuk - batas_menit DESC, puskesmas;

// ===== D2 | Denzel Daniels | Rujukan keluar daerah dan jejaring pengampuannya
// Untuk layanan apa pasien akhirnya dirawat di RS luar kab/kota asalnya, RS daerah asal mana yang sebenarnya diampu RS tujuan itu, dan apa yang membuat RS daerah itu dilewati: strata kurang, penuh, atau kalah cepat?
// Pola: (Rujukan)-[:LANJUTAN_DARI*0..5]->(Rujukan awal)-[:DARI]->(FKTP)-[:BERADA_DI]->()-[:BAGIAN_DARI]->(Kab asal), (RS tujuan)-[:MENGAMPU*1..3 {layanan}]->(RS lokal)
// Properti relasi: LANJUTAN_DARI, BUTUH.level_min, MENYEDIAKAN.level, MENGAMPU.layanan, WAKTU_TEMPUH.menit
:params {skema: "kompetensi"}
// Rujukan yang akhirnya diterima di RS luar kab/kota asal; asal ditelusuri balik lewat rantai LANJUTAN_DARI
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
ORDER BY rujukan DESC, rata_menit DESC LIMIT 15;

// ===== A1 | Addien Zafriyan Al Akhsan | RS pengganti saat RS tujuan penuh
// Kalau RS X penuh, lima RS pengganti mana yang strata layanannya setara atau lebih tinggi, punya dokter spesialis yang dibutuhkan, BOR di bawah 85%, dan paling cepat dilayani (perjalanan + antre)? Mana yang satu jejaring pengampuan?
// Pola: (RS penuh)-[:WAKTU_TEMPUH]->(RS pengganti)-[:MENYEDIAKAN {level, antre_menit}]->(Layanan)-[:DITANGANI]->(Spesialisasi)<-[:PUNYA_SPESIALIS {jumlah_dokter}]-(RS pengganti), plus -[:MENGAMPU]-
// Properti relasi: MENYEDIAKAN.level, MENYEDIAKAN.antre_menit, PUNYA_SPESIALIS.jumlah_dokter, MENGAMPU.layanan, WAKTU_TEMPUH.menit
:params {rs: "RS24", layanan: "Jantung", ambang_bor: 0.85}
MATCH (penuh:Faskes:RumahSakit {kode: $rs})-[m:MENYEDIAKAN]->(l:Layanan {nama: $layanan})
MATCH (penuh)-[w:WAKTU_TEMPUH]->(alt:RumahSakit)-[m2:MENYEDIAKAN]->(l)
WHERE m2.level >= m.level AND alt.bor < $ambang_bor
MATCH (l)-[:DITANGANI]->(s:Spesialisasi)<-[ps:PUNYA_SPESIALIS]-(alt)
WITH penuh, l, alt, m2, w, sum(ps.jumlah_dokter) AS dokter_spesialis, collect(s.kode) AS spesialis
OPTIONAL MATCH (penuh)-[a:MENGAMPU {layanan: l.nama}]-(alt)
RETURN alt.nama AS rs_pengganti, alt.kelas AS kelas, m2.level AS level, alt.bor AS bor,
       dokter_spesialis, spesialis, w.menit AS tempuh, m2.antre_menit AS antre,
       w.menit + m2.antre_menit AS total_menit, a IS NOT NULL AS satu_jejaring
ORDER BY satu_jejaring DESC, total_menit, level DESC LIMIT 5;

// ===== A2 | Addien Zafriyan Al Akhsan | Rantai rujukan terpanjang sampai pasien diterima
// Pasien mana yang rantai rujukannya paling panjang, lewat RS mana saja, gagal karena apa di tiap langkah, berapa hari sampai diterima, dan ke RS mana pasien yang sama dikirim pada skema kompetensi?
// Pola: (Rujukan akhir)-[:LANJUTAN_DARI*1..6 {alasan, selang_hari}]->(Rujukan awal)-[:UNTUK]->(Pasien)<-[:UNTUK]-(Rujukan kompetensi)
// Properti relasi: LANJUTAN_DARI.alasan, LANJUTAN_DARI.selang_hari, MENYEDIAKAN.level, BUTUH.level_min
:params {skema: "berjenjang", min_langkah: 2}
// Rantai rujukan utuh: dari rujukan pertama sampai rujukan terakhir untuk satu kasus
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
ORDER BY hari_sampai_diterima DESC, rujuk_ulang DESC LIMIT 10;
