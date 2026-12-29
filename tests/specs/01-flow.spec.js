// 1. 휴대폰에서 기록 → 센터 시트 저장 → PC에서 협회 화면 채우기 (등록은 누르지 않음)
const { test, expect, CODES, join, synced, openAndFill } = require("../helpers");

test("휴대폰 기록 → PC 채우기 전체 흐름", async ({ device, mock, kbdeaf }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("#new").click();
  await expect(phone.locator(".kind-tag")).toHaveText("통역 기록");

  await phone.locator('[data-now="start"]').click();          // 10:00 (고정 시각)
  await phone.locator("#t-end").fill("11:30");
  await phone.locator('input[name="place"]').fill("구미병원");
  await phone.locator('input[name="client"]').fill("홍길동");
  await phone.locator('[data-chip="division"][data-value="출장"]').click();
  await phone.locator('[data-chip="request"][data-value="문자"]').click();
  await phone.locator('textarea[name="content"]').fill("진료 중 증상 설명을 통역함");
  // 내용에 ‘진료’가 있으니 의료통역을 추천
  await expect(phone.locator('[data-chip="area"][data-value="의료통역"]')).toContainText("추천");
  await phone.locator('[data-chip="area"][data-value="의료통역"]').click();
  await phone.locator('textarea[name="result"]').fill("다음 진료 예약함");
  await expect(phone.locator("#calc")).toContainText("총 90분");
  await expect(phone.locator("#state")).toContainText("모든 필수 항목 입력");
  await phone.locator("#done-edit").click();
  await expect(phone.locator("#toast")).toContainText("입력 대기로 저장했습니다");
  await synced(phone);

  const recs = await mock.records();
  expect(recs).toHaveLength(1);
  expect(recs[0]).toMatchObject({ owner: "이통역", status: "ready", date: "2026-03-11", start: "10:00", end: "11:30", client: "홍길동" });

  // 사무실 PC
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await expect(pc.locator("[data-open]")).toContainText("홍길동");
  const { fp, copied } = await openAndFill(pc, "홍길동");
  expect(copied).toMatchObject({ k: "ksl-fill", v: 3, kind: "trans", bands: [0, 90, 0, 0] });
  expect(fp.url()).toContain("trans_form.php?doc_type=R");

  const F = n => fp.locator(`[name="${n}"]`);
  await expect(F("translater_nm")).toHaveValue("이통역");
  await expect(F("trans_dt")).toHaveValue("2026-03-11-수 ");
  await expect(F("start_time_1")).toHaveValue("10");
  await expect(F("end_time_2")).toHaveValue("30");
  await expect(F("trans_duration_2")).toHaveValue("90");
  await expect(F("trans_place")).toHaveValue("구미병원");
  await expect(fp.locator('[name="trans_support_type"][value="1"]')).toBeChecked();
  await expect(fp.locator('[name="req_type"][value="2"]')).toBeChecked();
  await expect(fp.locator('[name="person_type[]"][value="1"]')).toBeChecked();
  await expect(fp.locator('[name="person_type[]"][value="3"]')).toBeChecked();
  await expect(fp.locator('[name="person_type[]"][value="2"]')).not.toBeChecked();
  await expect(fp.locator('[name="trans_type"][value="1"]')).toBeChecked();
  await expect(fp.locator('[name="content_type"][value="7"]')).toBeChecked();
  await expect(F("trans_content")).toHaveValue("진료 중 증상 설명을 통역함");
  await expect(F("trans_result")).toHaveValue("다음 진료 예약함");
  await expect(fp.locator("#ksl-fill")).toContainText("항목을 채웠습니다");
  await expect(fp.locator("#ksl-fill")).toContainText("의뢰인 선택");
  await expect(fp.locator("#ksl-fill")).toContainText("등록되면 앱에 입력 완료가 자동으로 표시됩니다");
  // 노란 표시
  await expect(F("trans_place")).toHaveCSS("background-color", "rgb(255, 243, 176)");

  // 가장 중요한 약속: 채우기는 등록을 누르지 않는다
  await fp.waitForTimeout(500);
  expect(kbdeaf.state.submits).toHaveLength(0);
  expect(fp.url()).toContain("trans_form.php");
  await pc.bringToFront();
  await expect(pc.locator("#detail-h .chip")).toHaveText("입력 대기");
  expect((await mock.records())[0].status).toBe("ready");
  expect(pc.errors || []).toEqual([]);
  expect(phone.errors || []).toEqual([]);
});
