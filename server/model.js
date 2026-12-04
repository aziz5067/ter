// Shared rules about opportunities, places and applications.
// Every route uses these, so "places left" and "available" mean the same
// thing on every page (this was copied in five places before).
import { get } from "./db.js";
import { todayISO, ageOn } from "./dates.js";

export const taken = oppId =>
    get().applications.filter(a => a.opportunityId === oppId && a.status !== "rejected").length;

export const placesLeft = opp => Math.max(opp.places - taken(opp.id), 0);

export const upcomingSlots = opp => (opp.slots || []).filter(s => s.date >= todayISO());

export const orgOf = opp => get().users.find(u => u.id === opp.orgId) || null;

// Why a role cannot be applied for right now ("" means it can).
export function unavailableReason(opp) {
    if (opp.status === "closed") { return "Closed"; }
    if (opp.status !== "published") { return "Not published"; }
    if (upcomingSlots(opp).length === 0) { return "No upcoming events"; }
    if (opp.deadline && opp.deadline < todayISO()) { return "Deadline passed"; }
    if (placesLeft(opp) <= 0) { return "Spaces full"; }
    return "";
}

// Roles that should not appear in search results any more.
export const isExpired = opp =>
    upcomingSlots(opp).length === 0 || Boolean(opp.deadline && opp.deadline < todayISO());

export function shortText(text, max = 140) {
    if (text.length <= max) { return text; }
    const cut = text.slice(0, max);
    return cut.slice(0, cut.lastIndexOf(" ") > 60 ? cut.lastIndexOf(" ") : max).replace(/[.,;:\s]+$/, "") + "…";
}

export function publicOpp(opp, viewer) {
    const org = orgOf(opp);
    const db = get();
    const reason = unavailableReason(opp);
    const out = {
        id: opp.id,
        title: opp.title,
        organisation: org ? org.orgName : "Organisation",
        categories: opp.categories || [],
        level: opp.level,
        groupType: opp.groupType,
        payment: opp.payment,
        note: opp.note || "",
        summary: shortText(opp.description || ""),
        description: opp.description || "",
        lookFor: opp.lookFor || [],
        commitment: opp.commitment || [],
        skills: opp.skills || [],
        location: opp.location || "",
        address: opp.address || "",
        lat: opp.lat ?? null,
        lng: opp.lng ?? null,
        email: opp.email || (org ? org.email : ""),
        telephone: opp.telephone || "",
        image: opp.image,
        deadline: opp.deadline || "",
        places: opp.places,
        placesLeft: placesLeft(opp),
        status: opp.status,
        available: reason === "",
        unavailableReason: reason,
        slots: (opp.slots || []).map(s => ({ id: s.id, date: s.date, time: s.time, past: s.date < todayISO() })),
        nextSlotDate: (upcomingSlots(opp)[0] || {}).date || ""
    };
    if (viewer && viewer.role === "volunteer") {
        out.saved = db.saved.some(s => s.userId === viewer.id && s.opportunityId === opp.id);
        const app = db.applications.find(a => a.userId === viewer.id && a.opportunityId === opp.id);
        out.applied = app ? app.status : null;
    }
    out.ownedByViewer = Boolean(viewer && viewer.role === "organisation" && viewer.id === opp.orgId);
    return out;
}

export function safeUser(u) {
    if (!u) { return null; }
    return {
        id: u.id,
        role: u.role,
        name: u.name,
        email: u.email,
        orgName: u.orgName || "",
        skills: u.skills || "",
        photo: u.photo || ""
    };
}

export const splitSkills = text =>
    String(text || "").split(/[,;\n]/).map(s => s.trim()).filter(Boolean).slice(0, 30);

// Which of the volunteer's skills does the role ask for? Loose match, so
// "gardening" matches "Gardening skills".
export function matchSkills(volunteerSkills, wanted) {
    const wants = wanted.map(w => w.toLowerCase());
    const matched = [];
    const other = [];
    for (const skill of volunteerSkills) {
        const s = skill.toLowerCase();
        const hit = s.length >= 3 && wants.some(w => w === s || w.includes(s) || s.includes(w));
        (hit ? matched : other).push(skill);
    }
    return { matched, other };
}

export function applicationForOrg(app) {
    const db = get();
    const opp = db.opportunities.find(o => o.id === app.opportunityId);
    const user = db.users.find(u => u.id === app.userId);
    const skills = splitSkills(user && user.skills);
    const wanted = [...(opp ? opp.skillsWanted || [] : []), ...(opp ? opp.skills || [] : [])];
    const { matched, other } = matchSkills(skills, wanted);
    const missing = (opp ? opp.skillsWanted || [] : []).filter(w =>
        !skills.some(s => s.toLowerCase().includes(w.toLowerCase()) || w.toLowerCase().includes(s.toLowerCase())));
    return {
        id: app.id,
        reference: app.reference,
        status: app.status,
        createdAt: app.createdAt,
        slotDate: app.slotDate,
        slotTime: app.slotTime,
        volunteer: {
            name: user ? user.name : "Former volunteer",
            email: user ? user.email : "",
            age: user && user.dob ? ageOn(user.dob) : null,
            skills,
            photo: user ? user.photo || "" : ""
        },
        opportunity: { id: opp ? opp.id : "", title: opp ? opp.title : "Role removed" },
        matchedSkills: matched,
        otherSkills: other,
        missingSkills: missing
    };
}
