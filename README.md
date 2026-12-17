# Ruang Peta — GIS Offline

Aplikasi Web GIS offline untuk Gunung Buthak via Kucur, dengan basemap lokal, pilihan OpenStreetMap online, dan plugin bridge lokal untuk QGIS.

## Isi paket

- `index.html` — Buthak Navigator: impor GeoJSON/CSV dengan CRS, inspeksi waypoint, GPS, gambar geometri, ukur jarak, basemap, dan foto.
- `buthak_kucur_hirarc_template.geojson` — enam segmen HIRARC mengikuti bagian track GPS `Morning Trail Run-Buthak Via Kucur`, dengan waypoint dari layer `Waypoint Buthak via Kucur` disertakan pada geometri. Atribut jalur GPS/DEM tetap menjadi data navigasi dan HIRARC; profil cetak menggunakan sumber terpisah `profil elev.gpkg`.
- `buthak_via_kucur_profil_elevasi.pdf` — profil A3 landscape siap cetak, dibuat langsung dari 1.654 vertex garis `profil elev.gpkg` dan ditandai nomor waypoint.
- `buthak_via_kucur_profil_elevasi.csv`, `buthak_via_kucur_titik_pos_elevasi.csv`, `buthak_via_kucur_titik_pos_elevasi.geojson`, `buthak_via_kucur_profile_data.js` — turunan garis profil GPKG dan tabel/penanda waypoint. GPKG sumber hanya berisi kurva X=jarak/Y=elevasi tanpa CRS atau layer waypoint; station waypoint pada profil ditaksir dari elevasi GPS terdahulu, dan Pos 4 diinterpolasi.
- `service-worker.js` — cache shell aplikasi, basemap, template HIRARC, profil, data waypoint, dan data kurva untuk penggunaan offline melalui HTTPS atau localhost.
- `buthak_offline_basemap.png` — gambar basemap 1600 × 1058 untuk web GIS.
- `buthak_offline_basemap.tif` — GeoTIFF EPSG:4326 untuk QGIS.
- `buthak_offline_basemap.json`, `.pgw`, `.prj` — metadata dan georeferensi.
- `offline_gis_qgis_bridge/` — plugin QGIS 3.28–4.x untuk transfer GeoJSON dua arah dan render basemap dari data lokal. Import modul dan API yang dipakai telah diperiksa pada QGIS 4.2.3; alur bridge penuh belum diuji.
- `buat_kontur_25m.py` — skrip QGIS untuk membuat kontur interval 25 meter dari raster yang dipilih.

## Menjalankan web GIS

1. Cara sederhana: buka `index.html` di Edge/Chrome. Aplikasi dan data lokal dapat digunakan tanpa internet; Service Worker tidak tersedia pada `file://`.
2. Untuk cache shell/PWA, jalankan server lokal di folder paket dengan `python -m http.server 8000`, lalu buka `http://localhost:8000`. Buka sekali saat online agar Service Worker menyimpan `index.html` dan basemap bawaan. GitHub Pages juga mendukung Service Worker melalui HTTPS.
3. Impor GeoJSON/CSV melalui **Impor data**. GeoJSON tanpa CRS mengikuti standar EPSG:4326; CSV X/Y dapat dikonfigurasi untuk EPSG:32749, EPSG:4326, atau EPSG:3857.
4. Gunakan **Periksa kesiapan offline** sebelum berangkat. Pemeriksaan menampilkan data navigasi, basemap, cache aplikasi, kuota penyimpanan, dukungan GPS, dan status koneksi.
5. Untuk menguji mission control, impor `buthak_kucur_hirarc_template.geojson`. UI menyediakan tema Tactical Dark/Daylight/Red Night, klasifikasi risiko, profil slope, log lapangan, serta formulir survei yang menyimpan data ke IndexedDB. Geometri adalah rute GPS satu arah yang dirangkai dari dua rentang track dan disambungkan di Pos 3; setiap waypoint pada layer sumber berada di geometri. Urutan track GPS menempatkan Sumber Air 1 sebelum Pos 2 Bayangan, berbeda dari urutan tabel referensi. Sumber Air 3 berjarak sekitar 83,9 m dari track dan ditampilkan sebagai detour waypoint; detour tersebut bukan jalur akses yang telah disurvei. Jarak geometri GPS berbeda dari jumlah jarak PDF lama, yang disimpan hanya sebagai referensi dan belum diverifikasi ulang terhadap file PDF sumber. Periksa geometri dan semua konektor di QGIS sebelum navigasi. Atribut bahaya dan penilaian HIRARC tetap berupa template, bukan pengganti survei keselamatan terverifikasi.

Vektor disimpan di LocalStorage dan media/paket tile di IndexedDB pada browser yang sama. Data itu tidak otomatis diunggah ke GitHub Pages. Service Worker hanya menyimpan shell aplikasi dan basemap bawaan; ia tidak menyimpan tile online atau foto dokumentasi. Foto yang dilampirkan secara manual lewat **Tambah foto** tetap disimpan lokal sesuai tindakan pengguna.

