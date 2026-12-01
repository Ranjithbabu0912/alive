# Alive: project rules (follow always)

Stack: Next.js (App Router, TypeScript), Supabase (auth, Postgres, private storage), Vercel.
AR: MindAR 1.2.5 + A-Frame 1.5.0 (pinned; never upgrade without asking).

Product rules:

- Login required. No creator/viewer roles; all are users.
- Capacity = free base (public.plans id 'free', max_experiences) + profiles.purchased_slots. Purchases are one-time and ADD slots; they stack and never expire. purchased_slots changes ONLY on the server from verified payments. Packs are fixed (public.packs). No subscriptions, no custom quantities, no hardcoded numbers.
- Always-visible camera button (bottom corner) on logged-in screens; scans only the user's own images.
- Share links: owner-only Open/Closed toggle; new links start Closed.
- Closed link shows: "This link is closed. Ask the creator to open it."

Security rules:

- All storage buckets private; serve files only via short-lived signed URLs after permission checks.
- Check ownership on every read/write; use row-level security.
- Never put SUPABASE_SERVICE_ROLE_KEY in client code or commit it.
- Share IDs must be long and random.
- Validate file type and size on client AND server.

Working rules:

- Build one phase at a time; ask before starting the next.
- Explain what you changed after each step.
- No extra libraries without asking.
