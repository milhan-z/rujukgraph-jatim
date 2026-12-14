"""Pemeriksaan hasil pra-proses PDF ke CSV sebelum data dimuat ke Neo4j.

Tabel strata dan daftar puskesmas disalin manual dari lampiran PDF Kepmenkes. Skrip ini menangkap
salah ketik dan salah kode dengan dua cara:
  1. Entri ganda: target strata delapan RS diketik ulang di bawah (REFERENSI_1277) langsung dari lampiran,
     terpisah dari CSV, lalu dibandingkan sel per sel dengan data_sumber/rumah_sakit.csv.
     Sebaiknya REFERENSI_1277 diperiksa anggota yang tidak menyalin CSV.
  2. Aturan isi: kode unik, kode wilayah ada di referensi Kemendagri, level 0 sampai 4,
     koordinat di dalam Jawa Timur, setiap relasi menunjuk node yang ada.

Jalankan: python cek_data.py        (keluar dengan kode 1 kalau ada yang gagal)
"""
import csv, sys
from pathlib import Path

DIR = Path(__file__).parent
SUMBER, DATA = DIR / "data_sumber", DIR / "data"
baca = lambda p: list(csv.DictReader(open(p, encoding="utf-8")))

# Entri kedua: lampiran Kepmenkes HK.01.07/MENKES/1277/2024, diketik ulang terpisah dari rumah_sakit.csv.
# Urutan: kanker, jantung, stroke, uronefrologi, KIA. 1 Dasar, 2 Madya, 3 Utama, 4 Paripurna.
REFERENSI_1277 = {
    "RSUD Dr. Soetomo":            (4, 4, 4, 4, 4),
    "RS Kemenkes Surabaya":        (3, 3, 3, 3, 3),
    "RSUD Dr. Saiful Anwar":       (3, 3, 3, 4, 4),
    "RSUD R.T. Notopuro Sidoarjo": (2, 2, 2, 2, 3),
    "RSUD dr. Iskak Tulungagung":  (2, 2, 2, 2, 2),
    "RSUD Ibnu Sina Gresik":       (2, 2, 2, 2, 2),
    "RSUD Bhakti Dharma Husada":   (2, 2, 2, 2, 2),
    "RSUD Kota Malang":            (2, 2, 2, 2, 2),
}
LAYANAN_KJSU = ["kanker", "jantung", "stroke", "uronefrologi", "kia"]
KAB_LINGKUP = {"35.78", "35.15", "35.25", "35.73", "35.04"}
JATIM = (-8.9, -6.7, 110.8, 114.7)  # lat min, lat maks, lon min, lon maks (daratan Jawa Timur)

hasil = []
def cek(nama, salah):
    salah = list(salah)
    hasil.append((nama, salah))
    print(("LULUS  " if not salah else "GAGAL  ") + nama + ("" if not salah else f"  ({len(salah)})"))
    for s in salah[:5]:
        print("        -", s)

wilayah = {w["kode"]: w for w in baca(SUMBER / "wilayah_titik.csv")}
rs = baca(SUMBER / "rumah_sakit.csv")
pkm = baca(SUMBER / "puskesmas.csv")
penyakit = baca(SUMBER / "penyakit.csv")

# 1. Entri ganda strata delapan RS
csv_rs = {r["nama"]: r for r in rs}
cek("Strata 8 RS sama dengan entri kedua Kepmenkes 1277/2024",
    [f"{n} {l}: CSV {csv_rs[n][l] or 'kosong'}, referensi {v}"
     for n, ref in REFERENSI_1277.items() if n in csv_rs
     for l, v in zip(LAYANAN_KJSU, ref) if str(v) != csv_rs[n][l]])
cek("Kedelapan RS referensi ada di CSV", (n for n in REFERENSI_1277 if n not in csv_rs))
cek("Hanya 8 RS referensi yang punya strata KJSU-KIA terisi",
    (r["nama"] for r in rs if any(r[l] for l in LAYANAN_KJSU) and r["nama"] not in REFERENSI_1277))

