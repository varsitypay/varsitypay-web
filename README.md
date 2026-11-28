# VarsityPay Web — Phase 3: Marketplace, Food Ordering, Vendor View, Order Tracking

Phase 3 of the VarsityPay core, web third. One repo at a time:
contracts, then api, then web. This folder is the `varsitypay-web`
repo content. Do NOT push to GitHub from here — build locally only.

## What it is

A marketplace web app for University of Uyo students, food first.
Three views, bottom nav like the v2 designs:

- **Shop** — vendors with a live USDC-ready badge, menu, cart, place
  order. A vendor without a USDC trustline shows the plain-words
  "Enable USDC payments" prompt, and the order is blocked before
  creation, exactly as the API enforces it.
- **Orders** — order list with a status stepper (created → accepted →
  funded → preparing → ready → dispatched → completed) and the live
  on-chain escrow state (Funded / Released / Refunded). Buttons for
  each step, offered only to the right role and only in the right
  state, following the API state machine.
- **Vendor** — vendor dashboard: USDC readiness, incoming orders,
  menu editor and availability toggle.

Everything shown comes from the Phase 2 API or from live Horizon
checks through it. No mock orders, no fake balances, no fake prices.
Prices are in test USDC, because that is what the escrow moves.

## Design

Layout and colours follow the v2 visuals (`~/workspace/varsitypay-design/`:
marketplace home v2, vendor dashboard, services v2 — green #0a6b33,
cards, bottom nav). The glossy, glassy feel follows Victor's picks
from his checked design bookmarks (`~/workspace/design-bookmarks.md`,
"Checked 2026-11-28"). Nothing was bought and nothing was copied
from those sites:

- **backgrounds.supply** — the full pack is $49, so the soft glossy
  gradients behind the glass are recreated in CSS, not bought.
- **grainient.supply** — paid, so the grain on the glass is an inline
  SVG noise texture, not bought.
- **supply components** — $39/month, only 30 components free, so the
  glass cards, buttons and panels borrow the patterns only.
- **scrolltide.co** — $299 lifetime, so the marketplace feed uses
  borrowed scroll-reveal ideas (cards fade/slide in as you scroll),
  not their templates.
- **60fps.design** — only transform and opacity animate, so motion
  stays smooth; `prefers-reduced-motion` turns it off.
- **cta.gallery** — the order/checkout button is the big glossy
  gradient cart bar.
- **devault.design** — its Food concept and complete checkout flows
  shaped the order flow (cart → place → fund → track).
- **on.design** — its Liquid Glass Kit post is the reference for the
  frosted glass panels, kept readable with dark text on light glass.
- **footer.design** — the site footer at the bottom of the app.
- **3dicons.co** — free 3D icons are usable with their online editor,
  but none were downloaded in this build; the glossy look is carried
  by the gradient buttons, glass cards and food photos. Picking exact
  icons in their editor is a small follow-up, not a rebuild.

## Animation — plain CSS, not Motion

This build is plain HTML/CSS/JS, no framework, so per the Phase 3
brief it uses CSS transitions, not the Motion library. Motion
(motiondivision/motion, MIT, free, `npm install motion`, React
import `motion/react`) is the right call if this is ever rebuilt in
React. Nothing in this build needs it: the motion here is view
fades, card hover, button press and scroll reveal, all transform
and opacity only.

## Run it

```sh
# Terminal 1: the Phase 2 API must be running first
cd ../api && STELLAR_IDENTITY_DIR=../contracts/.stellar-testnet npm start
# Terminal 2: this web server (port 3200)
npm start
# Open http://localhost:3200
```

The web server proxies `/api/*` to the API on localhost:3100. That
proxy exists because the API sends no CORS headers, so the browser
must stay same-origin. On a normal deployment the web and API would
share an origin, or the API would send CORS headers.

## Testnet setup, one tap

The Shop tab has a "Set up test data" button. It creates the test
buyer, the two test vendors and the admin on the API, and sets Mama
Ndi's menu. Safe to tap again — existing users are left alone.

