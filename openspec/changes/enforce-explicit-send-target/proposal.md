## Why

Perilaku `send --method` saat ini mengeksekusi semua endpoint yang memiliki method yang sama dalam satu eksekusi. Saat AI analysis aktif, perilaku ini memicu terlalu banyak request, meningkatkan risiko rate limiting, memperbesar token usage, dan membuat hasil testing sulit dikontrol.

## What Changes

- **BREAKING** Ubah contract `send --method` agar endpoint target wajib ditulis secara eksplisit.
- Batasi `send --method` untuk mengeksekusi tepat satu endpoint per command.
- Tampilkan error yang jelas jika user memberi `--method` tanpa endpoint target.
- Pertahankan `send --all` sebagai workflow terpisah yang tetap dapat mengeksekusi banyak endpoint ketika user memang memilih mode itu.
- Pertahankan workflow scan dan discovery endpoint yang sudah ada; perubahan hanya berlaku pada jalur eksekusi `send --method`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `send-multi-method-smoke`: contract `send --method` berubah dari filter multi-endpoint menjadi eksekusi tunggal berbasis endpoint target eksplisit

## Impact

- `bin/index.ts` perlu mengubah parsing argumen `send` agar menerima endpoint target setelah `--method`.
- `src/tester.ts` atau request runner terkait perlu berhenti mengeksekusi semua endpoint dengan method yang sama saat `--method` dipakai.
- Validasi CLI perlu menolak `send --method <METHOD>` tanpa path endpoint.
- Test coverage `send` perlu menambahkan kasus endpoint tunggal, endpoint tidak ditemukan, dan missing endpoint argument.
