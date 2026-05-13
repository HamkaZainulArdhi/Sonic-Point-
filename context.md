### 1. PROJECT OVERVIEW

Proyek ini adalah CLI tool Node.js/TypeScript bernama **sonic-point** [ASUMSI: nama final yang paling konsisten dari state terakhir], yang memindai source code backend untuk menemukan, mengelompokkan, dan nanti mengeksekusi API endpoint secara otomatis. Intinya bukan sekadar “print route”, tapi membangun **API intelligence engine** berbasis static analysis untuk backend project modern, terutama Express.js.

---

### 2. CORE GOAL

Tujuan utamanya adalah membuat tool npm yang bisa:

* membaca struktur project backend langsung dari source code,
* memahami routing secara nyata,
* mengelompokkan endpoint per file/fitur,
* lalu di tahap berikutnya bisa melakukan auth login, inject bearer token, dan mengirim request endpoint otomatis.

Arah besarnya adalah: **scan → pahami graph routing → dokumentasi/testing otomatis → AI context-aware analysis**.

---

### 3. PROBLEM BEING SOLVED

Masalah yang ingin diselesaikan:

* developer sering punya banyak endpoint tersebar di banyak file,
* dokumentasi API sering manual dan cepat basi,
* route Express sering modular, nested, dan tidak mudah dipetakan hanya dari nama file,
* testing endpoint satu per satu itu lambat,
* AI biasa tidak paham konteks API project tanpa data terstruktur,
* tool yang ada sering hanya generik, tidak memahami routing graph backend secara nyata.

Tool ini dibuat supaya source code backend bisa dibaca seperti “peta API” yang hidup.

---

### 4. KEY IDEAS & CONCEPTS

* Endpoint scanning harus berbasis **behavior/structure**, bukan nama file.
* Jangan terlalu bergantung pada nama seperti `routes`, `api`, atau `router`; itu boleh jadi prioritas, tapi bukan sumber kebenaran utama.
* Source of truth harus dari AST parsing:

  * `app.use('/api/x', router)`
  * `router.use('/y', childRouter)`
  * `router.get('/path')`
  * `router.route('/path').post(...)`
* Scanner harus membangun **route graph**, bukan hanya daftar endpoint mentah.
* Output endpoint idealnya dikelompokkan per file agar mudah dibaca.
* Endpoint final harus menggabungkan prefix bertingkat:

  * `app.use('/api/lahan', lahanRoutes)`
  * `router.get('/:lahanId')`
  * menjadi `/api/lahan/:lahanId`
* Scanner aktif lebih penting daripada raw discovery:

  * file yang hanya punya `router.post(...)` tapi tidak ter-mount tidak dianggap endpoint aktif.
* Di tahap berikutnya, scanner akan dipakai sebagai dasar untuk:

  * docs generator,
  * Postman generator,
  * OpenAPI generator,
  * smoke test,
  * auth-aware endpoint execution,
  * AI summarization.

---

### 5. FEATURES / FUNCTIONALITY

Fitur yang sudah dibahas / direncanakan:

1. **Endpoint Scanner**

   * scan semua file `.js`/`.ts`
   * parse route Express
   * resolve prefix dari `app.use` dan `router.use`
   * support nested router
   * support `require()` dan `import`
   * support `.route()` chaining
   * support middleware/controller mapping
   * group output per file

2. **Auth-aware Request Sender**

   * user input login manual via CLI
   * tool login ke endpoint auth
   * ambil JWT otomatis dari response field yang ditentukan user
   * inject `Authorization: Bearer <token>`
   * send endpoint, awalnya fokus GET dulu

3. **Command-based CLI**

   * `scan`
   * `send`
   * `report`
   * 'help'

4. **Grouping Output**

   * endpoint ditampilkan per file route, bukan list mentah satu baris semua

5. **Future Intelligence Layer**

   * detect auth requirement
   * detect middleware
   * detect controller
   * detect validation schema
   * detect dead route / unmounted route
   * generate API docs
   * generate request examples
   * auto smoke testing

---

### 6. TECHNICAL DIRECTION

**Tech stack yang sudah disebut / dipakai:**

* Node.js
* TypeScript
* `@babel/parser`
* `@babel/traverse`
* `chalk`
* `commander`
* `inquirer`
* `tsx`
* `fetch` native Node
* npm package publishing / `npm link`

**Arsitektur yang dipakai:**

* `discovery` → cari semua file code
* `parser` → AST parsing file
* `resolver` → resolve import path dan nested route graph
* `renderer` → output CLI
* `tester/executor` → kirim request endpoint [untuk tahap send]

