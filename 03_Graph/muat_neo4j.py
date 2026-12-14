"""Memuat data/*.csv ke Neo4j. Aman dijalankan ulang (memakai MERGE, database dikosongkan dulu).

Atur koneksi lewat variabel lingkungan atau berkas ../04_Aplikasi/.env:
NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD, NEO4J_DATABASE
"""
import csv, os
from pathlib import Path

BATAS = [f"CREATE CONSTRAINT {n}_unik IF NOT EXISTS FOR (x:{l}) REQUIRE x.{p} IS UNIQUE" for n, l, p in [
    ("faskes", "Faskes", "kode"), ("wilayah", "Wilayah", "kode"), ("layanan", "Layanan", "nama"),
    ("spesialisasi", "Spesialisasi", "kode"), ("penyakit", "Penyakit", "icd10"), ("pasien", "Pasien", "id"), ("rujukan", "Rujukan", "id")]]
# Indeks tambahan untuk filter yang sering dipakai kueri: nama RS, skema dan status rujukan, skema dan layanan MERUJUK_KE.
BATAS += ["CREATE INDEX rs_nama IF NOT EXISTS FOR (x:RumahSakit) ON (x.nama)",
          "CREATE INDEX rujukan_skema IF NOT EXISTS FOR (x:Rujukan) ON (x.skema, x.status)",
          "CREATE INDEX merujuk_skema IF NOT EXISTS FOR ()-[m:MERUJUK_KE]-() ON (m.skema, m.layanan)"]

LANGKAH = [
 ("provinsi", "MERGE (n:Wilayah {kode:r.kode}) SET n:Provinsi, n.nama=r.nama"),
 ("kabkota", "MERGE (n:Wilayah {kode:r.kode}) SET n:KabKota, n.nama=r.nama, n.penduduk=r.penduduk WITH n MATCH (p:Provinsi {kode:'35'}) MERGE (n)-[:BAGIAN_DARI]->(p)"),
 ("kecamatan", "MERGE (n:Wilayah {kode:r.kode}) SET n:Kecamatan, n.nama=r.nama WITH n, r MATCH (k:KabKota {kode:r.kab}) MERGE (n)-[:BAGIAN_DARI]->(k)"),
 ("layanan", "MERGE (n:Layanan {nama:r.nama})"),
 ("spesialisasi", "MERGE (n:Spesialisasi {kode:r.kode}) SET n.nama=r.nama"),
 ("ditangani", "MATCH (l:Layanan {nama:r.layanan}), (s:Spesialisasi {kode:r.spesialisasi}) MERGE (l)-[:DITANGANI]->(s)"),
 ("penyakit", "MERGE (n:Penyakit {icd10:r.icd10}) SET n.nama=r.nama, n.kegawatan=r.kegawatan WITH n, r MATCH (l:Layanan {nama:r.layanan}) MERGE (n)-[b:BUTUH]->(l) SET b.level_min=r.level_min, b.batas_tempuh_menit=r.batas_tempuh_menit"),
 ("fktp", "MERGE (n:Faskes {kode:r.kode}) SET n:FKTP, n.nama=r.nama, n.tipe=r.tipe, n.kepemilikan=r.kepemilikan, n.lat=r.lat, n.lon=r.lon, n.sumber_data=r.sumber_data "
          "FOREACH (x IN CASE WHEN r.tipe='Puskesmas' THEN [1] ELSE [] END | SET n:Puskesmas) FOREACH (x IN CASE WHEN r.tipe='Klinik' THEN [1] ELSE [] END | SET n:Klinik) "
          "WITH n, r MATCH (k:Kecamatan {kode:r.kec}) MERGE (n)-[:BERADA_DI]->(k)"),
 ("rumah_sakit", "MERGE (n:Faskes {kode:r.kode}) SET n:FKRTL:RumahSakit, n.nama=r.nama, n.tipe=r.tipe, n.kelas=r.kelas, n.kepemilikan=r.kepemilikan, n.tempat_tidur=r.tempat_tidur, n.bor=r.bor, "
          "n.lat=r.lat, n.lon=r.lon, n.status_kelas=r.status_kelas, n.sumber_data=r.sumber_data WITH n, r MATCH (k:Kecamatan {kode:r.kec}) MERGE (n)-[:BERADA_DI]->(k)"),
 ("menyediakan", "MATCH (a:RumahSakit {kode:r.rs}), (l:Layanan {nama:r.layanan}) MERGE (a)-[m:MENYEDIAKAN]->(l) SET m.level=r.level, m.sumber_data=r.sumber_data, m.antre_menit=r.antre_menit, m.kuota_harian=r.kuota_harian"),
 ("punya_spesialis", "MATCH (a:RumahSakit {kode:r.rs}), (s:Spesialisasi {kode:r.spesialisasi}) MERGE (a)-[m:PUNYA_SPESIALIS]->(s) SET m.jumlah_dokter=r.jumlah_dokter"),
 ("waktu_tempuh", "MATCH (a:Faskes {kode:r.dari}), (b:Faskes {kode:r.ke}) MERGE (a)-[m:WAKTU_TEMPUH]->(b) SET m.km=r.km, m.menit=r.menit, m.menit_sibuk=r.menit_sibuk"),
 ("jalur_berjenjang", "MATCH (a:Faskes {kode:r.dari}), (b:Faskes {kode:r.ke}) MERGE (a)-[m:JALUR_BERJENJANG]->(b) SET m.menit=r.menit, m.km=r.km, m.tingkat=r.tingkat"),
 ("mengampu", "MATCH (a:Faskes {kode:r.dari}), (b:Faskes {kode:r.ke}) MERGE (a)-[m:MENGAMPU {layanan:r.layanan}]->(b) SET m.level_pengampu=r.level_pengampu, m.level_diampu=r.level_diampu"),
 ("pasien", "MERGE (n:Pasien {id:r.id}) SET n.umur=r.umur, n.jenis_kelamin=r.jenis_kelamin, n.segmen_peserta=r.segmen_peserta WITH n, r MATCH (f:Faskes {kode:r.fktp}) MERGE (n)-[:TERDAFTAR_DI]->(f)"),
 ("rujukan", "MERGE (n:Rujukan {id:r.id}) SET n.kasus=r.kasus, n.skema=r.skema, n.tanggal=date(r.tanggal), n.status=r.status, n.alasan=r.alasan WITH n, r "
          "MATCH (p:Pasien {id:r.pasien}), (d:Penyakit {icd10:r.icd10}), (a:Faskes {kode:r.dari}), (b:Faskes {kode:r.ke}) "
          "MERGE (n)-[:UNTUK]->(p) MERGE (n)-[:ATAS]->(d) MERGE (n)-[:DARI]->(a) MERGE (n)-[:KE]->(b) "
          "WITH n, r MATCH (i:Rujukan {id:r.lanjutan_dari}) MERGE (n)-[x:LANJUTAN_DARI]->(i) SET x.selang_hari=toInteger(r.selang_hari), x.alasan=r.alasan_lanjutan"),
]
ANGKA = {"penduduk": int, "level_min": int, "level": int, "jumlah_dokter": int, "tempat_tidur": int, "umur": int, "menit": int, "menit_sibuk": int, "antre_menit": int, "kuota_harian": int, "tingkat": int, "level_pengampu": int, "level_diampu": int, "batas_tempuh_menit": int,
         "km": float, "bor": float, "lat": float, "lon": float}

