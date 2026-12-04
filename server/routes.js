// The API. Every rule lives here, on the server, so it cannot be skipped by
// editing the page in the browser: who is logged in, which role they have,
// whose listing they may edit, whether a role is full, and so on.
import express from "express";
import { get, save, newId } from "./db.js";
import {
    hashPassword, verifyPassword, burnTime, startSession, endSession,
    requireUser, rateLimit, makeCaptcha, checkCaptcha
} from "./auth.js";
import { HttpError, checker, passwordProblem, imageDataUrl } from "./validate.js";
import {
    CATEGORIES, LEVELS, GROUP_TYPES, PAYMENTS, PRESET_IMAGES, APPLICATION_STATUSES
} from "./constants.js";
import { todayISO, isRealDate, ageOn, addDays } from "./dates.js";
import {
    placesLeft, taken, upcomingSlots, unavailableReason, isExpired, publicOpp, safeUser,
    splitSkills, matchSkills, applicationForOrg, orgOf
} from "./model.js";
import { geocode } from "./geocode.js";

const r = express.Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const volunteer = requireUser("volunteer");
const organisation = requireUser("organisation");

const categoryLabel = id => (CATEGORIES.find(c => c.id === id) || {}).label || id;
const firstOf = v => (Array.isArray(v) ? v[0] : v);
const lower = v => String(firstOf(v) || "").trim().toLowerCase().slice(0, 100);

/* ============================ Public ============================ */

r.get("/meta", (req, res) => {
    res.json({ categories: CATEGORIES, levels: LEVELS, groupTypes: GROUP_TYPES, payments: PAYMENTS, presetImages: PRESET_IMAGES });
});

r.get("/captcha", (req, res) => res.json(makeCaptcha()));

/* ============================ Accounts ============================ */

r.get("/auth/me", (req, res) => res.json({ user: safeUser(req.user) }));

r.post("/auth/register",
    rateLimit({ windowMs: 3600000, max: 20, key: req => "register:" + req.ip }),
    wrap(async (req, res) => {
        const db = get();
        const b = req.body || {};
        const c = checker();
        const role = b.role === "organisation" ? "organisation" : "volunteer";

        const name = c.text("name", b.name, { label: "your name", min: 1, max: 80 });
        const email = c.email("email", b.email, { label: role === "organisation" ? "your email address" : "your email" });
        const problem = passwordProblem(b.password);
        if (problem) { c.fail("password", problem); }
        if (b.password !== b.confirmPassword) { c.fail("confirmPassword", "The passwords do not match."); }
        if (b.terms !== true) { c.fail("terms", "Tick this box to continue."); }

        const photo = imageDataUrl(b.photo);
        if (photo.error) { c.fail("photo", photo.error); }

        const user = { id: newId("u"), role, name, email, photo: photo.value || "", createdAt: new Date().toISOString() };

        if (role === "volunteer") {
            const d = b.dob || {};
            const iso = String(d.year) + "-" + String(d.month).padStart(2, "0") + "-" + String(d.day).padStart(2, "0");
            if (!d.year || !d.month || !d.day) { c.fail("dob", "Choose your month, date and year of birth."); }
            else if (!isRealDate(iso) || iso > todayISO()) { c.fail("dob", "Enter a real date of birth."); }
            else if (ageOn(iso) < 13) { c.fail("dob", "You must be at least 13 to create an account."); }
            else { user.dob = iso; }
            user.skills = c.text("skills", b.skills, { label: "your skills", max: 300 });
        } else {
            user.orgName = c.text("orgName", b.orgName, { label: "your organisation or group", min: 1, max: 100 });
            user.regNumber = c.text("regNumber", b.regNumber, { label: "the registration number", max: 30 });
            user.marketing = b.marketing === true;
        }
        c.throwIfBad();

        if (role === "organisation" && !checkCaptcha(b.captchaToken, b.captchaAnswer)) {
            throw new HttpError(400, "That answer was not right. Please try again.", { captcha: "That answer was not right. Please try again.", newCaptcha: true });
        }
        if (db.users.some(u => u.email === email)) {
            throw new HttpError(409, "An account with this email already exists. Try logging in.", { email: "An account with this email already exists. Try logging in." });
        }

        user.passwordHash = await hashPassword(b.password);
        db.users.push(user);
        save();
        startSession(res, user.id);
        res.status(201).json({ user: safeUser(user) });
    }));

