// Demo data. Created the first time the server starts (or after `npm run reset`).
// Dates are worked out from today, so the demo never goes stale: sessions are
// always upcoming, and applications are placed relative to now.
import { get, save, newId } from "./db.js";
import { hashPassword } from "./auth.js";
import { addDays, nextWeekday, todayISO } from "./dates.js";

export const DEMO_PASSWORD = "Demo#Pass2026";

const ORGS = [
    { key: "green",   orgName: "Green Spaces Newcastle",       name: "Maya Patel",  email: "green.spaces@example.org" },
    { key: "kitchen", orgName: "Tyne Community Kitchen",       name: "Tom Reed",    email: "kitchen@example.org" },
    { key: "tidy",    orgName: "Keep Tyne Tidy",               name: "Alice Brown", email: "tidy@example.org" },
    { key: "transport", orgName: "Tyneside Community Transport", name: "Ravi Singh", email: "transport@example.org" },
    { key: "sports",  orgName: "Newcastle Community Sports",   name: "Chloe Evans", email: "sports@example.org" },
    { key: "learning", orgName: "Tyneside Learning Hub",       name: "Ben Walsh",   email: "learning@example.org" },
    { key: "animals", orgName: "Tyneside Animal Rescue",       name: "Fatima Khan", email: "animals@example.org" }
];

const VOLUNTEERS = [
    { key: "sam",    name: "Sam Taylor",     email: "sam.taylor@example.com",    dob: "1981-03-14", skills: "First aid, communication, cooking" },
    { key: "priya",  name: "Priya Shah",     email: "priya.shah@example.com",    dob: "1992-07-02", skills: "Teaching, gardening, teamwork" },
    { key: "jordan", name: "Jordan Lee",     email: "jordan.lee@example.com",    dob: "2003-11-20", skills: "" },
    { key: "daniel", name: "Daniel Okafor",  email: "daniel.okafor@example.com", dob: "2007-05-18", skills: "Teamwork, problem solving, photography" },
    { key: "megan",  name: "Megan Hollis",   email: "megan.hollis@example.com",  dob: "1999-01-30", skills: "Environmental awareness, teamwork, first aid, gardening" },
    { key: "aisha",  name: "Aisha Rahman",   email: "aisha.rahman@example.com",  dob: "1995-09-09", skills: "Time management, gardening, teamwork, problem solving" }
];

