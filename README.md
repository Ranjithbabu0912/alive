# Alive

Turn any printed photo or artwork into an instant WebAR video experience in the browser.

![demo](docs/demo.gif)

Live site: [https://alive-ar.vercel.app](https://alive-ar.vercel.app)

---

## Features

- **Email/password authentication:** Sign up with email confirmation, log in, log out, and cookie-backed session management (`/login`, `/signup`, `/auth/callback`).
- **In-browser upload & AR target compilation:** Upload a target image (JPG/PNG, up to 5 MB, short side >= 800 px) and video (MP4, up to 30 MB, <= 60s) on `/upload`, compile `.mind` tracking data directly in the browser with MindAR, and store assets in private storage.
- **Personal AR scanner:** Launch the floating camera button (`/scan/index.html`) from logged-in pages to scan only your own `ready` target images and play their linked videos. Includes silent background prebuilding on `/home` when the browser is idle and Data Saver is off.
- **Shareable links & QR codes:** Every experience gets a random `/s/[shareId]` URL rewritten to `/share/index.html` and a downloadable PNG QR code on `/experience/[id]`. Links default to **Closed** (`"This link is closed. Ask the creator to open it."`) and can be toggled Open/Closed by the owner.
- **Abuse reporting:** Viewers on a share page can submit a report (`POST /api/share/[shareId]/report`) deduplicated by a salted SHA-256 hash of the client IP.
- **One-time capacity packs & Razorpay checkout:** Accounts start with 1 free experience (`public.plans` `'free'`) and can buy one-time stackable Starter/Pro slot packs via Razorpay Checkout on `/pricing` (publicly viewable; login required to buy), with purchase history visible on `/account`.
- **Account deletion:** Permanently delete your account on `/account` (`POST /api/account/delete`) after typing your email to confirm; removes all user storage files and cascades user data while keeping anonymized purchase records (`user_id` set to `null`).

---

## How It Works

Alive uses **MindAR** image tracking in WebGL/WebRTC so printed photos or illustrations can be recognized directly in mobile or desktop browsers without installing a native app.

Two kinds of `.mind` tracking files are stored in the private `tracking` bucket:

1. **Per-experience tracking file (`{user_id}/{experience_id}/target.mind`):** Compiled in the browser during `/upload` using `mind-ar@1.2.5`. Used when a viewer opens a single shared experience at `/s/[shareId]`.
2. **Per-user combined tracking file (`{user_id}/combined.mind`):** Tracks all of a user's `ready` experiences at once (indexed in creation order and recorded in `public.user_tracking`). Whenever the library changes, `/api/scan/data` returns `state: "rebuild"` with signed target image URLs; either `/home` (in the background when idle) or `/scan/index.html` (on demand) compiles the combined file and uploads it via `/api/scan/tracking/start` and `/api/scan/tracking/finish`.

### Upload & Scan Flows

- **Upload flow:** `/upload` validates image/video metadata locally -> calls `POST /api/experiences` (enforcing capacity limits) to create a pending row and obtain signed upload URLs -> compiles `target.mind` in-browser -> uploads `image`, `video`, and `target.mind` directly to Supabase Storage -> calls `POST /api/experiences/[id]/finalize` to verify uploaded file sizes/MIME types and mark the experience `ready`.
- **Scan flow:** `/scan/index.html` requests `GET /api/scan/data`. If `combined.mind` matches the current `ready` experience IDs, the server returns `state: "ready"` with signed URLs for `combined.mind` and all MP4s; otherwise it returns `state: "rebuild"` (or `state: "empty"`), builds `combined.mind` in-browser, and starts an A-Frame + MindAR scene matching each `targetIndex` to its video.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser Client"]
    Pub["Public Pages (/, /pricing, /login, /signup, /terms, /refunds, /privacy, /contact)"]
    Dash["Dashboard (/home, /upload, /experience/[id], /account)"]
    Scan["Personal Scanner (/scan/index.html)"]
    Share["Share Viewer (/s/[shareId] -> /share/index.html)"]
    Compile["MindAR 1.2.5 In-Browser Compiler"]
  end

  subgraph Next["Next.js on Vercel (proxy.ts + App Router)"]
    Pages["SSR & Public Pages"]
    ExpApi["/api/experiences, /[id], /[id]/finalize"]
    ScanApi["/api/scan/data, /tracking/start, /tracking/finish"]
    ShareApi["/api/share/[shareId], /[shareId]/report"]
    BillApi["/api/me/plan, /api/billing/quote, /checkout, /verify, /webhook"]
    AcctApi["/api/account/delete"]
  end

  subgraph Supa["Supabase"]
    Auth["Supabase Auth"]
    DB["Postgres (RLS, Triggers, apply_purchase, reverse_purchase)"]
    Storage["Private Storage (images, videos, tracking)"]
  end

  subgraph Rzp["Razorpay"]
    Orders["Orders API & Checkout.js"]
    Hooks["Webhooks (payment.*, refund.*)"]
  end

  Pub --> Pages
  Dash --> Pages
  Dash --> Compile
  Compile --> Storage
  Dash --> ExpApi
  Dash --> BillApi
  Dash --> AcctApi
  Scan --> ScanApi
  Scan --> Compile
  Share --> ShareApi

  ExpApi --> Auth
  ExpApi --> DB
  ExpApi --> Storage
  ScanApi --> DB
  ScanApi --> Storage
  ShareApi --> DB
  ShareApi --> Storage
  AcctApi --> Auth
  AcctApi --> Storage
  AcctApi --> DB

  BillApi --> Auth
  BillApi --> DB
  BillApi --> Orders
  Hooks --> BillApi
```

---

## Tech Stack

- **Framework:** Next.js `16.4.6` (App Router, `cacheComponents`, Turbopack), React `19.3.0`, TypeScript `^5`
- **Styling:** Tailwind CSS `4.3.3`
- **AR & Image Tracking (pinned):**
  - `aframe@1.5.0` (`aframe-master.min.js`)
  - `mind-ar@1.2.5` (`mindar-image-aframe.prod.js` for AR playback, `mindar-image.prod.js` ES module for in-browser target compilation)
- **Backend & Storage:** Supabase (`@supabase/supabase-js` `^2.119.2`, `@supabase/ssr` `^0.12.7`) — Auth, Postgres with Row-Level Security, and Private Storage
- **Payments:** Razorpay Node SDK (`razorpay` `^2.9.8`) + Razorpay Checkout (`checkout.js`)
- **Utilities:** `qrcode` `^1.5.4`
- **Hosting:** Vercel

---

## Security Design

- **Server-enforced capacity limits:** Experience creation is checked by a Postgres trigger (`UPLOAD_LIMIT_REACHED`) using `public.plans` (`'free'`) + `profiles.purchased_slots`, capped at `MAX_TOTAL_EXPERIENCES = 500`.
- **Row-Level Security & ownership checks:** User-scoped routes authenticate via `supabase.auth.getUser()`, validate UUIDs strictly (`isValidUuid`) before querying, verify row ownership, restrict `PATCH` fields to `title` and `is_open`, and verify uploaded file sizes and MIME types on `/finalize` before marking an experience `ready`.
- **Private storage & short-lived signed URLs:** `images`, `videos`, and `tracking` buckets are private; files are accessed only via short-lived signed URLs generated server-side (`600s` on owner views, `3600s` on scan and share playback).
- **Owner-only Open/Closed share links & unguessable IDs:** Share links use random `share_id` strings, default to Closed (`is_open = false`), and can only be toggled by the authenticated owner.
- **Razorpay signature verification & idempotency:**
  - `/api/billing/checkout` computes pack pricing server-side from `public.packs` (`computePackQuote`) and ignores any client-submitted amounts.
  - `/api/billing/verify` verifies purchase ownership (`user_id` + `provider_order_id`) and validates the HMAC-SHA256 `orderId|paymentId` signature (`timingSafeEqual`) before calling `apply_purchase`.
  - `/api/billing/webhook` verifies `x-razorpay-signature` against the raw request body using `RAZORPAY_WEBHOOK_SECRET`, deduplicates events via `public.webhook_events` (ignoring SQLSTATE `23505` duplicates), verifies payment amount/currency against `public.purchases`, and relies on idempotent `apply_purchase` / `reverse_purchase` SQL functions so slots are never double-added or pushed below `0`.
  - **Full vs. partial refund handling:** Refund webhooks (`refund.processed`, `refund.created`) check cumulative `payment.entity.amount_refunded` and `payment.entity.refund_status` against `purchases.amount_paise`. Only full refunds call `reverse_purchase`; partial or incomplete refund payloads leave slots and purchase status unchanged and log a server-side warning for manual review.
- **Server-only secrets & headers:** `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `REPORT_SALT` are only read on the server. `next.config.ts` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, and `Permissions-Policy: camera=(self), microphone=(), geolocation=()`.

---

## Testing

- **Scripted backend checks:** Verified via temporary Node scripts run against the local server (under `/tmp-selftest`, kept untracked and deleted immediately after each run):
  - Capacity limits, ownership isolation, strict UUID validation (`400` vs `404`), protected `PATCH` field allowlisting, and private storage cleanup/access.
  - Public share API Open/Closed/Not-Found states and salted abuse reporting.
  - Billing security: unauthenticated `401` rejections, invalid/missing webhook signatures (`400`), valid `payment.captured` slot grant, duplicate event-ID and different event-ID replay protection, amount mismatch rejection, verify/webhook race idempotency, cross-user verify rejection (`404`), bad verify signature (`400`), cumulative partial refunds vs. full refunds, and slot floor `>= 0`.
- **Manual device checks:** Tested manually on real iOS and Android browsers for camera permission prompts, MindAR target tracking, video audio unlock interaction, share link open/closed handling, and in-app browser fallback messaging.

---

## Known Limitations

- **No Content-Security-Policy (CSP) yet:** Security headers are configured in `next.config.ts`, without a CSP header so far.
- **Signed URL window after closing a share link:** Signed tracking/video URLs remain valid until their 1-hour expiry even after the owner sets a link to Closed. Mitigated on `public/share/index.html` by re-checking `GET /api/share/[shareId]` every 45 seconds (`POLL_INTERVAL_MS = 45000`) while active and stopping playback if closed or deleted.
- **No video transcoding:** Uploaded videos are stored and played as-is; users must upload browser-compatible MP4 files within 30 MB and 60 seconds.
- **Single active target playback:** Each AR session tracks and plays one target image at a time.
- **Target image sensitivity:** Tracking stability depends on image texture, contrast, lighting, and physical camera angle.
- **In-app browsers:** WebViews (such as WhatsApp, Instagram, Facebook, TikTok, or LinkedIn in-app browsers) frequently block camera access; the share page detects common in-app user agents and prompts visitors to open the link in Safari or Chrome.

---

## Run Locally

### Prerequisites

- Node.js (LTS / Node 20+) and npm
- A Supabase project (Auth, Postgres, Storage)
- A Razorpay account using **Test Mode** API keys

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):

