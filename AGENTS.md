# Agent instructions

VarsityPay web (Phase 3). Plain HTML/CSS/JS, no framework, no npm
dependencies. The server is Node built-ins only.

## Run

```sh
# Terminal 1: the Phase 2 API must be running first
cd ../api && STELLAR_IDENTITY_DIR=../contracts/.stellar-testnet npm start
# Terminal 2: this web server (port 3200, proxies /api to the API)
npm start
# Open http://localhost:3200
```

## Layout

- `index.html` — three views: Shop, Orders, Vendor, bottom nav
- `styles.css` — v2 design + Victor's glassy picks (frosted glass,
  soft gradients, grain, glossy buttons, scroll reveal). Only
  transform/opacity animate, for 60fps.
- `app.js` — all API calls, cart, order flow, trustline display
- `config.js` — API base (relative /api), testnet contract/token/
  issuer, test demo accounts (public keys only)
- `server.js` — static files + /api proxy to localhost:3100
- `test/test-web.js` — tests through the web proxy, incl. live escrow

## Rules

- No mock data in the live flow. Vendors, menus, orders and escrow
  state all come from the API / on-chain. The only demo content is
  the seeded test users themselves (real API records, real testnet
  addresses), labelled testnet in the UI.
- The USDC trustline block is shown, never hidden: a vendor or
  buyer without a trustline gets the "Enable USDC payments" prompt
  and the order is blocked with 409 TRUSTLINE_MISSING.
- No login yet — the UI says so plainly. "Acting as" just picks the
  caller_id the API already trusts. Do not pretend there is auth.
- Do not push to GitHub from here. Do not copy design from the
  bookmarked sites; they are inspiration only.
- Never put a secret key in this folder. Test identities stay in
  ../contracts/.stellar-testnet/ (gitignored there).
