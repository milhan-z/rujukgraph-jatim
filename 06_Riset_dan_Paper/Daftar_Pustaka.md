# Bahan riset RujukGraph Jatim

Nomor [n] sesuai daftar pustaka laporan. Kolom "Berkas" menunjuk PDF di folder ini. Tiga paper belum ada PDF-nya; tautannya tertulis di tabel.

## Paper (01_Paper)

Lima paper pertama dibahas di `Keterkaitan_Paper_Kelompok9.docx` (empat pertama masuk slide Kajian tren). Dua terakhir dikutip di laporan.

| Pustaka | Berkas | Kaitan |
|---|---|---|
| Tsai dkk. (2023). Social network analysis of nationwide interhospital emergency department transfers in Taiwan. Scientific Reports, 13, 2311. https://doi.org/10.1038/s41598-023-29554-4 | 01_Tsai_2023_Scientific_Reports.pdf | Degree dan betweenness jaringan transfer antar-RS (W1, W2) |
| Reychav dkk. (2022). Graph Network Techniques to Model and Analyze Emergency Department Patient Flow. Mathematics, 10(9), 1526. https://doi.org/10.3390/math10091526 | 02_Reychav_2022_Mathematics.pdf | Neo4j, centrality, Dijkstra GDS untuk alur pasien (H1, H2, W1) |
| Torres-Ruiz dkk. (2023). Healthcare Recommender System Based on Medical Specialties, Patient Profiles, and Geospatial Information. Sustainability, 15(1), 499. https://doi.org/10.3390/su15010499 | 03_Torres-Ruiz_2023_Sustainability.pdf | Rekomendasi faskes dari spesialisasi, waktu tempuh, okupansi (A1) |
| Silalahi dkk. (2020). GIS-based approaches on the accessibility of referral hospital using network analysis and the spatial distribution model of the spreading case of COVID-19 in Jakarta, Indonesia. BMC Health Services Research, 20, 1053. https://doi.org/10.1186/s12913-020-05896-x | belum ada, situs menolak unduhan otomatis; buka https://bmchealthservres.biomedcentral.com/articles/10.1186/s12913-020-05896-x | Wilayah di luar jangkauan RS rujukan berbasis waktu (D1) |
| Wibowo dkk. (2025). Penerapan Algoritma Dijkstra untuk Menentukan Rute Terpendek dari RS. Bina Kasih Menuju RS. Adam Malik. MATHunesa, 13(1), 157-167. https://doi.org/10.26740/mathunesa.v13n1.p157-167 | 05_Wibowo_2025_MATHunesa.pdf | Dijkstra rute antar RS, cadangan (H1) |
| Cui dkk. (2023). Intelligent Recommendation for Departments Based on Medical Knowledge Graph. IEEE Access, 11. https://doaj.org/article/1b3caa1fe53a4290943dfc2ff7e50c8d | belum ada, situs menolak unduhan otomatis; buka https://ieeexplore.ieee.org/document/10064113 (open access) | Knowledge graph medis untuk rekomendasi layanan (pustaka [10] laporan) |
| Savenkov dkk. (2017). Counting to k, or How SPARQL 1.1 Could be Efficiently Enhanced with Top k Shortest Path Queries. SEMANTiCS 2017. https://2017.semantics.cc/node/2475 | tidak tersedia terbuka, hanya halaman web | Keterbatasan SPARQL untuk jalur berbobot, alasan memilih property graph (pustaka [15]) |

Penjelasan keterkaitan tiap paper dengan proyek ada di `Keterkaitan_Paper_Kelompok9.docx`.

## Regulasi (02_Regulasi)

| No | Pustaka | Berkas |
|---|---|---|
| [5] | Permenkes Nomor 6 Tahun 2026 tentang Rumah Sakit. https://peraturan.bpk.go.id/Details/350851/permenkes-no-6-tahun-2026 | 05_Permenkes_6_2026_Rumah_Sakit.pdf |
| [6] | Kepmenkes HK.01.07/MENKES/1277/2024 tentang RS Jejaring Pengampuan KJSU-KIA (sumber strata 8 RS). https://keslan.kemkes.go.id/unduhan/fileunduhan_1723085472_798614.pdf | 06_Kepmenkes_1277_2024_Jejaring_Pengampuan.pdf |
| [7] | Kepmenkes HK.01.07/MENKES/190/2019 tentang Lokus PIS-PK 2019 (sumber daftar puskesmas). https://jdih.kemkes.go.id/storage/documents/pdfs/2019kepmenkes190.pdf | 07_Kepmenkes_190_2019_Lokus_PIS-PK.pdf |

## Berita kebijakan rujukan (halaman web)

- [1] Kemenkes (21 Nov 2025). Pemerintah Siapkan Penghapusan Rujukan Berjenjang, Pasien JKN Akan Langsung ke RS yang Paling Kompeten. https://www.kemkes.go.id/id/pemerintah-siapkan-penghapusan-rujukan-berjenjang-pasien-jkn-akan-langsung-ke-rs-yang-paling-kompeten
- [2] detikHealth (1 Okt 2026). Kemenkes Uji Coba Hapus Rujukan Berjenjang Pasien BPJS di 4 Kota Ini. https://health.detik.com/berita-detikhealth/d-8687686/kemenkes-uji-coba-hapus-rujukan-berjenjang-pasien-bpjs-di-4-kota-ini
- [3] Kemenkes (25 Sep 2026). Pangkas Antrian, Kemenkes Uji Coba Sistem Rujukan JKN Tanpa Jenjang di Kota Bandung. https://www.kemkes.go.id/id/pangkas-antrian-kemenkes-uji-coba-sistem-rujukan-jkn-tanpa-jenjang-di-kota-bandung
- [4] Kemenkes (25 Sep 2026). Kemenkes Uji Coba Reformasi JKN di Tulungagung, Perkuat Rujukan Berbasis Kompetensi dan Standar Layanan. https://kemkes.go.id/id/kemenkes-uji-coba-reformasi-jkn-di-tulungagung-perkuat-rujukan-berbasis-kompetensi-dan-standar-layanan

## Dataset dan dokumentasi teknis

- [8] cahyadsn/wilayah (kode, nama, penduduk wilayah). https://github.com/cahyadsn/wilayah — salinan di `07_Data_Sumber/01_Wilayah`
- [9] cahyadsn/wilayah_boundaries (titik dan batas wilayah). https://github.com/cahyadsn/wilayah_boundaries — salinan di `07_Data_Sumber/02_Koordinat_Batas_Wilayah`
- [14] Neo4j Graph Data Science Library Manual. https://neo4j.com/docs/graph-data-science/current/
- [16] W3C (2025). RDF 1.2 Concepts and Abstract Data Model. https://www.w3.org/TR/rdf12-concepts/
