# Ruang Peta — Pendakian Buthak via Kucur

Portal pendakian Gunung Buthak via Kucur. Pendaftaran, cek logistik, pemilihan pembayaran, cek status, dan pengelolaan memerlukan koneksi ke server. Peta dapat digunakan tanpa jaringan setelah tersimpan di perangkat.

## Pendaftaran pendaki

1. Jalankan `npm start` dari folder proyek menggunakan Node.js yang mendukung `node:sqlite` dan `import.meta.main`. Pengujian lokal menggunakan Node.js 26.8.1. Aplikasi tidak memerlukan paket tambahan.
2. Buka [peta](http://127.0.0.1:8787/index.html#peta) dan klik **Daftar Pendakian**. Jika membuka `index.html#peta` dari folder, muat ulang setelah server hidup agar tautan pendaftaran mengarah ke server lokal.
3. Pilih tanggal sesuai WIB dan jumlah pendaki termasuk ketua. Lengkapi nama anggota serta kontak darurat, periksa data dan beri persetujuan. Batas teknis formulir adalah 50 orang per pengajuan. Aplikasi tidak menetapkan kuota jalur atau biaya.
4. Setelah pengiriman, simpan kode pengajuan. Lengkapi **Cek logistik dan sampah** dengan jumlah botol, bungkus, kaleng, dan kemasan lain seluruh rombongan.
5. **Online** menghasilkan QR berisi kode pengajuan saja. Pembayaran online belum aktif. QRIS atau tautan resmi, penerima, dan tarif masih menunggu pengelola. **Offline di basecamp** menghasilkan surat yang bisa dicetak atau disimpan sebagai PDF. Pemilihan metode tidak mencatat pelunasan.
6. Gunakan kode dan nomor HP ketua di [Cek status](http://127.0.0.1:8787/pendaftaran.html#status) untuk melanjutkan, membuka kembali QR atau surat, mengganti metode, atau membatalkan pengajuan yang masih menunggu.
7. Buka [Pengelola](http://127.0.0.1:8787/pengelola.html). Masukkan kunci dari `%LOCALAPPDATA%\RuangPeta\kunci-pengelola.txt` atau variabel lingkungan `RUANG_ADMIN_KEY`. Tinjau data rombongan, jumlah kemasan, dan metode pembayaran sebelum menyetujui atau menolak pengajuan. Keputusan akan terlihat di Cek status.

### Penyimpanan dan akses

- Server Node hanya mendengarkan di komputer lokal. Basis data SQLite berada di `%LOCALAPPDATA%\RuangPeta\pendakian.sqlite` pada Windows. Pisahkan berkas kunci dan data pribadi dari berkas publik. Server tidak mengirim pesan atau mendaftarkan pendaki ke sistem eksternal.
- Untuk memakai JSON dari versi lama, pilih **Buka draf sebelumnya** pada langkah pertama lalu periksa data sebelum mengirim. Draf berisi data pribadi. Jangan simpan di folder situs.
- Jalankan `npm run build` untuk menyiapkan aset di `dist/client` dan Worker di `dist/server` tanpa menayangkan situs. Situs statis saja tidak menjalankan API.
- Saat akan menggunakan Worker, hubungkan basis data D1 sebagai `DB` dan atur rahasia `RUANG_ADMIN_KEY` dengan kunci acak minimal 24 karakter. Terapkan `server/schema.sql` juga pada D1 yang sudah ada untuk menambah tabel `registration_steps`. Server lokal menerapkan skema saat dijalankan. Data lokal dan D1 terpisah.
- QR dibuat di peramban memakai `qrcode-generator` 2.0.4 oleh Kazuhiko Arase (MIT).
- Jalankan `npm test` untuk menguji API dan alur verifikasi memakai SQLite dalam memori.

## Isi paket

- `index.html` — beranda, peta interaktif, grafik ketinggian, tabel jarak acuan, dan panduan.
- `pendaftaran.html` dan `pengelola.html` — formulir, pemeriksaan status, dan pengelolaan pengajuan.
- `server/` — API, skema basis data, server lokal, Worker, dan tes otomatis.
- `buthak-hirarc-gis.html` — tampilan peta mandiri. Parameter `?embed=1` menyembunyikan header saat peta dimuat di beranda.
- `assets/` — ilustrasi, gaya, kontrol WebGIS, dan data terkompresi untuk akses langsung dari folder.
- `assets/acuan.js` — 12 titik profil, termasuk Pos 3 Gunung Malang. Grafik, tabel jarak, dan panel peta menggunakan acuan yang sama.
- `profil-acuan-buthak.pdf` — versi A4 grafik dan tabel pos. Perbarui PDF saat data acuan berubah.
- `segmen-buthak-osm.geojson` — enam ruas jalur OSM 3D dengan total 12,24 km. Informasi risiko per ruas berasal dari atribut templat HIRARC.
- `jalur_buthak_aktual.geojson` dan `waypoint_buthak_aktual.geojson` — ekspor dari layer QGIS **Jalur Buthak via Kucur - OSM 3D** dan **Waypoint Buthak via Kucur**. Hanya hasil pengolahannya yang tersedia di situs. Berkas sumber dan arsip profil lama tetap di folder proyek.
- `service-worker.js` — menyimpan halaman peta mandiri dan asetnya untuk penggunaan luring melalui HTTPS atau localhost. Halaman pendaftaran dan respons API tidak masuk cache peta.
- `buthak_offline_basemap.png` — gambar basemap 1600 × 1058 untuk web GIS.
- `buthak_offline_basemap.tif` — GeoTIFF EPSG:4326 untuk QGIS.
- `buthak_offline_basemap.json`, `.pgw`, `.prj` — metadata dan georeferensi.
- `offline_gis_qgis_bridge/` — plugin QGIS 3.28–4.x untuk transfer GeoJSON dua arah dan render basemap dari data lokal. Import modul dan API yang dipakai telah diperiksa pada QGIS 4.2.3; alur bridge penuh belum diuji.
- `buat_kontur_25m.py` — skrip QGIS untuk membuat kontur interval 25 meter dari raster yang dipilih.

## Menjalankan web GIS

1. Buka [WebGIS](http://127.0.0.1:8787/index.html#peta) setelah menjalankan `npm start`. Peta juga dapat dibuka dari berkas `index.html`. Pada `file://`, peta membaca salinan data lokal dan pendaftaran dibuka melalui server.
2. Untuk menyiapkan peta luring, buka situs melalui localhost atau HTTPS. Tunggu **Peta siap luring** dan simpan [tautan peta mandiri](http://127.0.0.1:8787/buthak-hirarc-gis.html). Jika koneksi terputus, membuka ulang beranda akan menampilkan peta.
3. Klik penanda di ilustrasi untuk membuka posisi di peta. Pilih **Segmen**, **Titik**, atau **Lapisan** di panel peta. Di ponsel panel tersedia melalui **Menu**. Gunakan tombol perbesar untuk menggeser peta ke segala arah.
4. Pada **Profil jalur**, gerakkan kursor, geser grafik, atau pilih nama pos. Tab **Jarak antarpos** menampilkan jarak tiap ruas, total dari basecamp, dan elevasi titik tujuan. Gunakan **Unduh CSV** untuk membuka data 12 titik di lembar kerja atau **Unduh PDF** untuk mencetak grafik dan tabel.

## Data dan pembaruan

- Jalankan `node build-offline.mjs` setelah mengganti ekspor QGIS. Perintah `npm run build` juga menjalankan langkah ini. Peta web dan peta dari berkas lokal memakai hasil pengolahan yang sama. Daftar berkas publik berada di `server/public-files.mjs`.
- `scripts/profile.mjs` membaca garis OSM 3D dari arah basecamp, menghubungkan 12 waypoint berdasarkan FID dan memproyeksikannya ke garis untuk menentukan posisi pada profil. Penanda peta tetap berada di koordinat asli. Sumber Air 1 (4,30 km) mendahului Pos 2 Bayangan (4,36 km) sesuai urutan pada garis OSM.
- Jarak kumulatif mengikuti acuan 12,24 km. Jarak di antara dua titik dibagi sesuai panjang horizontal garis OSM pada ruas itu. Nilai Z setiap simpul dikoreksi secara bertahap menurut selisih elevasi di kedua ujung ruas. Elevasi pos memakai atribut `ele`, dengan koreksi Pos 4 (9,18 km, 2.442 mdpl) dan acuan Puncak Buthak (12,24 km, 2.868 mdpl).
- Hanya atribut penilaian HIRARC yang diambil dari `buthak_kucur_hirarc_template.geojson`. Geometri dan jarak lama tidak digunakan untuk peta atau profil. Jalankan `npm test` untuk memeriksa hasil pengolahan dan alur pendaftaran.
- Grafik web dan PDF mengikuti bentuk garis merah pada gambar acuan. Titik belok ditaksir dari gambar, lalu disesuaikan dengan jarak dan elevasi tiap pos. Geometri OSM 3D pada peta tetap terpisah dari taksiran grafik.
- Setelah memperbarui aset atau data, naikkan versi `SHELL_CACHE` di `service-worker.js`. Pastikan semua berkas dalam daftar cache ikut disalin, termasuk foto `buthak-bg-659201940.webp`.

<details>
<summary>Ilustrasi beranda dan prompt ImageGen</summary>

Ilustrasi `assets/panorama-buthak.png` dibuat dengan alat ImageGen bawaan. Garis pada ilustrasi hanya menghubungkan pintasan ke beberapa titik. Geometri pada peta interaktif berasal dari GeoJSON proyek.

> Create a very wide cinematic 2.25:1 panoramic digital landscape painting, edge-to-edge background artwork for a high-end Indonesian hiking atlas. Landscape art only, no typography, no UI. A glorious luminous morning over Gunung Buthak, East Java. Art-directed, evocative, atmospheric illustrated national park travel poster with a subtle fine gouache paper grain, exquisite intricate sunlit shapes in the richly forested slopes, loose dry-brush edges, soft layers of mist, washed celadon and warm pale cream sky, beautiful layered teal, sage, moss and deep pine green mountains. A breathtaking sense of vastness and discovery, contemporary editorial landscape illustration. A single dominant broad, high, undulating volcanic mountain with a distinct rounded rocky summit placed at 73% of image width and 28% from top of frame on the RIGHT, its ridges extend diagonally down toward lower right. Tiny sunlit grass ridges. Wisps of clouds, warm pale butter golden sun to the upper LEFT of the peak at x=60% and y=29%, a few small dark soaring bird silhouettes nearby. Teal blue mountains far in the distance through luminous warm mist. Intricate Indonesian mountain pine silhouettes framing the far RIGHT edge. One small lone hiker seen from behind in a vivid burnt orange jacket with a dark expedition backpack stands on a rocky ridge in the lower RIGHT quadrant looking at the summit, human just 12 percent of image height, place head at x=84%, y=64%. Lush foreground fern, tufted grass, dark pine silhouettes and craggy rocks. Bottom 15% across the entire width a very dark evergreen shadow foreground, to the bottom edge. CRITICAL NEGATIVE SPACE for future title overlay: keep entire LEFT 45% a very light, spacious, calm warm ivory mist and sky from top down to 68% of image height, only very faint ghost-like silhouettes of faraway pale hills low in that mist. All the intense detail and focal points are on the RIGHT. Top 15% of sky light clear creamy parchment all the way across. The forest emerges gently from bottom left. No typography, no labels, no cartography, no map pins, no graphical elements, no lines, no logo, no borders, no snow, no Alps. Full bleed landscape.

</details>

<details>
<summary>Arsip petunjuk Buthak Navigator lama dan bridge QGIS</summary>

Petunjuk berikut merujuk pada antarmuka versi terdahulu. Fitur impor, tile, dan bridge tersebut tidak tersedia di halaman WebGIS saat ini.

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

</details>

## Sumber data dan atribusi

Basemap disusun dari komposit Sentinel-2 lokal dan layer vektor lokal QGIS, termasuk data OpenStreetMap. Atribusi OpenStreetMap: **© OpenStreetMap contributors**, tersedia di bawah [ODbL](https://www.openstreetmap.org/copyright). Periksa ketentuan dan atribusi sumber asli sebelum menggunakan ulang data atau gambar.

## GitHub Pages

Workflow pada `.github/workflows/pages.yml` menerbitkan isi repo sebagai situs statis pada setiap push ke `main`. Kunjungan pertama membutuhkan koneksi untuk menyimpan aplikasi dan data lokal melalui Service Worker.

## Paket ekspor nama berbeda

Folder `ekspor/` berisi salinan situs yang seluruh berkas utamanya diberi nama berbeda, sehingga bisa ditaruh berdampingan dengan paket kerja:

| Paket kerja | Paket ekspor |
| --- | --- |
| `index.html` | `buthak-senja.html` (dibuka lewat `index.html` pengalih) |
| `buthak-hirarc-gis.html` | `buthak-peta-risiko.html` |
| `pendaftaran.html` | `buthak-pendaftaran.html` |
| `pengelola.html` | `buthak-pengelola.html` |
| `service-worker.js` | `buthak-luring.js` |

Tautan antahalaman, iframe beranda, pendaftaran Service Worker, dan nama cache ikut ditulis ulang. Hanya tautan `127.0.0.1:8787` yang tetap memakai nama asli karena mengarah ke server Node proyek ini. Salinan yang sama juga tersedia di `C:\Users\Premio\OneDrive\Desktop\buthakk`.

**Catatan lisensi:** lisensi perangkat lunak belum ditentukan. Publikasi repo membuat isinya dapat dilihat publik, tetapi tidak memberikan izin penggunaan ulang kode selain yang diwajibkan hukum.
