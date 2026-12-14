// Relasi turunan untuk centrality dan analisis. Dihitung ulang dari nol, jadi aman dijalankan berkali-kali.
// MERUJUK_KE {skema, layanan}: jumlah rujukan, jumlah yang gagal, dan rata-rata menit tempuh pada pasangan faskes itu.
MATCH (:Faskes)-[m:MERUJUK_KE]->(:RumahSakit) DELETE m;
MATCH (r:Rujukan)-[:DARI]->(a:Faskes), (r)-[:KE]->(b:RumahSakit), (r)-[:ATAS]->(:Penyakit)-[:BUTUH]->(l:Layanan)
OPTIONAL MATCH (a)-[w:WAKTU_TEMPUH]->(b)
WITH a, b, r.skema AS skema, l.nama AS layanan, count(r) AS n,
     sum(CASE WHEN r.status <> 'diterima' THEN 1 ELSE 0 END) AS gagal, toInteger(round(avg(w.menit))) AS rata_menit
MERGE (a)-[m:MERUJUK_KE {skema: skema, layanan: layanan}]->(b)
SET m.jumlah = n, m.gagal = gagal, m.rata_menit = rata_menit;
