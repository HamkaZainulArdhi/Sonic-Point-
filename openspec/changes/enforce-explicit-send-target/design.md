## Context

Saat ini `send --method <METHOD>` diperlakukan sebagai filter atas hasil scan endpoint. Setelah filter diterapkan, runner mengeksekusi semua endpoint yang cocok. Perilaku ini masuk akal untuk smoke mode batch, tetapi tidak cocok untuk write methods atau AI-assisted execution karena satu command dapat memicu banyak request sekaligus.

Masalah utamanya bukan pada planner per method, melainkan pada contract CLI: `--method` masih ambigu antara "filter batch" dan "target eksekusi". Perubahan ini memperjelas contract tersebut dengan memaksa user menyebut path endpoint secara eksplisit ketika `--method` dipakai.

## Goals / Non-Goals

**Goals:**
- Menjadikan `send --method <METHOD> <ENDPOINT>` sebagai satu-satunya bentuk valid untuk eksekusi berbasis method.
- Memastikan satu command `send --method` hanya menjalankan satu endpoint.
- Menghasilkan error yang jelas bila endpoint target tidak diberikan atau tidak ditemukan.
- Mempertahankan `send --all` sebagai mode batch terpisah.

**Non-Goals:**
- Tidak mengubah workflow `scan`, schema extraction, atau endpoint discovery.
- Tidak menghapus `send --all`.
- Tidak mengubah planner internal GET/POST/PUT/DELETE selain seleksi target endpoint.
- Tidak menambah format selector baru seperti wildcard atau regex endpoint.

## Decisions

### `send --method` berubah menjadi selector tunggal, bukan filter batch

Argumen endpoint akan dibaca sebagai target final setelah `--method`, misalnya `send --method POST /api/lahan`. CLI harus memvalidasi bahwa tepat satu endpoint dari hasil scan cocok dengan kombinasi method dan path tersebut.

Rationale: ini menghilangkan ambiguitas dan membuat eksekusi write request lebih aman dan predictable.

Alternative considered: mempertahankan filter batch dan menambah prompt interaktif untuk memilih satu endpoint. Rejected karena tetap membuat command tidak deterministic dan kurang cocok untuk automation.

### `send --all` tetap menjadi mode batch eksplisit

Batch execution tetap diizinkan hanya ketika user memakai `--all`. Dengan begitu, eksekusi banyak endpoint tetap ada, tetapi harus dipilih secara sadar dan tidak tersirat dari `--method`.

Rationale: perilaku batch masih berguna untuk smoke testing, tetapi harus terpisah secara semantik dari targeted execution.

Alternative considered: menghapus `send --all`. Rejected karena tidak diminta user dan akan mengurangi capability yang masih valid untuk use case tertentu.

### Error contract dibuat eksplisit di layer CLI

Jika user memberi `--method` tanpa endpoint target, command harus gagal cepat dengan pesan:

`Error: endpoint target is required.`

dan menampilkan contoh penggunaan. Jika endpoint target diberikan tetapi tidak cocok dengan hasil scan, CLI harus gagal dengan pesan yang menjelaskan method dan path yang tidak ditemukan.

Rationale: validasi paling tepat dilakukan sebelum request planner berjalan agar tidak ada auth/login atau AI work yang terlanjur dieksekusi.

Alternative considered: fallback ke semua endpoint dengan method yang sama saat target kosong. Rejected karena itu justru perilaku yang ingin dihapus.

## Risks / Trade-offs

- **Breaking CLI behavior** -> Dokumentasikan bahwa `send --method` sekarang butuh endpoint target eksplisit.
- **User lama mengandalkan batch-by-method** -> Arahkan mereka ke `send --all` atau loop shell eksplisit jika memang ingin batch execution.
- **Path endpoint harus persis cocok dengan hasil scan** -> Error message harus cukup jelas agar user tahu bentuk path yang diharapkan.

## Migration Plan

1. Ubah parsing argumen `send` agar menerima endpoint target positional setelah `--method`.
2. Tambahkan validasi missing-target dan endpoint-not-found sebelum runner dimulai.
3. Ubah seleksi endpoint untuk `--method` dari filter array menjadi lookup tunggal.
4. Perbarui test CLI dan runner untuk contract baru.

## Open Questions

- Apakah perlu menambahkan alias flag seperti `--endpoint` di perubahan terpisah untuk menghindari positional argument ambiguity?
- Jika ada duplicate endpoint hasil scan dengan method + path yang sama, apakah command harus gagal atau memilih hasil pertama?