- Buyer: `buyer-1`, Test Buyer, `GDIQGWWUGKFRHU4C7SLONQIE6NDD43CVDR6JLRN4JEZKNR6RX3I2HEEH`
- Vendor: `vendor-1`, Mama Ndi Canteen, `GDXPOU3QWTNIXFL5ICJDPW5PB3WZJSJCUFI4VAJNIBRRHH347WFIJOXT` — has a USDC trustline
- Vendor: `vendor-2`, Test Vendor (no USDC yet), `GAWXSTO7V3QVJF2PYYJI626UBOYKLXYI2BDJUD5J5PRNLZRZZKP7NMPL` — a real funded testnet account with XLM only, no USDC trustline, so the block is real
- Admin: `admin-1`, Test Admin, `GBKMYWBULK5WVQ6VUNOYHYRZLHN2AKW7BOZZUZQ6OKSUILLRKJRMKRDM`
- Menu: Jollof Rice + Chicken 1.50, Fried Rice + Chicken 1.00, Shawarma 2.00, Amala + Egusi 1.20 (test USDC)

## Known limits — shown in the UI, not hidden

- **No login yet.** The "Acting as" switcher (Buyer / Vendor /
  Admin) just picks which recorded user id is sent as `caller_id`.
  The API trusts that id, and the web says so plainly. Real auth
  comes later, before any real users.
- **Signing is testnet-only.** The API invokes the escrow with the
  Phase 1 test identities so the flow can be exercised. In
  production the buyer/admin sign with their own wallets.
- **Test USDC only.** The token is a test asset issued by the Phase 1
  deployer, NOT Circle USDC, and has no mainnet value. Mainnet
  Circle USDC is a config change, not a code change.
- The web server and API are local only (localhost:3200 / :3100).
  Nothing is deployed to Vercel or anywhere public yet.

## Config

`config.js` (testnet): escrow contract
`CCAUF75IDUZRKZNJATBL3AYPIT3C5JXXB3NH4NMXAUZYYXFZTXVLQSKK`,
test USDC token contract
`CC2TKN3UYLICLVYJ7HB5NGT4A6VKXF7DSVYBGSCKH23TWVZWMSUI5YU4`,
issuer
`GBKMYWBULK5WVQ6VUNOYHYRZLHN2AKW7BOZZUZQ6OKSUILLRKJRMKRDM`.
API base is relative `/api` (the proxy).

## Tests

```sh
npm test   # needs the API on :3100 and this server on :3200
```

## Test results

28 Nov 2026, `npm test`: **5 passed, 0 failed** (about 21 seconds).

1. Web serves the app, styles and config (200s; page contains the
   shop view and the no-login note; CSS has frosted glass and scroll
   reveal; app.js handles TRUSTLINE_MISSING).
2. Web proxy reaches the API health endpoint (testnet, escrow
   contract as above).
3. Trustline state is real: vendor-1 USDC-ready true, vendor-2
   USDC-ready false, and the vendor-2 response carries the
   `enable_usdc_payments` ChangeTrust prompt.
4. Order from the no-trustline vendor blocked: 409
   TRUSTLINE_MISSING, party vendor, with the prompt attached.
5. LIVE end-to-end order through the web proxy: order #2001, Fried
   Rice + Chicken × 1, 1.00 test USDC, created → accepted → funded →
   preparing → ready → dispatched → completed, escrow status 1
   Released on-chain. Balances verified independently on Horizon
   after the run: buyer 89.00001 → 88.00001 test USDC, vendor
   11.00000 → 12.00000, which reconciles exactly with the 1.00
   USDC paid out. One gap: the API record for order #2001 has
   `escrow_tx: null` — the confirm call's transaction hash was not
   captured in the CLI output — so the release is proven by the
   on-chain status and the balances, not by a tx hash. Do not quote
   a tx hash for this order.

## Live browser check — NOT done by this build

This build ran in a sandbox with no browser (no Chromium,
Playwright or Puppeteer installed), so the click-through in a real
browser was not run here. Everything above was exercised over HTTP
through the exact same web server and `/api` proxy a browser uses,
and the pages return 200. What still needs a real browser, by the
parent agent: open http://localhost:3200, tap "Set up test data",
add Fried Rice to the cart, place the order, accept it as Vendor,
fund it as Buyer, run it through to Confirm delivery, and try an
order from the no-trustline vendor to see the block. Check for
console errors and for mobile overflow at 390px wide.

## Files

- `index.html` — Shop / Orders / Vendor views, bottom nav, footer
- `styles.css` — glassy v2 design, gradients, grain, scroll reveal
- `app.js` — API calls, cart, order flow, trustline display
- `config.js` — testnet config, demo accounts (public keys only)
- `server.js` — static files + /api proxy (port 3200)
- `test/test-web.js` — tests through the web proxy, incl. live escrow
- `assets/` — food photos from the v2 designs
- `package.json`, `AGENTS.md`
