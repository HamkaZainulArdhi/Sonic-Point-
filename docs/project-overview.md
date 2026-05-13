# Project Overview

Sonic Point adalah tool untuk membantu tim backend dan frontend memahami API project melalui testing endpoint, session report, dan penyimpanan hasil ke Supabase.

## Tujuan Produk

- Menemukan endpoint backend secara otomatis.
- Menjalankan testing endpoint dari CLI.
- Menyimpan hasil testing sebagai session report.
- Menyediakan halaman web untuk melihat satu session report berdasarkan URL.
- Membuat data hasil testing mudah dipakai tim FE.

## Prinsip Produk

- Local-first: eksekusi endpoint tetap terjadi di mesin user.
- Session-first: hasil report dibaca per session, bukan hanya state endpoint terbaru.
- Data-friendly: hasil test disimpan dalam bentuk yang mudah dirender FE.
- Optional publish: hasil report dipublish setelah testing selesai.

## Alur Penggunaan

1. User menjalankan `sonic-point init` untuk menyiapkan konfigurasi project.
2. user menjalankan `sonic-point scan` scan semua endpoint di project ini
 User menjalankan `sonic-point send` untuk testing endpoint.
2. User menjalankan `sonic-point send` untuk testing endpoint.
3. User menjalankan `sonic-point report` untuk membuat session report.

4. CLI menampilkan URL report session.
5. FE membuka URL tersebut dan membaca data session dari Supabase.

## Struktur Data

### `report_sessions`
Satu row mewakili satu session report. Isinya ringkasan level session seperti project, waktu publish, dan total hasil.

### `report_session_results`
Satu row mewakili satu hasil endpoint di dalam session tersebut. Isinya method, path, status, latency, payload, response preview, dan error bila ada.

### `endpoints`
Registry endpoint terbaru untuk kebutuhan katalog endpoint global.

### `endpoint_examples`
Contoh payload dan response terbaru per endpoint.

## Mapping untuk FE

FE membaca `sessionId` dari URL:

```text
/report/session/:sessionId
```

Lalu:

- `report_sessions.id` dipakai untuk header session.
- `report_session_results.session_id` dipakai untuk daftar hasil endpoint.

Jika perlu satu query, FE dapat memakai view session page yang dibangun dari dua tabel tersebut.

## Output yang Diharapkan

Setelah `report` sukses, user mendapat:

- session URL
- summary hasil testing
- halaman web yang bisa dibagikan ke tim FE

## Batasan

- Tidak membahas kode sumber secara eksplisit.
- Tidak berfokus ke implementasi internal.
- Fokus pada alur produk, data, dan pengalaman penggunaan.