r.post("/auth/login",
    rateLimit({ windowMs: 15 * 60000, max: 10, key: req => "login:" + req.ip + ":" + lower((req.body || {}).email) }),
    wrap(async (req, res) => {
        const b = req.body || {};
        const email = lower(b.email);
        const password = typeof b.password === "string" ? b.password : "";
        const user = get().users.find(u => u.email === email);

        if (!user) {
            await burnTime(password);
            throw new HttpError(401, "Email or password is not right.", { password: "Email or password is not right." });
        }
        if (!(await verifyPassword(password, user.passwordHash))) {
            throw new HttpError(401, "Email or password is not right.", { password: "Email or password is not right." });
        }
        const wanted = b.role === "organisation" ? "organisation" : "volunteer";
        if (user.role !== wanted) {
            const message = user.role === "organisation"
                ? "This is an organisation account. Use Organisation log in."
                : "This is a volunteer account. Use the volunteer log in.";
            throw new HttpError(403, message, { password: message });
        }
        startSession(res, user.id);
        res.json({ user: safeUser(user) });
    }));

r.post("/auth/logout", (req, res) => { endSession(req, res); res.json({ ok: true }); });

/* ============================ Browsing opportunities ============================ */

function matchesText(opp, q) {
    const org = orgOf(opp);
    const haystack = [
        opp.title, org && org.orgName, opp.description, opp.location,
        ...(opp.skills || []), ...(opp.lookFor || []), ...(opp.categories || []).map(categoryLabel)
    ].join(" ").toLowerCase();
    return q.split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
}

function matchesLocation(opp, loc) {
    const squash = s => s.toLowerCase().replace(/\s+/g, "");
    return squash(opp.location + " " + opp.address).includes(squash(loc));
}

r.get("/opportunities", (req, res) => {
    const q = lower(req.query.q);
    const loc = lower(req.query.location);
    const categories = lower(req.query.category).split(",").filter(Boolean);
    const level = lower(req.query.level);
    const type = lower(req.query.type);
    const availableOnly = lower(req.query.available) === "1";

    const results = get().opportunities
        .filter(o => o.status === "published" && !isExpired(o))
        .filter(o => !q || matchesText(o, q))
        .filter(o => !loc || matchesLocation(o, loc))
        .filter(o => categories.length === 0 || categories.some(c => (o.categories || []).includes(c)))
        .filter(o => !level || o.level === level)
        .filter(o => !type || o.groupType === type || o.groupType === "both")
        .filter(o => !availableOnly || placesLeft(o) > 0)
        .sort((a, b) => (upcomingSlots(a)[0].date).localeCompare(upcomingSlots(b)[0].date))
        .map(o => publicOpp(o, req.user));

    res.json({ count: results.length, results });
});

// "Based on your interest": roles that match the skills a volunteer entered and
// the categories of roles they have already saved or applied for.
r.get("/recommendations", volunteer, (req, res) => {
    const db = get();
    const me = req.user;
    const words = [...new Set((me.skills || "").toLowerCase().split(/[^a-z]+/).filter(w => w.length >= 4))];
    const touched = [...db.saved.filter(s => s.userId === me.id).map(s => s.opportunityId),
                     ...db.applications.filter(a => a.userId === me.id).map(a => a.opportunityId)];
    const interests = new Set(touched.flatMap(id => (db.opportunities.find(o => o.id === id) || {}).categories || []));
    const applied = new Set(db.applications.filter(a => a.userId === me.id).map(a => a.opportunityId));

    const scored = db.opportunities
        .filter(o => o.status === "published" && unavailableReason(o) === "" && !applied.has(o.id))
        .map(o => {
            const core = [o.title, ...(o.skills || []), ...(o.skillsWanted || [])].join(" ").toLowerCase();
            const rest = (o.description || "").toLowerCase();
            let score = 0;
            for (const w of words) { if (core.includes(w)) { score += 3; } else if (rest.includes(w)) { score += 1; } }
            for (const cat of o.categories || []) { if (interests.has(cat)) { score += 2; } }
            return { o, score };
        })
        .sort((a, b) => b.score - a.score || upcomingSlots(a.o)[0].date.localeCompare(upcomingSlots(b.o)[0].date))
        .slice(0, 3);

    res.json({ results: scored.map(s => publicOpp(s.o, me)), personalised: scored.some(s => s.score > 0) });
});

r.get("/opportunities/:id", (req, res) => {
    const opp = get().opportunities.find(o => o.id === req.params.id);
    const owner = opp && req.user && req.user.role === "organisation" && req.user.id === opp.orgId;
    if (!opp || (opp.status === "draft" && !owner)) { throw new HttpError(404, "Sorry, this opportunity could not be found."); }
    res.json({ opportunity: publicOpp(opp, req.user) });
});

