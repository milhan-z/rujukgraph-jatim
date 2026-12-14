"""RujukGraph Jatim: backend FastAPI.

Jalankan: python app.py lalu buka http://127.0.0.1:8000
Frontend React sudah dibangun ke folder static/. Kode sumbernya ada di frontend/.

Catatan performa:
- Data graph tidak berubah selama aplikasi berjalan, jadi hasil kueri baca disimpan di memori (lru_cache)
  dan respons GET diberi header Cache-Control supaya CDN Vercel bisa menyimpannya.
- Kueri yang tidak saling bergantung dalam satu endpoint dijalankan paralel, jadi waktu tunggu ke Neo4j
  tidak menumpuk satu per satu.
- Ketersediaan GDS diperiksa sekali saja. Di Aura Free (tanpa GDS) aplikasi langsung memakai Cypher.
"""
import csv, json
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from fastapi import Body, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import db
from kueri import CEK, KUERI, PETA

app = FastAPI(title="RujukGraph Jatim")
DIR = Path(__file__).parent
STATIC = DIR / "static"
SENSITIVITAS = DIR.parent / "03_Graph" / "hasil_sensitivitas.csv"
POOL = ThreadPoolExecutor(max_workers=10)
SIMPAN = "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800"


def titik(tambah=""):
    return "n {.kode, .nama, .lat, .lon, .kelas, .bor, .tipe" + tambah + "}"
TITIK = titik()
TITIK_L = titik(", level: coalesce(head([(n)-[x:MENYEDIAKAN]->(l) | x.level]), 0), antre: head([(n)-[x:MENYEDIAKAN]->(l) | x.antre_menit])")


@lru_cache(maxsize=1024)
def _qc(cypher, param_json):
    return db.q(cypher, json.loads(param_json))

def qc(cypher, param=None):
    """Kueri baca dengan cache memori. Graph tidak berubah saat aplikasi berjalan."""
    return _qc(cypher, json.dumps(param or {}, sort_keys=True))

def paralel(**kerja):
    """Menjalankan beberapa fungsi tanpa argumen bersamaan, mengembalikan dict hasil dengan nama yang sama."""
    janji = {k: POOL.submit(f) for k, f in kerja.items()}
    return {k: j.result() for k, j in janji.items()}

def aman(f, *a):
    try:
        return f(*a)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(503, f"Neo4j: {str(e).splitlines()[0][:400]}")


@app.middleware("http")
async def cache_header(request: Request, call_next):
    respons = await call_next(request)
    if request.method == "GET" and request.url.path.startswith("/api/") and respons.status_code == 200:
        respons.headers["Cache-Control"] = SIMPAN
    return respons


@app.get("/api/ringkasan")
def ringkasan():
    def kerja():
        sens = list(csv.DictReader(open(SENSITIVITAS, encoding="utf-8"))) if SENSITIVITAS.exists() else []
        h = paralel(
            node=lambda: qc("MATCH (n) RETURN count(n) AS n")[0]["n"],
            relasi=lambda: qc("MATCH ()-[r]->() RETURN count(r) AS n")[0]["n"],
            label=lambda: qc("MATCH (n) UNWIND labels(n) AS l RETURN l AS label, count(*) AS jumlah ORDER BY jumlah DESC"),
            relasi_tipe=lambda: qc("""MATCH ()-[r]->() WITH type(r) AS tipe, count(*) AS jumlah
                CALL (tipe) { CALL db.schema.relTypeProperties() YIELD relType, propertyName
                              WITH relType, propertyName WHERE relType = ':`' + tipe + '`' AND propertyName IS NOT NULL
                              RETURN collect(propertyName) AS properti }
                RETURN tipe, jumlah, properti ORDER BY size(properti) DESC, jumlah DESC"""),
            kab=lambda: qc("MATCH (k:KabKota) OPTIONAL MATCH (f:Faskes)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(k) "
                           "RETURN k.nama AS nama, k.penduduk AS penduduk, count(f) AS faskes ORDER BY faskes DESC"),
        )
        return {**h, "sensitivitas": [{k: (float(v) if k != "skema" else v) for k, v in r.items()} for r in sens]}
    return aman(kerja)


