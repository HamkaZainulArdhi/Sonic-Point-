## Why

Isolasi credential di layer CLI sudah memperbaiki boundary keamanan dibanding project downstream, tetapi customer masih tetap diminta mengonfigurasi provider secret melalui `provider init`. Untuk pengalaman "tinggal pakai" yang benar, customer tidak boleh perlu mengetahui credential Gemini atau Supabase sama sekali; CLI harus berbicara ke Sonic Point API milik kita, dan server itulah yang mengelola provider cloud.

## What Changes

- Ubah integrasi provider dari model direct CLI-to-provider menjadi model CLI-to-Sonic Point API proxy.
- Tambahkan Sonic Point cloud execution client di CLI untuk mengirim report/session/result ke backend Sonic Point.
- Pindahkan tanggung jawab Supabase sync dan AI provider execution ke Sonic Point server layer.
- **BREAKING** Hentikan requirement `sonic-point provider init` untuk customer-facing workflow normal.
- Jadikan autentikasi customer, jika dibutuhkan, hanya terhadap Sonic Point service sendiri, bukan terhadap Supabase atau Gemini.
- Pertahankan CLI sebagai local-first executor: endpoint tetap dites lokal, tetapi persistence dan provider-backed enrichment dikirim ke Sonic Point API.

## Capabilities

### New Capabilities
- `cli-cloud-proxy-execution`: CLI mengirim report dan provider-backed requests ke Sonic Point API, sementara Sonic Point server yang menangani Supabase dan AI provider.

### Modified Capabilities

None.

## Impact

- [src/sync/syncEngine.ts](D:/SONICPOINT/src/sync/syncEngine.ts) perlu berhenti menganggap Supabase provider lokal sebagai jalur utama untuk customer workflow.
- [src/ai/geminiClient.ts](D:/SONICPOINT/src/ai/geminiClient.ts) perlu diposisikan ulang agar AI execution customer berjalan lewat Sonic Point API, bukan provider key lokal customer.
- Flow `report` dan provider-backed mode `send` perlu menambahkan client ke Sonic Point service.
- Dokumentasi provider setup perlu diubah: customer workflow tidak lagi mengandalkan `provider init`.
- Dibutuhkan kontrak request/response baru antara CLI dan Sonic Point server untuk report sync, AI generation, dan future observability features.
