// Runs against a fresh database through the same gateway as staff and ElevenLabs.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const base = "http://gateway";
const staff = {
  Authorization:
    "Basic " + Buffer.from("staff@callnine.local:fixture-user").toString("base64"),
  "X-Staff-Action": "1",
};
const voice = { Authorization: "Bearer fixture-voice" };
async function request(path, data, auth, method) {
  const response = await fetch(base + "/api/" + path, {
    method: method ?? (data === undefined ? "GET" : "POST"),
    headers: { "Content-Type": "application/json", ...auth },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
async function ok(path, data, auth = staff, method) {
  const result = await request(path, data, auth, method);
  assert.ok(
    result.status >= 200 && result.status < 300,
    path + " returned " + result.status,
  );
  return result.body;
}
const landing = await fetch(base);
assert.match(await landing.text(), /AI phone receptionist for dental clinics/);
const page = await fetch(base + "/staff");
assert.match(await page.text(), /Staff sign-in/);
assert.equal((await request("staff/activity", undefined, voice)).status, 401);
assert.equal((await request("voice/catalog")).status, 401);
assert.equal(
  (
    await request(
      "staff/mode",
      { approval: true },
      { Authorization: staff.Authorization },
    )
  ).status,
  403,
);
const catalog = await ok("voice/catalog", undefined, voice);
const date = new Date(catalog.today + "T12:00:00Z");
date.setUTCDate(date.getUTCDate() + 7);
while (date.getUTCDay() !== 1) date.setUTCDate(date.getUTCDate() + 1);
const day = date.toISOString().slice(0, 10);
const { practitioner_id: practitioner, service_id: service } = catalog.links[0];
const query = `?practitioner=${practitioner}&service=${service}&day=${day}`;
const slots = await ok("voice/slots" + query, undefined, voice);
assert.equal(slots.length, 3);
const afternoon = await ok("voice/slots" + query + "&after=14:00", undefined, voice);
assert.equal(afternoon[0].slice(11, 16), "14:00");
const booking = {
  practitioner,
  service,
  start: slots[0],
  name: "Practice Patient",
  phone: "+359888000123",
};
const race = await Promise.all([
  request("voice/book", booking, voice),
  request("voice/book", booking, voice),
]);
assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
assert.ok(race.find((r) => r.status === 409).body.alternatives.length);
const { reference, status } = race.find((r) => r.status === 200).body;
assert.equal(status, "confirmed");
assert.match(reference, /^\d{10}$/);
const busySlots = await ok("staff/slots" + query);
assert.ok(!busySlots.includes(slots[0]));
assert.equal(
  (await request("voice/cancel", { reference, phone: "+359888000124" }, voice))
    .status,
  404,
);
await ok("staff/mode", { approval: true });
const moved = await ok(
  "voice/move",
  { reference, phone: booking.phone, start: busySlots[0] },
  voice,
);
assert.equal(moved.status, "pending");
await ok("staff/confirm/" + reference, null);
assert.equal((await ok("staff/day?day=" + day))[0].status, "confirmed");
await ok("voice/cancel", { reference, phone: booking.phone }, voice);
assert.ok((await ok("staff/slots" + query)).includes(busySlots[0]));
const last = await ok("staff/book", booking);
assert.equal(last.status, "pending");
await ok(
  "voice/callback",
  { phone: booking.phone, note: "Call back" },
  voice,
);
let activity = await ok("staff/activity");
await ok("staff/done/" + activity.tasks[0].id, null);
await ok("staff/records/patients", {
  id: activity.patients[0].id,
  name: "Practice Edit",
  phone: booking.phone,
});
await ok("staff/records/doctors", { name: "Dr Test" });
await ok("staff/records/services", { name: "Test", minutes: 45 });
const next = await ok("staff/catalog");
const d = next.doctors.find((x) => x.name === "Dr Test").id,
  s = next.services.find((x) => x.name === "Test").id;
await ok("staff/link", { practitioner: d, service: s, enabled: true });
await ok("staff/hours", {
  practitioner: d,
  weekday: 1,
  opens: "09:00",
  closes: "10:00",
});
const testSlots = `staff/slots?practitioner=${d}&service=${s}&day=${day}`;
assert.equal((await ok(testSlots)).length, 2);
await ok("staff/breaks", {
  practitioner: d,
  weekday: 1,
  opens: "09:00",
  closes: "09:15",
});
assert.deepEqual(
  (await ok(testSlots)).map((t) => t.slice(11, 16)),
  ["09:15"],
);
await ok("staff/records/doctors/" + d, undefined, staff, "DELETE");
await ok("staff/records/services/" + s, undefined, staff, "DELETE");
await ok("staff/clinic", { name: "Test Clinic", onboarded: true });
const named = await ok("staff/catalog");
assert.equal(named.clinic.name, "Test Clinic");
assert.equal(named.clinic.onboarded, true);
const week = await ok(`staff/day?day=${day}&days=7`);
assert.ok(week.length > 0 && week.every((v) => v.date >= day));
const now = Math.floor(Date.now() / 1000);
const event = {
  type: "post_call_transcription",
  data: {
    conversation_id: "test-call",
    agent_id: "fixture-agent",
    metadata: { call_duration_secs: 35, start_time_unix_secs: now - 35 },
  },
};
assert.equal((await request("voice/post-call", event, voice)).status, 401);
const signature = createHmac("sha256", "fixture-sign")
  .update(now + "." + JSON.stringify(event))
  .digest("hex");
for (let i = 0; i < 2; i++)
  await ok("voice/post-call", event, {
    "ElevenLabs-Signature": `t=${now},v0=${signature}`,
  });
activity = await ok("staff/activity");
assert.equal(activity.callCount, 1);
assert.equal(activity.calls[0].seconds, 35);
assert.equal(activity.pending, 1);
assert.equal(activity.tasks[0].done, true);
assert.equal(activity.patients[0].name, "Practice Edit");
await ok("staff/confirm/" + last.reference, null);
await ok("staff/complete/" + last.reference, null);
assert.equal(
  (await ok("staff/day?day=" + day)).find((v) => v.reference === last.reference)
    .status,
  "completed",
);
console.log(
  "Passed staff, voice, concurrent booking, scheduling, callback and signed webhook checks.",
);