// plans: [weekday (0 = Sunday), how many weeks, time]
const OPPORTUNITIES = [
    {
        id: "gardening", org: "green", title: "Community Garden Day",
        categories: ["community", "wildlife"], level: "beginner", groupType: "both", payment: "unpaid",
        note: "Regular Saturday sessions. Come solo or bring up to 3 others, including children.",
        description: "We're a friendly, volunteer-run garden turning a once-empty plot into a space for growing vegetables, flowers and wildlife. Every Saturday, a mix of regulars and newcomers (from teenagers to people in their 80s) work together on planting, weeding, watering and harvesting. Everything we grow is shared between volunteers and the local food bank. You don't need to know anything about gardening. We'll show you what to do, and you can work at your own pace.",
        lookFor: ["A bit of patience (plants take time!)", "Friendly and willing people", "Enjoying being outdoors", "Being happy to chat or work quietly, whichever you prefer"],
        commitment: ["Attend gardening sessions once a week", "2-3 hours per week (flexible)", "Helping with planting and maintaining the community garden"],
        skills: ["Gardening skills", "Teamwork", "Problem solving", "Time management"],
        skillsWanted: ["Gardening", "Teamwork"],
        location: "Ouseburn, Newcastle", address: "Ouseburn Farm, Ouseburn Rd, Newcastle upon Tyne NE1 2PA",
        lat: 54.9752, lng: -1.5960, telephone: "0191 498 0001", places: 8,
        image: "/images/opp-gardening.jpg", plans: [[6, 3, "10:00 - 13:00"]]
    },
    {
        id: "soup-kitchen", org: "kitchen", title: "Soup Kitchen",
        categories: ["community", "health"], level: "beginner", groupType: "both", payment: "expenses",
        note: "Friday evenings. Group volunteering is welcome (over 16s).",
        description: "Support people in need by preparing meals, serving food and helping create a friendly, welcoming environment. Every Friday evening we cook a hot meal for around 60 guests. New volunteers work alongside an experienced team leader on their first shift.",
        lookFor: ["A friendly, non-judgemental attitude", "Being on time for your shift", "Happy to help in the kitchen or serve at the tables"],
        commitment: ["One Friday evening shift", "3 hours per shift", "Preparing, serving and clearing up"],
        skills: ["Food hygiene", "Teamwork", "Communication", "Customer service"],
        skillsWanted: ["Cooking", "Communication"],
        location: "City centre, Newcastle", address: "Westgate Road, Newcastle upon Tyne NE1 4AG",
        lat: 54.9696, lng: -1.6195, telephone: "0191 498 0002", places: 5,
        image: "/images/opp-soup-kitchen.jpg", plans: [[5, 3, "17:00 - 20:00"]]
    },
    {
        id: "litter-picking", org: "tidy", title: "Community Litter Picker",
        categories: ["community", "wildlife"], level: "beginner", groupType: "both", payment: "unpaid",
        note: "Weekend mornings. Children welcome with an adult.",
        description: "Join local volunteers to collect litter, protect the environment and help keep parks and streets clean. We meet at the park gates, split into small groups and finish with a hot drink together.",
        lookFor: ["Enjoying being outdoors in any weather", "Caring about your local area", "Families and friends are welcome"],
        commitment: ["A weekend morning", "2 hours per session", "Collecting and sorting litter"],
        skills: ["Teamwork", "Environmental awareness", "Communication"],
        skillsWanted: ["Environmental awareness", "Teamwork"],
        location: "Leazes Park, Newcastle", address: "Leazes Park, Richardson Rd, Newcastle upon Tyne NE1 4PF",
        lat: 54.9805, lng: -1.6225, telephone: "0191 498 0003", places: 8,
        image: "/images/opp-litter-picking.jpg", plans: [[0, 2, "10:00 - 12:00"]]
    },
    {
        id: "transport", org: "transport", title: "Transport Scheme",
        categories: ["health", "community"], level: "experienced", groupType: "individual", payment: "expenses",
        note: "Weekday shifts. Individual volunteers only.",
        description: "Help elderly and vulnerable residents travel safely to medical appointments, shops and community activities. You will drive one of our accessible minibuses and help passengers on and off.",
        lookFor: ["A full UK driving licence (held for 2+ years)", "A DBS check (we arrange this for you)", "Patience and a calm, kind manner"],
        commitment: ["One weekday shift", "3 hours per shift", "Driving and helping passengers"],
        skills: ["Safe driving", "Communication", "Supporting older people", "Reliability"],
        skillsWanted: ["Driving", "Communication"],
        location: "Heaton, Newcastle", address: "Heaton Road, Newcastle upon Tyne NE6 5HP",
        lat: 54.9775, lng: -1.5850, telephone: "0191 498 0004", places: 2,
        image: "/images/opp-transport.jpg", plans: [[1, 2, "09:00 - 12:00"], [3, 2, "13:00 - 16:00"]]
    },
    {
        id: "football", org: "sports", title: "Football Game",
        categories: ["sports", "children"], level: "beginner", groupType: "both", payment: "unpaid",
        note: "Saturday afternoons. Come solo or as a group.",
        description: "Help organise a local football game, support participants and promote teamwork within the community. You will help set up the pitch, welcome players and keep the game running smoothly.",
        lookFor: ["Enjoying sport and being outdoors", "Friendly and encouraging with players of all ages", "No football skills needed"],
        commitment: ["One Saturday afternoon", "3 hours per session", "Setting up, helping players and tidying up"],
        skills: ["Teamwork", "Communication", "Event organising", "Leadership"],
        skillsWanted: ["Teamwork", "Sport"],
        location: "Leazes Park, Newcastle", address: "Leazes Park, Richardson Rd, Newcastle upon Tyne NE1 4PF",
        lat: 54.9818, lng: -1.6262, telephone: "0191 498 0005", places: 10,
        image: "/images/opp-football.jpg", plans: [[6, 3, "13:00 - 16:00"]]
    },
    {
        id: "animal-shelter", org: "animals", title: "Animal Shelter Helper",
        categories: ["wildlife"], level: "beginner", groupType: "individual", payment: "unpaid",
        note: "Sunday mornings. Over 16s only.",
        description: "Help care for rescued animals by cleaning kennels, preparing food and walking dogs. You will work alongside our trained staff and learn the basics of animal welfare. A great first step if you are thinking about a career with animals.",
        lookFor: ["A calm and kind way with animals", "Happy to do practical, sometimes messy, jobs", "Reliable and on time"],
        commitment: ["One Sunday morning a fortnight", "3 hours per session", "Cleaning, feeding and exercising animals"],
        skills: ["Animal care", "Reliability", "Teamwork"],
        skillsWanted: ["Animal", "Teamwork"],
        location: "Jesmond, Newcastle", address: "Jesmond Dene Road, Newcastle upon Tyne NE2 2ET",
        lat: 54.9929, lng: -1.5978, telephone: "0191 498 0006", places: 6,
        image: "/images/opp-animals.jpg", plans: [[0, 3, "11:00 - 14:00"]]
    },
    {
        id: "digital-buddy", org: "learning", title: "Digital Skills Buddy",
        categories: ["tech", "education"], level: "beginner", groupType: "individual", payment: "unpaid",
        note: "Tuesday afternoons at the library.",
        description: "Teach older adults how to use smartphones, tablets and computers. Sessions are relaxed and one-to-one: show someone how to video call family, bank safely online or spot scam messages. Training is provided.",
        lookFor: ["Patience and a clear, friendly way of explaining", "Comfortable using a phone and the internet", "No teaching experience needed"],
        commitment: ["One Tuesday afternoon a week", "2 hours per session", "One-to-one help with devices"],
        skills: ["Teaching", "Communication", "Digital skills", "Patience"],
        skillsWanted: ["Teaching", "Communication", "Digital"],
        location: "City Library, Newcastle", address: "Newcastle City Library, Charles Avison Building, Newcastle upon Tyne NE1 8QH",
        lat: 54.9755, lng: -1.6137, telephone: "0191 498 0007", places: 6,
        image: "/images/opp-digital.jpg", plans: [[2, 3, "14:00 - 16:00"]]
    },
    {
        id: "homework-club", org: "learning", title: "Homework Club Helper",
        categories: ["children", "education"], level: "beginner", groupType: "both", payment: "unpaid",
        note: "Thursday after school. An enhanced DBS check is arranged for you.",
        description: "Support primary-school children with reading, maths and homework in a friendly after-school club. You will work with a small group and a lead teacher, encouraging children and helping them feel confident about learning.",
        lookFor: ["Enjoying time with children", "Patient and encouraging", "Happy to commit to a regular slot"],
        commitment: ["One Thursday after school", "2 hours per session", "Helping small groups with reading and maths"],
        skills: ["Teaching", "Communication", "Patience", "Mentoring"],
        skillsWanted: ["Teaching", "Reading", "Communication"],
        location: "Elswick, Newcastle", address: "Elswick Road, Newcastle upon Tyne NE4 6SG",
        lat: 54.9750, lng: -1.6500, telephone: "0191 498 0008", places: 8,
        image: "/images/opp-education.jpg", plans: [[4, 4, "16:00 - 18:00"]]
    },
    {
        id: "arts-workshop", org: "learning", title: "Community Arts Workshop",
        categories: ["creative", "community"], level: "beginner", groupType: "both", payment: "expenses",
        note: "Saturday afternoons. All materials provided.",
        description: "Help run a relaxed community art workshop for all ages. You will set up materials, welcome people, and support them as they paint, draw and make. No artistic ability is needed, just enthusiasm.",
        lookFor: ["Creativity and a sense of fun", "Welcoming to people of all ages and abilities", "Happy to help set up and clear away"],
        commitment: ["One Saturday afternoon", "2.5 hours per session", "Setting up and supporting participants"],
        skills: ["Creativity", "Communication", "Event organising"],
        skillsWanted: ["Creativity", "Art"],
        location: "Ouseburn, Newcastle", address: "The Biscuit Factory, Stoddart Street, Newcastle upon Tyne NE2 1AN",
        lat: 54.9715, lng: -1.5890, telephone: "0191 498 0009", places: 10,
        image: "/images/opp-arts.jpg", plans: [[6, 2, "14:00 - 16:30"]]
    },
    {
        id: "riverside", org: "tidy", title: "Riverside Litter Pick", status: "closed",
        categories: ["community", "wildlife"], level: "beginner", groupType: "both", payment: "unpaid",
        note: "This event has finished.",
        description: "A morning clearing litter along the riverside path. This event has now finished, thank you to everyone who took part.",
        lookFor: ["Enjoying being outdoors"], commitment: ["One morning", "2 hours"],
        skills: ["Teamwork"], skillsWanted: ["Teamwork"],
        location: "Quayside, Newcastle", address: "Quayside, Newcastle upon Tyne NE1 3DY",
        lat: 54.9690, lng: -1.6030, telephone: "0191 498 0003", places: 10,
        image: "/images/opp-litter-picking.jpg", pastDays: 10, pastTime: "10:00 - 12:00"
    },
    {
        id: "spring-bulbs", org: "green", title: "Spring Bulb Planting", status: "draft",
        categories: ["community"], level: "beginner", groupType: "both", payment: "unpaid",
        description: "", lookFor: [], commitment: [], skills: [], skillsWanted: [],
        location: "", address: "", lat: null, lng: null, telephone: "", places: 10,
        image: "/images/opp-gardening.jpg"
    }
];

