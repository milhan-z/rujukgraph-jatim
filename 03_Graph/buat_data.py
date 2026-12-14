"""Membuat seluruh data graph RujukGraph Jatim (CSV) dan satu skrip Cypher lengkap.

Jalankan:  python buat_data.py            (seed bawaan 9)
           python buat_data.py --seed 21 --antre 180
Hasil: folder data/*.csv dan rujukgraph_lengkap.cypher
Data sumber (nyata) ada di data_sumber/. Yang dibangkitkan di sini: BOR, strata
RS di luar Kepmenkes 1277/2024, jumlah dokter, waktu tempuh, klinik, pasien, rujukan.
"""
import argparse, csv, json, math, random
from datetime import date, timedelta
from pathlib import Path
import networkx as nx

ap = argparse.ArgumentParser()
ap.add_argument("--seed", type=int, default=9)
ap.add_argument("--antre", type=int, default=120, help="menit antre per kunjungan RS")
ap.add_argument("--kasus", type=int, default=200)
ap.add_argument("--out", default="", help="folder hasil lain (dipakai uji_sensitivitas.py)")
ap.add_argument("--ambang-bor", type=float, default=0.90)
ARG = ap.parse_args()
rnd = random.Random(ARG.seed)
rnd2 = random.Random(ARG.seed + 1000)   # khusus properti relasi tambahan, supaya hasil simulasi tetap sama
DIR = Path(__file__).parent
SRC, OUT = DIR / "data_sumber", Path(ARG.out) if ARG.out else DIR / "data"
OUT.mkdir(exist_ok=True)
baca = lambda f: list(csv.DictReader(open(SRC / f, encoding="utf-8")))

# ---------- wilayah ----------
titik = {r["kode"]: r for r in baca("wilayah_titik.csv")}
norm = lambda s: "".join(c for c in s.lower() if c.isalnum())
KAB = {"35.78": "Kota Surabaya", "35.15": "Kab. Sidoarjo", "35.25": "Kab. Gresik",
       "35.73": "Kota Malang", "35.04": "Kab. Tulungagung"}

def kode_kec(kab, nama):
    return next(k for k, r in titik.items() if len(k) == 8 and k.startswith(kab) and norm(r["nama"]) == norm(nama))

def titik_faskes(kec, nama):
    """Titik desa/kelurahan yang namanya sama dengan faskes; kalau tidak ada, titik kecamatan."""
    for k, r in titik.items():
        if len(k) > 8 and k.startswith(kec) and norm(r["nama"]) == norm(nama):
            return r, "titik kelurahan/desa"
    return titik[kec], "titik kecamatan"

# ---------- faskes ----------
LAYANAN = ["Jantung", "Stroke", "Kanker", "Uronefrologi", "KIA", "Bedah Umum", "Penyakit Dalam", "Anak"]
KJSU = {"Kanker": "kanker", "Jantung": "jantung", "Stroke": "stroke", "Uronefrologi": "uronefrologi", "KIA": "kia"}
TT_MIN = {"A": 250, "B": 200, "C": 100, "D": 50}          # batas minimum kelas, Permenkes 3/2020
LV_KJSU = {"A": 3, "B": 2, "C": 1, "D": 1}                # asumsi untuk RS di luar Kepmenkes 1277/2024
LV_DASAR = {"A": 4, "B": 3, "C": 2, "D": 1}               # asumsi bedah umum, penyakit dalam, anak

rs, menyediakan = [], []
for r in baca("rumah_sakit.csv"):
    p = titik[r["kode_lokasi"]]
    besar = r["kelas"] in "AB" and r["kepemilikan"] != "Swasta"
    bor = min(0.97, max(0.40, rnd.gauss(0.83 if besar else 0.64, 0.09)))
    rs.append(dict(kode=r["kode"], nama=r["nama"], tipe="Rumah Sakit", kelas=r["kelas"], kepemilikan=r["kepemilikan"],
                   tempat_tidur=TT_MIN[r["kelas"]], bor=round(bor, 2), lat=float(p["lat"]), lon=float(p["lon"]),
                   kec=r["kode_lokasi"][:8], kab=r["kode_lokasi"][:5], status_kelas=r["status_kelas"],
                   sumber_data="nama dan lokasi nyata; BOR sintetis; tempat tidur = minimum kelas"))
    for l in LAYANAN:
        resmi = r[KJSU[l]] if l in KJSU else ""
        if resmi:
            lv, s = int(resmi), "target Kepmenkes 1277/2024"
        elif l in KJSU:
            if r["kelas"] == "D" and l in ("Kanker", "Uronefrologi", "Jantung"):
                continue
            lv, s = LV_KJSU[r["kelas"]], "asumsi dari kelas"
        else:
            lv, s = LV_DASAR[r["kelas"]], "asumsi dari kelas"
        menyediakan.append(dict(rs=r["kode"], layanan=l, level=lv, sumber_data=s))

