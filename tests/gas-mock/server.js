// 가짜 서버(gas-mock): 앱 파일을 보여 주고, 구글 Apps Script(Code.gs)를 메모리 속 가짜 시트 위에서 실행합니다.
// 실제 구글 시트에는 절대 연결하지 않습니다. config.js의 scriptUrl은 이 서버의 /exec 로 바꿔서 내보냅니다(파일 자체는 그대로).
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const { createGas } = require("./gas");

const ROOT = path.resolve(__dirname, "..", "..");
const PORT = +process.env.PORT || 4173;
const ORIGIN = "http://localhost:" + PORT;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".txt": "text/plain; charset=utf-8" };

let gas = createGas();

function body(req) {
  return new Promise(resolve => { let s = ""; req.setEncoding("utf8"); req.on("data", c => s += c); req.on("end", () => resolve(s)); });
}
function send(res, status, type, text) {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "access-control-allow-origin": "*" });
  res.end(text);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  try {
    // --- 앱이 부르는 Apps Script 주소 ---
    if (url.pathname === "/exec") {
      if (gas.offline) { req.socket.destroy(); return; } // 인터넷 끊김 흉내
      if (req.method === "POST") return send(res, 200, "application/json", gas.doPost(await body(req)));
      return send(res, 200, "application/json", gas.doGet());
    }
    // --- 테스트가 쓰는 조작 주소 ---
    if (url.pathname === "/__reset" && req.method === "POST") { gas = createGas(JSON.parse((await body(req)) || "{}")); return send(res, 200, "application/json", '{"ok":true}'); }
    if (url.pathname === "/__state") return send(res, 200, "application/json", JSON.stringify(gas.state()));
    if (url.pathname === "/__seed" && req.method === "POST") { gas.seedRecords(JSON.parse(await body(req))); return send(res, 200, "application/json", '{"ok":true}'); }
    if (url.pathname === "/__offline" && req.method === "POST") { gas.offline = JSON.parse(await body(req)).offline; return send(res, 200, "application/json", '{"ok":true}'); }

    // --- 앱 파일 (config.js만 주소를 바꿔서) ---
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
    if (rel.endsWith("/")) rel += "index.html";
    if (/^(_private|tests|\.git|node_modules)(\/|$)/.test(rel)) return send(res, 404, "text/plain", "not found");
    const file = path.resolve(ROOT, rel);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, "text/plain", "not found");
    let data = fs.readFileSync(file);
    if (rel === "config.js") {
      const text = data.toString("utf8");
      const replaced = text.replace(/scriptUrl:\s*"[^"]*"/, 'scriptUrl: "' + ORIGIN + '/exec"');
      if (replaced === text) throw new Error("config.js에서 scriptUrl을 찾지 못했습니다");
      data = replaced;
    }
    send(res, 200, TYPES[path.extname(file)] || "application/octet-stream", data);
  } catch (e) {
    send(res, 500, "text/plain; charset=utf-8", String(e && e.stack || e));
  }
});

server.listen(PORT, () => console.log("gas-mock: " + ORIGIN));