// slot: index into the role's sessions, or pastDays for a session that has already happened
const APPLICATIONS = [
    { user: "sam",    opp: "gardening",      slot: 0, status: "accepted", hoursAgo: 50 },
    { user: "sam",    opp: "soup-kitchen",   pastDays: 21, time: "17:00 - 20:00", status: "accepted", hoursAgo: 600 },
    { user: "sam",    opp: "litter-picking", slot: 0, status: "pending",  hoursAgo: 20 },
    { user: "priya",  opp: "gardening",      slot: 0, status: "pending",  hoursAgo: 2 },
    { user: "daniel", opp: "gardening",      slot: 0, status: "pending",  hoursAgo: 5 },
    { user: "megan",  opp: "gardening",      slot: 1, status: "rejected", hoursAgo: 74 },
    { user: "aisha",  opp: "gardening",      slot: 2, status: "pending",  hoursAgo: 96 },
    { user: "daniel", opp: "transport",      slot: 0, status: "accepted", hoursAgo: 120 },
    { user: "megan",  opp: "transport",      slot: 1, status: "accepted", hoursAgo: 130 },
    { user: "priya",  opp: "digital-buddy",  slot: 0, status: "pending",  hoursAgo: 30 }
];

const SAVES = [
    { user: "sam", opp: "football" }, { user: "sam", opp: "animal-shelter" },
    { user: "sam", opp: "transport" }, { user: "sam", opp: "riverside" },
    { user: "priya", opp: "homework-club" }
];

