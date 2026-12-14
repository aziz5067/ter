# Assist together

Volunteering website: volunteers find and apply for roles, organisations list roles and manage applicants.
Plain HTML / CSS / JavaScript pages, plus a small Node + Express back end with a JSON-file database.

## Run it

```bash
npm install
npm start          # http://localhost:3000
npm test           # 62 automatic checks of the back end (logins, roles, applying, places, security)
npm run reset      # throw away all data and recreate the demo accounts
```

Needs Node 18 or newer. The database is the file `data/db.json`, created on first start (it is git-ignored).

### Demo accounts (every one uses the password `Demo#Pass2026`)

| Who | Email | Notes |
|---|---|---|
| Volunteer with history | `sam.taylor@example.com` | upcoming shift, pending application, history, saved roles, an answered question |
| Volunteer, some activity | `priya.shah@example.com` | |
| Volunteer, **no history** | `jordan.lee@example.com` | shows the empty dashboard / saved states |
| Organisation | `green.spaces@example.org` | Green Spaces Newcastle: pending applicants, a draft, an unanswered question |
| Organisations | `transport@`, `kitchen@`, `tidy@`, `sports@`, `learning@`, `animals@example.org` | Transport scheme is full |

Demo dates are generated from today, so sessions are always upcoming.
**Change or remove these accounts before any real use.**

## Folder layout

```
server/                 back end (the rules live here)
  index.js              starts the app, security headers, static files
  routes.js             every API route
  auth.js               password hashing, sessions, CAPTCHA, rate limiting
  validate.js           input checking
  model.js              places left / available / "why unavailable" (one copy, used everywhere)
  db.js  seed.js  geocode.js  constants.js  dates.js  reset.js
public/                 the website
  *.html                one page per screen (no duplicate "empty" versions)
  css/site.css          the ONLY stylesheet
  js/                   one small script per page + shared modules (api, dom, layout, cards)
  images/               one set of pictures, compressed, one name per picture
test/smoke.js           end-to-end back end tests
```

## Pages

| Page | File | Who |
|---|---|---|
| Home (+ About us) | `index.html` | everyone |
| Explore (+ "Based on your interest" for volunteers) | `explore.html` | everyone |
| Search results / filters | `filter.html` | everyone |
| Map (+ list) | `map.html` | everyone |
| Opportunity detail, apply, save, ask a question | `detail.html?id=...` | everyone (apply, save, ask: volunteers) |
| Log in / sign up | `login.html`, `signup.html` | volunteers |
| Org log in / sign up (with CAPTCHA) | `org-login.html`, `org-signup.html` | organisations |
| Dashboard, Saved | `dashboard.html`, `saved.html` | volunteers |
| Org dashboard, Opportunities, Applications (+ questions) | `org-dashboard.html`, `org-opportunities.html`, `org-applications.html` | organisations |

## What was fixed from the review