/* ============================ Volunteer actions ============================ */

r.post("/opportunities/:id/apply",
    volunteer,
    rateLimit({ windowMs: 3600000, max: 30, key: req => "apply:" + req.ip }),
    wrap(async (req, res) => {
        const db = get();
        const opp = db.opportunities.find(o => o.id === req.params.id);
        if (!opp || opp.status === "draft") { throw new HttpError(404, "Sorry, this opportunity could not be found."); }

        const reason = unavailableReason(opp);
        if (reason) { throw new HttpError(409, reason === "Spaces full" ? "Sorry, this role is now full." : "Sorry, you can't apply for this role (" + reason.toLowerCase() + ").", { slot: "" }); }

        const slot = (opp.slots || []).find(s => s.id === (req.body || {}).slotId);
        if (!slot) { throw new HttpError(400, "Please choose a time.", { slot: "Please choose a time." }); }
        if (slot.date < todayISO()) { throw new HttpError(400, "That session has already passed. Choose another time.", { slot: "That session has already passed." }); }

        if (db.applications.some(a => a.userId === req.user.id && a.opportunityId === opp.id)) {
            throw new HttpError(409, "You have already applied for this role.");
        }

        let reference;
        do { reference = "VOL-" + newId("r").slice(2, 8).toUpperCase(); }
        while (db.applications.some(a => a.reference === reference));

        const application = {
            id: newId("a"), reference, opportunityId: opp.id, userId: req.user.id,
            slotId: slot.id, slotDate: slot.date, slotTime: slot.time,
            emailPermission: (req.body || {}).emailPermission === true,
            status: "pending", createdAt: new Date().toISOString()
        };
        db.applications.push(application);
        save();
        res.status(201).json({ reference, placesLeft: placesLeft(opp) });
    }));

r.put("/saved/:id", volunteer, (req, res) => {
    const db = get();
    const opp = db.opportunities.find(o => o.id === req.params.id);
    if (!opp || opp.status === "draft") { throw new HttpError(404, "Sorry, this opportunity could not be found."); }
    if (!db.saved.some(s => s.userId === req.user.id && s.opportunityId === opp.id)) {
        db.saved.push({ userId: req.user.id, opportunityId: opp.id, createdAt: new Date().toISOString() });
        save();
    }
    res.json({ saved: true });
});

r.delete("/saved/:id", volunteer, (req, res) => {
    const db = get();
    db.saved = db.saved.filter(s => !(s.userId === req.user.id && s.opportunityId === req.params.id));
    save();
    res.json({ saved: false });
});

