# Buthak via Kucur · ekspor senja

Berkas statis hasil ekspor dari proyek Ruang Peta. Semua nama berkas dibedakan dari proyek kerja supaya kedua paket bisa hidup berdampingan.

## Halaman

| Berkas | Isi |
| --- | --- |
| `index.html` | Pengalih singkat ke `buthak-senja.html` |
| `buthak-senja.html` | Beranda: panorama senja, mode malam, peta, profil jalur, panduan |
| `buthak-peta-risiko.html` | Peta risiko mandiri (dipakai juga sebagai iframe beranda) |
| `buthak-pendaftaran.html` | Formulir pendaftaran dan cek status |
| `buthak-pengelola.html` | Halaman pengelola |
| `buthak-luring.js` | Service worker untuk pemakaian luring (dulu `service-worker.js`) |

## Aset

- `assets/` — gaya, skrip, ilustrasi, dan data terkompresi untuk pemakaian langsung dari folder.
- `segmen-buthak-osm.geojson`, `jalur_lain_buthak.geojson`, `buthak_3d_landcover.*`, `buthak_offline_basemap.*` — data peta.
- `buthak-bg-659201940.webp`, `profil-acuan-buthak.pdf` — gambar dan profil A4.

## Cara memakai

1. Buka `buthak-senja.html` langsung dari folder (dua kali klik). Peta, tema, dan animasi tetap berjalan.
2. Untuk pemakaian luring, tayangkan folder ini melalui HTTPS atau `localhost`, tunggu keterangan **Peta siap luring**, lalu simpan `buthak-peta-risiko.html`.
3. Pendaftaran dan pengelolaan memerlukan server Node proyek kerja; tautan `127.0.0.1:8787` pada halaman tetap mengarah ke server itu.

## Perubahan tema

- Mode malam memakai transisi iris dan menyimpan pilihan di `localStorage` (`buthak-night`).
- Matahari pada panorama berubah menjadi bulan sabit; sisi gelapnya disamarkan dengan warna langit sehingga tidak ada cakram hitam.
- Pendaki memakai headlamp dengan sorot cahaya, dan kursor meninggalkan jejak tapak sepatu.