| Problem found | Fix |
|---|---|
| Six copies of the opportunity data with different ids, titles and categories | One list in the database, served by `/api/opportunities`. Every page reads it. |
| `placesLeft` copied in several places; Explore/Filter/Saved never updated | One rule in `server/model.js`. Pending + accepted use a place; rejected frees it. |
| Filter, Explore and Dashboard cards were typed-in HTML | All cards are generated from the data, with `textContent` (no `innerHTML` anywhere). |
| Keyword search matched words like "Deadline"; postcodes never matched | Search checks title, organisation, description, skills, area and address. "NE1 2PA" works. |
| Filters lost on refresh / Back | Search and filters live in the URL. |
| Hearts did nothing / disagreed between pages | Saved items are stored per user on the server; every heart reads and writes the same list. |
| `hasHistory` flag never changed; two pages for each state | One Dashboard and one Saved page; the empty state is drawn when there is no data. |
| Four login URLs, different navbars, header colours and back buttons | One shared header/footer (`layout.js`), role-aware, with a working Back (history, with fallback). |
| Session only in one tab, no role, `?test-login` backdoor | Server session in an HttpOnly cookie, with role. The backdoor is gone. |
| Anyone could open organisation pages; organisations could apply | Roles are enforced on the server for every request; pages also redirect. |
| Applications never reached the organisation; decisions never reached the volunteer | One applications table. The organisation reviews real applicants (name, age from date of birth, skills, matched skills). |
| Three organisation implementations and two `opportunities.js` files | One set of three org pages. The listing form has everything Detail needs, so a posted role appears everywhere. |
| Posting an incomplete listing; past dates; deadline after the sessions | Full validation on the server (drafts may be incomplete, posted listings may not). |
| Stale seed dates | Demo dates are generated from today and refreshed on start. |
| "Ask a question" had no organisation side | Volunteers ask on Detail; organisations answer on the Applications page; answers show on the volunteer dashboard. |
| CAPTCHA missing on organisation sign-up | Added and checked on the server (see limits below). |
| Dead "Forgot password", Terms and Privacy links | Pages exist (placeholder text - replace it). |
| Hotlinked images, huge images, duplicates | Local, compressed pictures. Leaflet is served from this site, not a CDN. |
| Gender collected but unused | No longer collected. Date of birth is kept only to show age to organisations. |
| Map said "pins show the general area only" but didn't | Claim removed. |
| White text on light blue boxes (contrast) | Dark text on the pale blue boxes (needs designer sign-off). |

## Security summary (for the cybersecurity consultant)

- Passwords: scrypt with a random salt, constant-time comparison; a wrong email takes as long as a wrong password.
- Sessions: random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` when `NODE_ENV=production` or `COOKIE_SECURE=1`); only a hash of the token is stored; 7-day expiry; logout deletes it.
- Authorisation on the server: role checks on every route; an organisation can only see or change its own listings and applicants (other ids return 404); volunteers only their own data.
- Input: every field validated on the server (type, length, allowed values, real dates, email format, password rule); pictures checked by file signature and size.
- XSS: no `innerHTML`; strict Content-Security-Policy (`script-src 'self'; style-src 'self'`, no inline scripts or styles), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.
- CSRF: SameSite cookies, `Origin` must match, JSON-only bodies.
- Rate limits: login (10 per 15 min per IP + email), sign-up, apply, questions.
- Drafts are hidden from the public; closed and expired roles leave search.
- `npm test` covers the above.

**Known limits (say so in the write-up):**

- The CAPTCHA is a self-hosted sum. It stops simple bots only. For real use switch to reCAPTCHA / hCaptcha / Turnstile (replace `makeCaptcha` and `checkCaptcha` in `auth.js`).
- Rate limiting and CAPTCHA state are in memory (reset on restart; one server only).
- The JSON-file database suits a demo. For real use move to SQLite or Postgres (only `db.js` and the `get()` / `save()` calls in `routes.js` change).
- HTML pages are public static files. The *data* is protected by the API; the page redirect is only for convenience.
- No email is sent (no verification, password reset or notifications). `emailPermission` is stored but unused.
- Uploaded pictures are stored inside the database file as small JPEG/PNG data. Move to file storage if you expect many.
- Serve over HTTPS in production and set `NODE_ENV=production`.

## Not built (decide with the PM and designer)

Edit profile; an organisation public profile (the old "Profile" tab pointed at a page that never existed, so it was removed); password reset; an organisation rating (no rating system exists, so the dashboard shows accepted volunteers instead); email notifications; reviews.

## Pictures

Most pictures look like stock or web images (and the testimonials are invented). Confirm licences before submitting, and credit them.
`cat-creative.jpg` is small (400px) and will look soft, so ask the designer for a bigger one.
The logo is a JPG with a white background (shown in a white badge on the navy header); a transparent SVG or PNG would be better.

## Using this with GitHub

Do not commit straight to `main`.

```bash
git checkout main && git pull
git checkout -b integration
# copy this project's files over the repo (delete the old per-page folders and duplicate files)
git add -A && git commit -m "Integrate pages, add Express back end and shared layer"
git push -u origin integration
# open a Pull Request, let the others run it (npm install && npm start), then merge
```
