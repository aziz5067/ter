// npm test - starts the server on a throw-away database and checks the main
// rules end to end: logins, roles, applying, places, accepting, and security.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "assist-"));
const { createApp } = await import("../server/index.js");
const app = await createApp();
const server = app.listen(0);
const base = "http://localhost:" + server.address().port;

let passed = 0, failed = 0;
function check(name, condition, extra) {
    if (condition) { passed++; console.log("  ok   " + name); }
    else { failed++; console.log("  FAIL " + name + (extra ? "  -> " + JSON.stringify(extra) : "")); }
}

class Client {
    constructor() { this.cookie = ""; }
    async call(method, url, body, headers = {}) {
        const res = await fetch(base + "/api" + url, {
            method,
            headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
            body: body ? JSON.stringify(body) : undefined
        });
        const set = res.headers.get("set-cookie");
        if (set) { this.cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0]; }
        let data = null; try { data = await res.json(); } catch (e) { /* none */ }
        return { status: res.status, data, headers: res.headers };
    }
}

const PASSWORD = "Demo#Pass2026";
const login = async (email, role) => { const c = new Client(); const r = await c.call("POST", "/auth/login", { email, password: PASSWORD, role }); return { c, r }; };

console.log("Browsing as a guest");
const guest = new Client();
let r = await guest.call("GET", "/opportunities");
check("search lists published roles", r.data.count >= 9, r.data.count);
check("drafts are not listed", !r.data.results.some(o => o.status === "draft"));
check("closed/expired roles are not listed", !r.data.results.some(o => o.id === "riverside"));
r = await guest.call("GET", "/opportunities?q=garden");
check("keyword search finds gardening", r.data.results.some(o => o.id === "gardening") && r.data.count < 4, r.data.count);
r = await guest.call("GET", "/opportunities?q=deadline");
check("keyword search ignores page words like 'deadline'", r.data.count === 0, r.data.count);
r = await guest.call("GET", "/opportunities?location=NE1%202PA");
check("postcode search works", r.data.results.some(o => o.id === "gardening"), r.data.count);
r = await guest.call("GET", "/opportunities?category=sports");
check("category filter works", r.data.results.length >= 1 && r.data.results.every(o => o.categories.includes("sports")));
check("draft detail hidden from guests", (await guest.call("GET", "/opportunities/spring-bulbs")).status === 404);
check("guest cannot apply", (await guest.call("POST", "/opportunities/football/apply", { slotId: "x" })).status === 401);
check("guest cannot read org data", (await guest.call("GET", "/org/applications")).status === 401);
check("response has security headers", (await fetch(base + "/index.html")).headers.get("content-security-policy")?.includes("script-src 'self'"));

console.log("Accounts");
let bad = await new Client().call("POST", "/auth/login", { email: "sam.taylor@example.com", password: "wrong", role: "volunteer" });
check("wrong password rejected", bad.status === 401);
const sam = await login("sam.taylor@example.com", "volunteer");
check("volunteer can log in", sam.r.status === 200 && sam.r.data.user.role === "volunteer");
check("password hash never sent", !JSON.stringify(sam.r.data).includes("scrypt"));
const wrongDoor = await new Client().call("POST", "/auth/login", { email: "green.spaces@example.org", password: PASSWORD, role: "volunteer" });
check("organisation cannot use the volunteer log in", wrongDoor.status === 403);
check("volunteer cannot use org endpoints", (await sam.c.call("GET", "/org/applications")).status === 403);
check("cross-site POST blocked", (await sam.c.call("POST", "/auth/logout", {}, { Origin: "https://evil.example" })).status === 403);

