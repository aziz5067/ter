// A tiny JSON-file database. Everything is kept in memory and written to
// data/db.json after each change (written to a temp file first, then renamed,
// so a crash can never leave a half-written file).
//
// To move to a real database later, replace this file and the small number of
// places that call get() / save() in routes.js - the pages never touch it.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(here, "..", "data");
const FILE = path.join(DATA_DIR, "db.json");

const blank = () => ({
    meta: { seeded: false },
    users: [],
    opportunities: [],
    applications: [],
    saved: [],
    questions: [],
    sessions: []
});

let db = null;

export function load() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(FILE)) {
        try {
            db = JSON.parse(fs.readFileSync(FILE, "utf8"));
        } catch (e) {
            // Never throw the data away: keep the broken file for inspection.
            const backup = FILE + ".corrupt-" + Date.now();
            fs.copyFileSync(FILE, backup);
            console.error("db.json could not be read. Saved a copy to " + backup + " and started fresh.");
            db = blank();
        }
    } else {
        db = blank();
    }
    const base = blank();
    for (const key of Object.keys(base)) { if (db[key] === undefined) { db[key] = base[key]; } }
    return db;
}

export function get() { return db; }

export function save() {
    const tmp = FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, FILE);
}

export function wipe() {
    db = blank();
    save();
}

export function newId(prefix) {
    return prefix + "_" + crypto.randomBytes(7).toString("hex");
}
