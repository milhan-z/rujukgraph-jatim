SUMBER DATA RUJUKGRAPH JATIM - KELOMPOK 9 RSBP
Diunduh 8 Desember 2026.

01_Wilayah
  wilayah.sql, wilayah_level_1_2.sql
  Kode, nama wilayah, dan jumlah penduduk sesuai Kepmendagri No. 300.2.2-2430 Tahun 2025.
  Sumber: https://github.com/cahyadsn/wilayah (lisensi MIT)

02_Koordinat_Batas_Wilayah
  wilayah_boundaries_kab_35.sql  : kab/kota se-Jawa Timur
  wilayah_boundaries_kec_35.sql  : kecamatan se-Jawa Timur
  wilayah_boundaries_kel_35.xx.sql : kelurahan/desa untuk 5 kab/kota proyek
     35.04 Kab. Tulungagung, 35.15 Kab. Sidoarjo, 35.25 Kab. Gresik,
     35.73 Kota Malang, 35.78 Kota Surabaya
  Titik koordinat dipakai sebagai lokasi faskes (titik wilayah, bukan titik gedung).
  Sumber: https://github.com/cahyadsn/wilayah_boundaries

03_Hasil_Ekstrak_CSV  (hasil olahan kelompok dari sumber di atas dan di bawah)
  wilayah_titik.csv : kode, nama, lat, lon, penduduk
  puskesmas.csv     : 48 puskesmas dari Kepmenkes 190/2019 (sumber=KMK190),
                      8 puskesmas Sidoarjo dari SIPPN/berita pemkab (sumber=SIPPN, kode buatan)
  rumah_sakit.csv   : 28 RS; kelas didukung berita (media) atau masih perlu dicek (perlu_cek);
                      strata KJSU-KIA 8 RS dari Kepmenkes 1277/2024
  penyakit.csv      : kode ICD-10; kolom layanan, level_min, kegawatan, bobot = asumsi kelompok

04 Dokumen regulasi (PDF-nya ada di 06_Riset_dan_Paper/02_Regulasi)
  Kepmenkes HK.01.07/MENKES/190/2019 (daftar puskesmas lokus PIS-PK 2019):
    https://jdih.kemkes.go.id/storage/documents/pdfs/2019kepmenkes190.pdf
  Kepmenkes HK.01.07/MENKES/1277/2024 (RS jejaring pengampuan KJSU-KIA):
    https://keslan.kemkes.go.id/unduhan/fileunduhan_1723085472_798614.pdf
  Permenkes 6 Tahun 2026 tentang Rumah Sakit:
    https://peraturan.bpk.go.id/Details/350851/permenkes-no-6-tahun-2026

DATA SINTETIS / ASUMSI (tidak ada file sumber)
  BOR, tempat tidur (minimum kelas), strata RS di luar 8 RS, jumlah dokter, klinik,
  waktu tempuh (Haversine x 1,3; 25/35/45 km/jam), antre 60/120/180 menit,
  peluang rujukan gagal, pasien, dan rujukan.

PEMERIKSAAN HASIL PRA-PROSES (PDF ke CSV)
  03_Graph/cek_data.py memeriksa CSV sebelum dimuat ke Neo4j (21 aturan):
  - entri ganda: strata 8 RS diketik ulang terpisah dan dibandingkan sel per sel dengan rumah_sakit.csv;
  - kode unik, kode lokasi ada di referensi Kemendagri dan di lima kab/kota lingkup;
  - strata 1-4, koordinat faskes di daratan Jawa Timur, Pulau Bawean tidak dimuat;
  - setiap ujung relasi di CSV menunjuk faskes yang ada, setiap MENYEDIAKAN punya sumber_data.
  Jalankan: python cek_data.py (keluar dengan kode 1 kalau ada aturan yang gagal).
  Setelah dimuat, halaman Model Data menjalankan 10 pemeriksaan graph langsung ke Neo4j.
