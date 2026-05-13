## Context

Sonic Point menjalankan dua jenis integrasi yang secara arsitektur berbeda:

1. integrasi ke backend project target yang memang domain milik project user, seperti base URL aplikasi, login endpoint, akun aplikasi, dan bearer token hasil login;
2. integrasi ke provider milik CLI sendiri, seperti Gemini atau Supabase, yang hanya dipakai oleh Sonic Point untuk membantu reasoning, payload generation, atau cloud sync.

Saat ini boundary itu masih kabur. Gemini client dan Supabase sync masih membaca credential dari environment project aktif. Akibatnya project downstream ikut "menanggung" secret provider yang sebenarnya bukan milik project tersebut. Ini rawan kebocoran desain, memperumit onboarding, dan menyulitkan reuse CLI lintas banyak project.

Arsitektur yang benar adalah credential isolation: project user hanya memberi intent command dan execution context untuk backend lokalnya, sedangkan Sonic Point sendiri menyimpan dan memakai secret provider dari layer konfigurasi CLI.

## Goals / Non-Goals

**Goals:**
- Menjadikan Sonic Point pemilik tunggal credential AI dan cloud provider.
- Memisahkan storage config project-target dari storage config CLI-provider.
- Menghapus requirement env provider di project downstream untuk fitur AI dan Supabase sync.
- Menyediakan satu internal provider gateway sehingga semua call ke Gemini, Supabase, dan provider future berjalan lewat boundary yang sama.
- Mempertahankan auth/config project-target yang memang perlu untuk menguji backend user.

**Non-Goals:**
- Tidak memindahkan credential aplikasi target backend user ke layer global CLI; itu tetap milik project/target execution.
- Tidak membangun daemon network terpisah atau background service permanen.
- Tidak menambah multi-user secret sharing atau remote key vault pada fase ini.
- Tidak mengubah cara scanner membaca source code lokal project.

## Decisions

### Pisahkan dua kelas konfigurasi: project execution config vs CLI provider config

Tambahkan dua storage berbeda:
- project execution config untuk `baseUrl`, `loginEndpoint`, email/password aplikasi target, token field, dan token reuse backend target;
- CLI provider config untuk `geminiApiKey`, `supabaseUrl`, `supabasePublishableKey`/`anonKey`, dan provider credential future.

Project execution config tetap boleh lives per-project karena ia memang menjelaskan target backend yang dites. Provider config harus lives di home directory CLI, misalnya `~/.sonic-point/providers.json` atau path setara berbasis platform.

Rationale: dua jenis secret ini punya ownership berbeda. Menyatukannya di project root membuat boundary keamanan salah.

Alternative considered: tetap pakai env process global tanpa file provider config. Rejected karena tidak cukup eksplisit, sulit diinspeksi UX-nya, dan masih mudah tercampur dengan env project.

### Provider clients hanya boleh dibangun dari provider gateway milik CLI

Buat layer baru misalnya:
- `src/providers/providerConfig.ts`
- `src/providers/providerGateway.ts`

Gemini client, Supabase provider, dan provider future harus membaca credential melalui gateway ini, bukan langsung dari `process.env` project aktif.

Rationale: mencegah akses liar ke env project dan memberi satu titik kontrol untuk validasi, masking, fallback, dan future provider switching.

Alternative considered: patch setiap client satu per satu tanpa gateway. Rejected karena regresi mudah terulang dan standar boundary tidak enforcement-friendly.

### CLI setup provider dibuat eksplisit dan terpisah dari init project

Flow `sonic-point init` saat ini relevan untuk backend target. Provider credential perlu flow terpisah, misalnya:
- `sonic-point auth provider`
- `sonic-point provider init`
- atau subcommand sejenis yang khusus mengelola Gemini/Supabase credential.

Command ini menulis ke CLI provider config, bukan `.env` project.

Rationale: UX harus mencerminkan ownership. User perlu paham bahwa mereka sedang mengonfigurasi Sonic Point, bukan project target.

Alternative considered: overload `sonic-point init` dengan semua credential provider. Rejected karena akan mencampur target-backend setup dan CLI-provider setup dalam satu prompt yang membingungkan.

### Backward compatibility dibatasi sebagai migration path, bukan contract jangka panjang

Untuk fase transisi, CLI boleh:
1. memprioritaskan CLI provider config,
2. memberi warning jika provider env masih ditemukan di project,
3. optionally fallback sementara ke env lama agar rollout tidak langsung mematahkan semua workflow.

Tetapi contract baru harus jelas: env provider di project downstream adalah legacy compatibility path yang akan dihapus.

Rationale: migrasi perlu aman, tetapi desain akhir tidak boleh ambigu.

Alternative considered: hapus env lama langsung tanpa fallback. Rejected karena berisiko memutus user yang baru saja mengadopsi sync/AI.

### Report/send/sync tetap menjadi local-first executor, tetapi provider-facing

Command user tetap sederhana:
- `sonic-point send ...`
- `sonic-point report ...`

Project downstream tidak perlu tahu apakah CLI lalu berbicara ke Gemini atau Supabase. Semua komunikasi provider tetap dilakukan di layer CLI setelah command dipanggil.

Rationale: ini memenuhi model "Project User -> CLI -> Supabase / AI / API" tanpa membuat project menanggung secret provider.

Alternative considered: expose direct project-side SDK configuration. Rejected karena itu mengembalikan kebocoran boundary yang ingin dihapus.

## Risks / Trade-offs

- [Dua storage config bisa membingungkan user] -> Dokumentasikan dengan jelas: project config untuk backend target, provider config untuk Sonic Point.
- [Backward compatibility memperpanjang desain lama] -> Tambahkan warning eksplisit saat legacy env project dipakai dan targetkan removal bertahap.
- [Provider config global bisa sulit dipakai di CI] -> Sediakan override via CLI-owned env atau explicit config path untuk automation, tetapi tetap tidak berasal dari project target.
- [Refactor menyentuh beberapa modul sekaligus] -> Centralize lewat provider gateway agar perubahan tersebar tidak perlu dilakukan dua kali.

## Migration Plan

1. Tambahkan provider config store global milik CLI.
2. Tambahkan command setup provider yang menulis ke store itu.
3. Refactor Gemini dan Supabase agar hanya membaca dari provider gateway.
4. Tambahkan warning jika legacy env provider terdeteksi di project target.
5. Ubah docs supaya user tidak lagi diminta mengisi env provider di project.
6. Setelah migration window stabil, hapus fallback legacy env project.

## Open Questions

- Nama command provider setup final mau dibuat seperti apa agar tetap ringkas?
- Perlukah provider config dienkripsi lokal pada fase awal, atau plain JSON dengan permission filesystem cukup dulu?
- Untuk CI/headless usage, apakah override path/env CLI-level perlu masuk MVP atau fase berikutnya?
