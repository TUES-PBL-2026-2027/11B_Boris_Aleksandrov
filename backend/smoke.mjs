// Run only against a fresh disposable demo database.
import assert from "node:assert/strict";
const base = "http://127.0.0.1:18089";
const staff = "Basic " + Buffer.from("admin@example.test:" + process.env.CN_ADMIN_PASSWORD).toString("base64");
const voice = "Bearer " + process.env.CN_TOOLS_KEY;
async function api(path, body, expected = 200, auth = path.startsWith("tools/") ? voice : staff) {
  const response = await fetch(base + "/" + path, {
    method: body ? "POST" : "GET",
    headers: {authorization: auth, "content-type":"application/json"},
    body: JSON.stringify(body)
  });
  const result = await response.text();
  assert.equal(response.status, expected, path + " returned " + response.status);
  return result && JSON.parse(result);
}
await api("api/calendar", undefined, 401, voice);
await api("tools/context", {}, 401, staff);
await api("api/manage/mode", {confirmation:true});
const {slots} = await api("tools/find_slots",{service_id:1});
assert.equal(slots.length,3);
const patient = {name:"Test Patient",phone:"0000000000"};
const visit = {...patient,practitioner_id:1,service_id:1,start:slots[0].start};
const results = await Promise.all([1,2].map(() => fetch(base+"/tools/book",{
  method:"POST",headers:{authorization:voice,"content-type":"application/json"},body:JSON.stringify(visit)
})));
assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
const {booking_id,status} = await results.find(r=>r.ok).json();
assert.equal(status,"pending");
await api("api/confirm/"+booking_id,{});
await api("tools/cancel",{...patient,booking_id,phone:"1111111111"},404);
const moved = await api("tools/reschedule",{...patient,booking_id,start:slots[1].start});
assert.equal((await api("api/calendar")).appointments.length,1);
await api("tools/cancel",{...patient,booking_id:moved.booking_id});
assert.equal((await api("api/calendar")).appointments.length,0);
await api("tools/call",{phone:patient.phone,summary:"Test",callback:true});
const clinic = await api("api/clinic");
assert.equal(clinic.tasks.length,1);
await api("api/manage/done",{id:clinic.tasks[0].task_id});
await api("api/manage/break",{day:1,doctor:1,start:"07:00",end:"08:00"},409);
await api("api/manage/mode",{confirmation:false});
console.log("Booking, race, access, calendar, tasks and break checks passed");
const demo = {name:"Demo", clinic:"Example", email:"demo@example.test"};
await api("api/demo", {...demo,email:"invalid"},400,"");
await api("api/demo",demo,201,"");
const requests = (await api("api/clinic")).tasks;
assert.equal(requests.length,1);
assert.ok(requests[0].description.includes(demo.email));
await api("api/manage/done",{id:requests[0].task_id});
console.log("Demo request validation and staff follow-up passed");
