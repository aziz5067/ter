// Passwords, sessions, the sign-up CAPTCHA and simple rate limiting.
import crypto from "node:crypto";
import { promisify } from "node:util";
import { get, save } from "./db.js";
import { HttpError } from "./validate.js";

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 7;
const COOKIE = "sid";

/* ---------- Passwords (scrypt, random salt, constant-time compare) ---------- */

export async function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const hash = await scrypt(password, salt, 64);
    return "scrypt$" + salt.toString("hex") + "$" + hash.toString("hex");
}

export async function verifyPassword(password, stored) {
    const [scheme, saltHex, hashHex] = String(stored || "").split("$");
    if (scheme !== "scrypt" || !saltHex || !hashHex) { return false; }
    const expected = Buffer.from(hashHex, "hex");
    const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
    return crypto.timingSafeEqual(expected, actual);
}

// Used when the email does not exist, so a wrong email takes as long as a wrong password.
let dummyHash = null;
export async function burnTime(password) {
    if (!dummyHash) { dummyHash = await hashPassword("not-a-real-password"); }
    await verifyPassword(password, dummyHash);
}

/* ---------- Sessions (random token in an HttpOnly cookie, hash kept on the server) ---------- */

const sha = value => crypto.createHash("sha256").update(value).digest("hex");

function readCookie(req, name) {
    const header = req.headers.cookie || "";
    for (const part of header.split(";")) {
        const [key, ...rest] = part.trim().split("=");
        if (key === name) { return decodeURIComponent(rest.join("=")); }
    }
    return null;
}

function cookieFlags(maxAgeSeconds) {
    const secure = process.env.COOKIE_SECURE === "1" || process.env.NODE_ENV === "production";
    return "Path=/; HttpOnly; SameSite=Lax; Max-Age=" + maxAgeSeconds + (secure ? "; Secure" : "");
}

export function startSession(res, userId) {
    const db = get();
    const token = crypto.randomBytes(32).toString("hex");
    const now = Date.now();
    db.sessions = db.sessions.filter(s => s.expires > now);
    db.sessions.push({ id: sha(token), userId, expires: now + SESSION_DAYS * 86400000 });
    save();
    res.setHeader("Set-Cookie", COOKIE + "=" + token + "; " + cookieFlags(SESSION_DAYS * 86400));
}

export function endSession(req, res) {
    const token = readCookie(req, COOKIE);
    if (token) {
        const db = get();
        db.sessions = db.sessions.filter(s => s.id !== sha(token));
        save();
    }
    res.setHeader("Set-Cookie", COOKIE + "=; " + cookieFlags(0));
}

// Puts req.user on every request (or null).
export function attachUser(req, res, next) {
    req.user = null;
    const token = readCookie(req, COOKIE);
    if (token) {
        const db = get();
        const session = db.sessions.find(s => s.id === sha(token));
        if (session && session.expires > Date.now()) {
            req.user = db.users.find(u => u.id === session.userId) || null;
        }
    }
    next();
}

// requireUser() = any logged-in person; requireUser("organisation") = that role only.
export function requireUser(role) {
    return (req, res, next) => {
        if (!req.user) { return next(new HttpError(401, "Please log in to continue.")); }
        if (role && req.user.role !== role) {
            return next(new HttpError(403, role === "volunteer"
                ? "Only volunteer accounts can do this."
                : "Only organisation accounts can do this."));
        }
        next();
    };
}

/* ---------- Rate limiting (in memory) ---------- */

const buckets = new Map();

export function rateLimit({ windowMs, max, key }) {
    return (req, res, next) => {
        const id = key(req);
        const now = Date.now();
        const bucket = buckets.get(id);
        if (!bucket || bucket.reset < now) {
            buckets.set(id, { count: 1, reset: now + windowMs });
            return next();
        }
        bucket.count += 1;
        if (bucket.count > max) {
            const minutes = Math.ceil((bucket.reset - now) / 60000);
            return next(new HttpError(429, "Too many attempts. Try again in " + minutes + " minute" + (minutes === 1 ? "" : "s") + "."));
        }
        next();
    };
}

setInterval(() => {
    const now = Date.now();
    for (const [id, bucket] of buckets) { if (bucket.reset < now) { buckets.delete(id); } }
}, 60000).unref();

/* ---------- CAPTCHA (self-hosted sum, checked on the server) ---------- */
// A stand-in for reCAPTCHA / hCaptcha / Cloudflare Turnstile. To switch, replace
// makeCaptcha() and checkCaptcha() with a call to that service's verify URL.

const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const usedCaptchas = new Map();

const sign = payload => crypto.createHmac("sha256", SECRET).update(payload).digest("hex");

export function makeCaptcha() {
    const a = 2 + crypto.randomInt(8);
    const b = 2 + crypto.randomInt(8);
    const payload = Buffer.from(JSON.stringify({ sum: a + b, exp: Date.now() + 10 * 60000, n: crypto.randomBytes(6).toString("hex") })).toString("base64url");
    return { question: "What is " + a + " + " + b + "?", token: payload + "." + sign(payload) };
}

export function checkCaptcha(token, answer) {
    if (typeof token !== "string" || !token.includes(".")) { return false; }
    const [payload, signature] = token.split(".");
    const expected = Buffer.from(sign(payload));
    const given = Buffer.from(String(signature));
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) { return false; }
    let data;
    try { data = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch (e) { return false; }
    if (!data || data.exp < Date.now() || usedCaptchas.has(data.n)) { return false; }
    usedCaptchas.set(data.n, data.exp);
    for (const [n, exp] of usedCaptchas) { if (exp < Date.now()) { usedCaptchas.delete(n); } }
    return Number(String(answer).trim()) === data.sum;
}
