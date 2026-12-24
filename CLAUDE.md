# HaizoTech website

React (Vite + Tailwind 4) public site and admin portal in `frontend/`, Django + DRF API in `backend/`,
SQLite by default (PostgreSQL optional), run directly on localhost without containers (see README.md).

## Rule: every UI change must stay responsive

Any change to `frontend/` UI (public site or admin) must work on phone (375px), tablet (768px),
laptop (1024px) and desktop (1440px), in both dark and light themes. After each UI change:

1. Run the checker with both dev servers up (backend on :8000, `npm run dev` on :5173):
   ```
   cd frontend
   ADMIN_USER=admin@haizotech.local ADMIN_PASS=... npm run check:responsive
   ```
   Narrow it while iterating: `PAGES=/products WIDTHS=375,768 THEMES=dark npm run check:responsive`.
   New pages must be added to the `PUBLIC` / `ADMIN` lists in `frontend/scripts/responsive-check.mjs`.
2. It must print "All pages fit every viewport". Then look at the phone screenshots in
   `frontend/.responsive/` for cramped or awkward layouts the checker can't detect.

Conventions that keep layouts adaptive:
- Mobile-first Tailwind: base classes are for phones, add `sm:` / `md:` / `lg:` for larger screens.
- Grid/flex children that hold text get `min-w-0`; long single-line text gets `truncate`.
- Rows of chips/tabs/segmented controls: `flex-wrap`, or `scroll-x` (horizontal scroller utility).
- Wide data (tables, kanban boards) scrolls inside its own `overflow-x-auto` container; admin lists built
  with `ResourcePage` render as cards on phones automatically.
- Hover-only controls must also be reachable on touch (`[@media(hover:hover)]:opacity-0` pattern).
- Big headings scale down on phones (e.g. `text-[2.6rem] sm:text-6xl`); avoid `whitespace-nowrap` on
  large text below `sm:`.
- Intentional overflow (marquees) is marked with `data-overflow-ok`.

## Theming
Light/dark is done by remapping colour variables under `html.light` in `src/index.css`. Write UI with
the normal dark-first classes (`text-white`, `text-slate-*`, `bg-ink`, `bg-panel`, `border-line`);
use `text-on-accent` for white text on coloured buttons/badges and `force-dark` for panels that stay dark.