console.log("Registering");
const reg = new Client();
const dob = { day: "5", month: "6", year: "2000" };
r = await reg.call("POST", "/auth/register", { role: "volunteer", name: "Test User", email: "test@example.com", password: "weak", confirmPassword: "weak", dob, terms: true });
check("weak password rejected", r.status === 400 && r.data.fields.password);
r = await reg.call("POST", "/auth/register", { role: "volunteer", name: "Test User", email: "test@example.com", password: "Str0ng#pass", confirmPassword: "Str0ng#pass", dob, skills: "gardening", terms: true });
check("volunteer can register", r.status === 201, r.data);
r = await reg.call("POST", "/auth/register", { role: "volunteer", name: "Test", email: "TEST@example.com", password: "Str0ng#pass", confirmPassword: "Str0ng#pass", dob, terms: true });
check("duplicate email rejected", r.status === 409);
r = await reg.call("GET", "/me/dashboard");
check("new volunteer has no history", r.data.hasHistory === false);
r = await reg.call("GET", "/recommendations");
check("recommendations returned", r.status === 200 && r.data.results.length === 3);
r = await new Client().call("POST", "/auth/register", { role: "organisation", name: "Org Person", email: "org@example.com", orgName: "Test Org", password: "Str0ng#pass", confirmPassword: "Str0ng#pass", terms: true, captchaToken: "x", captchaAnswer: "1" });
check("organisation needs a valid CAPTCHA", r.status === 400 && r.data.fields.captcha);
const orgC = new Client();
const captcha = (await orgC.call("GET", "/captcha")).data;
const [a, b] = captcha.question.match(/\d+/g).map(Number);
r = await orgC.call("POST", "/auth/register", { role: "organisation", name: "Org Person", email: "org@example.com", orgName: "Test Org", password: "Str0ng#pass", confirmPassword: "Str0ng#pass", terms: true, captchaToken: captcha.token, captchaAnswer: String(a + b) });
check("organisation can register with the right answer", r.status === 201, r.data);
r = await new Client().call("POST", "/auth/register", { role: "organisation", name: "Org Person", email: "org2@example.com", orgName: "Test Org", password: "Str0ng#pass", confirmPassword: "Str0ng#pass", terms: true, captchaToken: captcha.token, captchaAnswer: String(a + b) });
check("a CAPTCHA cannot be used twice", r.status === 400);

console.log("Applying");
r = await sam.c.call("GET", "/opportunities/football");
const football = r.data.opportunity;
const futureSlot = football.slots.find(s => !s.past);
check("detail has future slots", Boolean(futureSlot));
r = await sam.c.call("POST", "/opportunities/football/apply", {});
check("apply needs a time", r.status === 400);
r = await sam.c.call("POST", "/opportunities/football/apply", { slotId: futureSlot.id, emailPermission: true });
check("volunteer can apply", r.status === 201 && /^VOL-/.test(r.data.reference), r.data);
r = await sam.c.call("POST", "/opportunities/football/apply", { slotId: futureSlot.id });
check("cannot apply twice", r.status === 409);
r = await sam.c.call("GET", "/opportunities/football");
check("places left went down", r.data.opportunity.placesLeft === football.placesLeft - 1 && r.data.opportunity.applied === "pending");
r = await sam.c.call("GET", "/opportunities/transport");
check("full role reports Spaces full", r.data.opportunity.unavailableReason === "Spaces full");
const transportSlot = r.data.opportunity.slots[0];
r = await sam.c.call("POST", "/opportunities/transport/apply", { slotId: transportSlot.id });
check("cannot apply to a full role", r.status === 409);
check("cannot apply to a draft", (await sam.c.call("POST", "/opportunities/spring-bulbs/apply", { slotId: "x" })).status === 404);
check("org cannot apply", (await (await login("green.spaces@example.org", "organisation")).c.call("POST", "/opportunities/football/apply", { slotId: futureSlot.id })).status === 403);

console.log("Saving");
r = await sam.c.call("PUT", "/saved/gardening");
check("can save", r.status === 200);
r = await sam.c.call("GET", "/saved");
check("saved page splits available / unavailable", r.data.available.some(o => o.id === "gardening") && r.data.unavailable.some(o => o.id === "transport") && r.data.unavailable.some(o => o.id === "riverside"), r.data.unavailable.map(o => o.id));
await sam.c.call("DELETE", "/saved/gardening");
r = await sam.c.call("GET", "/saved");
check("can remove", !r.data.available.some(o => o.id === "gardening"));

console.log("Dashboard");
r = await sam.c.call("GET", "/me/dashboard");
check("dashboard has applications", r.data.hasHistory && r.data.statusList.length >= 3);
check("past accepted shifts are history", r.data.history.length === 1 && r.data.history[0].title === "Soup Kitchen");
check("upcoming shift listed", r.data.upcoming.length >= 1);

