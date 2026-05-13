## Context

Saat ini ada dua model yang sudah dilalui:

1. project downstream memegang provider credential secara langsung, yang jelas salah boundary;
2. Sonic Point CLI memegang provider credential lewat config global, yang lebih aman tetapi masih belum ideal untuk distribusi customer karena customer tetap perlu mengonfigurasi secret provider.

Untuk customer-facing SaaS atau managed CLI workflow, solusi yang benar adalah cloud proxy execution:
- customer project hanya menjalankan CLI,
- CLI berbicara ke Sonic Point API milik kita,
- Sonic Point API yang berbicara ke Supabase, Gemini, OpenAI, atau provider lain.

Dengan model ini, provider secret tidak pernah hidup di mesin customer. Customer hanya mengenal identitas Sonic Point sendiri, misalnya login/token Sonic Point atau contract trust lain yang kita kontrol.

## Goals / Non-Goals

**Goals:**
- Menghapus kebutuhan `provider init` dari workflow customer normal.
- Menjadikan Sonic Point API sebagai satu-satunya layer yang memegang provider secret cloud.
- Mempertahankan local-first endpoint execution di CLI sambil memindahkan persistence dan AI-provider calls ke Sonic Point server.
- Menyediakan contract yang jelas untuk report sync, AI payload generation, dan provider-backed processing melalui Sonic Point API.
- Menyiapkan fondasi untuk multi-tenant customer usage tanpa membocorkan provider secret.

**Non-Goals:**
- Tidak mendesain penuh implementasi server Sonic Point di repo ini.
- Tidak menghapus project execution config seperti base URL backend target atau login credential aplikasi target.
- Tidak membangun zero-trust anonymous public API tanpa auth/rate-limit; itu di luar scope.
- Tidak mengubah scanner lokal menjadi layanan cloud.

## Decisions

### CLI berkomunikasi dengan Sonic Point API, bukan langsung dengan Supabase/Gemini

Untuk workflow customer-facing:
- `report` mengirim runtime session/result ke Sonic Point API
- Sonic Point API yang menulis ke Supabase
- AI-backed generation customer juga dapat didelegasikan ke Sonic Point API

CLI tetap menjadi executor lokal untuk request ke backend target, tetapi tidak lagi menjadi owner provider secret maupun direct provider client untuk mode cloud.

Rationale: hanya arsitektur ini yang benar-benar memungkinkan customer "tinggal pakai" tanpa setup provider secret.

Alternative considered: bundle provider secret ke binary CLI. Rejected karena secret akan tetap terdistribusi ke customer dan mudah diekstrak.

### Sonic Point auth menggantikan provider auth di mesin customer

Customer tidak lagi perlu `provider init`. Sebagai gantinya, jika diperlukan, CLI hanya mengelola auth terhadap Sonic Point service sendiri, misalnya:
- `sonic-point login`
- saved Sonic Point access token
- project/workspace binding

Rationale: customer boleh authenticated ke produk kita, tetapi tidak boleh perlu tahu secret internal provider yang kita gunakan di belakang layar.

Alternative considered: tanpa auth sama sekali di customer. Rejected untuk production karena berisiko abuse, spam, dan tidak ada multi-tenant ownership boundary.

### Jalur lokal tetap ada sebagai fallback/dev mode

Repo ini sudah punya direct provider plumbing. Desain baru perlu membedakan:
- managed customer mode: pakai Sonic Point API proxy
- internal/dev/override mode: direct provider flow masih bisa ada untuk development atau self-hosted cases

Managed mode harus menjadi default UX untuk customer. Direct mode menjadi explicit override, bukan default contract.

Rationale: ini memberi path transisi bertahap tanpa memblokir local development internal tim.

Alternative considered: hapus langsung semua direct provider support. Rejected karena rollout akan lebih sulit dan internal tooling bisa ikut patah.

### Report menjadi cloud ingestion surface utama

Perubahan paling natural dimulai dari `report`, karena command ini memang sudah diposisikan sebagai jalur result publishing. Contract awal yang perlu didefinisikan:
- CLI mengumpulkan runtime session lokal
- CLI mengirim session itu ke Sonic Point API
- API merespons dengan status ingest, project/dashboard reference, dan optional derived metadata

AI generation dan provider-backed enrichments lain dapat mengikuti pattern yang sama secara bertahap.

Rationale: report already maps cleanly to "publish these results", sehingga cocok sebagai surface pertama untuk proxy mode.

Alternative considered: mulai dari semua AI/send path sekaligus. Rejected karena scope terlalu besar untuk change awal.

### Provider init dipensiunkan dari customer docs

`provider init` tidak boleh lagi menjadi bagian dari onboarding customer. Jika command itu tetap dipertahankan, posisinya harus jelas sebagai:
- internal mode
- self-hosted mode
- explicit legacy/dev override

Rationale: kalau command itu tetap tampil sebagai onboarding normal, maka boundary produk masih membingungkan.

Alternative considered: tetap menampilkan provider init sebagai setup umum. Rejected karena bertentangan dengan tujuan change ini.

## Risks / Trade-offs

- [Butuh backend Sonic Point service yang belum ada di repo ini] -> Definisikan contract CLI terlebih dulu agar server implementation bisa berjalan paralel.
- [Menambah dependency jaringan ke Sonic Point API] -> Pertahankan local execution dan buat error handling yang jelas ketika cloud ingest unavailable.
- [Mode managed vs direct bisa membingungkan] -> Jadikan managed mode default, direct mode explicit override dengan docs khusus internal.
- [Auth Sonic Point menambah langkah untuk customer] -> Itu masih jauh lebih aman dan tepat daripada meminta customer memegang provider secret.

## Migration Plan

1. Definisikan cloud proxy contract untuk report/session ingest.
2. Tambahkan Sonic Point API client di CLI.
3. Ubah `report` customer flow agar default ke Sonic Point API proxy.
4. Tandai `provider init` sebagai internal/dev mode, bukan onboarding customer.
5. Ubah docs supaya customer hanya setup auth Sonic Point, bukan provider credential.
6. Setelah server tersedia, perluas pattern ini ke AI-backed flows yang relevan.

## Open Questions

- Bentuk auth customer ke Sonic Point mau berupa login session, API token user, atau workspace token?
- Apakah `report` saja yang dipindah dulu, atau AI payload generation juga langsung masuk phase pertama?
- Bagaimana contract offline mode ketika Sonic Point API unavailable: queue lokal, skip cloud ingest, atau hard fail?
