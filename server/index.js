import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as db from "./db.js";
import { attachUser } from "./auth.js";
import { HttpError } from "./validate.js";
import { seed, refreshSeedDates } from "./seed.js";
import routes from "./routes.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");

export async function createApp() {
    db.load();
    if (!db.get().meta.seeded) { await seed(); }
    refreshSeedDates();

    const app = express();
    app.disable("x-powered-by");

    // Security headers. Scripts and styles may only come from this site, so a
    // stray <script> in somebody's text could never run.
    app.use((req, res, next) => {
        res.setHeader("Content-Security-Policy",
            "default-src 'self'; script-src 'self'; style-src 'self'; " +
            "img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; " +
            "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
        next();
    });

    app.use("/api", (req, res, next) => {
        res.setHeader("Cache-Control", "no-store");
        // Cross-site request protection: cookies are SameSite=Lax, and a request
        // that changes data must come from this site and be JSON.
        if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
            const origin = req.headers.origin;
            if (origin) {
                let sameSite = false;
                try { sameSite = new URL(origin).host === req.headers.host; } catch (e) { /* bad origin */ }
                if (!sameSite) { return next(new HttpError(403, "Request blocked.")); }
            }
            if (Number(req.headers["content-length"] || 0) > 0 && !req.is("application/json")) {
                return next(new HttpError(415, "Send JSON."));
            }
        }
        next();
    });
    app.use("/api", express.json({ limit: "700kb" }), attachUser, routes);
    app.use("/api", (req, res, next) => next(new HttpError(404, "Not found.")));

    app.use("/vendor/leaflet", express.static(path.join(root, "node_modules", "leaflet", "dist"), { maxAge: "7d" }));
    app.use(express.static(path.join(root, "public"), { extensions: ["html"], maxAge: "1h" }));

    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err instanceof HttpError) {
            return res.status(err.status).json({ error: err.message, fields: err.fields });
        }
        if (err.type === "entity.parse.failed") { return res.status(400).json({ error: "That request could not be read." }); }
        if (err.type === "entity.too.large") { return res.status(413).json({ error: "That is too large to send." }); }
        console.error(err);
        res.status(500).json({ error: "Something went wrong on our side. Please try again." });
    });
    return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const port = Number(process.env.PORT) || 3000;
    createApp().then(app => app.listen(port, () => console.log("Assist together is running at http://localhost:" + port)));
}