@app.get("/api/opsi")
def opsi():
    return aman(lambda: paralel(
        fktp=lambda: qc("MATCH (f:FKTP)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(k:KabKota) "
                        "RETURN f.kode AS kode, f.nama AS nama, f.tipe AS tipe, k.nama AS kab ORDER BY kab, nama"),
        penyakit=lambda: qc("MATCH (d:Penyakit)-[b:BUTUH]->(l:Layanan) RETURN d.icd10 AS kode, d.nama AS nama, d.kegawatan AS kegawatan, "
                            "l.nama AS layanan, b.level_min AS level_min, b.batas_tempuh_menit AS batas ORDER BY layanan, nama"),
        layanan=lambda: [r["nama"] for r in qc("MATCH (l:Layanan) RETURN l.nama AS nama ORDER BY nama")],
        rs=lambda: qc("MATCH (n:RumahSakit)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(k:KabKota) "
                      "RETURN n.kode AS kode, n.nama AS nama, n.kelas AS kelas, n.bor AS bor, k.nama AS kab ORDER BY nama"),
    ))


# Faskes dicari lewat label :Faskes supaya Neo4j memakai indeks unik Faskes(kode).
KOMPETENSI = f"""MATCH (p:Faskes:FKTP {{kode: $asal}}), (:Penyakit {{icd10: $icd}})-[b:BUTUH]->(l:Layanan)
MATCH (p)-[w:WAKTU_TEMPUH]->(n:RumahSakit)-[m:MENYEDIAKAN]->(l)
WHERE m.level >= b.level_min
RETURN {TITIK} AS rs, m.level AS level, m.sumber_data AS sumber_level, m.antre_menit AS antre,
       w.menit AS tempuh, w.menit_sibuk AS tempuh_sibuk, w.km AS km, w.menit + m.antre_menit AS total,
       n.bor >= 0.85 AS padat
ORDER BY total, n.kode LIMIT 4"""

BERJENJANG = f"""MATCH (p:Faskes:FKTP {{kode: $asal}}), (:Penyakit {{icd10: $icd}})-[b:BUTUH]->(l:Layanan)
MATCH jalur = (p)-[:JALUR_BERJENJANG*1..5]->(t:RumahSakit)
MATCH (t)-[mt:MENYEDIAKAN]->(l) WHERE mt.level >= b.level_min
WITH l, jalur, reduce(s = 0, r IN relationships(jalur) | s + r.menit) +
     reduce(s = 0, n IN tail(nodes(jalur)) | s + coalesce(head([(n)-[x:MENYEDIAKAN]->(l) | x.antre_menit]), 120)) AS total
ORDER BY total LIMIT 1
RETURN [n IN nodes(jalur) | {TITIK_L}] AS titik,
       [r IN relationships(jalur) | {{menit: r.menit, km: r.km, tingkat: r.tingkat}}] AS langkah, total"""

_GDS = {}
def ada_gds():
    """Diperiksa sekali per proses: Neo4j lokal punya GDS, Aura Free tidak."""
    if "ada" not in _GDS:
        try:
            db.q("RETURN gds.version() AS v")
            _GDS["ada"] = True
        except Exception:
            _GDS["ada"] = False
    return _GDS["ada"]


