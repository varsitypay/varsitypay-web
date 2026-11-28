// VarsityPay web — plain HTML/CSS/JS, no framework. Talks to the Phase 2
// API through the web server's /api proxy (same origin, the API has no
// CORS headers). Everything shown comes from the API or from live Horizon
// checks via the API — no mock orders, no fake balances, no fake prices.
// Honest limit, shown in the UI: there is no login yet. "Acting as"
// just picks which recorded user id is sent as caller_id.
const CFG = window.VARSITYPAY_CONFIG;
const $ = (s) => document.querySelector(s);
const escrowName = (s) => ({ 0: "Funded", 1: "Released", 2: "Refunded" })[s] ?? "Not funded yet";
const FLOW = ["created", "accepted", "funded", "preparing", "ready", "dispatched", "completed"];
const IMAGES = { jollof: "assets/jollof.jpg", fried: "assets/friedrice.jpg", shawarma: "assets/shawarma.jpg", amala: "assets/amala.jpg" };
const imageFor = (name) => {
  const n = name.toLowerCase();
  if (n.includes("jollof")) return IMAGES.jollof;
  if (n.includes("fried")) return IMAGES.fried;
  if (n.includes("shawarma")) return IMAGES.shawarma;
  if (n.includes("amala")) return IMAGES.amala;
  return IMAGES.jollof;
};

let role = "buyer"; // buyer | vendor | admin
let cart = {}; // menu_item_id -> qty
let cartVendor = null;
let menuItems = [];
let vendorReady = null;

async function api(path, opts = {}) {
  const res = await fetch(CFG.apiBase + path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { message: text }; }
  if (!res.ok) {
    const e = new Error(data.message || `API error ${res.status}`);
    e.status = res.status; e.data = data; throw e;
  }
  return data;
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Scroll reveal (scrolltide inspiration): transform + opacity only.
const revealObserver = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); revealObserver.unobserve(e.target); }
}, { threshold: 0.08 });
function reveal(el) { el.classList.add("reveal"); revealObserver.observe(el); }

function showView(name) {
  for (const v of ["shop", "orders", "vendor"]) {
    $("#view-" + v).classList.toggle("on", v === name);
    $("#nav-" + v).classList.toggle("on", v === name);
  }
  if (name === "orders") loadOrders();
  if (name === "vendor") loadVendor();
}
$("#nav-shop").onclick = () => showView("shop");
$("#nav-orders").onclick = () => showView("orders");
$("#nav-vendor").onclick = () => showView("vendor");

function setRole(r) {
  role = r;
  for (const x of ["buyer", "vendor", "admin"]) $("#role-" + x).classList.toggle("on", x === r);
  $("#role-note").textContent =
    r === "buyer" ? "Ordering as Test Buyer (buyer-1). No login yet — the API trusts the user id you pick." :
    r === "vendor" ? "Working as Mama Ndi Canteen (vendor-1). No login yet — the API trusts the user id you pick." :
    "Working as Test Admin (admin-1). Only the admin can refund a funded order.";
  loadOrders();
}
$("#role-buyer").onclick = () => setRole("buyer");
$("#role-vendor").onclick = () => setRole("vendor");
$("#role-admin").onclick = () => setRole("admin");

function callerId() {
  return role === "buyer" ? CFG.buyer.id : role === "vendor" ? CFG.vendor.id : CFG.admin.id;
}

async function loadHealth() {
  try {
    const h = await api("/health");
    $("#netline").innerHTML = `Stellar testnet &middot; escrow <a href="${CFG.explorerContract}" target="_blank" rel="noopener">view contract</a><br>Test USDC only — not real money, not Circle USDC.`;
    $("#escrow-link").textContent = "Escrow contract: " + h.escrow_contract;
  } catch (e) {
    $("#netline").textContent = "API is not reachable: " + e.message + " Start it first: cd ../api && npm start, then refresh.";
  }
}

