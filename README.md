# SI PACE DUMAN — Prototype Aplikasi

Project ini berisi prototype front-end SI PACE DUMAN yang dapat dibuka dan diedit melalui Visual Studio Code.

## Fitur yang tersedia
- Halaman beranda dan alur layanan.
- Tautan langsung ke survei integritas di Google Form.
- Tautan publik ke panduan pengaduan dan Saluran WhatsApp.
- Formulir pengaduan masyarakat (pengaduan, kritik, saran, apresiasi).
- Pembuatan nomor tiket otomatis.
- Pelacakan laporan berdasarkan nomor tiket.
- Riwayat status laporan.
- Login admin melalui Supabase Auth.
- Ringkasan jumlah laporan, pencarian, dan filter status.
- Perubahan status dan penambahan catatan riwayat.
- Ekspor daftar pengaduan ke CSV.
- Penyimpanan laporan dan riwayat menggunakan database Supabase.
- Pelacakan tiket tanpa menampilkan nama, kontak, atau isi laporan.

## Cara menjalankan
1. Ekstrak file ZIP.
2. Buka Visual Studio Code.
3. Pilih **File → Open Folder**.
4. Pilih folder `SI_PACE_DUMAN_App`.
5. Buka file `index.html`.
6. Klik kanan lalu pilih **Open with Live Server** (jika ekstensi Live Server sudah dipasang), atau buka `index.html` langsung menggunakan browser.

Tidak perlu `npm install` atau konfigurasi server untuk menjalankan aplikasi ini. Koneksi internet diperlukan untuk memuat Supabase SDK dan mengakses database.

## Publikasi ke GitHub Pages
Workflow pada `.github/workflows/deploy.yml` menerbitkan situs otomatis setiap kali ada push ke branch `main`.
1. Buat repository GitHub bernama `SiPaceDuman`.
2. Unggah **isi folder `SI_PACE_DUMAN_App`** ke root repository (termasuk folder tersembunyi `.github`).
3. Pada repository, buka **Settings → Pages** dan pilih **GitHub Actions** sebagai sumber deployment.
4. Pastikan workflow **Deploy static site to GitHub Pages** berhasil. GitHub akan menampilkan URL situs pada halaman Pages.

## Koneksi Supabase
- URL project dan publishable key diatur di `supabase-config.js`.
- Login dashboard memakai akun Supabase Auth yang memiliki `app_metadata.role = admin`.
- Jalankan skrip `supabase/schema.sql` pada SQL Editor project sebelum menggunakan fitur database.
- Publishable key memang digunakan di frontend; jangan pernah menaruh `secret` atau `service_role` key di file frontend.

Project ini menggunakan Supabase untuk menyimpan laporan dan riwayat. Pastikan project sudah menjalankan `supabase/schema.sql` dan akun admin sudah memiliki claim `app_metadata.role = admin`.

Sebelum digunakan secara resmi, verifikasi kebijakan privasi, keamanan, pencadangan, mitigasi spam, dan persetujuan pihak berwenang. Jangan masukkan laporan nyata sampai semua hal tersebut dipastikan.
