# RasaLoka — Platform Resep Masakan Tradisional & Modern

**RasaLoka** adalah aplikasi web full-stack untuk menjelajahi, mencari, menyimpan, dan memasak resep masakan **Tradisional Nusantara** maupun **Kreasi Modern**. Dilengkapi panduan memasak interaktif langkah demi langkah, visualisasi profil nutrisi berbasis **Recharts**, penyimpanan favorit per akun pengguna, serta panel **`/admin`** untuk mengelola katalog resep secara manual maupun melalui **Kreasi Resep AI** berbasis **Gemini API**.

---

## Fitur Utama

### Pengalaman Pengguna (`/`, `/resep/:slug`)
- **Kategori Tradisional & Modern**: Kurasi hidangan khas daerah Indonesia hingga kreasi kontemporer dengan filter sub-kategori, tingkat kesulitan (*Mudah*, *Sedang*, *Mahir*), dan pengurutan (*Unggulan*, *Waktu Tercepat*, *Abjad A–Z*).
- **Pencarian Cerdas Real-Time**: Cari resep berdasarkan nama masakan, asal daerah, sub-kategori, atau bahan masakan yang tersedia di dapur.
- **Akun Pengguna & Resep Favorit**: Pendaftaran, masuk, atur ulang kata sandi, dan pengelolaan profil menggunakan **Email & Password** melalui Firebase Authentication, dengan daftar favorit tersimpan per akun di Firestore.
- **Panduan Memasak Interaktif**:
  - **Kalkulator Porsi Otomatis**: Menyesuaikan takaran seluruh bahan secara dinamis.
  - **Daftar Periksa Bahan & Langkah**: Menyimpan progres persiapan bahan dan langkah memasak secara otomatis di browser.
  - **Timer per Langkah & Alarm Suara**: Penghitung waktu mundur dengan notifikasi audio saat durasi langkah selesai.
  - **Mode Fokus Layar Penuh**: Tampilan langkah demi langkah yang bersih beserta dukungan *Screen Wake Lock* agar layar tetap menyala saat memasak.
- **Visualisasi Nutrisi & Kalori (Recharts)**:
  - Grafik donat (*PieChart*) distribusi energi makronutrisi (Protein, Karbohidrat, Lemak).
  - Grafik batang (*BarChart*) persentase pemenuhan Angka Kecukupan Gizi (% AKG harian) untuk Protein, Karbohidrat, Lemak, Serat, dan Natrium.
  - Pengalih tampilan antara **Per 1 Porsi** dan **Total Porsi**.

### Panel Admin (`/admin`)
- **Autentikasi Admin Terpisah**: Masuk menggunakan Email & Password yang terdaftar pada koleksi `admins` di Firestore atau email admin utama terverifikasi.
- **Manajemen Katalog Lengkap**: Pantau ringkasan jumlah resep, ubah status publikasi (*Dipublikasikan* / *Draft*), sunting resep, hapus resep, serta impor 6 resep kurasi awal dalam satu klik.
- **Input Menu Manual**: Formulir terstruktur untuk mengunggah foto masakan (otomatis terkompresi sebelum disimpan), daftar bahan, estimasi nutrisi, dan langkah memasak bertimer.
- **Kreasi Resep AI (Khusus Admin)**: Generator resep Nusantara berbasis **Gemini API (`gemini-4-hydrogen`)** dari daftar bahan yang dimasukkan admin. Hasil resep dilengkapi profil nutrisi serta langkah interaktif dan dapat langsung diterbitkan ke katalog atau dimuat ke editor manual untuk ditambahkan foto dan disunting terlebih dahulu.

---

## Arsitektur & Teknologi

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, React Router, Tailwind CSS v4, Lucide Icons |
| **Visualisasi Data** | Recharts (`PieChart`, `BarChart`, `ResponsiveContainer`) |
| **Backend & Dev Server** | Node.js, Express (`server.ts`), Vite Middleware |
| **AI Generation** | `@google/genai` (server-side route `POST /api/ai-recipe`, model `gemini-4-hydrogen`) |
| **Database & Auth** | Firebase Authentication (Email/Password) & Cloud Firestore (`rasaloka-resep-db`) |
| **Keamanan Rules** | Firestore Security Rules v2 + `@firebase/eslint-plugin-security-rules` |

---

## Struktur Direktori

