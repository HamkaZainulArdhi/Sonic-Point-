## Why

Fitur `send` yang baru terlalu ramai, membingungkan, dan menampilkan terlalu banyak detail teknis yang tidak membantu user saat menjalankan request. Selain itu, request generation saat ini masih bertumpu pada fallback hardcoded yang membuat fitur AI terasa palsu dan tidak benar-benar memanfaatkan schema serta source snippets.

## What Changes

- Sederhanakan output default `send` menjadi ringkas dan error-first.
- Hapus panel `HEADERS`, `TIMING`, dan box ASCII yang membuat CLI terasa berisik dan tidak rapi.
- Batasi output default menjadi empat section saja: `AI Analysis`, `Request`, `Response`, dan `Status`.
- Pastikan `AI Analysis` hanya tampil jika benar-benar berasal dari respons Gemini, bukan dari kalimat fallback hardcoded.
- **BREAKING** Hapus request payload builder hardcoded sebagai jalur utama untuk write methods.
- Ubah request planning agar payload dibuat oleh Gemini dengan konteks schema dan source snippets yang relevan.
- Gunakan schema sebagai constraint struktural dan source snippets sebagai context perilaku, bukan sebagai output yang langsung diprint ke user.
- Simpan fallback non-AI hanya sebagai recovery path internal ketika Gemini tidak tersedia, dan jangan dipresentasikan sebagai “AI Analysis”.

## Capabilities

### New Capabilities
- `send-output-simplification`: Mengatur ulang UX output `send` agar ringkas, rapi, dan fokus pada informasi yang benar-benar dibutuhkan user.
- `send-ai-request-generation`: Mengubah request generation `send` agar ditentukan oleh Gemini menggunakan schema dan snippets, bukan payload hardcoded.

### Modified Capabilities

None.

## Impact

- [src/tester.ts](D:/SONICPOINT/src/tester.ts) perlu dirombak agar request planning tidak lagi bergantung pada deterministic hardcoded payload sebagai jalur utama.
- [src/renderer/sendDevtoolRenderer.ts](D:/SONICPOINT/src/renderer/sendDevtoolRenderer.ts) perlu disederhanakan secara signifikan.
- Flow integrasi `send` perlu menarik schema dan snippets relevan sebelum memanggil Gemini.
- Test `send` perlu diubah agar memverifikasi AI-generated request dan output CLI yang lebih ringkas.
