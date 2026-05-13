import http from "node:http";
function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = "";
        req.on("data", (chunk) => {
            body += String(chunk);
        });
        req.on("end", () => {
            if (!body) {
                resolve({});
                return;
            }
            try {
                resolve(JSON.parse(body));
            }
            catch (error) {
                reject(error);
            }
        });
        req.on("error", reject);
    });
}
const server = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url?.startsWith("/dashboard/")) {
        const projectId = req.url.replace("/dashboard/", "") || "local-project";
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sonic Point Mock Dashboard</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #07111f;
        --panel: #0f1b2d;
        --panel-2: #13233b;
        --text: #e8f0ff;
        --muted: #9db1d1;
        --accent: #4fd1c5;
        --border: #223553;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        font-family: "Segoe UI", Arial, sans-serif;
        background:
          radial-gradient(circle at top right, rgba(79, 209, 197, 0.16), transparent 28%),
          linear-gradient(180deg, #08111d 0%, var(--bg) 100%);
        color: var(--text);
      }

      .wrap {
        max-width: 960px;
        margin: 0 auto;
        padding: 48px 24px 80px;
      }

      .hero {
        margin-bottom: 28px;
      }

      .eyebrow {
        display: inline-block;
        padding: 6px 10px;
        border: 1px solid var(--border);
        border-radius: 999px;
        color: var(--accent);
        font-size: 12px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      h1 {
        margin: 16px 0 10px;
        font-size: 40px;
        line-height: 1.1;
      }

      p {
        margin: 0;
        color: var(--muted);
        line-height: 1.7;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 16px;
        margin-top: 28px;
      }

      .card {
        background: linear-gradient(180deg, var(--panel) 0%, var(--panel-2) 100%);
        border: 1px solid var(--border);
        border-radius: 18px;
        padding: 20px;
      }

      .label {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--muted);
      }

      .value {
        margin-top: 10px;
        font-size: 24px;
        font-weight: 700;
      }

      code {
        color: var(--accent);
      }
    </style>
  </head>
  <body>
    <main class="wrap">
      <section class="hero">
        <span class="eyebrow">Mock Dashboard</span>
        <h1>Sonic Point Cloud Placeholder</h1>
        <p>This is only a local mock view for project <code>${escapeHtml(projectId)}</code>. The real dashboard will live in your Sonic Point Cloud app and should read persisted report data from your actual backend.</p>
      </section>

      <section class="grid">
        <article class="card">
          <div class="label">Project</div>
          <div class="value">${escapeHtml(projectId)}</div>
        </article>
        <article class="card">
          <div class="label">Purpose</div>
          <div class="value">Verify report publish wiring</div>
        </article>
        <article class="card">
          <div class="label">Status</div>
          <div class="value">Mock only</div>
        </article>
      </section>
    </main>
  </body>
</html>`);
        return;
    }
    if (req.method === "POST" && req.url === "/v1/report-sessions") {
        try {
            const payload = await readJsonBody(req);
            const session = payload.session || {};
            const projectId = session.projectId || "local-project";
            const resultCount = Array.isArray(session.results)
                ? session.results.length
                : 0;
            const sessionId = `session-${Date.now()}`;
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                syncedEndpoints: resultCount,
                syncedExamples: resultCount,
                dashboardUrl: `http://127.0.0.1:4010/dashboard/${projectId}`,
                projectRef: projectId,
                sessionId,
                reportUrl: `https://sider.hackathon.sev-2.com/report/session/${sessionId}`,
              }),
            );
            return;
        }
        catch (error) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({
                message: error instanceof Error ? error.message : "Invalid JSON payload",
            }));
            return;
        }
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Not found" }));
});
server.listen(4010, "127.0.0.1", () => {
    console.log("Sonic Point Cloud mock running at http://127.0.0.1:4010");
});
function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