async function loadVendors() {
  const wrap = $("#vendors");
  wrap.innerHTML = "";
  const list = [CFG.vendor, CFG.noTrustVendor];
  for (const v of list) {
    let ready = null;
    try { ready = await api(`/vendors/${v.id}/usdc-ready`); } catch { ready = null; }
    const card = document.createElement("div");
    card.className = "card";
    reveal(card);
    const badge = ready === null ? `<span class="badge n">Not set up yet — tap “Set up test data”</span>`
      : ready.usdc_ready ? `<span class="badge g">USDC ready — can receive test USDC</span>`
      : `<span class="badge a">Not USDC ready — orders will be blocked</span>`;
    const prompt = ready && !ready.usdc_ready && ready.enable_usdc_payments
      ? `<div class="notice a" style="margin:8px 0 0"><b>Enable USDC payments.</b> ${esc(ready.enable_usdc_payments.message)}<br>Asset: ${esc(ready.enable_usdc_payments.asset)} &middot; issuer: <code>${esc(ready.enable_usdc_payments.issuer)}</code><br>Operation: ChangeTrust, signed from your own Stellar wallet. A trustline needs a 0.5 XLM reserve.</div>`
      : "";
    card.innerHTML = `<div class="vcard"><img src="${v.id === "vendor-1" ? IMAGES.jollof : IMAGES.shawarma}" alt="">
      <div><div class="vn">${esc(v.name)}</div><div class="vm">Main Campus &middot; ${esc(v.stellarAddress.slice(0, 8))}…${esc(v.stellarAddress.slice(-4))}</div>${badge}</div></div>${prompt}`;
    card.onclick = () => loadMenu(v.id, v.name);
    wrap.appendChild(card);
  }
  $("#shop-status").textContent = "Tap a vendor to see their menu";
}

