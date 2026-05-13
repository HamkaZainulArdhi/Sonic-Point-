## Context

Fitur `send` saat ini masih berfungsi sebagai GET smoke runner walaupun CLI sudah membuka surface `--method` dan `--all`. Begitu method non-GET dijalankan, problem utamanya bukan filter method, tetapi bagaimana request direncanakan: login tetap dipakai, path dinamis harus di-resolve, payload harus valid, dan request destructive tidak boleh dieksekusi secara buta.

Sonic Point sudah punya jembatan `endpoint <-> schema` melalui scanning endpoint dan schema extraction. Itu berarti struktur payload seharusnya tidak ditebak oleh LLM. Struktur request harus berasal dari hasil scanner, lalu LLM boleh dipakai hanya untuk mengisi sample value yang masuk akal ketika nilai contoh tidak bisa diturunkan secara deterministik.

## Goals / Non-Goals

**Goals:**
- Menjadikan `send --method POST`, `send --method PUT`, dan `send --all` benar-benar mengirim request ke server.
- Mempertahankan flow login existing sebagai sumber `baseUrl`, `token`, dan konfigurasi token field, tetapi menyimpannya lewat setup awal agar reusable.
- Menjadikan schema sebagai source of truth untuk field payload request.
- Menambahkan request planning yang memisahkan `GET`, `POST`, `PUT`, dan `DELETE`.
- Menambahkan fallback yang jelas saat payload atau path parameter tidak bisa di-resolve otomatis.

**Non-Goals:**
- Tidak memindahkan source of truth payload ke LLM.
- Tidak mewajibkan koneksi ke provider LLM agar `send` tetap bisa berjalan.
- Tidak mencoba menyelesaikan semua pola payload kompleks, nested object, atau business workflow dalam v1.
- Tidak mengubah login flow yang sudah ada menjadi sistem auth baru.

## Decisions

### Schema menjadi source of truth payload

Payload untuk `POST` dan `PUT` harus dibangun dari endpoint yang sudah linked ke schema. Required fields, type, format, dan constraints berasal dari hasil `scanSchemas()` dan linker schema, bukan dari tebakan model.

Rationale: ini satu-satunya cara menjaga request planner tetap deterministik dan bisa dijelaskan.

Alternative considered: LLM menebak payload langsung dari endpoint name. Rejected karena rapuh dan tidak bisa dijadikan dasar smoke test yang bisa diulang.

### LLM hanya sebagai value generator opsional

Jika integrasi Gemini dipakai, perannya hanya mengisi nilai contoh untuk field yang sudah diketahui strukturnya, misalnya email, password, nama, tanggal, atau enum value yang masuk akal.

Rationale: LLM kuat untuk mengisi contoh data, bukan untuk menentukan shape payload.

Alternative considered: menjadikan LLM wajib untuk semua write request. Rejected karena membuat `send` bergantung ke jaringan dan provider, serta memperlemah mode offline/manual.

### Request planner dipisah per method

Runner perlu punya planner berbeda:
- `GET`: resolve path lalu kirim request
- `POST`: build payload dari schema lalu kirim request
- `PUT`: resolve path, build payload dari schema, lalu kirim request
- `DELETE`: resolve path, terapkan safety gate, lalu kirim request

Rationale: kebutuhan tiap method beda dan jangan dipaksa masuk ke satu flow GET-centric.

Alternative considered: satu executor generik dengan banyak `if` inline. Rejected karena cepat jadi sulit diuji dan sulit dijaga.

### Login flow existing tetap jadi preflight utama, tetapi diinisialisasi sekali

Konfigurasi `baseUrl`, `loginEndpoint`, `email`, `password`, `tokenField`, dan token opsional disimpan lewat `sonic-point init` pada file konfigurasi project. Saat `send` berjalan, runner harus:
- memakai token tersimpan jika tersedia
- kalau token belum ada, memakai login config tersimpan untuk login otomatis
- menyimpan token hasil login agar sesi berikutnya tidak perlu prompt ulang

Rationale: flow auth existing tetap dipakai, tetapi prompt berulang dipindahkan ke setup awal agar CLI nyaman dipakai berkali-kali.

### Write request butuh fallback yang eksplisit

Saat schema tidak tersedia, field tidak lengkap, atau path parameter gagal di-resolve, runner harus:
- minta input manual, atau
- skip endpoint dengan alasan yang jelas

Rationale: smoke test write method butuh transparansi saat planner tidak punya cukup data.

## Risks / Trade-offs

- **Schema tidak lengkap atau tidak ketemu** -> Fallback ke input manual atau skip dengan reason yang eksplisit.
- **LLM value generation menghasilkan data yang tidak cocok domain** -> Jadikan opsional dan selalu bangun shape payload dari schema lebih dulu.
- **DELETE dan write request punya efek samping** -> Tambahkan safety gate atau konfirmasi untuk request destruktif.
- **PUT sering butuh existing entity state** -> Gunakan resolver path yang sudah ada dan update payload minimal dulu, jangan kejar patch semantics penuh di v1.
- **Ketergantungan login untuk endpoint publik** -> Tetap reuse login existing dulu, lalu optimasi auth-aware flow di change terpisah bila perlu.

## Migration Plan

1. Pecah GET-only runner menjadi request planner multi-method.
2. Tambahkan payload builder berbasis schema.
3. Sambungkan value generation opsional ke Gemini tanpa menjadikan LLM source of truth.
4. Tambahkan fallback manual/skip untuk unresolved payload atau path.
5. Verifikasi `send --method POST` dan `send --all` terhadap fixture atau backend contoh.

## Open Questions

- Apakah Gemini integration wajib aktif untuk write requests, atau hanya fallback ketika sample value lokal tidak cukup?
- Untuk `DELETE`, apakah perlu konfirmasi eksplisit setiap kali atau cukup satu guard untuk sesi `send --all`?
- Untuk `PUT`, apakah payload default harus full-body dari schema atau partial-body minimal?
