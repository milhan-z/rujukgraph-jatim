RUJUKGRAPH JATIM - KELOMPOK 9 RSBP 2026
Simulasi Rujukan JKN Berjenjang vs Berbasis Kompetensi dengan Graph Database

M. Hilman Azhar (5025241264), A. Wildan Kevin Assyauqi (5025241265),
Denzel Daniels (5025241228), Addien Zafriyan Al Akhsan (5025241058)

ISI FOLDER
01_PPT_Progres       PPT progres awal
02_Dokumen_Inti      dokumen inti kelompok, ketentuan FP dari dosen, dan konsep awal
03_Graph             data CSV, skrip pembuat graph, Cypher lengkap, kueri vital (daftar tiap CSV: DAFTAR_DATA.md)
04_Aplikasi          aplikasi web: backend FastAPI (app.py) dan frontend React (frontend/, hasil build di static/)
05_Laporan           laporan FP (Word dan PDF) beserta gambar
06_Riset_dan_Paper   paper rujukan (PDF), regulasi (PDF), daftar pustaka, keterkaitan paper
07_Data_Sumber       data mentah dari sumber resmi/publik dan hasil ekstraksinya
08_Deploy            salinan versi Vercel (vercel/), dump database Neo4j, arsip zip lama
Web live: https://rujukgraph-jatim.vercel.app

YANG PERLU DIPASANG
1. Python 3.10 atau lebih baru (centang "Add python.exe to PATH" saat memasang)
2. Neo4j Desktop (versi 5 atau lebih baru). Pakai versi database yang sama di empat laptop.
3. Node.js TIDAK wajib. Hanya dibutuhkan kalau ingin mengubah tampilan (lihat bagian MENGUBAH TAMPILAN).

CARA MENJALANKAN (pertama kali)
1. Buka Neo4j Desktop, buat instance baru khusus proyek ini (misalnya "RujukGraph"), isi password, lalu Start.
   Database harus kosong atau khusus proyek ini, karena langkah 5 mengosongkan isinya.
   Drive C butuh ruang kosong beberapa GB; kalau penuh, Neo4j gagal membuat instance ("no space left on device").
2. Disarankan: pasang plugin Graph Data Science (GDS) di instance itu, lalu restart.
   Tanpa GDS aplikasi tetap jalan: Dijkstra memakai Cypher dan centrality memakai NetworkX.
3. Di folder 04_Aplikasi, salin .env.example menjadi .env lalu isi NEO4J_PASSWORD sesuai password instance.
4. Buka terminal di folder 04_Aplikasi, jalankan:
      python -m venv .venv
      .venv\Scripts\activate
      pip install -r requirements.txt
5. Muat graph (masih di terminal yang sama):
      cd ..\03_Graph
      python cek_data.py        (memeriksa CSV hasil salinan PDF; harus "21 dari 21 lulus")
      python muat_neo4j.py
      python hitung_graf.py
6. Jalankan aplikasi:
      cd ..\04_Aplikasi
      python app.py
   Buka http://127.0.0.1:8000
   Setelah langkah 1 sampai 5 pernah dilakukan, cukup klik dua kali jalankan.bat (Neo4j harus sudah Start).

HALAMAN APLIKASI (disusun per peran pengguna)
Beranda          ringkasan hasil simulasi dan pintu masuk per peran
Puskesmas        petugas puskesmas merujuk pasien: RS tujuan vs tangga berjenjang, RS stabilisasi (kueri H1, D1)
Rumah Sakit      petugas rujukan RS: RS pengganti saat penuh, lonjakan rujukan ke RS padat (A1, W1)
Dinkes & BPJS    evaluasi jaringan: transit sia-sia, RS persinggahan, rujukan keluar daerah, rantai terpanjang (H2, W2, D2, A2)
Peta Jaringan    relasi MERUJUK_KE per skema dan layanan, degree dan betweenness
Sistem           label, relasi dan propertinya, kenapa property graph, 10 pemeriksaan graph, asal data
Kueri per anggota (/kebijakan)  kedelapan kueri vital dalam satu halaman, Cypher bisa diubah lalu dijalankan
Setiap fitur punya panel "Lihat cara graph menjawab" berisi Cypher kueri vital yang menjalankannya.

PERFORMA
- Kueri yang saling bebas dijalankan bersamaan (thread pool), hasilnya disimpan di cache memori server.
- Respons GET API diberi Cache-Control (CDN Vercel menyimpan 1 hari), jadi kunjungan berikutnya tidak memanggil Neo4j.
- Faskes dicari lewat label :Faskes agar memakai indeks unik Faskes(kode); muat_neo4j.py juga membuat 3 indeks tambahan.
- Halaman berat (peta Leaflet, graph vis-network) dimuat hanya saat dibuka; JS awal turun dari 1.059 KB ke 194 KB.

CARA LAIN MEMUAT GRAPH
Jalankan 03_Graph/rujukgraph_lengkap.cypher di database kosong dengan cypher-shell:
   cypher-shell -u neo4j -p PASSWORD -f rujukgraph_lengkap.cypher
Setelah itu tetap jalankan python hitung_graf.py untuk menghitung centrality.

KUERI VITAL DI NEO4J BROWSER
03_Graph/kueri_vital.cypher berisi kedelapan kueri. Salin baris :params, jalankan, lalu salin kuerinya.
Sumber kueri yang dipakai aplikasi ada di 04_Aplikasi/kueri.py (isi keduanya sama).

MENGUBAH DATA
   python buat_data.py --seed 9 --antre 120 --kasus 200   membuat ulang data/*.csv dan rujukgraph_lengkap.cypher
   python uji_sensitivitas.py                             menguji 10 seed x 3 asumsi antre -> hasil_sensitivitas.csv
Setelah data dibuat ulang, jalankan lagi muat_neo4j.py dan hitung_graf.py.

MENGUBAH TAMPILAN (opsional, butuh Node.js 18+)
   cd 04_Aplikasi\frontend
   npm install
   npm run dev        tampilan pengembangan di http://localhost:5173 (app.py tetap harus jalan)
   npm run build      hasil build ditulis ke 04_Aplikasi\static

KALAU ADA MASALAH
- "Unauthorized": password di .env tidak sama dengan password instance.
- "Couldn't connect" atau halaman berisi "Data belum bisa diambil": instance belum Start, atau port bukan 7687.
- Latar peta kosong: laptop tidak terhubung internet. Titik dan garis tetap tampil.
- Metode di halaman Puskesmas tertulis "Cypher", bukan "Dijkstra (Neo4j GDS)": plugin GDS belum terpasang.

CATATAN DATA
Nyata: kode, nama, dan penduduk wilayah; nama RS dan puskesmas; target strata KJSU-KIA delapan RS (Kepmenkes 1277/2024).
Turunan: koordinat (titik wilayah), waktu tempuh (Haversine), relasi MERUJUK_KE.
Asumsi: antre per layanan, faktor jam sibuk, batas waktu tempuh per kegawatan, kuota harian, strata RS lainnya.
Sintetis: BOR, jumlah dokter, pasien, rujukan, alasan rujukan gagal.
Simulasi akademik, bukan alat rujukan klinis dan bukan layanan resmi BPJS Kesehatan.
