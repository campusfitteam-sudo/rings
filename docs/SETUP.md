# Putting Grizzly Sports online: step by step

This guide assumes no coding experience. You'll create three free accounts, copy and paste a few things, and click some buttons. Plan on about an hour. If anything looks different from what's described here, take a screenshot and ask Claude.

What you'll end up with:

- **GitHub** stores the code.
- **Supabase** is the database: accounts, picks and leagues.
- **Netlify** puts the website on the internet and updates it automatically whenever the code on GitHub changes.

All three have free plans that cover a launch.

---

## Part 1: GitHub (the code): done

The code lives at [github.com/campusfitteam-sudo/rings](https://github.com/campusfitteam-sudo/rings).

---

## Part 2: Supabase (the database)

### Create the project
1. Go to [supabase.com](https://supabase.com) and choose **Start your project**. Sign in with your GitHub account.
2. Choose **New project**.
   - **Name:** `rings`
   - **Database password:** click **Generate a password**, then save it somewhere safe (a password manager or a note). You rarely need it, but you can't see it again.
   - **Region:** the one closest to most of your players (for example, East US).
   - Plan: **Free**.
3. Click **Create new project** and wait a couple of minutes while it sets up.

### Set up the tables
4. In the left sidebar, open **SQL Editor**, then click **New query**.
5. In another tab, open your GitHub repository, go to the `supabase` folder and open `schema.sql`. Click the **Copy raw file** button (two overlapping squares, top right of the file).
6. Paste it into the Supabase SQL editor and click **Run**. You should see **Success. No rows returned**.
7. Click **New query** again and do the same with `supabase/seed.sql`. This loads the NFL playoffs and both March Madness brackets.

If you see a red error instead, copy the message and send it to Claude.

### Get your two keys
8. Open **Project Settings** (gear icon at the bottom of the sidebar), then **API** (it may be called **Data API** or **API Keys**).
9. Copy two values:
   - **Project URL**: looks like `https://abcdefgh.supabase.co`
   - **anon public** key: a long string that starts with `eyJ`, or a newer key that starts with `sb_publishable_`

Both are designed to be public; the security rules in `schema.sql` protect your data. **Never share the `service_role` or secret key.** You don't need it.

10. Send both values to Claude, or put them in yourself: on GitHub open `app/config.js`, click the pencil icon, paste each value between the quote marks, and click **Commit changes**. It should look like:

    ```js
    window.RINGS_CONFIG = {
      supabaseUrl: 'https://abcdefgh.supabase.co',
      supabaseAnonKey: 'eyJhbGciOi...'
    };
    ```

---

## Part 3: Netlify (the website)

1. Go to [netlify.com](https://www.netlify.com) and sign up with your GitHub account.
2. Choose **Add new site**, then **Import an existing project**, then **GitHub**. Allow Netlify to see your `rings` repository and select it.
3. Netlify reads the settings from the `netlify.toml` file, so you don't need to change anything. Click **Deploy**.
4. In about a minute your site is live at an address like `random-name-123.netlify.app`. To change it, go to **Site configuration**, then **Change site name**, and try something like `playrings`.

From now on, every change to the code on GitHub goes live automatically within a minute or two.

---

## Part 4: Connect sign-in to your website

Supabase needs to know your site's address so sign-in links bring people back to it.

1. In Supabase, open **Authentication**, then **URL Configuration**.
2. Set **Site URL** to your site, for example `https://playrings.netlify.app`
3. Under **Redirect URLs**, click **Add URL** and add your app address with `/app/` on the end, for example `https://playrings.netlify.app/app/`
4. Click **Save**.

### Test it
5. Open your site, click **Play brackets now**, enter your email and click **Email me a link**.
6. Open the email on the same device and click the link. You should land in the app, signed in, and be asked for a display name.

### Make yourself the admin
7. Back in Supabase, open **SQL Editor**, then **New query**, paste this with your own email address, and click **Run**:

   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```

8. Reload the app. You'll now see the **Results desk** tab. Only you see it.

---

## Part 5: Your own domain (optional, about $12–20 a year)

1. Buy a domain from Cloudflare, Namecheap or Porkbun (for example `playrings.app`).
2. In Netlify, open **Domain management**, then **Add a domain**, and follow the steps. Netlify tells you exactly which DNS records to add at the place you bought the domain. HTTPS is set up automatically.
3. Go back to Supabase **Authentication > URL Configuration** and change the **Site URL** and **Redirect URL** to the new domain (keep `/app/` on the redirect).

---

## Part 6: Before you invite lots of people

- [ ] **Sign-in emails:** Supabase's built-in email sender only sends a few emails per hour. That's fine for testing with friends, but before a real launch, connect an email service under **Authentication > Emails > SMTP settings**. Resend, Postmark and Amazon SES all work; Resend has a free tier and a Supabase guide.
- [ ] **Legal pages:** fill in the highlighted blanks in `legal/terms.html` and `legal/privacy.html` (your support email, your state and your hosting provider), and have a lawyer review both.
- [ ] **Trademark:** search "Grizzly Sports" for games and apps at [uspto.gov](https://www.uspto.gov/trademarks/search) before you spend on branding.
- [ ] **Test with 2–3 friends:** create a league, share the invite link, make picks, then lock and simulate a round on the Results desk. Clear the results afterward.

---

## Running a tournament

Everything happens on the **Results desk** tab.

1. **Keep the teams current.** Use **Edit teams and names** to fix seeds or names. The NFL field is set after Week 18 (early January). Men's and women's March Madness are set on Selection Sunday, March 14, 2027. Or ask Claude to load the real fields for you.
2. **Lock picks** right before the first game. After that, nobody can change picks, and leaguemates can see each other's brackets.
3. **Enter results** as games finish: tap the winning team. Every bracket and league updates instantly.
4. **Play-in games:** March Madness 2027 has 76 teams, so some seed lines read like "Virginia Tech/Michigan". After the play-in game, rename that slot to the winner. Do this before you lock picks if you can.

Important: change team names before people make picks. Picks are saved by bracket slot, so renaming a team after people pick changes who they picked.

---

## What the files are

| File | What it does |
|---|---|
| `index.html` | The landing page |
| `app/` | The bracket app |
| `app/config.js` | Your Supabase keys (empty = demo mode) |
| `app/data.js` | Team lists for each tournament |
| `legal/` | Terms of service and privacy policy |
| `supabase/schema.sql` | Database tables and security rules (run once) |
| `supabase/seed.sql` | Tournaments to load into the database |
| `tools/make-seed.js` | Rebuilds `seed.sql` from `app/data.js` |
