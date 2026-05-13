## Why

Fitur `send` sudah bisa menjalankan request multi-method, tetapi pengalaman pengguna masih terasa seperti request runner biasa. Perubahan ini dibutuhkan agar `send` naik kelas menjadi AI-powered API DevTool yang bisa memahami endpoint, menjelaskan alasan payload, memberi warning risiko, dan menampilkan request/response secara kaya langsung di CLI.

## What Changes

- Upgrade `send` agar payload request write-method dihasilkan oleh Gemini dengan konteks schema yang kaya, bukan sekadar sample deterministic.
- Tampilkan AI reasoning untuk menjelaskan mengapa payload tertentu dihasilkan, termasuk required fields, enum, auth assumption, dan endpoint purpose.
- Tambahkan risk detection sebelum eksekusi request, khususnya untuk mutation dan destructive endpoint seperti `DELETE`.
- Tambahkan tampilan CLI bergaya DevTool/Postman dengan section `REQUEST`, `RESPONSE`, `HEADERS`, `STATUS`, dan `TIMING`.
- Tambahkan AI endpoint summary yang menjelaskan tujuan endpoint, kemungkinan behavior, dan expected response.
- Tambahkan auto-retry berbasis validation error: baca error response, perbaiki payload lewat AI, lalu retry secara terkontrol.
- Gunakan environment Gemini yang sudah tersedia sebagai sumber integrasi AI untuk fitur `send`.

## Capabilities

### New Capabilities
- `send-ai-devtool`: Menjadikan `send` sebagai AI-assisted API execution tool dengan schema-aware Gemini prompting, reasoning display, risk warnings, DevTool-style request/response layout, dan retry berbasis validation error.

### Modified Capabilities

None.

## Impact

- `src/tester.ts` perlu naik dari request planner menjadi AI-aware execution engine.
- `src/cli.ts` dan `bin/index.ts` perlu mengekspos perilaku `send` baru tanpa memutus flow `init` dan config reuse yang sudah ada.
- Renderer CLI baru perlu ditambahkan untuk tampilan DevTool-style request/response.
- Integrasi Gemini perlu distandarkan terhadap environment project yang sudah tersedia.
- Test coverage perlu mencakup reasoning output, risk warning, response rendering, dan retry flow.