r.get("/saved", volunteer, (req, res) => {
    const db = get();
    const items = db.saved
        .filter(s => s.userId === req.user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(s => db.opportunities.find(o => o.id === s.opportunityId))
        .filter(o => o && o.status !== "draft")
        .map(o => publicOpp(o, req.user));
    res.json({ available: items.filter(o => o.available), unavailable: items.filter(o => !o.available) });
});

r.post("/opportunities/:id/questions",
    volunteer,
    rateLimit({ windowMs: 3600000, max: 20, key: req => "question:" + req.ip }),
    (req, res) => {
        const db = get();
        const opp = db.opportunities.find(o => o.id === req.params.id);
        if (!opp || opp.status === "draft") { throw new HttpError(404, "Sorry, this opportunity could not be found."); }
        const c = checker();
        const text = c.text("text", (req.body || {}).text, { label: "your question", min: 1, max: 500 });
        c.throwIfBad();
        db.questions.push({ id: newId("q"), opportunityId: opp.id, userId: req.user.id, text, answer: "", answeredAt: null, createdAt: new Date().toISOString() });
        save();
        res.status(201).json({ ok: true });
    });

r.get("/me/dashboard", volunteer, (req, res) => {
    const db = get();
    const today = todayISO();
    const apps = db.applications
        .filter(a => a.userId === req.user.id)
        .sort((a, b) => a.slotDate.localeCompare(b.slotDate))
        .map(a => {
            const opp = db.opportunities.find(o => o.id === a.opportunityId);
            return {
                id: a.id, reference: a.reference, status: a.status, slotDate: a.slotDate, slotTime: a.slotTime,
                opportunityId: a.opportunityId, title: opp ? opp.title : "Role removed",
                image: opp ? opp.image : "/images/opp-gardening.jpg", location: opp ? opp.location : ""
            };
        });

    const history = apps.filter(a => a.status === "accepted" && a.slotDate < today).reverse();
    const upcoming = apps.filter(a => a.status === "accepted" && a.slotDate >= today);
    const statusList = apps.filter(a => !(a.status === "accepted" && a.slotDate < today));

    const questions = db.questions
        .filter(q => q.userId === req.user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(q => ({
            id: q.id, text: q.text, answer: q.answer, createdAt: q.createdAt,
            title: (db.opportunities.find(o => o.id === q.opportunityId) || {}).title || "Role removed",
            opportunityId: q.opportunityId
        }));

    res.json({
        user: safeUser(req.user),
        hasHistory: apps.length > 0,
        applied: apps.length,
        completed: history.length,
        upcoming, statusList, history, questions
    });
});

/* ============================ Organisation: listings ============================ */

function ownOpp(req) {
    const opp = get().opportunities.find(o => o.id === req.params.id);
    // 404 (not 403) so organisations cannot find out which ids belong to others
    if (!opp || opp.orgId !== req.user.id) { throw new HttpError(404, "That listing could not be found."); }
    return opp;
}

// mode: "draft" (anything goes, but what is typed must be valid), "live" (a posted
// listing, everything required and in the future), "closed" (everything required).
function parseOpportunity(b, mode, existing) {
    const c = checker();
    const strict = mode !== "draft";
    const today = todayISO();
    const d = {};

    d.title = c.text("title", b.title, { label: "the volunteer title", min: strict ? 3 : 1, max: 80 });
    d.categories = Array.isArray(b.categories) ? b.categories.filter(x => CATEGORIES.some(cat => cat.id === x)) : [];
    if (strict && d.categories.length === 0) { c.fail("categories", "Choose at least one category."); }
    d.level = c.oneOf("level", b.level, LEVELS, "the experience needed", strict) || "beginner";
    d.groupType = c.oneOf("groupType", b.groupType, GROUP_TYPES, "who can volunteer", strict) || "both";
    d.payment = c.oneOf("payment", b.payment, PAYMENTS, "the volunteer type", strict) || "unpaid";
    d.note = c.text("note", b.note, { label: "the note", max: 200 });
    d.description = c.text("description", b.description, { label: "the role description", min: strict ? 20 : 0, max: 2000 });
    d.lookFor = c.list("lookFor", b.lookFor, { label: "what you look for", maxItems: 8 });
    d.commitment = c.list("commitment", b.commitment, { label: "commitment", maxItems: 6, min: strict ? 1 : 0 });
    d.skills = c.list("skills", b.skills, { label: "skills gained", maxItems: 8, maxLen: 60 });
    d.skillsWanted = c.list("skillsWanted", String(b.skillsWanted || "").split(","), { label: "skills you look for", maxItems: 8, maxLen: 60 });
    d.location = c.text("location", b.location, { label: "the area", min: strict ? 1 : 0, max: 80 });
    d.address = c.text("address", b.address, { label: "the address", min: strict ? 5 : 0, max: 200 });
    d.email = c.email("email", b.email, { label: "a contact email", required: false });
    d.telephone = c.text("telephone", b.telephone, { label: "the telephone number", max: 20 });
    if (d.telephone && !/^[0-9+()\s-]{6,20}$/.test(d.telephone)) { c.fail("telephone", "Enter a valid telephone number."); }

    const noPlaces = b.places === undefined || b.places === null || b.places === "";
    const places = noPlaces && !strict ? 10 : Number(b.places);
    if (!Number.isInteger(places) || places < 1 || places > 500) { c.fail("places", "Enter a number of places between 1 and 500."); }
    else if (existing && places < taken(existing.id)) { c.fail("places", "You already have " + taken(existing.id) + " applicants, so you can't go below that."); }
    d.places = places;

    // picture: one of the presets, or an upload the page already shrank
    if (PRESET_IMAGES.some(p => p.id === b.image)) { d.image = b.image; }
    else if (typeof b.image === "string" && b.image.startsWith("data:")) {
        const img = imageDataUrl(b.image);
        if (img.error) { c.fail("image", img.error); } else { d.image = img.value; }
    } else { d.image = (existing && existing.image) || PRESET_IMAGES[0].id; }

    // sessions
    const old = existing ? existing.slots || [] : [];
    const slots = [];
    for (const s of (Array.isArray(b.slots) ? b.slots.slice(0, 12) : [])) {
        if (!s || (!s.date && !s.start && !s.end)) { continue; }
        if (!isRealDate(s.date)) { c.fail("slots", "Check the dates of the sessions."); continue; }
        if (!/^\d{2}:\d{2}$/.test(s.start || "") || !/^\d{2}:\d{2}$/.test(s.end || "") || s.start >= s.end) {
            c.fail("slots", "Each session needs a start time before its end time."); continue;
        }
        const time = s.start + " - " + s.end;
        const kept = old.find(o => o.date === s.date && o.time === time);
        if (s.date < today && !kept && mode !== "closed") { c.fail("slots", "Session dates must be today or later."); continue; }
        if (slots.some(x => x.date === s.date && x.time === time)) { continue; }
        slots.push({ id: kept ? kept.id : newId("s"), date: s.date, time });
    }
    slots.sort((x, y) => x.date.localeCompare(y.date) || x.time.localeCompare(y.time));
    d.slots = slots;
    if (mode === "live" && !slots.some(s => s.date >= today)) { c.fail("slots", "Add at least one upcoming session."); }
    if (mode === "closed" && slots.length === 0) { c.fail("slots", "Add at least one session."); }

    // deadline
    d.deadline = "";
    if (b.deadline) { d.deadline = c.date("deadline", b.deadline, "a valid deadline"); }
    else if (strict) { c.fail("deadline", "Enter an application deadline."); }
    if (d.deadline && slots.length) {
        if (mode === "live" && d.deadline < today) { c.fail("deadline", "The deadline can't be in the past."); }
        if (d.deadline > slots[slots.length - 1].date) { c.fail("deadline", "The deadline must be on or before the last session."); }
    }

    c.throwIfBad();
    return d;
}

async function withCoordinates(opp, previousAddress) {
    if (opp.address && (opp.address !== previousAddress || opp.lat == null)) {
        const found = await geocode(opp.address);
        opp.lat = found ? found.lat : (opp.address === previousAddress ? opp.lat ?? null : null);
        opp.lng = found ? found.lng : (opp.address === previousAddress ? opp.lng ?? null : null);
    } else if (!opp.address) { opp.lat = null; opp.lng = null; }
}

function orgListing(opp) {
    const out = publicOpp(opp, null);
    out.applicants = taken(opp.id);
    out.pending = get().applications.filter(a => a.opportunityId === opp.id && a.status === "pending").length;
    // the form needs the raw values back
    out.skillsWanted = opp.skillsWanted || [];
    return out;
}

r.get("/org/opportunities", organisation, (req, res) => {
    const mine = get().opportunities.filter(o => o.orgId === req.user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(orgListing);
    res.json({ published: mine.filter(o => o.status !== "draft"), drafts: mine.filter(o => o.status === "draft") });
});

r.get("/org/opportunities/:id", organisation, (req, res) => res.json({ opportunity: orgListing(ownOpp(req)) }));

r.post("/org/opportunities", organisation, wrap(async (req, res) => {
    const b = req.body || {};
    const post = b.action === "post";
    const data = parseOpportunity(b, post ? "live" : "draft", null);
    const opp = {
        id: newId("o").replace("o_", "opp-"), orgId: req.user.id, status: post ? "published" : "draft",
        createdAt: new Date().toISOString(), ...data, email: data.email || req.user.email, lat: null, lng: null
    };
    await withCoordinates(opp, "");
    get().opportunities.push(opp);
    save();
    res.status(201).json({ opportunity: orgListing(opp) });
}));

r.put("/org/opportunities/:id", organisation, wrap(async (req, res) => {
    const opp = ownOpp(req);
    const b = req.body || {};
    const mode = opp.status === "draft" ? (b.action === "post" ? "live" : "draft") : opp.status === "closed" ? "closed" : "live";
    const data = parseOpportunity(b, mode, opp);
    const previousAddress = opp.address;
    Object.assign(opp, data, { email: data.email || req.user.email });
    if (opp.status === "draft" && mode === "live") { opp.status = "published"; }
    await withCoordinates(opp, previousAddress);
    save();
    res.json({ opportunity: orgListing(opp) });
}));

r.post("/org/opportunities/:id/status", organisation, (req, res) => {
    const opp = ownOpp(req);
    const next = (req.body || {}).status;
    if (next === "closed") {
        if (opp.status !== "published") { throw new HttpError(400, "Only a published listing can be closed."); }
        opp.status = "closed";
    } else if (next === "published") {
        if (opp.status === "published") { return res.json({ opportunity: orgListing(opp) }); }
        try {
            parseOpportunity({ ...opp, skillsWanted: (opp.skillsWanted || []).join(", "),
                slots: (opp.slots || []).map(s => ({ date: s.date, start: s.time.slice(0, 5), end: s.time.slice(8) })) }, "live", opp);
        } catch (e) {
            if (e instanceof HttpError && e.fields) {
                throw new HttpError(400, "Before posting: " + Object.values(e.fields).join(" "));
            }
            throw e;
        }
        opp.status = "published";
    } else { throw new HttpError(400, "Choose published or closed."); }
    save();
    res.json({ opportunity: orgListing(opp) });
});

r.delete("/org/opportunities/:id", organisation, (req, res) => {
    const opp = ownOpp(req);
    if (opp.status !== "draft") { throw new HttpError(400, "Only drafts can be deleted. Close the listing instead."); }
    const db = get();
    db.opportunities = db.opportunities.filter(o => o.id !== opp.id);
    db.saved = db.saved.filter(s => s.opportunityId !== opp.id);
    save();
    res.json({ ok: true });
});

/* ============================ Organisation: dashboard and applicants ============================ */

const myApps = orgId => {
    const db = get();
    const ids = new Set(db.opportunities.filter(o => o.orgId === orgId).map(o => o.id));
    return db.applications.filter(a => ids.has(a.opportunityId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

r.get("/org/dashboard", organisation, (req, res) => {
    const apps = myApps(req.user.id);
    const weekAgo = Date.now() - 7 * 86400000;
    const listings = get().opportunities.filter(o => o.orgId === req.user.id);
    const published = listings.filter(o => o.status === "published");
    res.json({
        user: safeUser(req.user),
        hasHistory: listings.some(o => o.status !== "draft") || apps.length > 0,
        stats: {
            activeListings: published.length,
            newApplicants: apps.filter(a => Date.parse(a.createdAt) >= weekAgo).length,
            pending: apps.filter(a => a.status === "pending").length,
            accepted: apps.filter(a => a.status === "accepted").length
        },
        recent: apps.slice(0, 4).map(applicationForOrg),
        opportunities: published.slice(0, 4).map(orgListing)
    });
});

r.get("/org/applications", organisation, (req, res) => {
    const list = myApps(req.user.id).map(applicationForOrg);
    res.json({ applications: list });
});

r.post("/org/applications/:id/decision", organisation, (req, res) => {
    const db = get();
    const app = db.applications.find(a => a.id === req.params.id);
    const opp = app && db.opportunities.find(o => o.id === app.opportunityId);
    if (!app || !opp || opp.orgId !== req.user.id) { throw new HttpError(404, "That application could not be found."); }
    const status = (req.body || {}).status;
    if (!APPLICATION_STATUSES.includes(status)) { throw new HttpError(400, "Choose accepted, rejected or pending."); }
    if (app.status === "rejected" && status !== "rejected" && placesLeft(opp) <= 0) {
        throw new HttpError(409, "This role is full, so this decision can't be undone.");
    }
    app.status = status;
    app.decidedAt = new Date().toISOString();
    save();
    res.json({ application: applicationForOrg(app) });
});

r.get("/org/questions", organisation, (req, res) => {
    const db = get();
    const mine = new Set(db.opportunities.filter(o => o.orgId === req.user.id).map(o => o.id));
    const list = db.questions.filter(q => mine.has(q.opportunityId))
        .sort((a, b) => (a.answer ? 1 : 0) - (b.answer ? 1 : 0) || b.createdAt.localeCompare(a.createdAt))
        .map(q => {
            const u = db.users.find(x => x.id === q.userId);
            return {
                id: q.id, text: q.text, answer: q.answer, createdAt: q.createdAt,
                from: u ? u.name : "A volunteer", title: (db.opportunities.find(o => o.id === q.opportunityId) || {}).title || ""
            };
        });
    res.json({ questions: list });
});

r.post("/org/questions/:id/answer", organisation, (req, res) => {
    const db = get();
    const q = db.questions.find(x => x.id === req.params.id);
    const opp = q && db.opportunities.find(o => o.id === q.opportunityId);
    if (!q || !opp || opp.orgId !== req.user.id) { throw new HttpError(404, "That question could not be found."); }
    const c = checker();
    q.answer = c.text("answer", (req.body || {}).answer, { label: "your answer", min: 1, max: 1000 });
    c.throwIfBad();
    q.answeredAt = new Date().toISOString();
    save();
    res.json({ ok: true });
});

export default r;
