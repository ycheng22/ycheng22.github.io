# Dark Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give ycheng22.github.io a real dark theme. It follows the OS setting by default, has a toggle in the navbar, and stops browser auto-darkening from mangling the page. Light mode must look exactly as it does today.

**Architecture:** Tailwind `darkMode: 'class'` with the `dark` class on `<html>`, set before first paint by an inline script. The `gray` and `slate` scales, plus a new `surface` token, become CSS variables that switch values under `.dark`. That themes about half the color utilities without editing templates. Accent tints get explicit `dark:` variants from a fixed mapping table. A small `ThemeService` (restored from commit `230079c`) owns the toggle and saves the user's choice.

**Tech Stack:** Angular 21 (standalone, signals), Tailwind CSS 3.4, SCSS component styles, Prism (`prism-tomorrow`), GitHub Pages.

**Spec:** This document. The evidence is in "Investigation" below. History: dark mode was built in `230079c` / `a1b1b52` as part of the November redesign, and `2824b5d` reverted it together with the redesign's look. The look was what got rejected, not dark mode. That is why light mode must not change.

---

## Investigation (proof of the problem)

Screenshots are in `.playwright-mcp/dark-proof/` (git-ignored, local only). All captures are of the live site on 2026-12-20.

| # | Finding | Evidence |
|---|---------|----------|
| 1 | **No dark theme exists.** The code has no `dark:` variant, no `darkMode` in `tailwind.config.js`, no `prefers-color-scheme` and no `color-scheme`. The live CSS has 0 dark rules. | `grep -ril dark src` finds nothing. On the live page, `document.styleSheets` has 0 rules that match `prefers-color-scheme` or `.dark`. |
| 2 | **An OS set to dark gets a fully light page.** With `prefers-color-scheme: dark` true, `body` is still `rgb(249,250,251)` and nav and footer are `rgb(255,255,255)`. | `01-home-os-dark-viewport.jpeg`, `02-home-os-dark-full.jpeg`, `13-post-os-dark.jpeg`, `14-blog-os-dark.jpeg` |
| 3 | **Browser auto-darkening mangles the page.** Chrome Android "darken websites" and Samsung Internet do this; it is emulated here with CDP `Emulation.setAutoDarkModeOverride`. The site declares no dark support, so the browser inverts colors itself. Problems: the hero "Cheng" gradient turns muddy brown, the white "View My Projects" CTA turns black with purple text, the hero circles turn dark, blog thumbnails stay bright white or peach on dark cards, and post links turn magenta. | `03-home-auto-dark-viewport.jpeg`, `11-mobile-home-auto-dark.jpeg`, `05-blog-auto-dark.jpeg`, `06-post-sql-auto-dark.jpeg` |
| 4 | **About 430 color utilities are hard-coded light** across 13 templates: 211 neutral (gray, slate, white surfaces), 30 `text-white` that must stay, and 188 accent. The largest files are `journey.html` (107), `home.component.html` (105), `blog.component.html` (38) and `work-exp.html` (34). | Count script in the session; see Task 4 and 5 file lists |
| 5 | **About 155 literal colors are in SCSS**, plus inline styles in `jupyter-viewer.component.ts` (`#fdfdfd`, `#272727`). Much of that SCSS is dead: navbar has 8 of 11 selectors unused, blog-card 6 of 10, blog-post 11 of 15, and home 16 of 19. Dead rules would be pointless to theme. | Selector-vs-template check in the session |
| 6 | **No `theme-color` or `color-scheme` meta.** The manifest is light-only (`background_color: #ffffff`). | `src/index.html`, `src/icons/site.webmanifest` |
| 7 | Code blocks already use the dark `prism-tomorrow` theme, and `.markdown-body pre` is `bg-gray-900`. They must stay dark in both themes. | `src/styles.css:1,75`, `13-post-os-dark.jpeg` |

Root cause: the site was only ever styled for light, and the one dark-mode implementation was removed with the redesign revert (`2824b5d`). Symptom 3 happens because the page doesn't declare dark support, so the browser falls back to its own inversion. Declaring a correct `color-scheme` and providing real dark styles fixes symptoms 2 and 3 together.

---

## Global Constraints

