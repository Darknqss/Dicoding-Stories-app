# Dicoding Stories App

Dicoding Stories App adalah Single Page Application (SPA) yang dirancang agar pengguna dapat berbagi dan melihat cerita. Aplikasi ini mengintegrasikan peta interaktif untuk menampilkan lokasi di mana cerita tersebut dibuat, serta memberikan pengalaman pengguna yang responsif dan mulus.

## Fitur Utama

- Autentikasi Pengguna: Sistem pendaftaran (register) dan masuk (login) yang aman untuk setiap pengguna.
- Daftar Cerita: Fitur untuk melihat feed atau kumpulan cerita yang telah dibagikan.
- Peta Interaktif: Visualisasi lokasi cerita menggunakan Leaflet.js.
- Desain Responsif: Tampilan aplikasi dapat menyesuaikan dengan berbagai ukuran perangkat (desktop, tablet, dan smartphone).
- Arsitektur SPA: Navigasi perpindahan halaman yang lebih cepat tanpa perlu memuat ulang keseluruhan halaman (reloading).

## Teknologi yang Digunakan

- Bahasa & Markup: HTML5, CSS3, JavaScript (ES6+)
- Bundler: Vite
- Pustaka Peta: Leaflet.js

## Prasyarat

Sebelum menjalankan proyek ini, pastikan perangkat Anda telah terinstal perangkat lunak berikut:
- Node.js (direkomendasikan versi 14.x atau lebih baru)
- npm (Node Package Manager)

## Instalasi dan Menjalankan Aplikasi

Ikuti langkah-langkah di bawah ini untuk menjalankan aplikasi di lingkungan pengembangan lokal Anda:

1. Clone repositori ini
   git clone https://github.com/Darknqss/Dicoding-Stories-app.git

2. Masuk ke dalam direktori proyek
   cd Dicoding-Stories-app

3. Instal seluruh dependensi proyek
   npm install

4. Jalankan server pengembangan
   npm run dev

Aplikasi akan dapat diakses melalui browser pada alamat yang diberikan di terminal (umumnya http://localhost:5173).

## Build untuk Produksi

Untuk menghasilkan versi aplikasi yang siap untuk tahap produksi, gunakan perintah:

npm run build

Seluruh file statis yang telah dioptimasi akan berada di dalam direktori `dist`. Anda dapat melakukan pratinjau hasil build tersebut dengan menjalankan:

npm run preview

## Pembuat

Ida Bagus Agung Wiswa Pramana
