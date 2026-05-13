## Context

Implementasi `send` saat ini mencoba terlihat seperti DevTool penuh, tetapi hasilnya justru terlalu verbose. Header response framework, timing, box ASCII, dan panel-panel besar menutupi informasi inti yang sebenarnya dicari user: request apa yang dikirim, kenapa request itu dipilih, bagaimana respons server, dan apakah endpoint berhasil atau gagal.

Masalah yang lebih mendasar ada di request generation. Saat ini masih ada jalur deterministic hardcoded untuk membentuk payload. Itu berguna sebagai fallback teknis, tetapi tidak boleh menjadi wajah utama fitur AI. Kalau request tetap dibangun oleh rule hardcoded, maka `AI Analysis` menjadi kosmetik, bukan reasoning nyata.

## Goals / Non-Goals

**Goals:**
- Menjadikan output `send` default ringkas dan mudah dibaca.
- Menghapus elemen output yang tidak membantu kebanyakan user, terutama header dump, timing dump, dan box ASCII.
- Memastikan `AI Analysis` hanya muncul ketika benar-benar berasal dari Gemini.
- Mengganti hardcoded payload generation sebagai jalur utama dengan AI request generation berbasis schema dan source snippets.
- Menjaga schema tetap sebagai batas bentuk request, sementara snippets memberi konteks implementasi controller/service agar Gemini tidak random.

**Non-Goals:**
- Tidak menghapus seluruh fallback internal ketika Gemini unavailable.
- Tidak menampilkan source snippets mentah ke user di output default.
- Tidak membangun TUI interaktif penuh atau UI terminal yang kompleks.

## Decisions

### Default output menjadi plain structured blocks

Output `send` akan dirender sebagai section teks sederhana:
- `AI Analysis`
- `Request`
- `Response`
- `Status`

Tanpa box ASCII, tanpa panel `HEADERS`, tanpa panel `TIMING`.

Rationale: masalah user bukan kurang informasi, tapi terlalu banyak noise. Plain structured blocks lebih rapi dan lebih cepat discan.

Alternative considered: mempertahankan panel tetapi menyembunyikan sebagian isi. Rejected karena problem utamanya ada pada bentuk output, bukan hanya jumlah baris.

### AI Analysis hanya valid bila berasal dari Gemini

Kalau Gemini tersedia dan mengembalikan reasoning, tampilkan `AI Analysis`. Kalau Gemini tidak tersedia atau gagal, jangan tampilkan pseudo-analysis hardcoded. Sebagai gantinya, tampilkan status bahwa request memakai fallback internal atau request manual.

Rationale: fallback hardcoded yang dipresentasikan seperti reasoning AI adalah misleading.

Alternative considered: tetap tampilkan fallback reasoning dengan label AI. Rejected karena melanggar ekspektasi fitur.

### Request generation utama berasal dari Gemini dengan guardrail schema

Untuk `POST`, `PUT`, dan `PATCH`, `send` harus:
1. ambil linked schema,
2. ambil snippets relevan,
3. kirim context itu ke Gemini,
4. gunakan hasil Gemini sebagai candidate payload,
5. validasi shape-nya terhadap field schema yang diketahui.

Deterministic hardcoded payload hanya dipakai sebagai recovery path internal jika AI benar-benar unavailable. Recovery path ini tidak boleh menjadi perilaku utama dan tidak boleh dibungkus sebagai analisis AI.

Rationale: request yang terasa intelligent harus benar-benar lahir dari model dengan context project, bukan dari daftar `if/else` lokal.

Alternative considered: tetap pakai hardcoded draft lalu minta Gemini “memolesnya”. Rejected karena ini tetap membuat logic utama berasal dari hardcode.

### Snippet collection harus selektif dan internal

Gemini tidak perlu seluruh project. `send` cukup mengirim snippet relevan dari route/schema/controller/service yang terkait endpoint.

Rationale: memberi context yang cukup tanpa membuat prompt terlalu besar atau bocor ke output user.

Alternative considered: kirim seluruh source file. Rejected karena terlalu berat dan noisy.

## Risks / Trade-offs

- [Gemini tidak tersedia] -> fallback internal tetap ada, tetapi output harus jujur menyatakan bahwa request tidak dihasilkan AI.
- [Snippet yang diambil kurang relevan] -> batasi ke source yang terkait endpoint dan tambah ranking sederhana berdasar file/symbol relation.
- [Output terlalu ringkas untuk debugging] -> detail teknis bisa dipindah ke mode verbose nanti, bukan default output.
- [AI payload masih bisa salah domain] -> schema tetap menjadi constraint dan retry validation tetap dapat dipakai.

## Migration Plan

1. Hapus renderer box-style dan panel detail yang tidak dibutuhkan.
2. Buat renderer output ringkas default.
3. Ubah request planner agar Gemini menjadi jalur utama untuk write requests.
4. Tambahkan context builder ringan untuk schema + relevant snippets.
5. Pertahankan fallback internal, tetapi ubah labeling output agar tidak mengklaim itu analisis AI.

## Open Questions

- Apakah mode verbose perlu dipertahankan sebagai flag terpisah setelah output default disederhanakan?
- Berapa banyak snippet maksimum yang aman dikirim ke Gemini untuk v1?
