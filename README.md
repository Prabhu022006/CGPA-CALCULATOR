# Ledger — GPA / CGPA Calculator

A clean, dependency-free web app for tracking semester GPA and running CGPA,
with a built-in **"what if" simulator** for projecting your CGPA at
graduation. Built with plain HTML, CSS, and JavaScript — no frameworks, no
build step, no npm install.

## Features

- **Add unlimited semesters and subjects.** Each subject has a name, credit
  value, and grade — fully editable, add/remove any time.
- **Live semester GPA and running CGPA**, recalculated instantly as you type.
- **Two grading scales** built in: 10-point (O/A+/A/B+/B/C/U — common at
  many Indian universities) and the US 4.0 scale. Switch with one click.
- **"What if" mode**: sketch out semesters you haven't taken yet (name,
  credits, expected grade) and see your **projected CGPA at graduation**
  without touching your real, saved transcript.
- **Reverse target calculator**: enter a target CGPA and your remaining
  credits, and it tells you the average grade point you'd need on those
  remaining credits — and flags it immediately if the target isn't
  mathematically reachable.
- **Accuracy first**: every calculation is done on full-precision numbers
  internally; rounding to 2 decimal places happens only when a number is
  displayed. Incomplete rows (missing credits or grade) are automatically
  excluded from totals instead of silently producing wrong numbers.
- **Autosaves to the browser** (`localStorage`) — refresh the page and your
  data is still there. No account, no server, no data leaves the device.
- Responsive layout, visible keyboard focus states, and
  `prefers-reduced-motion` support.

## Folder structure

```
cgpa-calculator/
├── index.html          # Page structure/markup
├── css/
│   └── style.css       # All styling (design tokens at the top)
├── js/
│   └── script.js       # App state, GPA/CGPA math, rendering, events
├── server.js            # Zero-dependency local dev server (used by `npm start`)
├── package.json         # Project metadata + npm scripts
├── .gitignore
└── README.md            # You are here
```

## Running it locally

No build tools and no `npm install` are required — there are zero external
dependencies. Pick whichever is easiest:

1. **Double-click `index.html`** to open it directly in a browser, or
2. **`npm start`** (uses the included zero-dependency `server.js`):

   ```bash
   cd cgpa-calculator
   npm start
   # then open http://localhost:8000
   ```

3. Or any other static server you prefer, e.g. `python3 -m http.server 8000`.

## Customizing the grading scale

Open `js/script.js` and edit the `GRADE_SCALES` object near the top of the
file. Each entry is `{ key, label, points }` — add, remove, or relabel
grades to match your institution's exact scale. The app recalculates
everything automatically; no other code changes are needed.

## Turning this into a GitHub repository

```bash
cd cgpa-calculator
git init
git add .
git commit -m "Initial commit: Ledger GPA/CGPA calculator"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

Then, if you want it live as a website for free, enable **GitHub Pages**:
Repo → Settings → Pages → Source: `main` branch, `/ (root)` folder → Save.
Your calculator will be live at `https://<your-username>.github.io/<repo-name>/`.

## Notes for staff/advisors

- This tool is intentionally scale-agnostic — swap in your department's
  official grade-point table (see above) before distributing it to students.
- All data stays local to each student's browser; nothing is transmitted
  anywhere, so it's safe to share the static files or hosted link freely.