# properti tambahan pada MENYEDIAKAN (asumsi): antre per layanan naik bersama BOR, kuota rujukan per hari naik bersama level
for m in menyediakan:
    x = next(r for r in rs if r["kode"] == m["rs"])
    m["antre_menit"] = int(round(ARG.antre * (0.6 + x["bor"]) + rnd2.randint(-10, 10)))
    m["kuota_harian"] = max(2, round(x["tempat_tidur"] * 0.02 * (1 + m["level"]) / 2))

fktp = []
for r in baca("puskesmas.csv"):
    kec = kode_kec(r["kab"], r["kecamatan"])
    p, ket = titik_faskes(kec, r["nama"])
    fktp.append(dict(kode=r["kode"], nama="Puskesmas " + r["nama"], tipe="Puskesmas", kepemilikan="Pemda",
                     lat=float(p["lat"]), lon=float(p["lon"]), kec=kec, kab=r["kab"],
                     sumber_data=f"nyata ({r['sumber']}); {ket}"))
for i, (kab, kec) in enumerate([("35.78", "Gubeng"), ("35.15", "Waru"), ("35.25", "Kebomas"), ("35.73", "Lowokwaru"), ("35.04", "Boyolangu")], 1):
    k = kode_kec(kab, kec); p = titik[k]
    fktp.append(dict(kode=f"KL{i:02}", nama=f"Klinik Pratama {kec}", tipe="Klinik", kepemilikan="Swasta",
                     lat=float(p["lat"]), lon=float(p["lon"]), kec=k, kab=kab, sumber_data="sintetis"))
F = {f["kode"]: f for f in fktp + rs}

# ---------- waktu tempuh ----------
def jarak(a, b):
    R, r = 6371, math.radians
    h = math.sin(r(b["lat"] - a["lat"]) / 2) ** 2 + math.cos(r(a["lat"])) * math.cos(r(b["lat"])) * math.sin(r(b["lon"] - a["lon"]) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h)) * 1.3           # 1,3 = faktor jalan (asumsi)

def tempuh(a, b):
    km = max(jarak(a, b), 0.5)
    kecepatan = 25 if km < 15 else 35 if km < 40 else 45    # km/jam (asumsi)
    return round(km, 1), max(3, round(km / kecepatan * 60))

SIBUK = {"35.78": 1.6, "35.15": 1.5, "35.25": 1.4, "35.73": 1.4, "35.04": 1.2}   # faktor jam sibuk menurut kab/kota tujuan (asumsi)
waktu = []
for a in F.values():
    for b in rs:
        if a["kode"] != b["kode"]:
            km, m = tempuh(a, b)
            waktu.append(dict(dari=a["kode"], ke=b["kode"], km=km, menit=m, menit_sibuk=round(m * SIBUK[b["kab"]])))
W = {(w["dari"], w["ke"]): w["menit"] for w in waktu}

# ---------- tangga berjenjang: FKTP -> D/C -> B -> A -> A ----------
def dekat(a, calon, n):
    return sorted((c for c in calon if c["kode"] != a["kode"]), key=lambda c: W[a["kode"], c["kode"]])[:n]

kelas = lambda ks: [r for r in rs if r["kelas"] in ks]
tangga = []
def tambah(a, calon, n, tingkat):
    for c in dekat(a, calon, n):
        tangga.append(dict(dari=a["kode"], ke=c["kode"], menit=W[a["kode"], c["kode"]], tingkat=tingkat,
                           km=next(w["km"] for w in waktu if w["dari"] == a["kode"] and w["ke"] == c["kode"])))
for f in fktp:
    tambah(f, [r for r in kelas("CD") if r["kab"] == f["kab"]], 3, 1)
for r in kelas("CD"):
    lokal = [x for x in kelas("B") if x["kab"] == r["kab"]] or [x for x in kelas("A") if x["kab"] == r["kab"]]
    tambah(r, lokal or kelas("B"), 2, 2)
for r in kelas("B"):
    tambah(r, kelas("A"), 2, 3)
PUSAT = [r for r in rs if r["kode"] in ("RS01", "RS20")]   # rujukan akhir dalam lingkup ini
for r in kelas("A"):
    if r not in PUSAT:
        tambah(r, PUSAT, 2, 4)
tambah(F["RS20"], [F["RS01"]], 1, 4)

