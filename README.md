# CampusMate

A calm, premium workspace for academic projects, assignment support, and curated study resources.

## Development

You need Node.js and npm.

```sh
npm install
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
- Supabase

## Supabase setup

Run these in the Supabase SQL editor, in order, on a new project:

1. The base production setup SQL (creates tables, RLS policies, storage buckets, and seeds the starter service/resource catalog). This does not create demo users or demo requests.
2. `CampusMate_REQUEST_WORKFLOW_FINAL.sql` (adds the request → payment → delivery workflow: quote confirmation, negotiation, cancellation, Razorpay payment tracking, and completed-work delivery). See `WORKFLOW_DEPLOYMENT.md` for details.
3. `CampusMate_V2_FEATURES.sql` (adds per-page pricing, admin-configurable advance percentages, student blocking, and restricts price negotiation to Academic Projects). See `FEATURES_V2.md` for details.
4. `CampusMate_V3_FEATURES.sql` (fixed priority surcharges instead of multipliers; Academic Support skips the quote-confirmation step server-side).
5. `CampusMate_V4_FEATURES.sql` (resource purchase tracking + payment-gated private resource files).
6. `CampusMate_V5_FEATURES.sql` (adds notifications/services/categories/resources/etc. to the Realtime publication).

See `HANDOFF.md` for the current, authoritative status of this project — what's done, what's still open, and what needs verification against a live Supabase project.

To create an administrator:

1. Create a normal user in Supabase Authentication (or have them sign up through the app).
2. Run the admin-account SQL snippet (sets that user's `profiles.role` to `admin`) after replacing the email placeholder.
3. Confirm the user's `profiles.role` is `admin`.

## Product navigation

The public navigation uses **Services**. The `/services` route and database tables retain their technical names for stability.

## Request workflow

Students can submit requests, review status, negotiate a price while the request is in review, send messages, and cancel eligible requests with a required reason.

Admins can filter requests by status, open a full request detail page, update pricing, change workflow status, add operational notes, communicate with students, and cancel requests with a documented reason.

## Environment

Copy `.env.example` to `.env` and add the Supabase project values. Keep `.env` out of version control.