Klik waypoint untuk membuka kartu pos interaktif. Kartu menampilkan foto, elevasi, koordinat, titik berikutnya, jarak lurus WGS84, dan perubahan elevasi. Jarak lurus bukan panjang jalur pendakian. Tombol GPS meminta izin hanya saat dipilih; posisi tidak disimpan permanen.

## Menyiapkan paket tile offline dari MBTiles

Web GIS tidak membaca database SQLite MBTiles secara langsung. Pertahankan MBTiles sebagai sumber utama, lalu ekspor tile raster dari QGIS sebagai folder XYZ/TMS:

1. Pertahankan MBTiles sebagai paket sumber/arsip utama. Tambahkan MBTiles raster ke QGIS dan periksa metadata, format tile, CRS, batas, serta tingkat zoom. Tile vektor PBF tidak didukung oleh importer ini.
2. Di Processing Toolbox, gunakan **GDAL → Raster miscellaneous → Generate XYZ tiles (Directory)** (atau `gdal2tiles`). Gunakan profil Web Mercator/EPSG:3857 dan keluaran PNG/JPG/WebP. Pastikan hasil berisi `tilemapresource.xml` serta struktur `zoom/x/y.ext`.
3. Sertakan bukan hanya puncak: cakup jalur, titik awal/akhir, jalan akses, permukiman atau simpang penting, serta jalur evakuasi yang diperlukan. Sebagai titik awal, gunakan z11–13 untuk cakupan akses/overview dan z14–16 untuk detail jalur; tambahkan z17+ hanya untuk area kecil yang benar-benar memerlukan detail lebih tinggi. Uji hasil pada skala navigasi yang akan dipakai. Satu tingkat zoom lebih tinggi menambah kira-kira empat kali tile untuk area yang sama. Importer membatasi paket hingga 30.000 tile dan 512 MB.
4. Di web GIS, pilih **Peta dasar → Folder tile offline XYZ**, pilih skema XYZ atau TMS yang digunakan saat ekspor, lalu **Impor folder tile**. Aplikasi memeriksa metadata CRS/profil, format, rentang zoom, dan contoh gambar sebelum menyimpan tile ke IndexedDB.
5. Setelah import, aktifkan **Gunakan peta offline** dan jalankan **Periksa kesiapan offline**. Pemeriksaan memvalidasi contoh tile, jumlah tile tersimpan, serta apakah extent layer yang terlihat tercakup basemap. Tile yang hilang atau data di luar batas akan diberi peringatan, bukan disamarkan.

Penyimpanan browser dapat dihapus oleh pengguna atau browser. Simpan MBTiles dan folder ekspor asli sebagai cadangan; jangan mengandalkan Cache Storage untuk menyimpan paket tile.

## Menghubungkan QGIS

1. Salin folder `offline_gis_qgis_bridge` ke folder plugin pada profil QGIS pengguna.
2. Aktifkan **Ruang Peta QGIS Bridge** di **Plugins → Manage and Install Plugins → Installed**.
3. Buka web GIS dan pilih **QGIS → Hubungkan / muat layer**. Bridge hanya mendengarkan pada `127.0.0.1:8766`.
4. Pilih layer untuk transfer atau pilih **Buat & muat basemap offline**. Untuk basemap QGIS tanpa bridge, tambahkan `buthak_offline_basemap.tif` sebagai raster.

Saat memakai situs GitHub Pages, bridge perlu mengizinkan origin HTTPS tepat milik halaman Pages di `ALLOWED_ORIGINS` pada `plugin.py`. Gunakan origin akun sendiri (misalnya `https://<akun>.github.io`), jangan wildcard. Sampai itu dikonfigurasi, buka `index.html` dari salinan lokal untuk memakai integrasi QGIS.

Untuk membuat kontur, pilih raster DEM yang sesuai di QGIS, buka Python Console, lalu jalankan `buat_kontur_25m.py`.

## Sumber data dan atribusi

Basemap disusun dari komposit Sentinel-2 lokal dan layer vektor lokal QGIS, termasuk data OpenStreetMap. Atribusi OpenStreetMap: **© OpenStreetMap contributors**, tersedia di bawah [ODbL](https://www.openstreetmap.org/copyright). Periksa ketentuan dan atribusi sumber asli sebelum menggunakan ulang data atau gambar.

## GitHub Pages

Workflow pada `.github/workflows/pages.yml` menerbitkan isi repo sebagai situs statis pada setiap push ke `main`. Kunjungan pertama membutuhkan koneksi untuk mengunduh aplikasi dan mendaftarkan Service Worker. Siapkan tile offline terlebih dahulu dan jalankan pemeriksaan kesiapan; setelah itu shell aplikasi, basemap lokal, dan data navigasi tersimpan dapat digunakan tanpa internet.

**Catatan lisensi:** lisensi perangkat lunak belum ditentukan. Publikasi repo membuat isinya dapat dilihat publik, tetapi tidak memberikan izin penggunaan ulang kode selain yang diwajibkan hukum.