# ---------- penyakit, spesialisasi, pengampuan ----------
penyakit = baca("penyakit.csv")
SPES = {"Jantung": ["Sp.JP"], "Stroke": ["Sp.N", "Sp.BS"], "Kanker": ["Sp.Onk", "Sp.B"], "Uronefrologi": ["Sp.U", "Sp.PD"],
        "KIA": ["Sp.OG", "Sp.A"], "Bedah Umum": ["Sp.B"], "Penyakit Dalam": ["Sp.PD"], "Anak": ["Sp.A"]}
NAMA_SPES = {"Sp.JP": "Jantung dan Pembuluh Darah", "Sp.N": "Neurologi", "Sp.BS": "Bedah Saraf", "Sp.Onk": "Onkologi",
             "Sp.B": "Bedah Umum", "Sp.U": "Urologi", "Sp.PD": "Penyakit Dalam", "Sp.OG": "Obstetri dan Ginekologi", "Sp.A": "Anak"}
LV = {(m["rs"], m["layanan"]): m["level"] for m in menyediakan}
punya = []
for r in rs:
    for s in NAMA_SPES:
        top = max([LV.get((r["kode"], l), 0) for l, ss in SPES.items() if s in ss])
        if top:
            punya.append(dict(rs=r["kode"], spesialisasi=s, jumlah_dokter=top * 2 + rnd.randint(-1, 2)))
ampu = []                                                  # asumsi: RS pengampu terdekat dengan strata lebih tinggi
for r in rs:
    for l in KJSU:
        lv = LV.get((r["kode"], l), 0)
        if r["kelas"] in "AB" or lv == 2:
            atas = [x for x in rs if LV.get((x["kode"], l), 0) > lv and LV[x["kode"], l] >= 3]
            if atas and lv:
                d = dekat(r, atas, 1)[0]
                ampu.append(dict(dari=d["kode"], ke=r["kode"], layanan=l, level_pengampu=LV[d["kode"], l], level_diampu=lv))

# ---------- simulasi kasus pada dua skema ----------
G = nx.DiGraph()
for t in tangga:
    G.add_edge(t["dari"], t["ke"], biaya=t["menit"] + ARG.antre)
P = {p["icd10"]: p for p in penyakit}
mampu = lambda icd: [r["kode"] for r in rs if LV.get((r["kode"], P[icd]["layanan"]), 0) >= int(P[icd]["level_min"])]

def jalur_berjenjang(asal, icd):
    d, path = nx.single_source_dijkstra(G, asal, weight="biaya")
    tujuan = [k for k in mampu(icd) if k in d]
    return path[min(tujuan, key=lambda k: (d[k], k))] if tujuan else None

def urut_kompetensi(asal, icd, kecuali=()):
    c = sorted((k for k in mampu(icd) if k != asal and k not in kecuali), key=lambda k: (W[asal, k], k))
    return [k for k in c if F[k]["bor"] < ARG.ambang_bor] or c

p_gagal = lambda k: 0.03 if F[k]["bor"] < 0.70 else 0.08 if F[k]["bor"] < 0.85 else 0.30   # asumsi
pasien, rujukan = [], []
def catat(kasus, skema, tgl, dari, ke, status, pas, icd, induk):
    rid = f"RJ{len(rujukan)+1:04}"
    rujukan.append(dict(id=rid, kasus=kasus, skema=skema, tanggal=tgl.isoformat(), status=status,
                        dari=dari, ke=ke, pasien=pas, icd10=icd, lanjutan_dari=induk or ""))
    return rid

pend = {k: int(titik[k]["penduduk"]) for k in KAB}
bobot_f = [pend[f["kab"]] ** 0.5 for f in fktp]            # akar penduduk supaya daerah kecil tetap terwakili
for i in range(1, ARG.kasus + 1):
    f = rnd.choices(fktp, bobot_f)[0]
    icd = rnd.choices(list(P), [int(p["bobot"]) for p in penyakit])[0]
    l = P[icd]["layanan"]
    umur = rnd.randint(0, 14) if l == "Anak" else 0 if icd == "P07.3" else rnd.randint(19, 42) if l == "KIA" else rnd.randint(25, 80)
    jk = "P" if l == "KIA" and icd != "P07.3" or icd in ("C50.9", "C53.9") else "L" if icd == "N40" else rnd.choice("LP")
    pid = f"PS{i:03}"
    pasien.append(dict(id=pid, umur=umur, jenis_kelamin=jk,
                       segmen_peserta=rnd.choices(["PBI", "PPU", "PBPU"], [5, 3, 2])[0], fktp=f["kode"]))
    mulai = date(2026, 7, 1) + timedelta(days=rnd.randint(0, 120))
    # berjenjang
    path, tgl, induk = jalur_berjenjang(f["kode"], icd), mulai, None
    if path:
        for a, b in zip(path, path[1:]):
            if rnd.random() < p_gagal(b):
                induk = catat(f"K{i:03}", "berjenjang", tgl, a, b, rnd.choice(["ditolak", "dialihkan"]), pid, icd, induk)
                tgl += timedelta(days=rnd.randint(1, 3))
            induk = catat(f"K{i:03}", "berjenjang", tgl, a, b, "diterima", pid, icd, induk)
            tgl += timedelta(days=rnd.randint(1, 9))
    # kompetensi
    tgl, induk, gagal = mulai, None, []
    while True:
        c = urut_kompetensi(f["kode"], icd, gagal)
        b = c[0]
        if rnd.random() < p_gagal(b) and len(c) > 1 and len(gagal) < 2:
            induk = catat(f"K{i:03}", "kompetensi", tgl, f["kode"], b, "dialihkan", pid, icd, induk)
            gagal.append(b); continue
        catat(f"K{i:03}", "kompetensi", tgl, f["kode"], b, "diterima", pid, icd, induk); break

