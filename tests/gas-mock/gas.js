// 구글 Apps Script 실행 환경 흉내: SpreadsheetApp·LockService·CacheService·ContentService·Utilities를
// 메모리로 만들고, 그 위에서 실제 서버 코드(_private/Code.gs)를 그대로 실행합니다.
// _private/는 공개 저장소에 올라가지 않으므로, 그 파일이 없으면 테스트를 시작할 수 없다고 알려 줍니다.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const CODE_GS = path.resolve(__dirname, "..", "..", "_private", "Code.gs");

// 테스트용 가짜 사람들 (실제 인물 아님)
const DEFAULT_USERS = [
  { name: "김관리", role: "admin", code: "11111111" },
  { name: "이통역", role: "interpreter", code: "22222222" },
  { name: "박수어", role: "interpreter", code: "33333333" }
];
const tokenFor = code => "t" + "test".repeat(8) + code; // 길이 20자 이상

function makeSheet(name) {
  const rows = []; // rows[0] = 머리글
  const sheet = {
    name,
    rows,
    getLastRow: () => rows.length,
    appendRow: row => { rows.push(row.map(v => v)); },
    deleteRow: n => { rows.splice(n - 1, 1); },
    setFrozenRows: () => {},
    getRange: (r, c, nr = 1, nc = 1) => ({
      setNumberFormat: () => {},
      getValues: () => {
        const out = [];
        for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; const line = []; for (let j = 0; j < nc; j++) line.push(row[c - 1 + j] === undefined ? "" : row[c - 1 + j]); out.push(line); }
        return out;
      },
      setValues: vals => { for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || (rows[r - 1 + i] = []); for (let j = 0; j < nc; j++) row[c - 1 + j] = vals[i][j]; } },
      setValue: v => { const row = rows[r - 1] || (rows[r - 1] = []); row[c - 1] = v; }
    })
  };
  return sheet;
}

function createGas(opts = {}) {
  if (!fs.existsSync(CODE_GS)) throw new Error("_private/Code.gs가 없습니다. 가짜 서버는 실제 서버 코드를 메모리 시트 위에서 실행합니다.");
  const sheets = {};
  const spreadsheet = {
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => (sheets[n] = makeSheet(n))
  };
  const cache = new Map();
  const logs = [];
  const sandbox = {
    SpreadsheetApp: { openById: () => spreadsheet },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.has(k) ? cache.get(k) : null, put: (k, v) => cache.set(k, String(v)) }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: text => ({ text, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => crypto.randomUUID() },
    Logger: { log: m => logs.push(m) },
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(CODE_GS, "utf8"), sandbox, { filename: "Code.gs" });

  // 시트 만들기 + 가짜 사용자 넣기
  const users = opts.users || DEFAULT_USERS;
  sandbox.sheet_("records"); sandbox.sheet_("history");
  const ush = sandbox.sheet_("users");
  for (const u of users) ush.appendRow([u.name, u.role, u.active === false ? "N" : "Y", u.code, u.token || tokenFor(u.code), "2026-01-01T00:00:00.000Z"]);

  const api = {
    offline: false,
    calls: [],
    doGet: () => sandbox.doGet().text,
    doPost: contents => { let action = ""; try { action = JSON.parse(contents).action; } catch {} api.calls.push(action); return sandbox.doPost({ postData: { contents } }).text; },
    seedRecords(list) {
      const sh = sheets.records;
      for (const rec of list) {
        const r = { status: "ready", updated: "2026-01-01T00:00:00.000Z", ...rec };
        r.rev = r.rev || "v" + crypto.randomBytes(5).toString("hex");
        sh.appendRow([r.id, r.owner, r.status, r.updated, r.rev, JSON.stringify(r)]);
      }
    },
    state() {
      const tab = name => { const [head, ...rest] = sheets[name].rows; return rest.map(row => Object.fromEntries(head.map((h, i) => [h, row[i]]))); };
      return {
        records: tab("records").map(r => ({ ...r, rec: JSON.parse(r.json) })),
        history: tab("history").length,
        users: tab("users").map(u => ({ name: u.name, role: u.role, active: u.active, code: u.code })),
        calls: api.calls.slice()
      };
    }
  };
  return api;
}

module.exports = { createGas, DEFAULT_USERS, tokenFor };
