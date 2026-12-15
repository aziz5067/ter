# Assist together

Assist together is a volunteering website built by Team LC3 for KV6014 (Challenge 2: Volunteering).
Volunteers can find roles, filter them, see them on a map, save them and apply online for a time slot.
Organisations can post roles, manage their listings and accept or reject the people who apply.

GitHub: https://github.com/aziz5067/ter

---

## 1. What you need

You need one program: **Node.js version 18 or newer**.

1. Go to https://nodejs.org
2. Download the **LTS** version and install it (keep all the default options).
3. To check it worked, open a terminal (on Windows: press Start, type `cmd`, press Enter) and type:
   ```
   node -v
   ```
   You should see a version number such as `v22.x.x`. If you see an error, restart the computer and try again.

You also need an internet connection the first time, so the install step can download two packages (Express and Leaflet).

## 2. Get the project

**Option A: from the submission zip.** Unzip the project folder anywhere, for example to the Desktop.

**Option B: from GitHub.** Open https://github.com/aziz5067/ter, click the green **Code** button, click **Download ZIP**, then unzip it.

You should now have a folder that contains `package.json`, and the folders `server`, `public`, `test` and `data`.

## 3. Install and start it

1. Open a terminal **inside the project folder**.
   On Windows: open the folder in File Explorer, click the address bar at the top, type `cmd` and press Enter.
2. Install the packages (only needed the first time):
   ```
   npm install
   ```
   Wait until it finishes. Warnings are fine; it should not say `ERR!`.
3. Start the website:
   ```
   npm start
   ```
   You should see: `Assist together is running at http://localhost:3000`
4. Open a web browser and go to **http://localhost:3000**

Keep the terminal window open while you use the site. To stop it, click on the terminal and press **Ctrl + C**.

The first start creates the demo database (`data/db.json`) with the demo accounts and roles below. Demo dates are worked out from today's date, so the sessions are always in the future.

## 4. Demo accounts

Every demo account uses the same password: **`Demo#Pass2026`**

| Account type | Email | What you will see |
|---|---|---|
| Volunteer | `sam.taylor@example.com` | Upcoming shift, a pending application, past history, saved roles, an answered question |
| Volunteer | `priya.shah@example.com` | Some activity |
| Volunteer (new) | `jordan.lee@example.com` | Empty dashboard and saved list |
| Organisation | `green.spaces@example.org` | Green Spaces Newcastle: applicants to accept or reject, a draft listing, an unanswered question |
| Organisations | `transport@example.org`, `kitchen@example.org`, `tidy@example.org`, `sports@example.org`, `learning@example.org`, `animals@example.org` | Other organisations. The Transport Scheme role is full. |

Volunteers log in from **Log in**. Organisations use the separate organisation log in page (`/org-login.html`).

These accounts are for the demo only.

## 5. Things to try

**As a guest (not logged in):** browse Explore, search by keyword or postcode, use the filters, open the Map, open a role's detail page.

**As a volunteer (Sam):** save a role with the heart, open Saved, apply for a role and pick a time slot (you get a reference like `VOL-xxxxxx`), check the Dashboard for the application status, ask an organisation a question.

**As an organisation (Green Spaces):** open Application management and accept or reject applicants, post a new opportunity (try leaving fields empty to see the checks), save a draft, edit or close a listing, answer a question.

## 6. Other commands

```
npm test        runs the 62 automatic back-end tests (the server does not need to be running)
npm run reset   deletes all data and recreates the demo accounts
```

If something looks wrong after testing a lot, run `npm run reset` and then `npm start` again.

## 7. Problems

| Problem | Fix |
|---|---|
| `'node' is not recognized` or `'npm' is not recognized` | Node.js is not installed, or the terminal was opened before installing it. Install Node.js, close the terminal and open a new one. |
| `Cannot find module 'express'` | You skipped `npm install`. Run it inside the project folder. |
| `EADDRINUSE` / port 3000 already in use | Another copy is running. Close the other terminal, or start on another port: on Windows `set PORT=3001 && npm start`, then open http://localhost:3001 |
| The map is blank | Run `npm install` again (the map files come from the Leaflet package). |
| Logins stopped working | Run `npm run reset`, then `npm start`. |

## 8. What is built and what is not

**Built**

- Volunteer and organisation accounts (separate sign-up and log in, strong password rule, CAPTCHA on organisation sign-up)
- Guest browsing; sign-in is asked for only to save or apply
- Explore, keyword and postcode search, filters (category, paid / unpaid, volunteer type) kept in the URL
- Interactive map (Leaflet / OpenStreetMap)
- Opportunity detail page: expectations, skills gained, volunteering type, available dates, places left
- Places left goes down when people apply; full roles show "Full" and cannot be applied for
- Save and remove roles; unavailable saved roles are shown separately
- Online application with a time slot and a confirmation reference; you cannot apply twice
- Volunteer dashboard: applications and their status, upcoming shifts, history
- Organisation pages: dashboard, post / edit / close listings, drafts, accept or reject applicants
- Questions: volunteers ask on the detail page, organisations answer
- "Based on your interest" suggestions on Explore for logged-in volunteers
- Security: hashed passwords, HttpOnly session cookies, role checks on the server, input validation, no `innerHTML`, Content-Security-Policy, rate limits on log in and sign-up

**Not built**

- Organisation verification by an admin (only the CAPTCHA on sign-up is in place)
- Email of any kind: notifications, verification, password reset (the Forgot password, Terms and Privacy pages are placeholders)
- Weekly timetable, clash warnings and 24-hour reminders
- Edit profile
- Organisation public profile
- Progress tracking and achievement badges
- Ratings and reviews

**Known limits:** the CAPTCHA is a simple self-made sum and only stops basic bots; the database is a JSON file, which suits a demo but not real use; rate limits reset when the server restarts.

## 9. Pictures

Most pictures are stock or web images, and the volunteer testimonials on the home page are invented for the demo. The licences are listed here:

| Picture(s) | Source | Licence |
|---|---|---|
| _to fill in_ | | |

## 10. Folder layout

```
server/      back end (Node.js + Express): routes, log in and sessions, validation, demo data
public/      the website pages (HTML, CSS, JavaScript) and images
test/        automatic back-end tests (npm test)
data/        the database file is created here on first start
```

## 11. Team LC3

| Name | Role |
|---|---|
| Shiyue Zhang | Project manager |
| Orville Luvern Po | Developer |
| Abdulaziz Alyafei | Developer |
| Mutraf Aldawsari | Developer |
| Xueyi Qin | Designer |
| Abdullah Alrashidi | Cybersecurity consultant |

Supervisor: Lynne C