- **Light mode must not change.** Each task's verification compares light-mode screenshots with the Task 1 baseline. Any visible difference is a regression.
- **No automated tests** (user preference). Verify with `npm run build` (exit 0, no new warnings) plus the browser checks each task lists. Preview: `npm run build` then `npx serve@14 dist -l 8080 -s`.
- Theme state is a single `dark` class on `document.documentElement`. The storage key is `'theme'` with values `'light' | 'dark'`. No key means follow the system.
- Dark neutral values are the table in Task 2, and only that table. Accent dark variants come only from the mapping table in Task 4.
- Saturated brand fills stay unchanged in dark: the hero and closing gradients (`from-sky-600 via-blue-700 to-sky-800`), blue CTA buttons, scroll buttons, skill-card gradients and the `text-white` on them.
- Images (project shots, blog thumbnails, post images) keep their natural colors. No filters.
- Respect `prefers-reduced-motion`: the theme switch has no transition when reduced motion is on.
- Branch `feat/dark-theme` off `main`. Commit after every task and open the PR after Task 6.

## Review Focus

1. **Flash of the wrong theme.** A dark-mode visitor must never see a white flash on a hard reload of `/`, `/blog` or a post, including the prerendered SEO copies that `scripts/generate-seo-pages.js` makes from `index.html`. Task 2 verifies.
2. **Blocked storage.** If `localStorage` throws (private mode, blocked cookies), the site still follows the system theme and the toggle still works for that page view. Task 2 verifies.
3. **Auto-dark on Android.** With the CDP auto-dark override on, the page must look the same as with it off, in both the light and dark themes. A user who picks light on a phone in dark mode must not get the browser's inverted look. Tasks 2 and 6 verify.
4. **Always-dark elements going light.** Code blocks, the copy-button tooltip and the scroll-navigation tooltips use `gray-800/900` on purpose. Flipping the gray scale would turn them light, so they must use the fixed `ink` scale instead. Tasks 2, 3 and 5 verify.
5. **Dark text on dark backgrounds** in content this plan doesn't edit directly: markdown tables, blockquotes and inline code; notebook output cells; tag chips. Task 5 checks a markdown post, a notebook post and `/blog`.

---

### Task 1: Light baseline and dead-SCSS removal

**Files:**
- Modify: `src/app/components/navbar/navbar.component.scss`, `src/app/components/blog-card/blog-card.component.scss`, `src/app/components/blog-post/blog-post.component.scss`, `src/app/pages/home/home.component.scss`

**Interfaces:**
- Produces: baseline screenshots in `.playwright-mcp/dark-baseline/` that later tasks compare against: `home-1280-full.jpeg`, `home-390-full.jpeg`, `blog-1280.jpeg`, `post-md-1280-full.jpeg` (`/blog/2020-08-20-SQL_on_LeetCode`), `post-nb-1280-full.jpeg` (`/blog/crewai_01_entry_level_crewai`), `404-1280.jpeg` (`/nope`).

- [ ] **Step 1: Capture the baseline.** Build `main`, serve it, and save the six screenshots above with the light color scheme forced.
- [ ] **Step 2: Delete unused selectors.** In each SCSS file, delete rules whose class doesn't appear in that component's `.html` or `.ts`. Investigation found these unused: navbar (`logo`, `logo-icon`, `logo-text`, `mobile-menu-button`, `mobile-menu-content`, `navbar-content`, `nav-links`, `nav-list`, plus `.navbar` and the duplicate `.container-custom`), blog-card (`card-content`, `card-footer`, `card-header`, `meta-info`, `pinned-badge`, `read-more`), blog-post (`back-link`, `footer-content`, `post-content`, `post-description`, `post-footer`, `post-header`, `post-meta`, `post-tags`, `post-title`, `separator`, `share-link`) and home (`btn-primary`, `btn-secondary`, `cert-card`, `cert-grid`, `contact-gradient`, `focus-visible`, `hero-gradient`, `hero-subtitle`, `hero-title`, `journey-path`, `loading-shimmer`, `location-pin`, `no-print`, `print-friendly`, `skill-card`, `skills-grid`). Before deleting each one, grep `src/` for the class in case it is set dynamically (`[class.x]`, `ngClass`, string concatenation).
- [ ] **Step 3: Verify.** `npm run build` exits 0. Re-screenshot the six pages; they match the baseline.
- [ ] **Step 4: Commit** `refactor(styles): remove unused component selectors`