def berjenjang_gds(p):
    """Dijkstra GDS pada tangga berjenjang; bobot = menit tempuh + antre layanan di RS tujuan langkah itu."""
    layanan = qc("MATCH (:Penyakit {icd10: $icd})-[:BUTUH]->(l:Layanan) RETURN l.nama AS l", {"icd": p["icd"]})[0]["l"]
    nama = "tangga_" + "".join(c for c in layanan if c.isalnum())
    if not db.q("CALL gds.graph.exists($n) YIELD exists RETURN exists", {"n": nama})[0]["exists"]:
        db.q("""MATCH (a:Faskes)-[r:JALUR_BERJENJANG]->(b:Faskes)
OPTIONAL MATCH (b)-[m:MENYEDIAKAN]->(:Layanan {nama: $l})
RETURN gds.graph.project($n, a, b, {relationshipProperties: {biaya: toFloat(r.menit + coalesce(m.antre_menit, 120))}}) AS g""",
             {"n": nama, "l": layanan})
    return qc(f"""MATCH (p:Faskes:FKTP {{kode: $asal}}), (:Penyakit {{icd10: $icd}})-[b:BUTUH]->(l:Layanan)
CALL gds.allShortestPaths.dijkstra.stream($graf, {{sourceNode: p, relationshipWeightProperty: 'biaya'}})
YIELD targetNode, totalCost, nodeIds
WITH l, b, gds.util.asNode(targetNode) AS t, totalCost, nodeIds
MATCH (t)-[m:MENYEDIAKAN]->(l) WHERE m.level >= b.level_min
WITH l, totalCost, [i IN nodeIds | gds.util.asNode(i)] AS simpul ORDER BY totalCost LIMIT 1
CALL (simpul) {{ UNWIND range(0, size(simpul) - 2) AS i
               WITH i, simpul[i] AS a, simpul[i + 1] AS c ORDER BY i
               MATCH (a)-[r:JALUR_BERJENJANG]->(c)
               RETURN collect({{menit: r.menit, km: r.km, tingkat: r.tingkat}}) AS langkah }}
RETURN [n IN simpul | {TITIK_L}] AS titik, langkah,
       toInteger(totalCost) AS total""", {**p, "graf": nama})


@app.get("/api/cari")
def cari(asal: str, icd: str):
    p = dict(asal=asal, icd=icd)
    def tangga():
        if ada_gds():
            try:
                return berjenjang_gds(p), "Dijkstra (Neo4j GDS)"
            except Exception:
                pass
        return qc(BERJENJANG, p), "Shortest path berbobot (Cypher)"
    def kerja():
        h = paralel(
            tangga=tangga,
            asal=lambda: qc(f"MATCH (n:Faskes:FKTP {{kode: $asal}}) RETURN {TITIK} AS n", {"asal": asal}),
            diagnosis=lambda: qc("MATCH (d:Penyakit {icd10: $icd})-[b:BUTUH]->(l:Layanan) RETURN d.nama AS nama, d.kegawatan AS kegawatan, "
                                 "l.nama AS layanan, b.level_min AS level_min, b.batas_tempuh_menit AS batas", {"icd": icd}),
            kompetensi=lambda: qc(KOMPETENSI, p),
        )
        (b, metode) = h["tangga"]
        return {"asal": h["asal"][0]["n"] if h["asal"] else None, "diagnosis": h["diagnosis"][0] if h["diagnosis"] else None,
                "kompetensi": h["kompetensi"], "berjenjang": b[0] if b else None, "metode": metode}
    return aman(kerja)


