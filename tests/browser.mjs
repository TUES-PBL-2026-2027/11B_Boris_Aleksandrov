// A robot that clicks through the staff app like a person, on a computer and on a phone: setup wizard, mission control, booking, week view,
// confirm, patient search, command palette and cancel.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:8080";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const errors = [];
try {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    page.on("pageerror", (e) => errors.push(e.message));
    // The browser complains here when our own safety rules block something we need.
    page.on("console", (m) => m.text().includes("Content Security Policy") && errors.push(m.text()));
    page.on("dialog", (d) => d.accept());
    const noScroll = async () =>
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    assert.equal((await page.goto(base)).status(), 200);
    await noScroll();
    // Our own fonts must have every Bulgarian letter, and the red button must have white text.
    assert.ok(await page.evaluate(() => document.fonts.ready.then(() => [...document.fonts].some((f) => /manrope/i.test(f.family) && f.status === "loaded"))));
    assert.equal(await page.locator("a.lp-btn-primary").first().evaluate((a) => getComputedStyle(a).color), "rgb(255, 255, 255)");

    // The first two answers are "address not found", like just after the laptop is switched on. The page tries again.
    let failures = 0;
    await page.route("**/api/public/catalog", (route) =>
      failures++ < 2 ? route.fulfill({ status: 502, headers: { "x-vercel-error": "DNS_HOSTNAME_NOT_FOUND" } }) : route.continue());
    await page.goto(base + "/book");
    await page.getByText("Преглед").first().waitFor();
    assert.equal(failures, 3);

    await page.goto(base + "/staff");
    if (process.env.STAFF_USER)
      await page.getByLabel("Имейл").fill(process.env.STAFF_USER);
    await page.getByLabel("Парола").fill(process.env.STAFF_PASSWORD);
    await page.getByRole("button", { name: "Вход" }).click();

    const nav = (name) => page.locator(".side").getByRole("button", { name, exact: true }).click();
    const newVisit = () => page.locator(".top").getByRole("button", { name: "Нов час", exact: true }).click();
    const mission = page.locator(".mission h1");

    // Start from the wizard every time, so the test does not depend on earlier runs.
    const setup = page.getByRole("heading", { name: "Настройка на клиниката" });
    await page.locator(".content h1").first().waitFor();
    if (!(await setup.isVisible())) {
      await nav("Управление");
      await page.getByRole("button", { name: "Стартирай настройката отново" }).click();
    }
    await setup.waitFor();
    await page.getByLabel("Име на клиниката").fill("Smile Dental");
    // Bookings wait for a person, so the „Непотвърдени“ widget has work to do.
    // The switch shows the saved setting, so it flips only after the server answers.
    const approval = page.getByRole("switch", { name: /чакат потвърждение/ });
    if (!(await approval.isChecked())) await approval.click();
    await page.waitForFunction(() => document.querySelector('[role="switch"]')?.checked);
    // Wait for each step to show, so a click never lands on the step that is still saving.
    for (const next of ["Лекари", "Услуги", "Готово"]) {
      await page.getByRole("button", { name: "Напред" }).first().click();
      await page.locator('[aria-current="step"]', { hasText: next }).waitFor();
    }
    await page.getByRole("button", { name: "Към таблото" }).click();
    // Mission control: greeting, the numbers and the widgets.
    await mission.waitFor();
    await page.getByRole("heading", { name: "Непотвърдени" }).waitFor();
    await page.getByRole("heading", { name: "Свободни места днес" }).waitFor();
    await page.getByText("Smile Dental").first().waitFor();
    // A refresh keeps the staff member signed in.
    await page.reload();
    await mission.waitFor();
    await noScroll();

    // Esc closes the booking dialog.
    await newVisit();
    await page.locator("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({ state: "detached" });

    // Book a Tuesday (desktop) or Wednesday (phone) 8–14 days out: inside the dashboard's
    // 31-day window and clear of the API flow test's Monday.
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 8);
    while (d.getUTCDay() !== (viewport.width > 700 ? 2 : 3)) d.setUTCDate(d.getUTCDate() + 1);
    const day = d.toISOString().slice(0, 10);
    // Patients are matched by phone, so each run books a new number.
    const phone = "0888" + String(Date.now()).slice(-6);
    const patient = "Browser Patient " + phone;
    await newVisit();
    await page.getByLabel("Дата", { exact: true }).fill(day);
    await page.locator(".timeChip").first().click();
    await page.getByLabel("Име на пациента").fill(patient);
    await page.getByLabel("Телефон", { exact: true }).fill(phone);
    await page.getByRole("button", { name: "Запази часа" }).click();
    // After booking, the calendar opens on that day.
    await page.locator(".grid").getByText(patient).waitFor();
    await noScroll();
    await page.getByRole("button", { name: "Седмица", exact: true }).click();
    await page.locator(".grid.week").getByText(patient).waitFor();
    await noScroll();

    // One click in „Непотвърдени“ confirms the visit.
    await nav("Днес");
    const confirm = page.getByRole("button", { name: "Потвърди часа на " + patient });
    await confirm.click();
    await confirm.waitFor({ state: "detached" });

    // Patient search finds the new patient; the profile lists the visit as upcoming.
    await nav("Пациенти");
    await page.getByLabel("Търсене на пациент").fill(phone.slice(-6));
    await page.getByRole("button", { name: new RegExp(patient) }).click();
    const profile = page.locator("dialog[open]");
    await profile.getByRole("heading", { name: patient }).waitFor();
    await profile.getByText("Потвърден").first().waitFor();
    await noScroll();
    await page.keyboard.press("Escape");
    await profile.waitFor({ state: "detached" });

    // Ctrl+K opens the command palette, which searches patients too.
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill(patient);
    await page.getByRole("option", { name: new RegExp(patient) }).waitFor();
    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({ state: "detached" });

    await nav("Календар");
    await page.getByRole("button", { name: "Ден", exact: true }).click();
    await page.locator(".grid.day").getByRole("button", { name: new RegExp(patient) }).click();
    await page.getByRole("button", { name: "Отмени часа" }).click();
    await page.getByRole("button", { name: "Да, отмени" }).click();
    await page.locator(".grid").getByText(patient).waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Изход" }).click();
    await page.getByRole("heading", { name: "Вход за персонала" }).waitFor();
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("Passed browser setup, mission control, booking, week view, confirm, patient search, palette and cancel on desktop and phone.");
} catch (e) {
  // CI uploads this screenshot when the job fails.
  for (const p of browser.contexts().flatMap((c) => c.pages()))
    await p.screenshot({ path: "/tmp/e2e-fail.png", fullPage: true });
  throw e;
} finally {
  await browser.close();
}
