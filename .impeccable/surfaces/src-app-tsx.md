---
version: 2
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/index.css","index.html","src/lib/scenes.ts","src/components/AppShell.tsx","src/components/OrienteeringSymbols.tsx","src/components/TimelineView.tsx","src/components/FlightTicketCard.tsx","src/components/WishlistView.tsx","src/components/VaultView.tsx","src/components/ChecklistView.tsx","src/components/TimelineItemModal.tsx","src/components/SyncModal.tsx","src/components/TravelerModal.tsx"]
---

# Surface Brief: 北国纪行 Forestis Frameless Editorial Snow Workspace

## Scope & Visitor Mode
- **Primary target:** `src/App.tsx` (with `src/index.css`, `index.html`, `src/lib/scenes.ts`, and all workspace views and modals under `src/components/`)
- **Visitor mode:** `experience` + `operate` hybrid (pure Forestis Dolomites / Cereal Magazine frameless full-viewport snow aperture opening into a serene single-axis alabaster editorial workspace)

## Product & Task Context
- **Users:** Xiuzhi & Xin (two-person private New Year trip workspace for 2026.12.30–2027.01.04 Guangzhou → Hong Kong → Sapporo).
- **Jobs:** Co-edit the 6-day itinerary on desktop (drag-and-drop sequence, add/edit custom nodes, promote from 16 curated candidates via bottom 3-column photo gallery or slide-over drawer, mutual likes/memos, inline Cathay Pacific booking refs/seats/gates, manage reservations and split checklists) and scan flights, transfer hazards, holiday closures, confirmation codes, and Google Maps links one-handed outdoors on mobile in winter snow.
- **Constraints:** Preserve `/api/trip` sync contract, `localStorage` fallback, `#sync=` invite hash, real pre-filled flight/wishlist/voucher/checklist data, and all shipping imagery provenance.

## Direction contract

**THESIS:** Reject card boxes, dark header bars, white spreadsheet day strips, and cramped sidebars in favor of a pure `100svh` Forestis snow-peak aperture that dissolves into a frameless single-axis `#F6F6F3` alabaster editorial folio ruled strictly by 1px horizontal hairlines, monumental serif numerals, and full-bleed photography.

**OWN-WORLD:** Two-tone alpine stillness: an unobstructed `100svh` Hokkaido winter twilight aperture (`#101418` basalt backing, pure snow-white `#F6F7F5` typography floating in open sky over a subtle top/bottom atmospheric veil, zero header bar, zero white bottom strip) transitioning seamlessly into a calm alabaster-limestone editorial canvas (`#F6F6F3` ground, `#FCFCFA` sheet surface, `#DDDFD9` 1px structural hairlines, zero enclosing card borders, zero drop shadows, zero pill badges, bottom-rule `.folio-input` fields). Deep charcoal `#171A1D` anchors ink and solid primary actions; muted slate `#4C5459`/`#616A70` holds secondary prose; glacier steel `#2B5972` encodes Partner A (`Xiuzhi`) and aviation links; subalpine pine `#2B5C4D` encodes Partner B (`Xin`) and confirmed/synced states; signal vermilion `#B4342B` (and soft coral `#F49B92` over dark snow) is reserved strictly for winter flight hazards (`44%` on-time, `55m` tight HKG transfer), Nenmatsu-Nenshi holiday closures, and mutual hearts. Self-hosted `Bodoni Moda` drives monumental dates (`12.30`) and flight times (`05:45`), paired with self-hosted `Noto Serif SC Editorial` + Google Fonts `Noto Serif SC` for refined CJK editorial titles and `Hanken Grotesk` for crisp metadata. Zero eyebrows, zero nested cards, zero one-sided border bars.

**STORY:** Opening the app places Xiuzhi and Xin immediately inside a quiet full-screen Hokkaido snow landscape for the active day with `12.30` and the inline-editable day title centered over the snowfield, exposing `CX580` 44% winter on-time risk, `HKG` 55-minute return transfer risk, and Dec 31–Jan 2 holiday advisories cleanly without visual boxes, then opening below into a serene `max-w-[980px]` single-axis timeline, frameless Swiss-Alpine flight manifests, a bottom 3-column Cereal-style curated photo gallery, and an on-demand slide-over candidate drawer—with the exact same frameless hairline craft across Wishlist (`画册`), Vault (`凭证`), Checklist (`清单`), and all modals.

**FIRST VIEWPORT:** Desktop (`1440×900`): unobstructed `100svh` full-screen Hokkaido snow aperture (`#alpine-aperture`) reaching `y = 0`; floating pure-text header (`68px`, zero background strip) carrying the mountain monogram + `北国纪行` on the left, pure-text `行程 / 画册 / 凭证 / 清单` tabs in the center, and borderless `Xiuzhi / Xin`, `昵称`, and live sync readout on the right; lower-center monumental `116px` `Bodoni Moda` date (`12.30`), inline-editable `Noto Serif SC` day title, single clean route/countdown metadata line, a gossamer translucent 6-day thread over the dark snow bottom (active top hairline, vermilion hazard tags on `12.30` and `01.03`), and a quiet `翻阅今日 N 项安排 ↓` scroll cue. Scrolling reveals a whisper-minimal sticky day chapter bar (`top-[68px]`) and the frameless `max-w-[980px]` editorial folio. Mobile (`390×844`): full-viewport `calc(100svh - 56px)` unobstructed Mount Yotei aperture with balanced two-line metadata, horizontally scrollable gossamer day thread, and fixed `56px` hairline bottom navigation bar.

**FORM:** `seed: none (pinned)` — user pinned "雪山极境 · 建筑级冷冽与沉浸感", confirmed dark-light contrast + full code rebuild, rejected boxed cards/bars/sidebars ("好丑，这样排版"), and explicitly selected the **Forestis 极净画报流** layout skeleton (pure `100svh` snow aperture + borderless floating nav + gossamer bottom 6-day thread + frameless single-axis editorial folio + bottom 3-column gallery & slide-over drawer).

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