### Task 2: Theme foundation

**Files:**
- Modify: `tailwind.config.js`, `src/styles.css`, `src/index.html`
- Create: `src/app/services/theme.service.ts` (start from `git show 230079c:src/app/services/theme.service.ts`)

**Interfaces:**
- Produces Tailwind colors:
  - `gray` and `slate`: each step is `rgb(var(--gray-N) / <alpha-value>)` (or `--slate-N`) for N in 50…950.
  - `ink`: a fixed copy of `require('tailwindcss/colors').gray`, used for elements that are dark in both themes.
  - `surface`: `rgb(var(--surface) / <alpha-value>)`.
  - `white`, `black` and every accent hue stay at Tailwind defaults.
- Produces CSS variables (space-separated RGB channels) on `:root` and `:root.dark`. In light mode each `--gray-N` and `--slate-N` equals Tailwind's own value, so light rendering is unchanged. `--surface` is `255 255 255` in light. In dark:

  | step | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
  |---|---|---|---|---|---|---|---|---|---|---|---|
  | `--gray-N` in dark = Tailwind gray- | 950 | 800 | 700 | 600 | 500 | 400 | 300 | 200 | 100 | 50 | white |
  | `--slate-N` in dark = Tailwind slate- | 950 | 800 | 700 | 600 | 500 | 400 | 300 | 200 | 100 | 50 | white |

  `--surface` in dark is Tailwind slate-900 (`#0f172a`, which is also the dark `theme-color`). This gives a page (`*-50` → 950), surface (slate-900) and chip/hover (`*-100` → 800) hierarchy, so chips stay visible on cards.
- Produces `ThemeService` (providedIn root): `theme: Signal<'light' | 'dark'>`, `toggle(): void`. It reads its initial value from the `dark` class on `<html>`. While no explicit choice is saved, it follows `matchMedia('(prefers-color-scheme: dark)')` change events. On every change it updates `<meta name="theme-color">` (`#ffffff` light, `#0f172a` dark). Every `localStorage` access is in try/catch.

- [ ] **Step 1: Configure Tailwind.** Add `darkMode: 'class'` and the colors above to `tailwind.config.js`. Keep the existing `primary`/`purple` overrides, animations and fonts.
- [ ] **Step 2: Add the variables and base rules to `src/styles.css`.** Define the light and dark variable blocks. Set `html { color-scheme: only light }` and `html.dark { color-scheme: dark }`. `only light` stops browser auto-darkening when the user is in light mode, which addresses Review Focus 3. Body becomes `@apply bg-gray-50 text-gray-900` (unchanged classes; the variables do the work). `.card` uses `bg-surface`. `.markdown-body pre` and `pre code` use `ink-900` / `ink-100` so code stays dark. Leave the rest of `.markdown-body` alone for now; Task 5 finishes it.
- [ ] **Step 3: Update `src/index.html` `<head>`.** Above the stylesheet links, add `<meta name="color-scheme" content="light dark">`, `<meta name="theme-color" content="#ffffff">`, and this pre-paint script. Storage failure must still fall back to the system theme:

  ```html
  <script>(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');document.querySelector('meta[name=theme-color]').content='#0f172a'}})()</script>
  ```
  The script must come after the theme-color meta. Confirm that `scripts/generate-seo-pages.js` only rewrites the `seo:` and `jsonld:` blocks, so the script reaches every generated page.
- [ ] **Step 4: Create `ThemeService`** with the interface above.
- [ ] **Step 5: Verify.** `npm run build` exits 0. Light screenshots match the baseline. In the browser:
  - Running `document.documentElement.classList.add('dark')` turns the body dark.
  - A hard reload of `/`, `/blog` and `/blog/2023-10-31-Shell_Notes` with `localStorage.theme='dark'` shows no light flash (Review Focus 1).
  - With `localStorage` stubbed to throw before load and the system set to dark, the page renders dark (Review Focus 2).
  - Turning on the CDP auto-dark override with `localStorage.theme='light'` leaves the page as the light baseline (Review Focus 3).
  - Code blocks are still dark in both themes (Review Focus 4).
