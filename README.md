# Mawid · موعد

A booking app for doctors and clinics, in **French, Arabic and English**.

- **Patients** find a doctor, pick a day and a free time, book, see and cancel their visits, and chat with the clinic.
- **Doctors** get their own space: daily schedule, confirm or cancel bookings, read and answer patient messages, and set hours, work days and appointment length.
- **AI auto-reply:** when it's on, Claude answers patients in their own language, finds free times and books for them (the doctor still confirms). It never gives a diagnosis and sends urgent symptoms to emergency services.

One codebase runs on **Android, iPhone and the web**.

| Part | Folder | Built with |
|---|---|---|
| Mobile and web app | `app/` | Expo (React Native) + TypeScript |
| Database, logins, security rules | `supabase/migrations/` | Supabase (Postgres) |
| AI assistant | `supabase/functions/ai-reply/` | Supabase Edge Function + Claude API |
| First clickable prototype | `prototype.html` | One HTML file |

---

## Setup, step by step (about 30 minutes)

You need a computer for steps 1–5. Then you can test on your phone.

### 1. Install the tools

- **Node.js** (LTS version): https://nodejs.org
- **Git**: https://git-scm.com
- **VS Code** (code editor): https://code.visualstudio.com
- On your phone: **Expo Go** from the App Store or Google Play

### 2. Download the code

```bash
git clone https://github.com/YOUR-USERNAME/mawid.git
cd mawid/app
npm install
```

### 3. Create the database (free)

1. Sign up at https://supabase.com and create a **New project**. Save the database password somewhere safe.
2. In the project, open **SQL Editor → New query**, paste everything from `supabase/migrations/20261210000000_init.sql`, and press **Run**.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon / publishable key**.
4. In the `app` folder, copy `.env.example` to a new file named `.env` and paste the two values in.
5. For quick testing you can turn off email confirmation: **Authentication → Sign In / Providers → Email → Confirm email: off**. Turn it back on before real users join.

### 4. Turn on the AI assistant

1. Create an API key at https://console.anthropic.com (this is billed separately from a Claude.ai subscription).
2. Install the Supabase command line tool: https://supabase.com/docs/guides/cli
3. From the `mawid` folder:

```bash
supabase login
supabase link --project-ref YOUR-PROJECT-REF      # the id in your project URL
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...  # your key, never put it in the app
supabase functions deploy ai-reply
```

### 5. Run the app

```bash
cd app
npx expo start
```

Scan the QR code with **Expo Go** (Android) or the Camera app (iPhone). Press `w` to open it in a web browser.

### 6. Try the whole flow

1. Create a **doctor** account and fill in your clinic details.
2. In Supabase, open **Table Editor → doctors** and set `verified` to **true** for that doctor. New doctors stay hidden until you approve them, so nobody can pretend to be a doctor.
3. Create a **patient** account (with another email), book a time, and send a message such as "Bonjour, avez-vous un créneau demain ?" or "هل لديكم موعد غدا؟".
4. Sign back in as the doctor: the booking is in **Schedule**, and the conversation is in **Messages**.

---

## How the security works

Every table uses Row Level Security, so the database itself checks each request:

- Patients see only their own appointments and conversations, and can only cancel, not confirm.
- Doctors see only their own patients' bookings and messages, and can only change an appointment's status.
- Two live bookings can never share the same doctor, day and time.
- Only the AI function (on the server) can write "AI" messages. The Claude key never leaves the server.
- Doctors can't approve themselves; you do it in the dashboard.

## Before real patients use it

This handles medical appointment data, so before launch:

- Check the health-data and privacy laws in your country (for example consent and where data is stored), and add a privacy policy.
- Turn email confirmation back on, and consider phone (SMS) login.
- Set a spending limit on your Anthropic account, and watch usage.
- Build store apps with EAS (`npx eas-cli build`). Publishing needs an Apple Developer account (99 USD a year) and a Google Play account (25 USD once).

## Ideas for next versions

SMS or WhatsApp reminders, push notifications, several doctors per clinic with a secretary role, payments, patient reviews, an admin panel to verify doctors.
