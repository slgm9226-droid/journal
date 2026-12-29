// 테스트 공통 도구: 가짜 서버 조작, 휴대폰·PC 화면 만들기, 연결, 협회 화면 채우기.
"use strict";
const base = require("@playwright/test");
const { createKbdeaf } = require("./fixtures/kbdeaf");

const PORT = process.env.PORT || "4173";      // 나눠서 동시에 돌릴 때는 묶음마다 다른 번호
const BASE = "http://localhost:" + PORT;
// 기본 "오늘": 2026-03-11(수) 오전 10시(한국 시간). 날짜에 따라 결과가 달라지지 않게 고정합니다.
const DEFAULT_NOW = "2026-03-11T10:00:00+09:00";
const CODES = { admin: "11111111", lee: "22222222", park: "33333333" };
const SIZES = { phone: { width: 390, height: 844 }, pc: { width: 1280, height: 860 } };

const mock = {
  async reset(opts = {}) { await post("/__reset", opts); },
  async seed(records) { await post("/__seed", records); },
  async offline(on) { await post("/__offline", { offline: on }); },
  async state() { const r = await fetch(BASE + "/__state"); return r.json(); },
  async records() { return (await mock.state()).records.map(r => r.rec); }
};
async function post(path, data) {
  const r = await fetch(BASE + path, { method: "POST", body: JSON.stringify(data) });
  if (!r.ok) throw new Error(path + ": " + (await r.text()));
}

/** 완전한 통역 기록 하나 (필요한 항목만 바꿔서 씀) */
function transRec(over = {}) {
  return {
    id: "r-test-" + Math.random().toString(36).slice(2, 10), kind: "trans", sysId: "", owner: "이통역", status: "ready", interpreter: "이통역",
    date: "2026-03-10", start: "09:30", end: "11:00", place: "구미병원", program: "", division: "출장", request: "문자", consultType: "",
    targets: ["농인", "청인"], method: "수어,음성통역", area: "의료통역", client: "홍길동", content: "진료 내용 통역", result: "다음 진료 예약",
    pendingResult: false, deafNames: "", hearingNames: "", aidTeacher: "", group: "", etcType: "", students: "",
    w1: "", w2: "", w3: "", w4: "", w5: "", w6: "", w7: "", needsCorrection: false,
    created: "2026-03-10T03:00:00.000Z", updated: "2026-03-10T03:00:00.000Z", rev: "", ...over
  };
}

const test = base.test.extend({
  // 테스트마다 가짜 서버를 처음 상태로
  mock: async ({}, use) => { await mock.reset(); await use(mock); },
  // 가짜 협회 시스템 (요청 기록 포함)
  kbdeaf: async ({}, use) => { await use(createKbdeaf()); },
  // device("phone"|"pc", {now}) → 새 브라우저 창(기기) 하나
  device: async ({ browser, kbdeaf, mock: _m }, use) => {
    const made = [];
    const make = async (kind = "phone", opts = {}) => {
      const size = typeof kind === "object" ? kind : SIZES[kind];
      const context = await browser.newContext({
        viewport: size, baseURL: BASE, locale: "ko-KR", timezoneId: "Asia/Seoul", serviceWorkers: "block",
        hasTouch: size.width < 900, isMobile: false, userAgent: opts.userAgent
      });
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
      await context.clock.setFixedTime(new Date(opts.now || DEFAULT_NOW));
      // 앱이 복사한 내용을 기억해 두기 (실제 복사도 그대로 함)
      await context.addInitScript(port => {
        if (location.port !== port || !navigator.clipboard) return;
        const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = t => { window.__copied = t; return orig(t).catch(() => {}); };
      }, PORT);
      await context.route("http://www.kbdeaf.or.kr/**", route => {
        const req = route.request();
        const out = kbdeaf.handle(req.method(), req.url(), req.postData());
        return route.fulfill({ status: out.status, contentType: "text/html; charset=utf-8", body: out.body });
      });
      // 진짜 바깥 인터넷으로 나가는 요청은 막기
      await context.route(new RegExp("^https?://(?!localhost:" + PORT + "|www\\.kbdeaf\\.or\\.kr)"), route => route.abort());
      const page = await context.newPage();
      page.dialogs = [];
      page.on("dialog", d => { page.dialogs.push(d.message()); d.accept().catch(() => {}); });
      page.on("pageerror", e => { (page.errors = page.errors || []).push(String(e)); });
      context.on("page", p => { if (p === page) return; p.dialogs = []; p.on("dialog", d => { p.dialogs.push(d.message()); d.accept().catch(() => {}); }); });
      made.push(context);
      return page;
    };
    await use(make);
    for (const c of made) await c.close();
  }
});
const { expect } = base;

/** 연결 링크(#c=코드)로 열기. 휴대폰의 ‘홈 화면에 추가’ 안내는 건너뜀 */
async function join(page, code = CODES.lee) {
  if (page.url().startsWith(BASE)) await page.goto("about:blank");   // 링크를 새로 연 것처럼 (#c=만 바꾸면 앱이 다시 읽지 않음)
  await page.goto("/#c=" + code);
  await expect(page.locator("#toast")).toContainText("님으로 연결되었습니다");
  const skip = page.locator("#skip");
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator("#list-h")).toBeVisible();
}
/** 저장(동기화)이 끝날 때까지 */
async function synced(page) {
  await expect(page.locator("#sync")).toHaveText("모두 저장됨", { timeout: 15000 });
}
/** 협회 화면에서 즐겨찾기 ‘업무일지 채우기’를 누른 것과 같은 동작 */
async function runBookmarklet(fp) {
  await fp.addScriptTag({ url: BASE + "/fill.js?v=" + Date.now() });
  await expect(fp.locator("#ksl-fill")).toBeVisible();
}
/** 채우기 창에 Ctrl+V 한 것과 같은 동작 */
async function pasteFill(fp, text) {
  await fp.evaluate(t => {
    const ta = document.querySelector("#ksl-fill textarea");
    const dt = new DataTransfer(); dt.setData("text/plain", t);
    ta.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, text);
}
/** PC에서 기록을 열고 ‘입력값 복사하고 등록 화면 열기’ → 협회 화면 → 채우기까지 */
async function openAndFill(page, title) {
  await page.locator("[data-open]", { hasText: title }).first().click();
  const [fp] = await Promise.all([page.waitForEvent("popup"), page.locator("#copy-open").click()]);
  await fp.waitForLoadState();
  const copied = await page.evaluate(() => window.__copied);
  expect(copied, "앱이 입력값을 복사해야 함").toBeTruthy();
  await runBookmarklet(fp);
  await pasteFill(fp, copied);
  return { fp, copied: JSON.parse(copied) };
}
/** 화면 밖으로 삐져나간(가로 넘침) 요소 찾기 */
async function overflowing(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth, bad = [];
    const clipped = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== "visible") return true; } return false; };
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.position === "fixed") continue;
      if ((r.right > vw + 1 || r.left < -1) && !clipped(el) && !el.classList.contains("sr")) bad.push(el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.split(" ").join(".") : "") + " [" + Math.round(r.left) + "~" + Math.round(r.right) + " / " + vw + "] " + (el.textContent || "").trim().slice(0, 30));
    }
    return { bad: bad.slice(0, 10), scroll: document.documentElement.scrollWidth, vw };
  });
}

module.exports = { test, expect, mock, BASE, CODES, SIZES, DEFAULT_NOW, transRec, join, synced, runBookmarklet, pasteFill, openAndFill, overflowing };