```bash
cp .env.example .env.local
```

### 3. Set up Supabase (SQL & Storage)

SQL schema files are not committed in this repository; create the database objects in Supabase SQL Editor and Storage Dashboard in this order:

1. **Core tables & RLS:** `public.plans`, `public.packs`, `public.profiles` (with `purchased_slots` and signup trigger), `public.experiences` (with `status`, `share_id`, `is_open`), `public.user_tracking`, and `public.reports`, with Row-Level Security policies enabled.
2. **Capacity trigger:** Database trigger on `public.experiences` enforcing `free` base slots + `profiles.purchased_slots` (raising `UPLOAD_LIMIT_REACHED` when full).
3. **Private storage buckets:** Create three **private** buckets named `images`, `videos`, and `tracking`.
4. **Billing tables & RPCs:** `public.purchases` (with `user_id` foreign key set to `ON DELETE SET NULL` so purchase history survives account deletion), `public.webhook_events` (primary key on `event_id`), and `SECURITY DEFINER` RPCs `public.apply_purchase(p_order_id, p_payment_id)` and `public.reverse_purchase(p_order_id)`.
5. **Seed data:** Insert the `'free'` plan (`max_experiences = 1`) in `public.plans` and fixed packs (`'starter'`, `'pro'`) in `public.packs`.

### 4. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Testing payments & webhooks locally

- Use Razorpay **Test Mode** keys (`rzp_test_...`) in `.env.local`.
- Razorpay cannot reach `http://localhost:3000` directly for webhooks—use a local tunnel (such as ngrok or Cloudflare Tunnel) or a Vercel preview deployment and configure the Razorpay Dashboard webhook URL to point to `/api/billing/webhook` with `payment.captured`, `order.paid`, `payment.failed`, `refund.created`, and `refund.processed` enabled and matching `RAZORPAY_WEBHOOK_SECRET`.

---

## Project Status

Completed

_(Legal pages `/terms`, `/refunds`, `/privacy`, and `/contact` currently display a `"DRAFT: pending legal review"` notice.)_

---

## License

Proprietary — all rights reserved. See [LICENSE](./LICENSE) for details.
