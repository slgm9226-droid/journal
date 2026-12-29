// 수어센터 업무일지 테스트 설정. 실행: tests 폴더에서 `npx playwright test`
const { defineConfig } = require("@playwright/test");

const PORT = +process.env.PORT || 4173;
module.exports = defineConfig({
  testDir: "./specs",
  outputDir: "./test-results/" + PORT,
  workers: 1,              // 가짜 서버 하나를 같이 쓰므로 차례로 실행
  fullyParallel: false,
  timeout: 45000,
  expect: { timeout: 7000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:" + PORT,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    // 가짜 협회 화면(공개 주소)이 localhost의 fill.js를 불러올 수 있게, 테스트 브라우저에서만 로컬 네트워크 차단을 끕니다.
    launchOptions: { args: ["--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessRespectPreflightResults,PrivateNetworkAccessSendPreflights"] },
    screenshot: "only-on-failure"
  },
  webServer: {
    command: "node gas-mock/server.js",
    url: "http://localhost:" + PORT + "/exec",
    reuseExistingServer: false,
    env: { PORT: String(PORT) }
  }
});