- [ ] **Step 6: Commit** `feat(theme): dark mode foundation with themeable neutral scales`

### Task 3: Shell: navbar toggle, footer, scroll navigation

**Files:**
- Modify: `src/app/components/navbar/navbar.component.{html,ts,scss}`, `src/app/components/footer/footer.component.html`, `src/app/components/scroll-navigation/scroll-navigation.component.html`

**Interfaces:**
- Consumes: `ThemeService.theme`, `ThemeService.toggle()` (Task 2).

- [ ] **Step 1: Replace surfaces.** Change `bg-white` to `bg-surface` on the nav, mobile menu and footer. Gray and slate classes stay as they are.
- [ ] **Step 2: Add the toggle button.** Place it right of the nav links on desktop and left of the hamburger on mobile. Use a sun icon when dark and a moon icon when light, with `[attr.aria-label]` set to "Switch to light theme" or "Switch to dark theme". Style it like the hamburger button (`text-gray-400 hover:text-gray-500 hover:bg-gray-100 rounded-md p-2`). Active link colors (`text-blue-600`, `bg-blue-50 text-blue-700`) get variants from the Task 4 table.
- [ ] **Step 3: Pin always-dark spots.** Change the scroll-navigation tooltips from `bg-gray-900` to `bg-ink-900` (lines 21 and 43).
- [ ] **Step 4: Verify.** The toggle switches the theme instantly, survives a reload, and works in the mobile menu at 390px. The light screenshots match the baseline. In dark, the nav and footer are surface-colored and the tooltips are still dark.
- [ ] **Step 5: Commit** `feat(theme): navbar theme toggle and dark shell`

### Task 4: Home page

**Files:**
- Modify: `src/app/pages/home/home.component.{html,scss}`, `src/app/pages/home/journey/journey.html`, `src/app/pages/home/journey/work-exp/work-exp.{html,scss}`, `src/app/components/project-carousel/project-carousel.component.{html,scss}`, `src/app/data/skills.ts` (only if a chip color there needs a variant)

**Accent mapping table** (apply to every accent utility; Task 3 and Task 5 use it too):

| light utility | add |
|---|---|
| `bg-{hue}-50` / `bg-{hue}-100` | `dark:bg-{hue}-500/10` / `dark:bg-{hue}-500/15` |
| `{from,via,to}-{hue}-50` / `-100` (section washes) | `dark:{from,via,to}-{hue}-950/40` |
| `border-{hue}-100` / `-200` | `dark:border-{hue}-500/30` |
| `text-{hue}-600` | `dark:text-{hue}-400` |
| `text-{hue}-700` / `-800` / `-900` | `dark:text-{hue}-300` |
| `hover:` and `group-hover:` forms of the above | the same mapping with the same prefix |
| 300–700 fills, saturated gradients, `text-white` on them | none |

- [ ] **Step 1: Replace surfaces.** Change `bg-white` to `bg-surface` everywhere except inside the two gradient bands (hero, `home.component.html` lines 3–117, and closing CTA, line 371 onward). The hero circles and the "View My Projects" pill stay white. The carousel nav button (`project-carousel.component.html:86`) becomes `bg-surface`.
- [ ] **Step 2: Apply the accent mapping table** to `home.component.html`, `journey.html`, `work-exp.html` and the carousel template.
- [ ] **Step 3: Theme the SCSS literals.** In `project-carousel.component.scss`, `home.component.scss` and `work-exp.scss`, replace neutral literals (`#fff`/`white`, `#e5e7eb`, `#f3f4f6` and so on) with `rgb(var(--surface))` / `rgb(var(--gray-N))`, using the same step as the Tailwind value. Shadows become `rgb(0 0 0 / α)` and stay unchanged. Keep `$sky` and other accent literals.
- [ ] **Step 4: Verify.** The light home screenshots (1280 and 390) match the baseline. In dark at both widths, every section reads clearly: no dark text on dark, no bright white panels (images excepted), the timeline line and dots are visible, and carousel focus rings show. The hero and closing banner look the same in both themes.
- [ ] **Step 5: Commit** `feat(theme): dark home page`

### Task 5: Blog list, cards, posts, notebooks, 404