@app.get("/api/jaringan")
def jaringan(skema: str = "berjenjang", layanan: str = ""):
    if skema not in ("berjenjang", "kompetensi"):
        raise HTTPException(400, "Skema tidak dikenal")
    p = {"s": skema, "l": layanan}
    return aman(lambda: paralel(
        node=lambda: qc(f"""MATCH (n:Faskes)-[:BERADA_DI]->(:Kecamatan)-[:BAGIAN_DARI]->(k:KabKota)
RETURN n.kode AS kode, n.nama AS nama, n.tipe AS tipe, n.kelas AS kelas, n.bor AS bor, n.lat AS lat, n.lon AS lon,
       k.nama AS kab, coalesce(n.masuk_{skema}, 0) AS masuk, coalesce(n.antara_{skema}, 0) AS antara"""),
        relasi=lambda: qc("""MATCH (a:Faskes)-[m:MERUJUK_KE {skema: $s}]->(b:RumahSakit)
WHERE $l = '' OR m.layanan = $l
RETURN a.kode AS dari, b.kode AS ke, sum(m.jumlah) AS jumlah, sum(m.gagal) AS gagal,
       collect(m.layanan + ': ' + toString(m.jumlah)) AS rincian""", p),
        teratas=lambda: qc(f"""MATCH (n:RumahSakit)
OPTIONAL MATCH (:Faskes)-[m:MERUJUK_KE {{skema: $s}}]->(n) WHERE $l = '' OR m.layanan = $l
WITH n, sum(coalesce(m.jumlah, 0)) AS masuk, sum(coalesce(m.gagal, 0)) AS gagal
RETURN n.kode AS kode, n.nama AS nama, n.kelas AS kelas, n.bor AS bor, masuk, gagal,
       coalesce(n.antara_{skema}, 0) AS antara ORDER BY masuk DESC LIMIT 8""", p),
    ))


@app.get("/api/pengganti")
def pengganti(rs: str, layanan: str, ambang_bor: float = 0.85):
    p = dict(rs=rs, layanan=layanan, ambang_bor=ambang_bor)
    def kerja():
        h = paralel(
            asal=lambda: qc(f"""MATCH (n:Faskes:RumahSakit {{kode: $rs}}) OPTIONAL MATCH (n)-[m:MENYEDIAKAN]->(:Layanan {{nama: $layanan}})
RETURN {titik(', level: m.level, antre: m.antre_menit')} AS n""", {"rs": rs, "layanan": layanan}),
            alt=lambda: qc(PETA["A1"]["cypher"], p),
        )
        alt = h["alt"]
        posisi = qc("MATCH (n:RumahSakit) WHERE n.nama IN $nama RETURN n.nama AS nama, n.lat AS lat, n.lon AS lon",
                    {"nama": sorted(a["rs_pengganti"] for a in alt)})
        return {"asal": h["asal"][0]["n"] if h["asal"] else None, "alternatif": alt, "titik": posisi}
    return aman(kerja)


@app.get("/api/kueri")
def daftar_kueri():
    return KUERI


@app.get("/api/kueri/{kode}/hasil")
def hasil_kueri(kode: str, param: str = "{}"):
    """Hasil kueri vital tanpa perubahan Cypher. Lewat GET supaya bisa disimpan cache dan CDN."""
    k = PETA.get(kode)
    if not k:
        raise HTTPException(404, "Kueri tidak dikenal")
    try:
        p = {**k["param"], **json.loads(param)}
    except ValueError:
        raise HTTPException(400, "Parameter harus JSON")
    if set(p) - set(k["param"]):
        raise HTTPException(400, f"Parameter tidak dikenal: {', '.join(sorted(set(p) - set(k['param'])))}")
    return aman(qc, k["cypher"], p)


@app.get("/api/cek")
def cek_graph():
    """Pemeriksaan integritas graph; semuanya kueri baca, jadi aman dijalankan di Aura."""
    def kerja():
        janji = [POOL.submit(qc, c["cypher"], c.get("param")) for c in CEK]
        return [{"nama": c["nama"], **j.result()[0]} for c, j in zip(CEK, janji)]
    return aman(kerja)


@lru_cache(maxsize=256)
def _jalankan(cypher, param_json):
    return db.q_pengguna(cypher, json.loads(param_json))

@app.post("/api/jalankan")
def jalankan(cypher: str = Body(...), param: dict = Body(default={})):
    return aman(_jalankan, cypher, json.dumps(param, sort_keys=True))


app.mount("/assets", StaticFiles(directory=STATIC / "assets", check_dir=False), name="assets")


@app.get("/{jalur:path}")
def halaman(jalur: str):
    f = STATIC / jalur
    if jalur and f.is_file():
        return FileResponse(f)
    return FileResponse(STATIC / "index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