# ---------- alasan gagal dan sifat rantai rujukan (properti relasi LANJUTAN_DARI) ----------
R_ID = {r["id"]: r for r in rujukan}
for r in rujukan:
    r["alasan"] = ""
    if r["status"] != "diterima":
        r["alasan"] = "kapasitas penuh" if F[r["ke"]]["bor"] >= 0.85 else rnd2.choice(["dokter tidak tersedia", "alat tidak tersedia"])
for r in rujukan:
    r["selang_hari"], r["alasan_lanjutan"] = "", ""
    if r["lanjutan_dari"]:
        sblm = R_ID[r["lanjutan_dari"]]
        r["selang_hari"] = (date.fromisoformat(r["tanggal"]) - date.fromisoformat(sblm["tanggal"])).days
        if sblm["status"] != "diterima":
            r["alasan_lanjutan"] = sblm["alasan"]
        else:
            lv = LV.get((sblm["ke"], P[sblm["icd10"]]["layanan"]), 0)
            r["alasan_lanjutan"] = "strata tidak sesuai" if lv < int(P[sblm["icd10"]]["level_min"]) else "rujuk lanjut"

# batas waktu tempuh per diagnosis (asumsi kelompok, menurut tingkat kegawatan)
BATAS_TEMPUH = {"tinggi": 60, "sedang": 120, "rendah": 240}

# ---------- tulis CSV ----------
kec = sorted({f["kec"] for f in F.values()})
T = {
 "provinsi": [dict(kode="35", nama="Jawa Timur")],
 "kabkota": [dict(kode=k, nama=n, penduduk=pend[k]) for k, n in KAB.items()],
 "kecamatan": [dict(kode=k, nama=titik[k]["nama"], kab=k[:5]) for k in kec],
 "fktp": fktp, "rumah_sakit": rs, "layanan": [dict(nama=l) for l in LAYANAN],
 "spesialisasi": [dict(kode=k, nama=n) for k, n in NAMA_SPES.items()],
 "penyakit": [dict(icd10=p["icd10"], nama=p["nama"], kegawatan=p["kegawatan"], layanan=p["layanan"], level_min=int(p["level_min"]),
                   batas_tempuh_menit=BATAS_TEMPUH[p["kegawatan"]]) for p in penyakit],
 "pasien": pasien, "rujukan": rujukan, "menyediakan": menyediakan, "punya_spesialis": punya,
 "ditangani": [dict(layanan=l, spesialisasi=s) for l, ss in SPES.items() for s in ss],
 "waktu_tempuh": waktu, "jalur_berjenjang": tangga, "mengampu": ampu,
}
for n, rows in T.items():
    with open(OUT / f"{n}.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, rows[0].keys()); w.writeheader(); w.writerows(rows)

# ---------- satu skrip Cypher lengkap ----------
if ARG.out:
    raise SystemExit
from muat_neo4j import LANGKAH, BATAS
def lit(v):
    return json.dumps(v, ensure_ascii=False) if isinstance(v, str) else str(v)
with open(DIR / "rujukgraph_lengkap.cypher", "w", encoding="utf-8") as fh:
    fh.write("// RujukGraph Jatim: skrip graph lengkap. Jalankan di database kosong (Neo4j 5 atau lebih baru).\n")
    for b in BATAS: fh.write(b + ";\n")
    for nama, cy in LANGKAH:
        rows = T[nama]
        for i in range(0, len(rows), 400):
            isi = ",\n".join("{" + ",".join(f"{k}:{lit(v)}" for k, v in r.items()) + "}" for r in rows[i:i+400])
            fh.write(f"UNWIND [\n{isi}\n] AS r\n{cy};\n")
    fh.write((DIR / "relasi_turunan.cypher").read_text(encoding="utf-8"))
print({n: len(r) for n, r in T.items()})
