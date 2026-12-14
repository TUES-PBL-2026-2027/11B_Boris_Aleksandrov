// Drives the staff app in a real browser: setup wizard, dashboard, booking, week view, cancel.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:8080";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const errors = [];
try {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    const noScroll = async () =>
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    assert.equal((await page.goto(base)).status(), 200);
    await noScroll();
    await page.goto(base + "/staff");
    if (process.env.STAFF_USER)
      await page.getByLabel("Email").fill(process.env.STAFF_USER);
    await page.getByLabel("Password").fill(process.env.STAFF_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    // Start from the wizard every time, so the test does not depend on earlier runs.
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: "Run setup again" }).click();
    await page.getByRole("heading", { name: "Clinic setup" }).waitFor();
    await page.getByLabel("Clinic name").fill("Smile Dental");
    // Wait for each step to show, so a click never lands on the step that is still saving.
    for (const next of ["Doctors", "Services", "Done"]) {
      await page.getByRole("button", { name: "Next" }).first().click();
      await page.locator('[aria-current="step"]', { hasText: next }).waitFor();
    }
    await page.getByRole("button", { name: "Go to dashboard" }).click();
    await page.getByRole("heading", { name: "Dashboard" }).waitFor();
    await page.getByText("Smile Dental").first().waitFor();
    await noScroll();

    // Book on a Monday three weeks out, clear of the API flow test's bookings.
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 21 + viewport.width % 7);
    while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
    const day = d.toISOString().slice(0, 10);
    // Patients are matched by phone, so each run books a new number.
    const phone = "0888" + String(Date.now()).slice(-6);
    const patient = "Browser Patient " + phone;
    await page.getByRole("button", { name: "Calendar", exact: true }).click();
    await page.getByLabel("Schedule date").fill(day);
    await page.getByRole("button", { name: "+ New appointment" }).click();
    await page.waitForFunction((day) => document.querySelector('[name="slot"]')?.value.startsWith(day), day);
    await page.getByLabel("Patient name").fill(patient);
    await page.getByLabel("Phone").fill(phone);
    await page.getByRole("button", { name: "Book appointment" }).click();
    await page.getByText(patient).waitFor();

    await page.getByRole("button", { name: "Week", exact: true }).click();
    await page.locator(".week").getByText(patient).waitFor();
    await noScroll();
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await page.getByRole("button", { name: "Cancel appointment for " + patient }).click();
    await page.locator(".status.cancelled").first().waitFor();

    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByRole("heading", { name: "Staff sign-in" }).waitFor();
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("Passed browser setup, dashboard, booking, week view and cancel on desktop and phone.");
} catch (e) {
  // CI uploads this screenshot when the job fails.
  for (const p of browser.contexts().flatMap((c) => c.pages()))
    await p.screenshot({ path: "/tmp/e2e-fail.png", fullPage: true });
  throw e;
} finally {
  await browser.close();
}
