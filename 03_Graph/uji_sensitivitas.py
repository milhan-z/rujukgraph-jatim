"""Mengulang simulasi dengan beberapa seed dan tiga asumsi antre, lalu merangkum rentang hasilnya.

Jalankan:  python uji_sensitivitas.py     ->  hasil_sensitivitas.csv
"""
import csv, statistics as st, subprocess, sys, tempfile
from pathlib import Path

DIR = Path(__file__).parent
baca = lambda p: list(csv.DictReader(open(p, encoding="utf-8")))
baris = []
for antre in (60, 120, 180):
    per_seed = []
    for seed in range(1, 11):
        with tempfile.TemporaryDirectory() as t:
            subprocess.run([sys.executable, DIR / "buat_data.py", "--seed", str(seed), "--antre", str(antre), "--out", t], check=True, stdout=subprocess.DEVNULL)
            t = Path(t)
            W = {(w["dari"], w["ke"]): int(w["menit"]) for w in baca(t / "waktu_tempuh.csv")}
            R = baca(t / "rujukan.csv")
            atas = {r["kode"] for r in baca(t / "rumah_sakit.csv") if r["kode"] in ("RS01", "RS02", "RS20")}
            m = {}
            for s in ("berjenjang", "kompetensi"):
                ok = [r for r in R if r["skema"] == s and r["status"] == "diterima"]
                kasus = len({r["kasus"] for r in ok})
                m[s] = (sum(W[r["dari"], r["ke"]] + antre for r in ok) / kasus, len(ok) / kasus, sum(r["ke"] in atas for r in ok) / kasus * 100)
            per_seed.append(m)
    for s in ("berjenjang", "kompetensi"):
        kol = list(zip(*(x[s] for x in per_seed)))
        baris.append(dict(antre_menit=antre, skema=s, rata_menit=round(st.mean(kol[0])), min_menit=round(min(kol[0])), maks_menit=round(max(kol[0])),
                          rata_kunjungan_rs=round(st.mean(kol[1]), 2), persen_kasus_ke_rs_utama_paripurna=round(st.mean(kol[2]), 1)))
with open(DIR / "hasil_sensitivitas.csv", "w", newline="", encoding="utf-8") as fh:
    w = csv.DictWriter(fh, baris[0].keys()); w.writeheader(); w.writerows(baris)
for b in baris: print(b)
