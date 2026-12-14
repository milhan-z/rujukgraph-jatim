# Daftar data RujukGraph Jatim

Semua CSV di folder ini dimuat ke Neo4j oleh `muat_neo4j.py`. Jenis asal data:

- **Nyata**: diambil dari dokumen atau dataset resmi/publik.
- **Turunan**: dihitung dari data nyata.
- **Asumsi**: nilai yang ditetapkan kelompok.
- **Sintetis**: dibangkitkan `buat_data.py` dengan seed tetap. Tidak ada data pribadi.

## data_sumber/ (salinan manual dari sumber, diperiksa `cek_data.py`)

| Berkas | Baris | Kolom | Isi dan asal |
|---|---|---|---|
| puskesmas.csv | 56 | kode, nama, kecamatan, kab, sumber | 48 puskesmas dari lampiran Kepmenkes 190/2019 (nyata, sumber=KMK190); 8 puskesmas Sidoarjo dari SIPPN atau berita pemkab (kode buatan) |
| rumah_sakit.csv | 28 | kode, nama, kelas, kepemilikan, kode_lokasi, status_kelas, kanker, jantung, stroke, uronefrologi, kia | Nama, kelas, lokasi 28 RS (nyata). Strata 5 layanan untuk 8 RS dari lampiran Kepmenkes 1277/2024 (nyata); RS lain asumsi. `status_kelas` = media atau perlu_cek |
| penyakit.csv | 25 | icd10, nama, layanan, level_min, kegawatan, bobot | Kode dan nama ICD-10 (nyata); layanan, strata minimal, kegawatan, bobot kasus (asumsi) |
| wilayah_titik.csv | 1.279 | kode, nama, lat, lon, penduduk | Kode, nama, penduduk wilayah (Kepmendagri 300.2.2-2430/2025 via cahyadsn/wilayah) dan titik koordinat (cahyadsn/wilayah_boundaries) |

## data/ (siap dimuat ke Neo4j, dibuat `buat_data.py`)

| Berkas | Baris | Jadi di graph | Kolom | Asal |
|---|---|---|---|---|
| provinsi.csv | 1 | node Provinsi | kode, nama | Nyata |
| kabkota.csv | 5 | node KabKota | kode, nama, penduduk | Nyata |
| kecamatan.csv | 61 | node Kecamatan, relasi BAGIAN_DARI | kode, nama, kab | Nyata |
| fktp.csv | 61 | node Faskes:FKTP (Puskesmas/Klinik), relasi BERADA_DI | kode, nama, tipe, kepemilikan, lat, lon, kec, kab, sumber_data | Puskesmas nyata, klinik sintetis, koordinat turunan |
| rumah_sakit.csv | 28 | node Faskes:RumahSakit | kode, nama, tipe, kelas, kepemilikan, tempat_tidur, bor, lat, lon, kec, kab, status_kelas, sumber_data | Nama/kelas nyata; BOR dan tempat tidur sintetis |
| layanan.csv | 8 | node Layanan | nama | Asumsi (5 layanan prioritas KJSU-KIA + 3 umum) |
| spesialisasi.csv | 9 | node Spesialisasi | kode, nama | Nyata (gelar dokter spesialis, mis. Sp.JP) |
| penyakit.csv | 25 | node Penyakit, relasi BUTUH {level_min, batas_tempuh_menit} | icd10, nama, kegawatan, layanan, level_min, batas_tempuh_menit | ICD-10 nyata, batas waktu asumsi (60/120/240 menit) |
| ditangani.csv | 12 | relasi Layanan-DITANGANI->Spesialisasi | layanan, spesialisasi | Asumsi |
| menyediakan.csv | 215 | relasi RS-MENYEDIAKAN {level, sumber_data, antre_menit, kuota_harian}->Layanan | rs, layanan, level, sumber_data, antre_menit, kuota_harian | Level 8 RS nyata (Kepmenkes 1277/2024), lainnya asumsi; antre dan kuota sintetis |
| mengampu.csv | 63 | relasi RS-MENGAMPU {layanan, level_pengampu, level_diampu}->RS | dari, ke, layanan, level_pengampu, level_diampu | Turunan dari strata (pola jejaring pengampuan) |
| punya_spesialis.csv | 243 | relasi RS-PUNYA_SPESIALIS {jumlah_dokter}->Spesialisasi | rs, spesialisasi, jumlah_dokter | Sintetis |
| waktu_tempuh.csv | 2.464 | relasi Faskes-WAKTU_TEMPUH {km, menit, menit_sibuk}->RS | dari, ke, km, menit, menit_sibuk | Turunan: jarak garis lurus x 1,3 dibagi 25/35/45 km/jam; jam sibuk x 1,2-1,6 menurut kab/kota tujuan (asumsi) |
| jalur_berjenjang.csv | 207 | relasi Faskes-JALUR_BERJENJANG {menit, tingkat, km}->Faskes | dari, ke, menit, tingkat, km | Turunan dari kelas RS (tangga tingkat 1 sampai 4) |
| pasien.csv | 200 | node Pasien | id, umur, jenis_kelamin, segmen_peserta, fktp | Sintetis |
| rujukan.csv | 637 | node Rujukan, relasi DARI, KE, ATAS, UNTUK, LANJUTAN_DARI {alasan, selang_hari} | id, kasus, skema, tanggal, status, dari, ke, pasien, icd10, lanjutan_dari, alasan, selang_hari, alasan_lanjutan | Sintetis (dua skema: berjenjang dan kompetensi untuk kasus yang sama) |

Relasi MERUJUK_KE {skema, layanan, jumlah, gagal} tidak punya CSV: dihitung dari node Rujukan oleh `relasi_turunan.cypher`.

## Hasil olahan

| Berkas | Isi |
|---|---|
| hasil_sensitivitas.csv | Hasil `uji_sensitivitas.py`: rata-rata waktu sampai RS yang mampu per skema untuk antre 60, 120, 180 menit |
| kueri_vital.cypher | Delapan kueri vital dengan parameter `:params`, siap ditempel di Neo4j Browser |
| rujukgraph_lengkap.cypher | Seluruh graph sebagai skrip Cypher (alternatif `muat_neo4j.py`) |

## Skrip

| Skrip | Fungsi |
|---|---|
| cek_data.py | 21 aturan pemeriksaan CSV hasil salinan PDF, termasuk entri ganda strata 8 RS |
| buat_data.py | Menghitung data turunan dan membangkitkan data sintetis dari `data_sumber/` ke `data/` |
| muat_neo4j.py | Membuat constraint dan indeks, lalu memuat node dan relasi |
| hitung_graf.py | Menghitung degree dan betweenness (GDS, atau NetworkX kalau GDS tidak ada) |
| uji_sensitivitas.py | Uji sensitivitas hasil terhadap asumsi waktu antre |
