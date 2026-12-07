# YeEP — Second-hand Marketplace for SUT Students

YeEP is a web & mobile app for buying and selling second-hand items within **Suranaree University of Technology (SUT / มทส.)**. Students can list things they no longer need — clothes, textbooks and exam notes, electronics, dorm essentials — and arrange a safe, in-person meetup at a spot on campus.

> **Status:** Working beta — connected to a real Supabase backend (auth, database, storage, realtime) and deployed as a web app with Expo Hosting.
>
> **Live demo:** https://yeep-sut.expo.app

## Features

- **Accounts** — sign up / sign in with email and password (Supabase Auth); session is remembered on the device
- **Browse & search** — categories, curated collections (e.g. "Under ฿300", "Moving dorms", "Exam notes"), and filters by price and category
- **Sell** — a 4-step listing flow with photo upload to Supabase Storage, price, condition, category and preferred meetup spots
- **Wishlist** — save items you're interested in
- **Realtime chat** — message sellers from a listing; new messages appear instantly (Supabase Realtime)
- **Campus meetups** — request a meetup at a campus spot (or a custom place) and time; the seller accepts, the item becomes *reserved*, and both sides confirm the hand-over to mark it *sold*. Each step runs as a database transaction so an item can never be reserved twice
- **Trust & safety** — user profiles with ratings and reviews, reporting, and a safety-tips screen
- **Notifications, profile photo & editing, and settings**
- **Motion & feedback** — animated buttons, cards, screen transitions and loading skeletons (respects the device's *Reduce Motion* setting)

## Tech Stack

| Area | Technology |
| --- | --- |
| Framework | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19 |
| Language | JavaScript |
| Navigation | React Navigation 7 (bottom tabs + native stack) |
| State | React Context (`src/context/AppContext.js`) |
| UI | Custom design tokens (`src/theme.js`), `@expo/vector-icons` |
| Device APIs | `expo-image-picker`, `expo-font`, `expo-sqlite` (session storage) |
| Backend | [Supabase](https://supabase.com) — Postgres with Row Level Security, RPC functions, Auth, Storage, Realtime |
| Web & hosting | React Native Web, Expo Hosting |

## My Role

This is a two-person project:

- **Design** — my teammate created the brand identity (logo, color palette, typography) and the UI designs for the key screens.
- **Development** — I built the entire app myself, turning those designs into a working mobile app.

What I did:

- Chose the tech stack (React Native + Expo, with Supabase as the backend)
- Developed all the screens — browse & search, listing detail, sell flow, wishlist, chat, campus meetups, profile, reviews, reporting and settings
- Designed the database schema, Row Level Security policies and meetup functions in Supabase, and connected the app to them
- Set up navigation with React Navigation (bottom tabs + native stack)
- Managed app state and actions with React Context (`AppContext`)
- Translated the design system into code: design tokens in `theme.js` (navy `#071943`, cream `#FFF8ED`, accent blue, pink) and reusable UI components
- Designed the screens and flows that weren't in the original mockups so the whole app stays consistent

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) (LTS)
- The **Expo Go** app on your phone ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iOS](https://apps.apple.com/app/expo-go/id982107779)), or an Android emulator / iOS simulator

### Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run `supabase/schema.sql`, then `supabase/patch-01.sql`.
3. In **Authentication → Sign In / Providers**, turn off **Confirm email** for development (or set up custom SMTP).
4. Put your **Project URL** and **publishable key** in `src/lib/supabase.js` (or in a `.env` file as `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

> Only the *publishable* key belongs in the app — access is enforced by Row Level Security. Never put the `service_role` / secret key in client code.

### Run locally

```bash
git clone https://github.com/MojiEmika/yeep-marketplace.git
cd yeep-marketplace
npm install
npx expo start
```

Press `w` to open the web version, or scan the QR code with Expo Go (Android) or the Camera app (iOS).

### Deploy the web app

```bash
npx expo export --platform web
npx eas-cli@latest deploy --prod
```

## Project Structure

```
.
├── App.js                  # App entry: providers + navigator
├── app.json                # Expo config
├── assets/                 # App icons, splash, brand logos
└── src/
    ├── components/         # Reusable UI, dialogs, motion helpers
    ├── context/            # AppContext — data loading, realtime, actions
    ├── data/               # Constants (categories, conditions, time slots…)
    ├── lib/                # Supabase client
    ├── navigation/         # Bottom tabs + stack navigator
    ├── screens/            # All app screens
    ├── utils/              # Formatting, layout and upload helpers
    └── theme.js            # Design tokens (colors, spacing, typography)
supabase/
    ├── schema.sql          # Tables, RLS policies, meetup functions, storage
    └── patch-01.sql        # Grants, profile photos, custom meetup spots
```

> Screenshots below are from the earlier prototype.

## Screenshots

| Home | Search & filters | Sell (step 2 of 4) |
| --- | --- | --- |
| <img src="docs/screenshots/home.jpg" width="240" alt="Home screen"> | <img src="docs/screenshots/search.jpg" width="240" alt="Search with category filters"> | <img src="docs/screenshots/sell.jpg" width="240" alt="Sell form"> |

| Chat & meetup | Profile |
| --- | --- |
| <img src="docs/screenshots/chat.jpg" width="240" alt="Chat with meetup request"> | <img src="docs/screenshots/profile.jpg" width="240" alt="Profile with wishlist tab"> |