const QUESTIONS = [
    { user: "sam", opp: "gardening", text: "Do I need to bring my own gloves and tools?",
      answer: "No, we have gloves and tools for everyone. Just wear clothes you don't mind getting muddy!", hoursAgo: 40 },
    { user: "priya", opp: "gardening", text: "Is there step-free access to the garden?", answer: "", hoursAgo: 3 }
];

function buildSlots(plans) {
    const slots = [];
    for (const [dow, weeks, time] of plans) {
        for (let w = 0; w < weeks; w++) {
            slots.push({ id: newId("s"), date: nextWeekday(dow, 3 + 7 * w), time });
        }
    }
    slots.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    return slots;
}

const hoursAgo = h => new Date(Date.now() - h * 3600000).toISOString();

function applyDates(opp, spec) {
    if (spec.plans) {
        opp.slots = buildSlots(spec.plans);
        opp.deadline = addDays(opp.slots[opp.slots.length - 1].date, -1);
    } else if (spec.pastDays) {
        opp.slots = [{ id: newId("s"), date: addDays(todayISO(), -spec.pastDays), time: spec.pastTime }];
        opp.deadline = addDays(todayISO(), -spec.pastDays - 3);
    } else {
        opp.slots = [];
        opp.deadline = "";
    }
}

export async function seed() {
    const db = get();
    const passwordHash = await hashPassword(DEMO_PASSWORD);   // same demo password for every demo account
    const byKey = {};

    for (const o of ORGS) {
        const user = { id: newId("u"), role: "organisation", name: o.name, email: o.email, orgName: o.orgName,
                       passwordHash, regNumber: "", marketing: false, photo: "", createdAt: new Date().toISOString(), demo: true };
        db.users.push(user); byKey[o.key] = user;
    }
    for (const v of VOLUNTEERS) {
        const user = { id: newId("u"), role: "volunteer", name: v.name, email: v.email, dob: v.dob, skills: v.skills,
                       passwordHash, photo: "", createdAt: new Date().toISOString(), demo: true };
        db.users.push(user); byKey[v.key] = user;
    }

    for (const spec of OPPORTUNITIES) {
        const opp = {
            id: spec.id, seedKey: spec.id, orgId: byKey[spec.org].id, status: spec.status || "published",
            title: spec.title, categories: spec.categories, level: spec.level, groupType: spec.groupType,
            payment: spec.payment, note: spec.note || "", description: spec.description, lookFor: spec.lookFor,
            commitment: spec.commitment, skills: spec.skills, skillsWanted: spec.skillsWanted,
            location: spec.location, address: spec.address, lat: spec.lat, lng: spec.lng,
            email: byKey[spec.org].email, telephone: spec.telephone, image: spec.image, places: spec.places,
            createdAt: new Date().toISOString()
        };
        applyDates(opp, spec);
        db.opportunities.push(opp);
    }

    for (const a of APPLICATIONS) {
        const opp = db.opportunities.find(o => o.id === a.opp);
        const slot = a.pastDays ? { date: addDays(todayISO(), -a.pastDays), time: a.time } : opp.slots[a.slot];
        db.applications.push({
            id: newId("a"), reference: "VOL-" + newId("r").slice(2, 8).toUpperCase(),
            opportunityId: opp.id, userId: byKey[a.user].id, slotId: slot.id || "", slotDate: slot.date, slotTime: slot.time,
            emailPermission: false, status: a.status, createdAt: hoursAgo(a.hoursAgo)
        });
    }
    SAVES.forEach((s, i) => db.saved.push({ userId: byKey[s.user].id, opportunityId: s.opp, createdAt: hoursAgo(10 + i) }));
    for (const q of QUESTIONS) {
        db.questions.push({
            id: newId("q"), opportunityId: q.opp, userId: byKey[q.user].id, text: q.text, answer: q.answer,
            answeredAt: q.answer ? hoursAgo(q.hoursAgo - 2) : null, createdAt: hoursAgo(q.hoursAgo)
        });
    }

    db.meta.seeded = true;
    save();
}

// Keeps the demo roles bookable: when a demo role has run out of upcoming sessions,
// give it a fresh set. (Roles organisations create themselves are never touched.)
export function refreshSeedDates() {
    const db = get();
    let changed = false;
    for (const opp of db.opportunities) {
        const spec = OPPORTUNITIES.find(s => s.id === opp.seedKey);
        if (!spec || !spec.plans || opp.status !== "published") { continue; }
        const expired = !opp.slots.some(s => s.date >= todayISO()) || (opp.deadline && opp.deadline < todayISO());
        if (expired) { applyDates(opp, spec); changed = true; }
    }
    if (changed) { save(); }
}
