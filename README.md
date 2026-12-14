# RujukGraph Jatim

Final Project Rekayasa Sistem Berbasis Pengetahuan (RSBP) 2026, Kelompok 9, Teknik Informatika ITS.

Simulasi rujukan JKN **berjenjang vs berbasis kompetensi** di lima kab/kota Jawa Timur memakai graph database Neo4j. Web live: https://rujukgraph-jatim.vercel.app (deploy otomatis dari branch `main`, folder `deploy_vercel/`)

| Anggota | NRP | Kueri vital |
|---|---|---|
| Muhammad Hilman Azhar | 5025241264 | H1, H2 |
| A. Wildan Kevin Assyauqi | 5025241265 | W1, W2 |
| Denzel Daniels | 5025241228 | D1, D2 |
| Addien Zafriyan Al Akhsan | 5025241058 | A1, A2 |

## Isi repo

| Folder | Isi |
|---|---|
| `03_Graph/` | Data CSV (`data/`, `data_sumber/`), skrip `cek_data.py`, `buat_data.py`, `muat_neo4j.py`, `hitung_graf.py`, `uji_sensitivitas.py`, Cypher lengkap, kueri vital, dump Neo4j. Penjelasan tiap CSV: `03_Graph/DAFTAR_DATA.md` |
| `04_Aplikasi/` | Backend FastAPI (`app.py`, `db.py`, `kueri.py`), frontend React + Vite (`frontend/`), hasil build (`static/`) |
| `deploy_vercel/` | Versi yang di-deploy ke Vercel (fungsi Python di `api/`, frontend di `src/`) |
| `07_Data_Sumber/` | Data mentah dari sumber resmi/publik (wilayah, koordinat) dan hasil ekstraksi CSV dari lampiran PDF |
| `06_Riset_dan_Paper/` | Daftar pustaka dan bahan riset |
| `README.txt` | Panduan lengkap cara menjalankan |

Kedelapan kueri vital ada di `04_Aplikasi/kueri.py` (sumber tunggal untuk aplikasi dan laporan) dan `03_Graph/kueri_vital.cypher`.

## Menjalankan secara lokal (ringkas)

1. Buat database di Neo4j Desktop (versi 5), pasang plugin Graph Data Science, lalu Start.
2. Salin `04_Aplikasi/.env.example` menjadi `.env` dan isi password Neo4j kamu sendiri.
3. Di `04_Aplikasi/`: `python -m venv .venv`, aktifkan, lalu `pip install -r requirements.txt`.
4. Di `03_Graph/`: `python muat_neo4j.py`, lalu `python hitung_graf.py`.
5. Di `04_Aplikasi/`: `python app.py`, lalu buka http://127.0.0.1:8000

Alternatif tanpa skrip: restore `03_Graph/rujukgraph.dump` di Neo4j Desktop. Detail lain ada di `README.txt`.

## Catatan data

Puskesmas, nama dan kelas RS, wilayah, dan target strata 8 RS berasal dari dokumen resmi (Kepmenkes 190/2019, Kepmenkes 1277/2024, Kepmendagri). BOR, jumlah dokter, pasien, dan rujukan adalah data sintetis untuk simulasi akademik. Bukan layanan resmi BPJS Kesehatan dan bukan alat keputusan klinis.
