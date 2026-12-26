# Grizzly Sports

Free bracket picks for the NFL playoffs and men's and women's March Madness, with leagues and championship rings. Season-long fantasy for every major sport comes next.

- `index.html`: landing page
- `app/`: the bracket app (plain HTML, CSS and JavaScript, with no build step)
- `legal/`: terms of service and privacy policy
- `supabase/`: database setup (`schema.sql`, then `seed.sql`)
- `docs/SETUP.md`: **start here** for step-by-step instructions to put Grizzly Sports online

## How it runs

With `app/config.js` empty, the app runs in **demo mode**: everything saves in your browser and sample players fill a league. Add your Supabase Project URL and anon key to `app/config.js` and it switches to **live mode**, with email sign-in, shared leagues and saved brackets.

To try it on your computer, run any static file server in this folder, for example `python3 -m http.server`, and open http://localhost:8000.

## Updating tournaments

Team lists live in `app/data.js`. After editing them, run `node tools/make-seed.js` to rebuild `supabase/seed.sql`, then run that file in the Supabase SQL editor. In a live site you can also edit teams on the Results desk.
