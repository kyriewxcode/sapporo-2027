# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two travel partners (**Xiuzhi** and **Xin**) planning and executing their private New Year trip together:
- **Pre-trip (desktop & laptop):** co-editing the 6-day itinerary, triaging candidate spots/restaurants, adding notes and booking details, and dividing packing/admin tasks.
- **In-trip (mobile phone, often outdoors in winter cold / in transit):** checking flight boarding details, tight transfer warnings, daily sequence, holiday opening cautions, reservation confirmation codes, and opening Google Maps links one-handed.

## Product Purpose

Provide a single private workspace for the **2026.12.30 – 2027.01.04 Guangzhou → Hong Kong → Sapporo (Hokkaido)** New Year trip where both travelers always see the same up-to-date schedule, shared shortlist, tickets/reservations, and packing status—eliminating scattered chat screenshots, duplicated notes, and forgotten holiday closures.

## Positioning

A private two-person live itinerary and trip dossier specifically structured around the realities of a Hokkaido winter New Year trip (multi-leg Cathay Pacific transfers with on-time/tight-connection risks, Japanese Nenmatsu-Nenshi Dec 31–Jan 2 business closures, mutual voting from a curated candidate pool into specific days, and split shared-vs-individual packing checklists), synchronized in real time via `/api/trip` (local file store on LAN or Upstash Redis in the cloud).

## Operating Context

- **Trip dates & route:** 2026.12.30 (Wed) – 2027.01.04 (Mon), 6 days / 4 nights in Hokkaido.
  - Outbound 12/30: Cathay Pacific `CX923` CAN T3 `05:45` → HKG T1 `07:05` (2h05m layover) → `CX580` HKG T1 `09:10` → CTS `14:50` (winter on-time rate 44% caution).
  - Return 01/03–01/04: Cathay Pacific `CX587` CTS `19:05` → HKG T1 `23:55` (55-minute tight transfer warning) → `CX950` HKG T1 `00:50` → CAN T3 `02:00`.
- **Two-person workflow:** Each person switches their active traveler perspective (`a` / `b`), edits nicknames, votes ("mutual interest") and leaves memos on candidates, drags/reorders or adds itinerary items, updates flight seats/booking refs and reservation codes, and checks off shared vs. personal checklist items.
- **Environment:** Runs locally via Vite dev server (`npm run dev`, port 5173) or Node production server (`npm start`, port 3000) with `.data/trip-state.json` persistence for LAN multi-device sync, and supports Vercel Serverless (`/api/trip`) + Upstash Redis or in-app Upstash invite links (`#sync=...`) for remote sync.

## Capabilities and Constraints

- **Core functional areas:** Daily timeline (`2026-12-30` to `2027-01-04`, drag-and-drop & step reordering, custom item editing, flight metadata editing, day theme/shared notes, quick-add from candidate pool), Wishlist/Candidate pool (filtering by area/category/mutual/unscheduled, voting, memos, promote-to-day, add/delete), Reservations & Tickets vault (flight boarding passes + hotel/dining/transport/ticket vouchers with one-click copy of confirmation codes and status cycling), Shared & personal checklists (independent per-person checkboxes + shared tasks), Traveler profile modal, and Sync configuration modal.
- **Technical constraints:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `@dnd-kit`, `lucide-react`. Must preserve the `/api/trip` JSON contract (`GET`/`PUT` with `TripState` versioned payload), `localStorage` cache fallback, and `#sync=` invite hash compatibility.
- **Refactor latitude:** The user explicitly granted full freedom ("你自己发挥") over information architecture, module organization, interaction flows, and visual replacement, while keeping all real trip data, workflows, and sync reliability intact.

## Evidence on Hand

- Real pre-populated trip dataset in `src/data/initialTrip.ts` (4 Cathay Pacific flight segments with exact times, terminals, baggage, passenger passport names, on-time/transfer alerts; 16 Hokkaido New Year candidate places with holiday opening notes and Google Maps search URLs; pre-seeded hotel/JR/checklist entries).
- Local winter Hokkaido photography assets in `public/images/` (`hero-hokkaido.jpg`, `scene-food.jpg`, `scene-odori.jpg`, `scene-onsen.jpg`, `scene-otaru.jpg`, `scene-ramen.jpg`, `scene-sapporo-night.jpg`, `scene-shrine.jpg`, `scene-train.jpg`).
- No external live flight-status API, live weather API, or live map-tiles SDK is wired; do not fabricate real-time weather/gate/delay feeds as live data.

## Product Principles

1. **Dual-scene utility first:** Effortless high-density planning on desktop before departure, and instant zero-friction lookup on mobile during freezing winter transit.
2. **Surface real trip risks, not decorative noise:** Flight transfer tightness (`55 min` in HKG), low winter on-time rates (`44%`), and Dec 31–Jan 2 Japanese holiday closures must remain unmistakable at a glance.
3. **Make two-person collaboration tangible:** Whose perspective is active, which places both partners agreed on, who wrote a memo, and what each person still needs to pack should require zero mental decoding.
4. **Sync confidence without anxiety:** Local/LAN/cloud sync state and offline cache safety should be legible and trustworthy without taking over the workspace.
5. **Respect real trip truth:** Preserve real flight numbers, times, confirmation slots, and curated Hokkaido facts; never invent fake reservations, live telemetry, or placeholder destinations.

## Accessibility & Inclusion

- Primary language: Simplified Chinese (`zh-CN`), with Japanese place names and English IATA/airline codes.
- Must remain operable by keyboard (including sortable timeline reordering), maintain clear contrast outdoors on mobile screens, respect `prefers-reduced-motion`, and provide comfortable touch targets for winter-gloved / one-handed mobile lookup.