def baca_csv(nama):
    with open(Path(__file__).parent / "data" / f"{nama}.csv", encoding="utf-8") as fh:
        return [{k: ANGKA.get(k, str)(v) for k, v in r.items()} for r in csv.DictReader(fh)]

def muat(jalankan):
    for nama, cy in LANGKAH:
        rows = baca_csv(nama)
        for i in range(0, len(rows), 500):
            jalankan("UNWIND $rows AS r " + cy, {"rows": rows[i:i + 500]})
        print(f"  {nama}: {len(rows)} baris")
    teks = (Path(__file__).parent / "relasi_turunan.cypher").read_text(encoding="utf-8")
    teks = "\n".join(b for b in teks.splitlines() if not b.strip().startswith("//"))
    for q in filter(None, (x.strip() for x in teks.split(";"))):
        jalankan(q, {})

def koneksi():
    env = Path(__file__).parent.parent / "04_Aplikasi" / ".env"
    if env.exists():
        for b in env.read_text(encoding="utf-8").splitlines():
            if "=" in b and not b.startswith("#"):
                k, v = b.split("=", 1); os.environ.setdefault(k.strip(), v.strip())
    from neo4j import GraphDatabase
    d = GraphDatabase.driver(os.getenv("NEO4J_URI", "bolt://localhost:7687"),
                             auth=(os.getenv("NEO4J_USER", "neo4j"), os.getenv("NEO4J_PASSWORD", "")))
    d.verify_connectivity()
    return d, os.getenv("NEO4J_DATABASE", "neo4j")

if __name__ == "__main__":
    driver, db = koneksi()
    jalan = lambda q, p=None: driver.execute_query(q, p or {}, database_=db)
    n = jalan("MATCH (n) RETURN count(n) AS n").records[0]["n"]
    punya_kita = jalan("MATCH (n:Faskes) RETURN count(n) AS n").records[0]["n"]
    if n and not punya_kita:
        raise SystemExit(f"Database '{db}' berisi {n} node dari proyek lain. Pakai database kosong supaya datanya tidak terhapus.")
    print("Mengosongkan graph RujukGraph lama dan memuat data baru...")
    jalan("MATCH (n) DETACH DELETE n")
    for b in BATAS: jalan(b)
    muat(jalan)
    print("Selesai. Lanjutkan dengan hitung_graf.py")
    driver.close()