# 2. Aturan isi data sumber
cek("Kode RS unik", (k for k in {r["kode"] for r in rs} if sum(x["kode"] == k for x in rs) > 1))
cek("Kode puskesmas unik", (k for k in {p["kode"] for p in pkm} if sum(x["kode"] == k for x in pkm) > 1))
cek("Kelas RS hanya A, B, C, D", (f'{r["nama"]}: {r["kelas"]}' for r in rs if r["kelas"] not in "ABCD" or not r["kelas"]))
cek("Strata RS di antara 1 dan 4", (f'{r["nama"]} {l}={r[l]}' for r in rs for l in LAYANAN_KJSU if r[l] and r[l] not in "1234"))
cek("Lokasi RS ada di referensi wilayah Kemendagri", (f'{r["nama"]}: {r["kode_lokasi"]}' for r in rs if r["kode_lokasi"] not in wilayah))
cek("Lokasi RS di lima kab/kota lingkup", (r["nama"] for r in rs if r["kode_lokasi"][:5] not in KAB_LINGKUP))
cek("Kab/kota puskesmas di lingkup", (f'{p["nama"]}: {p["kab"]}' for p in pkm if p["kab"] not in KAB_LINGKUP))
cek("Sumber puskesmas tercatat (KMK190, SIPPN, atau berita pemkab)", (p["nama"] for p in pkm if p["sumber"] not in ("KMK190", "SIPPN", "MEDIA")))
titik = baca(DATA / "fktp.csv") + baca(DATA / "rumah_sakit.csv")
cek("Koordinat faskes di daratan Jawa Timur",
    (f'{t["kode"]} {t["nama"]}' for t in titik
     if not (JATIM[0] <= float(t["lat"]) <= JATIM[1] and JATIM[2] <= float(t["lon"]) <= JATIM[3])))
cek("Pulau Bawean (Kec. Sangkapura dan Tambak) tidak dimuat",
    (k["nama"] for k in baca(DATA / "kecamatan.csv") if k["kode"] in ("35.25.17", "35.25.18")))
cek("Kode ICD-10 penyakit unik", (k for k in {d["icd10"] for d in penyakit} if sum(x["icd10"] == k for x in penyakit) > 1))
cek("Strata minimal diagnosis di antara 1 dan 3", (f'{d["icd10"]}={d["level_min"]}' for d in penyakit if d["level_min"] not in "123"))

# 3. Integritas data jadi (CSV yang dimuat muat_neo4j.py)
faskes = {r["kode"] for r in baca(DATA / "rumah_sakit.csv")} | {r["kode"] for r in baca(DATA / "fktp.csv")}
layanan = {r["nama"] for r in baca(DATA / "layanan.csv")}
for berkas, kolom in [("waktu_tempuh.csv", ("dari", "ke")), ("jalur_berjenjang.csv", ("dari", "ke")),
                      ("menyediakan.csv", ("rs",)), ("mengampu.csv", ("dari", "ke"))]:
    isi = baca(DATA / berkas)
    cek(f"{berkas}: semua ujung relasi menunjuk faskes yang ada",
        (f'{r[k]}' for r in isi for k in kolom if k in r and r[k] not in faskes))
cek("menyediakan.csv: layanan dikenal dan level 1-4",
    (f'{r["rs"]} {r["layanan"]} {r["level"]}' for r in baca(DATA / "menyediakan.csv")
     if r["layanan"] not in layanan or r["level"] not in "1234"))
cek("menyediakan.csv: setiap baris mencatat sumber_data",
    (f'{r["rs"]} {r["layanan"]}' for r in baca(DATA / "menyediakan.csv") if not r["sumber_data"].strip()))

gagal = sum(1 for _, s in hasil if s)
print(f"\n{len(hasil) - gagal} dari {len(hasil)} pemeriksaan lulus.")
sys.exit(1 if gagal else 0)
