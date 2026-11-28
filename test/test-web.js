// VarsityPay web tests — run against the web server (port 3200) with the
// Phase 2 API running (port 3100). Everything goes through the web
// server's /api proxy, the same path a browser takes. The live test
// moves real test USDC on testnet (1.00 test USDC order).
//   cd ../api && STELLAR_IDENTITY_DIR=../contracts/.stellar-testnet npm start
//   npm start   (in this folder, port 3200)
//   npm test
import { test } from "node:test";
import assert from "node:assert/strict";

const WEB = process.env.VARSITYPAY_WEB_URL || "http://localhost:3200";
const CFG = {
  buyer: { id: "buyer-1", name: "Test Buyer", role: "buyer", stellar_address: "GDIQGWWUGKFRHU4C7SLONQIE6NDD43CVDR6JLRN4JEZKNR6RX3I2HEEH" },
  vendor: { id: "vendor-1", name: "Mama Ndi Canteen", role: "vendor", stellar_address: "GDXPOU3QWTNIXFL5ICJDPW5PB3WZJSJCUFI4VAJNIBRRHH347WFIJOXT" },
  admin: { id: "admin-1", name: "Test Admin", role: "admin", stellar_address: "GBKMYWBULK5WVQ6VUNOYHYRZLHN2AKW7BOZZUZQ6OKSUILLRKJRMKRDM" },
  noTrust: { id: "vendor-2", name: "Test Vendor (no USDC yet)", role: "vendor", stellar_address: "GAWXSTO7V3QVJF2PYYJI626UBOYKLXYI2BDJUD5J5PRNLZRZZKP7NMPL" },
};
const MENU = [
  { id: "item-1", name: "Jollof Rice + Chicken", price_usdc: "1.50", available: true },
  { id: "item-2", name: "Fried Rice + Chicken", price_usdc: "1.00", available: true },
  { id: "item-3", name: "Shawarma", price_usdc: "2.00", available: true },
  { id: "item-4", name: "Amala + Egusi", price_usdc: "1.20", available: true },
];

async function call(path, opts = {}) {
  const res = await fetch(WEB + path, { ...opts, headers: { "Content-Type": "application/json" } });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text }; }
  return { status: res.status, data, text };
}
async function ensureUser(u) {
  const r = await call("/api/users", { method: "POST", body: JSON.stringify(u) });
  assert.ok([201, 409].includes(r.status), `create ${u.id}: ${r.status} ${JSON.stringify(r.data)}`);
}

test("web serves the app, styles and config", async () => {
  const page = await call("/");
  assert.equal(page.status, 200);
  assert.match(page.text, /VarsityPay/);
  assert.match(page.text, /view-shop/);
  assert.match(page.text, /No login yet/);
  const css = await call("/styles.css");
  assert.equal(css.status, 200);
  assert.match(css.text, /backdrop-filter/); // frosted glass
  assert.match(css.text, /reveal/); // scroll reveal
  const js = await call("/app.js");
  assert.equal(js.status, 200);
  assert.match(js.text, /TRUSTLINE_MISSING/);
  const cfg = await call("/config.js");
  assert.equal(cfg.status, 200);
});

test("web proxy reaches the API health endpoint", async () => {
  const h = await call("/api/health");
  assert.equal(h.status, 200);
  assert.equal(h.data.network, "testnet");
  assert.equal(h.data.escrow_contract, "CCAUF75IDUZRKZNJATBL3AYPIT3C5JXXB3NH4NMXAUZYYXFZTXVLQSKK");
});

test("trustline state is real: vendor-1 ready, vendor-2 not", async () => {
  for (const u of Object.values(CFG)) await ensureUser(u);
  await call(`/api/vendors/vendor-1/menu`, { method: "POST", body: JSON.stringify({ items: MENU }) });
  await call(`/api/vendors/vendor-2/menu`, { method: "POST", body: JSON.stringify({ items: [MENU[0]] }) });
  const ready = await call("/api/vendors/vendor-1/usdc-ready");
  assert.equal(ready.status, 200);
  assert.equal(ready.data.usdc_ready, true);
  const notReady = await call("/api/vendors/vendor-2/usdc-ready");
  assert.equal(notReady.status, 200);
  assert.equal(notReady.data.usdc_ready, false);
  assert.ok(notReady.data.enable_usdc_payments, "missing trustline must carry the enable prompt");
  assert.equal(notReady.data.enable_usdc_payments.operation, "ChangeTrust");
});

test("order from the no-trustline vendor is blocked, with the prompt", async () => {
  const r = await call("/api/orders", { method: "POST", body: JSON.stringify({ buyer_id: "buyer-1", vendor_id: "vendor-2", items: [{ menu_item_id: "item-1", qty: 1 }] }) });
  assert.equal(r.status, 409);
  assert.equal(r.data.error, "TRUSTLINE_MISSING");
  assert.equal(r.data.party, "vendor");
  assert.ok(r.data.enable_usdc_payments);
});

test("live end-to-end order through the web proxy, escrow on testnet", { timeout: 300000 }, async () => {
  const created = await call("/api/orders", { method: "POST", body: JSON.stringify({ buyer_id: "buyer-1", vendor_id: "vendor-1", items: [{ menu_item_id: "item-2", qty: 1 }] }) });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  assert.equal(created.data.total_usdc, "1.0");
  assert.equal(created.data.status, "created");
  const id = created.data.id;
  const step = async (action, caller, want) => {
    const r = await call(`/api/orders/${id}/${action}`, { method: "POST", body: JSON.stringify({ caller_id: caller }) });
    assert.equal(r.status, 200, `${action}: ${r.status} ${JSON.stringify(r.data)}`);
    assert.equal(r.data.status, want);
    return r.data;
  };
  await step("accept", "vendor-1", "accepted");
  const funded = await step("fund", "buyer-1", "funded");
  assert.equal(funded.escrow_status, 0, "escrow must be Funded after fund");
  await step("preparing", "vendor-1", "preparing");
  await step("ready", "vendor-1", "ready");
  await step("dispatched", "vendor-1", "dispatched");
  const done = await step("confirm", "buyer-1", "completed");
  assert.equal(done.escrow_status, 1, "escrow must be Released after confirm");
  const live = await call(`/api/orders/${id}/escrow`);
  assert.equal(live.status, 200);
  assert.equal(live.data.escrow.status, 1);
  console.log(`live web order #${id}: 1.00 test USDC, created -> completed, escrow Released, tx ${done.escrow_tx}`);
});
