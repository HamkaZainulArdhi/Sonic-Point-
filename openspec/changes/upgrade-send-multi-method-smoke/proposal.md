## Why

Fitur `send` saat ini terlihat mendukung filter method, tetapi runner di bawahnya masih GET-only sehingga `send --method POST` atau `send --all` belum benar-benar mengirim request untuk method non-GET. Perubahan ini dibutuhkan agar smoke testing CLI konsisten dengan contract command yang sudah diekspos ke user dan tetap memakai konfigurasi login yang sudah ada.

## What Changes

- Upgrade runner `send` agar dapat mengirim request untuk `GET`, `POST`, `PUT`, dan `DELETE` melalui `send --method <METHOD>` dan `send --all`.
- Tambahkan `sonic-point init` untuk menyimpan `baseUrl`, `loginEndpoint`, `email`, `password`, `tokenField`, dan token opsional agar bisa dipakai ulang.
- Pertahankan flow login yang sudah ada sebagai sumber `baseUrl`, `token`, dan `tokenField`, tetapi gunakan konfigurasi hasil `init` agar prompt login tidak terulang setiap sesi.
- Tambahkan request planning per method, termasuk dynamic path resolution dan request body generation untuk method yang membutuhkan payload.
- Gunakan schema yang sudah discan untuk membangun payload minimal yang valid ketika memungkinkan.
- Tambahkan guard untuk method destructive agar `DELETE` dan write requests tidak dieksekusi secara buta tanpa data yang bisa dipakai.
- Pertahankan mode default saat `send` tanpa opsi tetap fokus ke smoke test aman, dengan perilaku yang jelas dan terdokumentasi.

## Capabilities

### New Capabilities
- `send-multi-method-smoke`: Menjalankan smoke test request multi-method dari hasil endpoint scan, dengan reuse konfigurasi login, payload generation dasar, dan dynamic path resolution.

### Modified Capabilities

None.

## Impact

- `src/cli.ts` perlu menjaga contract `send --method` dan `send --all` agar sinkron dengan executor.
- `src/init.ts` dan file konfigurasi project perlu ditambahkan untuk reusable auth setup.
- `src/tester.ts` perlu dipecah dari GET-only runner menjadi request planner multi-method.
- `src/schemaExtractor.ts`, `src/apiGraph.ts`, atau helper terkait schema mungkin perlu dipakai ulang untuk payload minimal.
- Output hasil test perlu menjelaskan request yang dijalankan, method, path ter-resolve, dan status result.
- Test coverage perlu mencakup GET, POST, PUT, DELETE, reuse login config, dan partial fallback saat payload atau param tidak bisa di-resolve.