```text
.
├── server.ts                    # Entry point Express + endpoint /api/ai-recipe + Vite middleware
├── index.html                   # Entry HTML dengan konfigurasi font & metadata
├── package.json                 # Dependensi & skrip aplikasi
├── firebase-applet-config.json  # Konfigurasi proyek Firebase & databaseId (rasaloka-resep-db)
├── firebase-blueprint.json      # Skema struktur data entitas & koleksi Firestore
├── firestore.rules              # Aturan keamanan Firestore (RBAC admin, isolasi PII, validasi skema)
├── security_spec.md             # Spesifikasi invarian keamanan & payload uji
├── eslint.config.js             # Konfigurasi ESLint untuk validasi firestore.rules
└── src/
    ├── App.tsx                  # Definisi rute utama (/, /resep/:slug, /admin)
    ├── main.tsx                 # Mount aplikasi React
    ├── index.css                # Konfigurasi Tailwind CSS v4 & tipografi
    ├── types/recipe.ts          # Tipe TypeScript & konstanta validasi
    ├── data/starterRecipes.ts   # 6 resep kurasi awal (Tradisional & Modern)
    ├── lib/firebase.ts          # Inisialisasi Firebase SDK & structured error handler
    ├── context/AppContext.tsx   # State global Auth, Firestore resep, favorit, dan operasi admin
    ├── components/
    │   ├── Navbar.tsx           # Navigasi utama responsif
    │   ├── AuthModal.tsx        # Modal masuk/daftar/reset sandi Email & Password
    │   ├── RecipeCard.tsx       # Kartu resep pada grid katalog
    │   ├── RecipeImage.tsx      # Penampil foto resep dengan fallback ilustrasi SVG
    │   ├── NutritionCharts.tsx  # Grafik Recharts nutrisi & kalori
    │   ├── InteractiveRecipeBody.tsx # Pengatur porsi, checklist, timer langkah, & mode fokus
    │   ├── AdminAiStudio.tsx    # Generator Kreasi Resep AI khusus panel admin
    │   └── ErrorBoundary.tsx    # Penanganan error runtime & Firestore
    └── pages/
        ├── HomePage.tsx         # Halaman katalog, hero, pencarian, & filter kategori
        ├── RecipeDetailPage.tsx # Halaman detail resep & panduan memasak
        └── AdminPage.tsx        # Dashboard pengelolaan resep, input manual, kreasi AI, & akses admin
```

---

## Konfigurasi & Menjalankan Secara Lokal

### 1. Prasyarat
- Node.js **v22+**
- Proyek Firebase dengan database Firestore **`rasaloka-resep-db`**
- Kunci API Gemini (`GEMINI_API_KEY`) untuk fitur Kreasi Resep AI di `/admin`

### 2. Variabel Lingkungan & Konfigurasi Firebase
1. Salin `.env.example` menjadi `.env` dan isi nilai yang diperlukan:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

2. Salin `firebase-applet-config.example.json` menjadi `firebase-applet-config.json` lalu isi kredensial proyek Firebase Anda (keduanya dikecualikan dari Git melalui `.gitignore`).

> Catatan: `GEMINI_API_KEY` hanya dibaca di sisi server (`server.ts`) dan tidak pernah diekspos ke bundle browser.

### 3. Pengaturan Firebase Authentication & Admin
1. Buka **Firebase Console** pada proyek Anda $\rightarrow$ **Authentication** $\rightarrow$ **Sign-in method**.
2. Aktifkan penyedia login **Email/Password**.
3. Untuk mengaktifkan akun admin pertama di **`/admin`**:
   - Masuk melalui `/admin` menggunakan akun Email & Password Anda.
   - Jika belum memiliki akses admin, salin **UID** yang tampil pada halaman verifikasi `/admin`, lalu buat dokumen pada database Firestore **`rasaloka-resep-db`** di koleksi **`admins/{uid}`** dengan field:
     - `uid` *(string)*
     - `email` *(string)*
     - `grantedAt` *(timestamp)*

### 4. Instalasi & Menjalankan Aplikasi

```bash
# Pasang seluruh dependensi
npm install

# Jalankan server pengembangan (Express + Vite pada port 3000)
npm run dev

# Pemeriksaan tipe TypeScript
npm run lint

# Validasi aturan keamanan Firestore
npx eslint firestore.rules

# Build aplikasi untuk produksi
npm run build

# Jalankan build produksi
npm start
```

---

## API Endpoint Internal

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `POST` | `/api/ai-recipe` | Menerima `{ ingredients, preference, difficulty, servings }` dan menghasilkan resep Nusantara terstruktur lengkap dengan estimasi nutrisi menggunakan Gemini API (`gemini-4-hydrogen`). |

---

## Lisensi

Proyek ini dikembangkan untuk pengelolaan dan penyajian katalog resep kuliner **RasaLoka**. Pastikan untuk meninjau kembali `firestore.rules` sebelum mempublikasikan aplikasi ke lingkungan produksi secara luas.
