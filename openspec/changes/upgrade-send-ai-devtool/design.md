## Context

Perubahan sebelumnya sudah membuat `send` mampu menjalankan `GET`, `POST`, `PUT`, dan `DELETE`, memakai konfigurasi auth yang tersimpan, serta membangun payload dari endpoint-to-schema bridge. Itu memberi fondasi execution yang benar, tetapi pengalaman tool masih belum terasa seperti intelligent API DevTool.

Target perubahan ini adalah menjadikan `send` terasa seperti gabungan request sender, API understanding assistant, dan CLI DevTool. Gemini tidak boleh dipakai untuk menebak shape payload secara liar; ia harus diberi context kaya dari endpoint, schema, required fields, validation rules, dan response error. Di saat yang sama, output CLI harus terasa eksplisit dan inspectable, bukan raw console log biasa.

## Goals / Non-Goals

**Goals:**
- Menggunakan Gemini untuk menghasilkan payload write-method dengan prompting yang schema-aware.
- Menampilkan AI reasoning, endpoint summary, expected response, dan auth assumption langsung di CLI.
- Menampilkan request dan response dengan layout DevTool-style yang mudah dibaca.
- Menambahkan risk detection dan warning untuk mutation/destructive endpoint.
- Menambahkan auto-retry terbatas ketika response menunjukkan validation error yang bisa diperbaiki.

**Non-Goals:**
- Tidak memindahkan source of truth request shape dari schema ke LLM.
- Tidak membuat retry loop tanpa batas.
- Tidak mencoba memahami semua kemungkinan business rule dari backend.
- Tidak mengganti `send` menjadi GUI; output tetap CLI-native.

## Decisions

### Schema tetap source of truth, Gemini jadi planner dan filler

Gemini harus diberi:
- endpoint
- method
- linked schema
- required fields
- type/format/constraint
- auth context

Gemini lalu menghasilkan:
- payload candidate
- reasoning
- endpoint summary
- expected response hypothesis

Rationale: payload yang benar harus dimulai dari struktur yang deterministic. AI dipakai untuk reasoning dan value generation, bukan menggantikan schema bridge.

Alternative considered: AI menerima prompt “generate request body for POST /foo”. Rejected karena terlalu miskin konteks dan hasilnya akan random.

### Split output into execution panels

CLI output harus dipecah menjadi panel yang konsisten:
- `AI Analysis`
- `REQUEST`
- `RESPONSE`
- `HEADERS`
- `STATUS`
- `TIMING`

Rationale: user perlu bisa menginspeksi hasil seperti di Postman, tetapi dalam terminal. Struktur panel juga memudahkan testing snapshot dan parsing mental.

Alternative considered: tetap menggunakan log baris tunggal. Rejected karena tidak memberi wow factor dan sulit dibaca saat payload/response besar.

### Risk detection sebelum request dieksekusi

Method `POST`, `PUT`, `PATCH`, dan `DELETE` harus ditandai sebagai mutation. `DELETE` dan endpoint bernama destructive harus memunculkan warning yang jelas sebelum execute.

Rationale: tool yang terlihat matang harus mengerti efek samping, bukan hanya bisa menembak endpoint.

Alternative considered: warning hanya untuk DELETE. Rejected karena banyak POST/PUT juga bisa destruktif atau irreversible.

### Retry hanya untuk error yang bisa dipahami

Auto-retry hanya boleh jalan ketika:
- response status menunjukkan validation/client error
- response body memberi sinyal yang bisa dipetakan ke field error
- retry count masih di bawah limit

Gemini menerima payload sebelumnya + error response lalu mencoba memperbaiki request.

Rationale: ini memberi agentic behavior tanpa membuat tool tidak terkontrol.

Alternative considered: retry semua 4xx. Rejected karena bisa memperburuk side effects dan noisy.

### Integrasi auth/config lama tetap dipakai

`sonic-point init` dan config tersimpan tetap jadi sumber `baseUrl`, auth endpoint, credential, token field, dan token reuse. Perubahan AI DevTool dibangun di atas flow itu, bukan menggantinya.

Rationale: jangan bongkar layer yang sudah stabil hanya untuk menambah AI UX.

## Risks / Trade-offs

- **AI payload melanggar domain rule yang tak tertulis** -> batasi dengan schema-aware prompting, tampilkan reasoning, dan gunakan retry terbatas.
- **Verbose output membuat CLI terlalu ramai** -> gunakan panel konsisten dan ringkas, serta pertimbangkan truncation untuk body besar.
- **Mutation warning terlalu sering** -> fokuskan wording yang kuat pada destructive endpoint, dan ringankan warning untuk write request biasa.
- **Retry bisa mengeksekusi operasi ganda** -> batasi retry ke validation-style failures sebelum operasi sukses terjadi.
- **Ketergantungan Gemini** -> sediakan fallback deterministic bila env Gemini tidak tersedia atau request AI gagal.

## Migration Plan

1. Tambahkan AI prompt builder berbasis endpoint/schema context.
2. Tambahkan renderer panel untuk request/response/reasoning.
3. Tambahkan risk detector sebelum execution.
4. Tambahkan retry controller untuk validation error.
5. Verifikasi mixed-method execution tetap berjalan dengan config auth existing.

## Open Questions

- Nama env final perlu dipastikan konsisten: `GEMINI_API`, `GEMINI_API_KEY`, atau keduanya didukung?
- Apakah warning mutation selain `DELETE` butuh konfirmasi eksplisit, atau hanya highlight visual?
- Berapa retry maksimum yang dianggap aman untuk v1: 1 atau 2?
