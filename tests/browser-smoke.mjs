import { chromium } from "playwright";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("console:", m.text());
  });
  let r = await page.goto("http://127.0.0.1:3417");
  assert.equal(r.status(), 200);
  assert.match(
    r.headers()["content-security-policy"],
    /frame-ancestors 'none'/,
  );
  if (process.env.CARBON_SCREENSHOTS)
    await page.screenshot({
      path: process.env.CARBON_SCREENSHOTS + "/carbon-desktop.png",
    });
  await page.getByRole("button", { name: "Explore with demo data" }).click();
  await page.getByRole("heading", { name: "Not following back 13" }).waitFor();
  await page.getByRole("textbox", { name: "Search usernames" }).fill("atlas");
  assert.equal(
    await page.getByText("@atlas.archive", { exact: true }).count(),
    1,
  );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const dl = await downloadPromise;
  assert.match(dl.suggestedFilename(), /carbon-not-following-back.csv/);
  await page.getByRole("textbox", { name: "Search usernames" }).fill("");
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByText("13–13 of 13").waitFor();
  await page.getByRole("button", { name: "Previous page" }).click();
  if (process.env.CARBON_SCREENSHOTS)
    await page.screenshot({
      path: process.env.CARBON_SCREENSHOTS + "/carbon-dashboard.png",
    });
  const data = (names) =>
    names.map((value) => ({
      string_list_data: [{ value, timestamp: 1700000000 }],
    }));
  const files = (f, g) => [
    {
      name: "followers_1.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data(f))),
    },
    {
      name: "following.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ relationships_following: data(g) })),
    },
  ];
  await page
    .getByLabel("Choose Instagram export files")
    .setInputFiles(files(["alice", "bob"], ["alice", "charlie"]));
  await page.getByText("@charlie", { exact: true }).waitFor({ timeout: 15000 });
  assert.equal(await page.locator(".alert").count(), 0);
  const zip = zipSync({
    "connections/followers_and_following/followers_1.json": strToU8(
      JSON.stringify(data(["alice", "david"])),
    ),
    "connections/followers_and_following/following.json": strToU8(
      JSON.stringify({ relationships_following: data(["alice", "charlie"]) }),
    ),
    "unrelated.json": strToU8("not relationships"),
  });
  await page
    .getByLabel("Choose Instagram export files")
    .setInputFiles({
      name: "export.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(zip),
    });
  await page.getByRole("heading", { name: "Overview", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Import data", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Compare imports" }).click();
  await page.getByText("@david", { exact: true }).waitFor();
  await page.getByText("@bob", { exact: true }).waitFor();
  await page
    .getByLabel("Choose Instagram export files")
    .setInputFiles([files([], [])[0]]);
  await page
    .locator(".alert")
    .getByText(/Missing following/)
    .waitFor();
  await page.getByRole("button", { name: "Clear data" }).click();
  await page.getByRole("button", { name: "Explore with demo data" }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.CARBON_SCREENSHOTS)
    await page.screenshot({
      path: process.env.CARBON_SCREENSHOTS + "/carbon-mobile.png",
    });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  await page.getByRole("button", { name: "Explore with demo data" }).click();
  await page.getByRole("heading", { name: "Not following back 13" }).waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  if (process.env.CARBON_SCREENSHOTS)
    await page.screenshot({
      path: process.env.CARBON_SCREENSHOTS + "/carbon-mobile-dashboard.png",
    });
  assert.deepEqual(errors, []);
  console.log(
    "PASS production smoke test: demo, search, CSV, pagination, worker import, compare, malformed input, clear, mobile layout, headers",
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