console.log("Organisation");
const green = await login("green.spaces@example.org", "organisation");
r = await green.c.call("GET", "/org/applications");
const pending = r.data.applications.find(a => a.status === "pending");
check("org sees its applicants with name, age and skills", pending && pending.volunteer.name && pending.volunteer.age > 0 && Array.isArray(pending.volunteer.skills), pending);
check("org only sees its own applicants", r.data.applications.every(a => ["Community Garden Day", "Spring Bulb Planting"].includes(a.opportunity.title)));
const tr = await login("transport@example.org", "organisation");
check("another org cannot decide on them", (await tr.c.call("POST", "/org/applications/" + pending.id + "/decision", { status: "accepted" })).status === 404);
r = await green.c.call("POST", "/org/applications/" + pending.id + "/decision", { status: "accepted" });
check("org can accept", r.status === 200 && r.data.application.status === "accepted");
const volunteerOfPending = pending.volunteer.email;
const them = await login(volunteerOfPending, "volunteer");
r = await them.c.call("GET", "/me/dashboard");
check("volunteer sees the decision", r.data.statusList.concat(r.data.upcoming).some(a => a.id === pending.id && a.status === "accepted"));
r = await green.c.call("GET", "/org/dashboard");
check("org dashboard counts", r.data.stats.activeListings === 1 && r.data.recent.length === 4, r.data.stats);

console.log("Organisation listings");
r = await green.c.call("POST", "/org/opportunities", { action: "draft", title: "My draft" });
check("org can save an incomplete draft", r.status === 201 && r.data.opportunity.status === "draft", r.data);
const draftId = r.data.opportunity.id;
r = await green.c.call("POST", "/org/opportunities/" + draftId + "/status", { status: "published" });
check("incomplete draft cannot be posted", r.status === 400 && /Before posting/.test(r.data.error), r.data);
const future = d => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
const full = { action: "post", title: "Beach clean", categories: ["community"], level: "beginner", groupType: "both", payment: "unpaid",
    description: "Help us clean the beach and keep it safe for everyone.", commitment: "One morning", location: "Tynemouth", address: "Longsands, Tynemouth",
    places: 5, deadline: future(10), slots: [{ date: future(12), start: "10:00", end: "12:00" }], skills: "Teamwork", skillsWanted: "Teamwork" };
r = await green.c.call("POST", "/org/opportunities", full);
check("org can post a complete listing", r.status === 201 && r.data.opportunity.status === "published", r.data);
const postedId = r.data.opportunity.id;
r = await guest.call("GET", "/opportunities?q=beach");
check("posted listing shows up in public search", r.data.results.some(o => o.id === postedId));
r = await green.c.call("POST", "/org/opportunities", { ...full, slots: [{ date: future(-3), start: "10:00", end: "12:00" }] });
check("past session dates rejected", r.status === 400 && r.data.fields.slots);
r = await green.c.call("POST", "/org/opportunities", { ...full, title: "<script>alert(1)</script>" });
check("script text is stored as plain text", r.status === 201 && r.data.opportunity.title === "<script>alert(1)</script>");
check("another org cannot edit my listing", (await tr.c.call("PUT", "/org/opportunities/" + postedId, full)).status === 404);
r = await green.c.call("PUT", "/org/opportunities/" + postedId, { ...full, places: 8 });
check("org can edit", r.status === 200 && r.data.opportunity.places === 8);
check("close listing", (await green.c.call("POST", "/org/opportunities/" + postedId + "/status", { status: "closed" })).data.opportunity.status === "closed");
r = await guest.call("GET", "/opportunities?q=beach");
check("closed listing leaves public search", !r.data.results.some(o => o.id === postedId));
check("cannot delete a published listing", (await green.c.call("DELETE", "/org/opportunities/" + postedId)).status === 400);
check("can delete a draft", (await green.c.call("DELETE", "/org/opportunities/" + draftId)).status === 200);
r = await sam.c.call("POST", "/opportunities/gardening/questions", { text: "Is there parking?" });
check("volunteer can ask a question", r.status === 201);
r = await green.c.call("GET", "/org/questions");
const q = r.data.questions.find(x => x.text === "Is there parking?");
check("org sees the question", Boolean(q));
await green.c.call("POST", "/org/questions/" + q.id + "/answer", { answer: "Yes, on site." });
r = await sam.c.call("GET", "/me/dashboard");
check("volunteer sees the answer", r.data.questions.some(x => x.answer === "Yes, on site."));

console.log("Logout");
await sam.c.call("POST", "/auth/logout", {});
check("session ended", (await sam.c.call("GET", "/me/dashboard")).status === 401);

server.close();
console.log("\n" + passed + " passed, " + failed + " failed");
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