**Pola coding yang dipilih:**

* awalnya sempat 1 file, lalu dipisah modular
* scanner harus pure logic: return data, jangan render langsung
* CLI layer hanya mengatur command
* output dan execution dipisah dari analysis
* design mengarah ke “core engine + command layer”

**Keputusan penting:**

* scanner tidak boleh terlalu bergantung naming
* semua `.js` dan `.ts` di-scan
* entry file dideteksi dari file yang punya mount (`app.use` / `router.use`) [ASUMSI: kemudian bisa ditingkatkan lebih cerdas]
* route resolution mengikuti graph routing, bukan filename

---

### 7. USER PREFERENCES & STYLE

Dari percakapan, gaya kerja user:

* suka hasil yang praktis dan bisa langsung dipakai,
* tidak suka jawaban yang terlalu mengiyakan tanpa kritik,
* ingin penjelasan yang realistis dan langsung ke inti,
* senang membangun dari MVP lalu bertahap naik kelas,
* suka eksplorasi konsep sampai bisa dijalankan nyata,
* prefer solusi yang scalable, bukan cuma “hack cepat”,
* ingin tool-nya terasa profesional dan berguna untuk developer lain.

User juga cenderung:

* berpikir produk dulu, bukan hanya kode,
* ingin command-line UX yang jelas,
* suka fitur yang “naik kelas” secara bertahap,
* ingin AI dipakai setelah fondasi deterministic kuat.

---

### 8. CURRENT STATE

State proyek saat ini:

* project sudah beralih ke TypeScript,
* `scanner.ts` sudah dibuat modular dan dapat:

  * scan file code,
  * parse AST,
  * resolve nested routing,
  * menggabungkan prefix route,
  * mengelompokkan endpoint per file,
* output endpoint sudah bisa tampil per route file,
* route scanning sudah tidak lagi bergantung nama file,
* mendukung `import`, `require`, `app.use`, `router.use`, `router.get/post/...`, dan `router.route().method()`,
* scanner sudah dipisahkan dari renderer,
* `scanEndpoints()` sudah diarahkan untuk mengembalikan data endpoint, bukan render langsung,
* command CLI sedang disiapkan untuk beberapa subcommand,
* ada rencana auth login manual di CLI untuk testing GET endpoint.

Masalah terakhir yang muncul:

* command binary sempat tidak dikenali karena mismatch antara:

  * `package.json.name`
  * `bin` command name
  * path output build (`dist/bin/index.js` vs `dist/bin/cli.js`)
* nama package/command terakhir tampak bergeser antara `sonic-point` dan `sonic-point`; state yang paling konsisten di file terakhir adalah **sonic-point** [ASUMSI].

---

### 9. NEXT POSSIBLE STEPS

Langkah logis berikutnya:

1. **Rapikan naming final**

   * samakan `package.json.name`
   * samakan `bin` command
   * samakan file entry CLI
   * pastikan build output path cocok

2. **Bikin command CLI yang stabil**

   * `sonic-point scan`
   * `sonic-point send --method (get/post/put/delete)`
   * `sonic-point send --all`
   * `sonic-point report`
   * `sonic-point help`

3. **Selesaikan auth-aware sender**

   * prompt base URL
   * prompt login endpoint
   * prompt field token
   * fetch token
   * inject bearer token ke GET requests


5. **Lanjutkan intelligence layer**

   * middleware detection lebih detail
   * controller tracing
   * validation schema detection
   * auth inference
   * dead route detection

6. **Baru tambah AI layer**

   * docs endpoint generation
   * request generation

---

### 10. IMPORTANT NOTES FOR AI AGENT

* Jangan balik ke pendekatan yang terlalu bergantung pada nama file.
* Source of truth harus AST + route graph, bukan regex sederhana.
* Endpoint yang dianggap valid adalah endpoint yang benar-benar terhubung ke entry routing graph.
* Scanner harus return data, bukan langsung render.
* Output harus dikelompokkan per file route agar enak dibaca manusia.
* Untuk execution, mulai dari GET-only + bearer token manual login dulu.
* Jangan otomatis ke AI dulu sebelum graph analysis stabil.
* Saat mengubah CLI, pastikan:

  * nama package,
  * nama binary,
  * path `bin`,
  * path `dist`
    semuanya konsisten.
* Prefer command-style CLI (`scan`, `send`, `report`) dibanding `npm run` untuk penggunaan end-user.
* Keep architecture modular walau sempat ada eksperimen single-file; modular adalah arah final yang benar.