**Files:**
- Modify: `src/app/pages/blog/blog.component.html`, `src/app/components/blog-card/blog-card.component.{html,scss}`, `src/app/pages/blog-post/blog-post.component.html`, `src/app/components/blog-post/blog-post.component.{html,scss}`, `src/app/components/jupyter-viewer/jupyter-viewer.component.ts`, `src/app/pages/not-found/not-found.component.ts`, `src/styles.css` (`.markdown-body`)

- [ ] **Step 1: Apply the surface rule and the Task 4 mapping table** to all files above. The search input becomes `bg-surface` with a gray border, and its placeholder uses the gray scale. The copy-button tooltip (`blog-post.component.html:139`) changes from `bg-gray-800` to `bg-ink-800`.
- [ ] **Step 2: Theme the markdown and notebook styles.** In `.markdown-body` (`styles.css`), inline `code` keeps `bg-gray-100 text-gray-800`, which flips through the variables. Links get `dark:text-primary-300` / `dark:hover:text-primary-200`, which fixes the magenta from Evidence 3. In `blog-post.component.scss`, replace `color: #374151` and the other neutral literals with `rgb(var(--gray-N))`. In `jupyter-viewer.component.ts`, `#notebook` changes from `#fdfdfd` / `#272727` to `rgb(var(--surface))` / `rgb(var(--gray-800))`. Notebook code cells keep `#2d2d2d` / `#f8f8f2`. Output cells that render HTML tables get gray-variable borders.
- [ ] **Step 3: Verify (Review Focus 5).** In dark, check `/blog` (cards, chips, search box, pinned badge), `/blog/2020-08-20-SQL_on_LeetCode` (headings, links, tables), `/blog/2023-10-31-Shell_Notes` (inline code, code blocks, tooltip), `/blog/crewai_01_entry_level_crewai` (notebook markdown, code, outputs) and `/nope`. Thumbnails with white backgrounds sit in a framed card and look intentional, not broken. The light screenshots match the baseline.
- [ ] **Step 4: Commit** `feat(theme): dark blog, posts and notebooks`

### Task 6: Final sweep and PR

- [ ] **Step 1: Leftover scan.** Running `grep -rnE "bg-white|#fff\b|#ffffff|white;" src/app` should only find the gradient-band exceptions from Task 4 Step 1 and the notebook code cells. Explain anything else or fix it.
- [ ] **Step 2: Screenshot matrix.** Capture the Task 1 routes in light (compare with the baseline), dark, and dark with CDP auto-dark on, at 1280 and 390. Save to `.playwright-mcp/dark-final/` and show the user the dark home at both widths, dark `/blog`, and a dark post.
- [ ] **Step 3: Accessibility spot-check.** Check contrast in DevTools on body text, secondary text (`text-gray-500/600`), chip text and links in dark: each must be at least 4.5:1. Adjust only the dark variable or variant that fails, never a light value.
- [ ] **Step 4: Commit any fixes and open the PR** `feat: dark theme (system default + toggle)`, with before and after screenshots.

---

## Decisions made with defaults (say if you want otherwise)

- **Toggle plus system default** rather than following the system only. The toggle is two-state; clearing site data returns to following the system.
- **Neutral scales flip through CSS variables** rather than adding `dark:` to every element. This keeps the template diff to about 190 accent edits instead of about 430, and keeps light mode identical by construction.
- **Code blocks stay dark in both themes** (current `prism-tomorrow`), with no light code theme.
- **Images are not filtered.** Bright logo thumbnails stay bright inside framed cards.

## Unrelated issues found during the investigation (not in this plan)

- `blogs-repo/2021-09-12-Build_Data_Collector_Web_App.md:5`: the tags line uses a full-width comma `，`, which produces the tag "PostgreSQL'，'Database" on `/blog`.
- `blogs-repo/2023-10-31-Shell_Notes.md:247`: references `../images/cron.PNG`, which isn't in the repo (404 in the console).
- Code blocks: the "LANGUAGE-BASH" label overlaps the copy button (visible in light mode too).
- `home.component.html` uses `text-white-200` / `text-white-100`, which aren't Tailwind classes and do nothing.
- Blog cards navigate with a `(click)` handler on a `div` rather than a link, so you can't reach them by keyboard or open them in a new tab.
