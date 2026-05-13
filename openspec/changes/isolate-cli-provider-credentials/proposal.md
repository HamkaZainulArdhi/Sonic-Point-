## Why

Sonic Point saat ini masih terlalu jujur soal integrasi eksternal: walaupun CLI yang berbicara ke Gemini dan Supabase, project downstream tetap ikut diminta menyediakan credential provider. Itu membalik boundary keamanan yang benar dan membuat secret yang seharusnya hidup di layer CLI bocor ke environment project user.

## What Changes

- Pindahkan seluruh credential provider eksternal ke layer konfigurasi CLI, bukan lagi ke project yang sedang dianalisis atau dites.
- Tambahkan credential store milik Sonic Point sendiri untuk AI provider dan Supabase, terpisah dari `.env` project downstream.
- Jadikan CLI sebagai proxy execution layer untuk semua operasi yang menyentuh AI, Supabase, dan provider cloud lain di masa depan.
- **BREAKING** Hentikan requirement bahwa project user harus menyediakan `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, atau provider secret lain untuk memakai fitur CLI.
- Pertahankan project config hanya untuk intent execution lokal seperti base URL backend, login endpoint, credential aplikasi target, dan token sesi backend.
- Standarkan dokumentasi dan UX command agar user memahami bahwa provider credential dikonfigurasi sekali di CLI, bukan per project.

## Capabilities

### New Capabilities
- `cli-credential-isolation`: Isolasi seluruh credential AI dan cloud provider di layer CLI agar project downstream tidak pernah perlu mengetahui atau menyimpan secret provider.

### Modified Capabilities

None.

## Impact

- [src/ai/geminiClient.ts](D:/SONICPOINT/src/ai/geminiClient.ts) perlu berhenti membaca secret dari `.env` project aktif.
- [src/sync/supabaseProvider.ts](D:/SONICPOINT/src/sync/supabaseProvider.ts) perlu mengambil credential dari konfigurasi CLI, bukan env project.
- [src/config.ts](D:/SONICPOINT/src/config.ts) dan flow init/config perlu dipisah antara project execution config vs provider secret config.
- Dokumentasi sync dan AI usage perlu diubah agar tidak lagi meminta user project mengisi env provider.
- Test coverage perlu membuktikan bahwa CLI tetap bisa menjalankan AI/sync walaupun project target tidak memiliki env provider sama sekali.