async function loadMenu(vendorId, vendorName) {
  cart = {}; cartVendor = vendorId;
  $("#menu-title").textContent = "Menu — " + vendorName;
  const wrap = $("#menu");
  wrap.innerHTML = "<div class='card'><div class='ordline'>Loading menu…</div></div>";
  try {
    const m = await api(`/vendors/${vendorId}/menu`);
    menuItems = m.items || [];
    vendorReady = await api(`/vendors/${vendorId}/usdc-ready`).catch(() => null);
    wrap.innerHTML = "";
    if (!menuItems.length) {
      wrap.innerHTML = "<div class='card'><div class='ordline'>This vendor has no menu yet. The vendor can set one from the Vendor tab.</div></div>";
    }
    for (const item of menuItems) {
      const card = document.createElement("div");
      card.className = "card";
      reveal(card);
      card.innerHTML = `<div class="food"><img src="${imageFor(item.name)}" alt="">
        <div class="fi"><div class="fn">${esc(item.name)}</div><div class="fv">${item.available ? "Available now" : "Not available right now"}</div><div class="fp">${esc(item.price_usdc)} test USDC</div></div>
        <button class="minus" data-dec="${esc(item.id)}" aria-label="remove one">−</button>
        <span class="qty" id="qty-${esc(item.id)}">0</span>
        <button class="plus" data-inc="${esc(item.id)}" aria-label="add one">+</button></div>`;
      wrap.appendChild(card);
    }
    wrap.querySelectorAll("[data-inc]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); changeQty(b.dataset.inc, 1); });
    wrap.querySelectorAll("[data-dec]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); changeQty(b.dataset.dec, -1); });
    if (vendorReady && !vendorReady.usdc_ready) {
      const n = document.createElement("div");
      n.className = "notice a";
      n.innerHTML = `<b>This vendor cannot receive USDC yet.</b> You can still fill a cart, but placing the order will be blocked by the API until they enable USDC payments.`;
      wrap.prepend(n);
    }
    renderCart();
  } catch (e) {
    wrap.innerHTML = `<div class="notice r"><b>Could not load the menu.</b> ${esc(e.message)} (vendor may not be set up yet — tap “Set up test data” below.)</div>`;
  }
}

function changeQty(id, d) {
  cart[id] = Math.max(0, (cart[id] || 0) + d);
  if (!cart[id]) delete cart[id];
  const q = $("#qty-" + CSS.escape(id));
  if (q) q.textContent = cart[id] || 0;
  renderCart();
}

function cartTotal() {
  let total = 0;
  for (const [id, qty] of Object.entries(cart)) {
    const item = menuItems.find((m) => m.id === id);
    if (item) total += parseFloat(item.price_usdc) * qty;
  }
  return total;
}

function renderCart() {
  const bar = $("#cartbar");
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  if (!count) { bar.disabled = true; bar.textContent = "Cart is empty"; return; }
  bar.disabled = false;
  bar.innerHTML = `<span>Place order — ${count} item${count > 1 ? "s" : ""}</span><span>${cartTotal().toFixed(2)} test USDC</span>`;
}
$("#cartbar").onclick = async () => {
  const out = $("#order-result");
  const items = Object.entries(cart).map(([menu_item_id, qty]) => ({ menu_item_id, qty }));
  out.innerHTML = "<div class='notice g'>Placing your order…</div>";
  try {
    const order = await api("/orders", {
      method: "POST",
      body: JSON.stringify({ buyer_id: CFG.buyer.id, vendor_id: cartVendor, items }),
    });
    cart = {}; renderCart();
    out.innerHTML = `<div class="notice g"><b>Order #${order.id} created — ${esc(order.total_usdc)} test USDC.</b><br>Status: created. The vendor has to accept it, then you fund the escrow. Track it on the Orders tab.</div>`;
    loadMenu(cartVendor, $("#menu-title").textContent.replace("Menu — ", ""));
  } catch (e) {
    const d = e.data || {};
    if (e.status === 409 && d.error === "TRUSTLINE_MISSING") {
      out.innerHTML = `<div class="notice a"><b>Order blocked — ${esc(d.party === "vendor" ? "the vendor" : "you")} cannot receive USDC yet.</b><br>${esc(d.message)}<br><br><b>Enable USDC payments:</b> add a trustline to the USDC issuer from your own Stellar wallet, then try again. The app cannot do this for you.<br>Issuer: <code>${esc(d.enable_usdc_payments?.issuer || CFG.assetIssuer)}</code><br>Operation: ChangeTrust &middot; needs a 0.5 XLM reserve.</div>`;
    } else {
      out.innerHTML = `<div class="notice r"><b>Order failed.</b> ${esc(e.message)}</div>`;
    }
  }
};

async function loadOrders() {
  const wrap = $("#orders");
  const mine = role === "vendor" ? `vendor_id=${CFG.vendor.id}` : `buyer_id=${CFG.buyer.id}`;
  let list = [];
  try { list = await api(`/orders?${mine}`); } catch (e) { wrap.innerHTML = `<div class="notice r">${esc(e.message)}</div>`; return; }
  wrap.innerHTML = "";
  if (!list.length) {
    wrap.innerHTML = "<div class='card'><div class='ordline'>No orders yet. Place one from the Shop tab.</div></div>";
    return;
  }
  list.sort((a, b) => b.id - a.id);
  for (const o of list) {
    const card = document.createElement("div");
    card.className = "card";
    reveal(card);
    const idx = FLOW.indexOf(o.status);
    const steps = FLOW.map((s, i) => `<div class="${i < idx ? "done" : i === idx && o.status !== "completed" ? "now" : ""}"></div>`).join("");
    const items = o.items.map((i) => `${esc(i.name)} × ${i.qty}`).join(", ");
    card.innerHTML = `<div class="ordline"><b>Order #${o.id}</b> &middot; ${esc(items)}<br>Total: <b>${esc(o.total_usdc)} test USDC</b> &middot; Status: <b>${esc(o.status)}</b><br>Escrow: <b>${escrowName(o.escrow_status)}</b> <span class="mono">${o.escrow_tx ? esc(o.escrow_tx.slice(0, 16)) + "…" : ""}</span></div>
      <div class="steps">${steps}</div>
      <div class="small">${FLOW.join(" → ")}</div>
      <div class="actions" data-order="${o.id}"></div>
      <div class="small escrow-live" data-escrow="${o.id}"></div>`;
    wrap.appendChild(card);
    const actions = card.querySelector(".actions");
    const addBtn = (label, action, cls = "") => {
      const b = document.createElement("button");
      b.className = "btn " + cls; b.textContent = label;
      b.onclick = async () => { await doAction(o.id, action, card); };
      actions.appendChild(b);
    };
    // Buttons offered follow the API state machine and the current role.
    if (role === "vendor" && o.status === "created") { addBtn("Accept", "accept"); addBtn("Reject", "reject", "danger"); }
    if (role === "buyer" && o.status === "accepted") addBtn("Fund escrow", "fund");
    if (role === "vendor" && o.status === "funded") addBtn("Start cooking", "preparing");
    if (role === "vendor" && o.status === "preparing") addBtn("Ready", "ready");
    if (role === "vendor" && o.status === "ready") addBtn("Dispatched", "dispatched");
    if (role === "buyer" && o.status === "dispatched") addBtn("Confirm delivery — release payment", "confirm");
    if (role === "buyer" && ["created", "accepted", "funded"].includes(o.status)) addBtn("Cancel", "cancel", "danger");
    if (role === "admin" && o.status === "funded") addBtn("Refund (admin)", "refund", "danger");
    if (o.escrow_status !== null) {
      try {
        const live = await api(`/orders/${o.id}/escrow`);
        const el = card.querySelector(".escrow-live");
        if (live.escrow) el.textContent = `On-chain now: order ${live.escrow.orderId}, amount ${live.escrow.amount} stroops, status ${live.escrow.status} (${escrowName(live.escrow.status)}).`;
      } catch { /* escrow read is best-effort here; the stored status is shown above */ }
    }
  }
}

async function doAction(orderId, action, card) {
  try {
    await api(`/orders/${orderId}/${action}`, { method: "POST", body: JSON.stringify({ caller_id: callerId() }) });
    loadOrders();
    if (role === "vendor") loadVendor();
  } catch (e) {
    const n = document.createElement("div");
    n.className = "notice r";
    n.innerHTML = `<b>${esc(action)} failed.</b> ${esc(e.message)}`;
    card.appendChild(n);
  }
}

async function loadVendor() {
  const card = $("#vendor-card");
  let ready = null, menu = null;
  try { ready = await api(`/vendors/${CFG.vendor.id}/usdc-ready`); } catch { ready = null; }
  try { menu = await api(`/vendors/${CFG.vendor.id}/menu`); } catch { menu = null; }
  $("#vendor-status").textContent = menu ? (menu.available ? "Open — taking orders" : "Closed — not taking orders") : "Not set up yet";
  card.innerHTML = `<div class="card"><div class="vcard"><img src="${IMAGES.jollof}" alt="">
    <div><div class="vn">${esc(CFG.vendor.name)}</div><div class="vm">Vendor account &middot; Main Campus</div>
    ${ready === null ? `<span class="badge n">Not set up yet</span>`
      : ready.usdc_ready ? `<span class="badge g">USDC ready — balance ${esc(ready.trustline.balance || "?")} test USDC</span>`
      : `<span class="badge a">Not USDC ready — orders will be blocked</span>`}</div></div>
    ${ready && !ready.usdc_ready && ready.enable_usdc_payments ? `<div class="notice a" style="margin:10px 0 0"><b>Enable USDC payments.</b> ${esc(ready.enable_usdc_payments.message)}<br>Issuer: <code>${esc(ready.enable_usdc_payments.issuer)}</code> &middot; ChangeTrust from your own wallet &middot; 0.5 XLM reserve.</div>` : ""}
    <div class="small" style="margin-top:8px">Menu on the API: ${menu ? menu.items.map((i) => esc(i.name) + " " + esc(i.price_usdc)).join(", ") || "none" : "—"}</div></div>`;
  const wrap = $("#vendor-orders");
  let list = [];
  try { list = await api(`/orders?vendor_id=${CFG.vendor.id}`); } catch { list = []; }
  wrap.innerHTML = list.length ? "" : "<div class='card'><div class='ordline'>No orders yet.</div></div>";
  for (const o of list.sort((a, b) => b.id - a.id)) {
    const c = document.createElement("div");
    c.className = "card";
    reveal(c);
    c.innerHTML = `<div class="ordline"><b>Order #${o.id}</b> — ${o.items.map((i) => esc(i.name) + " × " + i.qty).join(", ")}<br>Total ${esc(o.total_usdc)} test USDC &middot; <b>${esc(o.status)}</b> &middot; escrow ${escrowName(o.escrow_status)}</div>`;
    wrap.appendChild(c);
  }
}

$("#menu-save").onclick = async () => {
  const lines = $("#menu-edit").value.split("\n").map((l) => l.trim()).filter(Boolean);
  const items = lines.map((l, i) => {
    const [name, price] = l.split("|").map((s) => s.trim());
    return { id: "item-" + (i + 1), name, price_usdc: price, available: true };
  });
  try {
    await api(`/vendors/${CFG.vendor.id}/menu`, { method: "POST", body: JSON.stringify({ items }) });
    $("#menu-result").textContent = "Menu saved — " + items.length + " items.";
    loadMenu(CFG.vendor.id, CFG.vendor.name);
  } catch (e) { $("#menu-result").textContent = "Save failed: " + e.message; }
};
$("#avail-toggle").onclick = async () => {
  try {
    const m = await api(`/vendors/${CFG.vendor.id}/menu`);
    const next = !m.available;
    await api(`/vendors/${CFG.vendor.id}/availability`, { method: "POST", body: JSON.stringify({ available: next }) });
    $("#avail-toggle").textContent = next ? "Set unavailable" : "Set available";
    $("#menu-result").textContent = next ? "Vendor is now available." : "Vendor is now unavailable.";
    loadVendor();
  } catch (e) { $("#menu-result").textContent = "Failed: " + e.message; }
};

$("#setup-btn").onclick = async () => {
  const out = $("#setup-result");
  out.textContent = "Setting up…";
  const users = [CFG.buyer, CFG.vendor, CFG.admin, CFG.noTrustVendor];
  const roles = { [CFG.buyer.id]: "buyer", [CFG.vendor.id]: "vendor", [CFG.admin.id]: "admin", [CFG.noTrustVendor.id]: "vendor" };
  const done = [];
  for (const u of users) {
    try {
      await api("/users", { method: "POST", body: JSON.stringify({ id: u.id, name: u.name, role: roles[u.id], stellar_address: u.stellarAddress }) });
      done.push(u.name + " created");
    } catch (e) { done.push(u.name + (e.status === 409 ? " already exists" : " failed: " + e.message)); }
  }
  try {
    await api(`/vendors/${CFG.vendor.id}/menu`, { method: "POST", body: JSON.stringify({ items: [
      { id: "item-1", name: "Jollof Rice + Chicken", price_usdc: "1.50", available: true },
      { id: "item-2", name: "Fried Rice + Chicken", price_usdc: "1.00", available: true },
      { id: "item-3", name: "Shawarma", price_usdc: "2.00", available: true },
      { id: "item-4", name: "Amala + Egusi", price_usdc: "1.20", available: true },
    ] }) });
    done.push("Mama Ndi menu set (4 items)");
    await api(`/vendors/${CFG.noTrustVendor.id}/menu`, { method: "POST", body: JSON.stringify({ items: [
      { id: "item-1", name: "Jollof Rice + Chicken", price_usdc: "1.50", available: true },
    ] }) });
    done.push("No-trustline vendor menu set");
  } catch (e) { done.push("Menu failed: " + e.message); }
  out.textContent = done.join(" · ");
  loadVendors();
  loadMenu(CFG.vendor.id, CFG.vendor.name);
};

loadHealth();
loadVendors();
loadMenu(CFG.vendor.id, CFG.vendor.name);
