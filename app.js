"use strict";
/* TrekCan Owner Dashboard — real-web front end.
   Plain JS, no build step. Talks to the TrekCan Supabase project ONLY
   through the dash_* RPC functions (the publishable key below can call
   those and nothing else — the dash_* tables are RLS-locked with no
   direct access). All PIN / authenticator / invite / role logic runs
   server-side in Postgres; this file only renders what the server
   returns and sends what the person types. */

const SB_URL = "https://vsgkstedalolmabeyfor.supabase.co";
const SB_KEY = "sb_publishable_i-ni7Gz6G4xNa-aK2c5dQg_ij-dUh55";

const EDITIONS = ["Semi Truck", "Gas & Diesel", "RV", "EV", "Motorcycle", "Fleet"];
const OCCUPYING = ["free_prelaunch", "paid_active", "paused"];
const TOTAL_SLOTS = ALL_CA_REGIONS.length * 3;

const STATUS_META = {
  prospect:       { label: "Prospect",        color: "#a8b8b3", bg: "rgba(168,184,179,.14)" },
  free_prelaunch: { label: "Free pre-launch", color: "#6fc3df", bg: "rgba(111,195,223,.14)" },
  paid_active:    { label: "Paid active",     color: "#3ddc97", bg: "rgba(61,220,151,.14)" },
  paused:         { label: "Paused",          color: "#ffb020", bg: "rgba(255,176,32,.14)" },
  expired:        { label: "Expired",         color: "#ff6b6b", bg: "rgba(255,107,107,.12)" },
};
const APP_META = {
  trekcan:  { name: "TrekCan",  prefix: "TREK" },
  gatecan:  { name: "GateCan",  prefix: "GATE" },
  vaultcan: { name: "VaultCan", prefix: "VAULT" },
};

/* ---------------- helpers ---------------- */
const $app = document.getElementById("app");
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function money(cents) {
  if (cents == null) return "—";
  return "$" + (cents / 100).toLocaleString("en-CA", {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2,
  });
}
function moneyUSD(cents) { return money(cents).replace("$", "$"); }
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function daysUntil(date) {
  const a = new Date(`${todayStr()}T00:00:00`).getTime();
  const b = new Date(`${date}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}
function fmtDate(date) {
  if (!date) return "—";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}
function fmtDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
}
function isOverdue(p) { return !p.paidAt && daysUntil(p.dueDate) < 0; }
function pill(status) {
  const m = STATUS_META[status] || STATUS_META.prospect;
  return `<span class="pill" style="color:${m.color};background:${m.bg}">${m.label}</span>`;
}
async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) { const old = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = old; }, 2500); }
    return true;
  } catch { return false; }
}

/* ---------------- RPC client ---------------- */
async function rpc(fn, args) {
  let res;
  try {
    res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: SB_KEY,
        Authorization: `Bearer ${SB_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args || {}),
    });
  } catch {
    throw new Error("Couldn't reach the dashboard server. Check your connection and try again.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (body && (body.message || body.details || body.hint)) || `Request failed (${res.status})`;
    throw new Error(String(msg).replace(/\s+/g, " ").trim());
  }
  return body;
}

/* ---------------- session + auto-lock ----------------
   The server session lasts 8 hours; the token is kept in localStorage so
   an app restart doesn't fake an absence. Auto-lock: leaving for more
   than 10 minutes, or 10 minutes untouched, re-locks this screen locally
   (the server session is left alone — unlocking again is PIN + code).
   "Lock now" is deliberate: it revokes the session server-side. */
const AUTO_LOCK_MS = 10 * 60_000;
let sessionToken = "";
try {
  sessionToken = localStorage.getItem("tdash_token") ?? sessionStorage.getItem("tdash_token") ?? "";
  if (sessionToken) localStorage.setItem("tdash_token", sessionToken);
} catch { sessionToken = ""; }

function stampLastSeen() { try { localStorage.setItem("tdash_last_seen", String(Date.now())); } catch {} }
function readLastSeen() {
  try {
    const v = Number(localStorage.getItem("tdash_last_seen") ?? 0);
    if (v) return v;
    return Number(sessionStorage.getItem("tdash_last_seen") ?? 0);
  } catch { return 0; }
}
function setSessionToken(token) {
  sessionToken = token;
  try {
    if (token) localStorage.setItem("tdash_token", token); else localStorage.removeItem("tdash_token");
    sessionStorage.removeItem("tdash_token");
  } catch {}
  if (token) stampLastSeen();
}

let initialLockNotice = "";
let initialAwayLocked = false;
if (sessionToken) {
  const lastSeen = readLastSeen();
  if (lastSeen && Date.now() - lastSeen > AUTO_LOCK_MS) {
    initialAwayLocked = true;
    initialLockNotice = "Locked itself because you left the app — you don't need to log out. Unlock to get back in.";
  }
}

let awayLocked = initialAwayLocked;
let lockNotice = initialLockNotice;
let stopAutoLock = null;

function startAutoLock() {
  stopAutoLockWatch();
  let lastActivity = Date.now();
  let hiddenAt = 0;
  const onActivity = () => { lastActivity = Date.now(); stampLastSeen(); };
  const onVisibility = () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); stampLastSeen(); }
    else if (hiddenAt) {
      const away = Date.now() - hiddenAt; hiddenAt = 0;
      if (away > AUTO_LOCK_MS) return localLock("away");
      stampLastSeen();
    }
  };
  const onPageHide = () => stampLastSeen();
  const tick = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - lastActivity > AUTO_LOCK_MS) localLock("idle");
    else stampLastSeen();
  }, 15000);
  window.addEventListener("pointerdown", onActivity);
  window.addEventListener("keydown", onActivity);
  window.addEventListener("touchstart", onActivity, { passive: true });
  window.addEventListener("wheel", onActivity, { passive: true });
  window.addEventListener("scroll", onActivity, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  stopAutoLock = () => {
    clearInterval(tick);
    window.removeEventListener("pointerdown", onActivity);
    window.removeEventListener("keydown", onActivity);
    window.removeEventListener("touchstart", onActivity);
    window.removeEventListener("wheel", onActivity);
    window.removeEventListener("scroll", onActivity);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
  };
}
function stopAutoLockWatch() { if (stopAutoLock) { stopAutoLock(); stopAutoLock = null; } }

function localLock(reason) {
  stopAutoLockWatch();
  awayLocked = true;
  lockNotice = reason === "idle"
    ? "Locked itself after 10 minutes untouched — you don't need to log out. Unlock to get back in."
    : "Locked itself because you left the app — you don't need to log out. Unlock to get back in.";
  renderUnlock(lockNotice);
}
async function lockNow() {
  const token = sessionToken;
  stopAutoLockWatch();
  setSessionToken("");
  awayLocked = false;
  if (token) { try { await rpc("dash_lock_now", { p_token: token }); } catch {} }
  lockNotice = "Locked. Unlock to get back in.";
  renderUnlock(lockNotice);
}

/* ---------------- app state ---------------- */
const S = {
  role: "owner", memberName: "", roles: [],
  data: null, tab: "overview", country: "CA",
  live: {},            // slug -> live stats state
  alerts: null,        // dash_list_alerts payload
  sponsorFilter: "all", sponsorSearch: "",
  paymentFilter: "all",
  slotProvince: "All", slotSearch: "",
  promoFilter: "All", promoSearch: "",
  usSearch: "", usTier: "All",
  accessPreview: "accountant",
};

function stats(data) {
  const byStatus = (s) => data.sponsors.filter((x) => x.status === s);
  const occupying = data.sponsors.filter((x) => OCCUPYING.includes(x.status) && x.slot != null && x.region);
  const paidMonthly = byStatus("paid_active").reduce((sum, x) => sum + (x.monthlyRateCents ?? 0), 0);
  const contractedMonthly = occupying.reduce((sum, x) => sum + (x.monthlyRateCents ?? 0), 0);
  const collected = data.payments.filter((p) => p.paidAt).reduce((s, p) => s + p.amountCents, 0);
  const outstanding = data.payments.filter((p) => !p.paidAt).reduce((s, p) => s + p.amountCents, 0);
  const overdue = data.payments.filter(isOverdue);
  const expiring = data.sponsors
    .filter((x) => x.contractEnd && OCCUPYING.includes(x.status) && daysUntil(x.contractEnd) <= 60)
    .sort((a, b) => (a.contractEnd ?? "").localeCompare(b.contractEnd ?? ""));
  const subsTotal = EDITIONS.reduce((s, e) => s + (data.subscribers[e] ?? 0), 0);
  return { byStatus, occupying, paidMonthly, contractedMonthly, collected, outstanding, overdue, expiring, subsTotal };
}

function normalizeDashboard(raw) {
  return {
    sponsors: (raw.sponsors || []).map((s) => ({
      id: s.id, company: s.company, category: s.category, region: s.region,
      editions: s.editions, slot: s.slot, status: s.status,
      monthlyRateCents: s.monthly_rate_cents, contractStart: s.contract_start,
      contractEnd: s.contract_end, contact: s.contact, notes: s.notes,
    })),
    payments: (raw.payments || []).map((p) => ({
      id: p.id, sponsorId: p.sponsor_id, dueDate: p.due_date,
      amountCents: p.amount_cents, paidAt: p.paid_at, note: p.note,
    })),
    launchDate: raw.launch_date ?? null,
    subscribers: raw.subscribers || {},
    apps: raw.apps || [],
    promoCodes: (raw.promo_codes || []).map((c) => ({
      id: c.id, code: c.code, campaign: c.campaign, app: c.app, edition: c.edition,
      benefitType: c.benefit_type, benefitValue: c.benefit_value, maxUses: c.max_uses,
      usedCount: c.used_count, expiresOn: c.expires_on, sentTo: c.sent_to,
      status: c.status, notes: c.notes,
    })),
    countries: raw.countries || [],
  };
}

async function loadDashboard() {
  const raw = await rpc("dash_get_dashboard", { p_token: sessionToken });
  S.data = normalizeDashboard(raw);
}

/* ---------------- lock shell ---------------- */
function lockShell(title, inner) {
  stopAutoLockWatch();
  $app.innerHTML = `
  <div class="lock-shell">
    <div class="lock-card">
      <div class="lock-icon">🔒</div>
      <h1>${esc(title)}</h1>
      ${inner}
    </div>
    <p class="foot" style="margin-top:1.5rem">TrekCan Owner Dashboard — owner and invited team members only.</p>
  </div>`;
  window.scrollTo(0, 0);
}
function errBox(id) { return `<p id="${id}" class="err" role="alert" style="margin-top:.75rem"></p>`; }
function setErr(id, msg) { const el = document.getElementById(id); if (el) el.textContent = msg || ""; }

/* ---------------- first-time owner setup ---------------- */
const setupState = { secret: null, step: 1, recovery: null };

function renderSetupLock() {
  setupState.secret = (() => { try { return sessionStorage.getItem("tdash_setup_key"); } catch { return null; } })();
  setupState.step = setupState.secret ? 2 : 1;
  setupState.recovery = null;
  drawSetupStep();
}
function saveSetupSecret(v) {
  setupState.secret = v;
  try { if (v) sessionStorage.setItem("tdash_setup_key", v); else sessionStorage.removeItem("tdash_setup_key"); } catch {}
}
function drawSetupStep() {
  if (setupState.recovery) {
    lockShell("Save your recovery codes", `
      <p class="dim" style="margin-top:1rem">Your lock is on: <strong style="color:var(--text)">PIN + authenticator code</strong> every time.
      These 8 codes are your backup if you lose your phone — each works once, in place of the authenticator code.
      Write them down somewhere safe. They won't be shown again.</p>
      <ul class="recovery-grid">${setupState.recovery.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      <button type="button" class="btn btn-ghost" onclick="copyRecovery(this)">Copy codes</button>
      <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="finishSetup()">I saved them — open my dashboard</button>
      <p class="dim" style="margin-top:.75rem">Next, open <strong style="color:var(--text)">Security</strong> at the top any time you need to reset the lock.</p>`);
    return;
  }
  if (setupState.step === 1 || !setupState.secret) {
    lockShell("Set up your owner lock", `
      <p class="dim" style="margin-top:1rem">This dashboard runs your sponsors, payments and app connections, so it starts
      with a real lock: a <strong style="color:var(--text)">PIN</strong> (something you know) plus an
      <strong style="color:var(--text)">authenticator code</strong> (something you have — an app on your phone that
      makes a fresh 6-digit code every 30 seconds).</p>
      <p class="dim">Step 1 of 3: get your personal setup key.</p>
      <button type="button" class="btn btn-primary btn-big" id="setup-begin-btn" onclick="setupBegin()">Get my setup key</button>
      ${errBox("setup-err")}`);
    return;
  }
  if (setupState.step === 2) {
    const grouped = setupState.secret.replace(/(.{4})/g, "$1 ").trim();
    lockShell("Add the key to your authenticator app", `
      <p class="dim" style="margin-top:1rem">Step 2 of 3: the dashboard can stay on this computer — the code lives on
      your phone. In your authenticator app (Google Authenticator, Microsoft Authenticator, Authy — any of them),
      add a new account and <strong style="color:var(--text)">scan this QR code</strong>:</p>
      ${authQrHtml(setupState.otpauthUrl || ("otpauth://totp/TrekCan%20Owner:owner?secret=" + setupState.secret + "&issuer=TrekCan%20Dashboard"))}
      <p class="dim" style="margin-top:1rem">No camera handy? Choose <strong style="color:var(--text)">“Enter a setup key”</strong>
      in the app instead, name it anything you like, and type this key:</p>
      <p class="secret-box" style="margin-top:1rem">${esc(grouped)}</p>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.75rem">
        <button type="button" class="btn btn-ghost" onclick="copySetupSecret(this)">Copy key</button>
        <a class="btn btn-ghost" href="${esc(setupState.otpauthUrl || "#")}">Open in authenticator app</a>
      </div>
      <p class="dim small" style="margin-top:.75rem">Keep this key private — anyone with it can make your codes. It is not stored anywhere you can see it again after setup.</p>
      <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="setupToStep3()">I added it — next</button>
      ${errBox("setup-err")}`);
    return;
  }
  lockShell("Choose your PIN and prove the code", `
    <p class="dim" style="margin-top:1rem">Step 3 of 3: choose a PIN of at least 6 digits, then enter the 6-digit code
    your authenticator app is showing for this account right now.</p>
    <form onsubmit="return setupConfirm(event)">
      <div class="field" style="margin-top:1rem">
        <label class="lbl" for="setup-pin">New PIN (6+ digits)</label>
        <input class="inp" id="setup-pin" type="password" inputmode="numeric" autocomplete="new-password" required>
      </div>
      <div class="field">
        <label class="lbl" for="setup-pin2">Type the PIN again</label>
        <input class="inp" id="setup-pin2" type="password" inputmode="numeric" autocomplete="new-password" required>
      </div>
      <div class="field">
        <label class="lbl" for="setup-code">6-digit authenticator code</label>
        <input class="inp" id="setup-code" inputmode="numeric" autocomplete="one-time-code" required>
      </div>
      <button type="submit" class="btn btn-primary btn-big" id="setup-confirm-btn">Turn on my lock</button>
      <button type="button" class="btn btn-ghost" style="margin-top:.75rem" onclick="setupBackToStep2()">← Back to the QR code / setup key</button>
      ${errBox("setup-err")}
    </form>`);
}
async function setupBegin() {
  setErr("setup-err", "");
  const btn = document.getElementById("setup-begin-btn");
  if (btn) { btn.disabled = true; btn.textContent = "Getting your key…"; }
  try {
    const d = await rpc("dash_begin_lock_setup", {});
    saveSetupSecret(d.totp_secret);
    setupState.otpauthUrl = d.otpauth_url;
    setupState.step = 2;
    drawSetupStep();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = "Get my setup key"; }
    setErr("setup-err", e.message);
  }
}
function copySetupSecret(btn) { copyText(setupState.secret || "", btn); }
function copyRecovery(btn) { copyText((setupState.recovery || []).join("\n"), btn); }
function setupToStep3() { setupState.step = 3; drawSetupStep(); }
function setupBackToStep2() { setupState.step = 2; drawSetupStep(); }
async function setupConfirm(ev) {
  ev.preventDefault();
  const pin = document.getElementById("setup-pin").value.replace(/\D/g, "");
  const pin2 = document.getElementById("setup-pin2").value.replace(/\D/g, "");
  const code = document.getElementById("setup-code").value.trim();
  if (pin.length < 6) { setErr("setup-err", "Use a numeric PIN of at least 6 digits."); return false; }
  if (pin !== pin2) { setErr("setup-err", "The two PINs don't match. Type them again."); return false; }
  const btn = document.getElementById("setup-confirm-btn");
  btn.disabled = true; btn.textContent = "Turning on your lock…";
  try {
    const d = await rpc("dash_confirm_lock_setup", { p_pin: pin, p_totp_secret: setupState.secret, p_code: code });
    saveSetupSecret(null);
    setSessionToken(d.token);
    setupState.recovery = d.recovery_codes;
    drawSetupStep();
  } catch (e) {
    btn.disabled = false; btn.textContent = "Turn on my lock";
    setErr("setup-err", e.message);
  }
  return false;
}
async function finishSetup() {
  setupState.recovery = null;
  await enterDashboard();
}

/* ---------------- unlock screen (owner / member / invite modes) ---------------- */
let unlockMode = "owner";
function renderUnlock(notice) {
  stopAutoLockWatch();
  unlockMode = "owner";
  drawUnlock(notice || "");
}
function drawUnlock(notice) {
  if (unlockMode === "invite") {
    lockShell("Set up with your invite code", `
      <p class="dim" style="margin-top:1rem">The owner invited you to this dashboard and gave you an
      <strong style="color:var(--text)">invite code</strong>. Enter it here and you'll set up your own login —
      your own PIN + authenticator, never the owner's.</p>
      <form onsubmit="return inviteEntry(event)">
        <div class="field" style="margin-top:1rem">
          <label class="lbl" for="invite-code-entry">Invite code</label>
          <input class="inp" id="invite-code-entry" style="text-transform:uppercase" autocomplete="off" required>
        </div>
        <button type="submit" class="btn btn-primary btn-big">Continue</button>
        ${errBox("unlock-err")}
      </form>
      <div class="mode-links">
        <button type="button" class="btn btn-ghost" onclick="switchUnlockMode('owner')">← Back to owner unlock</button>
      </div>`);
    return;
  }
  if (unlockMode === "member") {
    lockShell("Team member sign-in", `
      <p class="dim" style="margin-top:1rem">Sign in with the login you set up from your invite — not the owner's.
      A recovery code works in place of the 6-digit code. You'll only see the parts of the dashboard your role allows.</p>
      <form onsubmit="return memberUnlock(event)">
        <div class="field" style="margin-top:1rem">
          <label class="lbl" for="member-email">Your email</label>
          <input class="inp" id="member-email" type="email" autocomplete="username" required>
        </div>
        <div class="field">
          <label class="lbl" for="member-pin">Your PIN</label>
          <input class="inp" id="member-pin" type="password" inputmode="numeric" autocomplete="current-password" required>
        </div>
        <div class="field">
          <label class="lbl" for="member-code">6-digit authenticator code (or recovery code)</label>
          <input class="inp" id="member-code" autocomplete="one-time-code" required>
        </div>
        <button type="submit" class="btn btn-primary btn-big" id="member-unlock-btn">Sign in</button>
        ${errBox("unlock-err")}
      </form>
      <div class="mode-links">
        <button type="button" class="btn btn-ghost" onclick="switchUnlockMode('owner')">← Back to owner unlock</button>
      </div>`);
    return;
  }
  lockShell("Owner unlock", `
    ${notice ? `<p class="note-box" style="margin-top:1rem"><span>🔒</span><span>${esc(notice)}</span></p>` : ""}
    <p class="dim" style="margin-top:1rem">This dashboard is locked. Unlock with your
    <strong style="color:var(--text)">PIN + authenticator code</strong> — both, every time.</p>
    <form onsubmit="return ownerUnlock(event)">
      <div class="field" style="margin-top:1rem">
        <label class="lbl" for="unlock-pin">Owner PIN</label>
        <input class="inp" id="unlock-pin" type="password" inputmode="numeric" autocomplete="current-password" required>
      </div>
      <div class="field">
        <label class="lbl" for="unlock-code">6-digit authenticator code (or recovery code)</label>
        <input class="inp" id="unlock-code" autocomplete="one-time-code" required>
      </div>
      <button type="submit" class="btn btn-primary btn-big" id="owner-unlock-btn">Unlock</button>
      ${errBox("unlock-err")}
    </form>
    <p class="dim small" style="margin-top:1rem">It locks itself 10 minutes after you leave, or after 10 minutes untouched — you don't need to log out.</p>
    <div class="mode-links">
      <button type="button" class="btn btn-ghost" onclick="switchUnlockMode('invite')">🔑 Have an invite code? Set up your login</button>
      <button type="button" class="btn btn-ghost" onclick="switchUnlockMode('member')">👥 Team member? Sign in with your own login</button>
    </div>`);
}
function switchUnlockMode(m) { unlockMode = m; drawUnlock(""); }
async function ownerUnlock(ev) {
  ev.preventDefault();
  const pin = document.getElementById("unlock-pin").value.replace(/\D/g, "");
  const code = document.getElementById("unlock-code").value.trim();
  const btn = document.getElementById("owner-unlock-btn");
  btn.disabled = true; btn.textContent = "Unlocking…";
  try {
    const d = await rpc("dash_unlock", { p_pin: pin, p_code: code });
    setSessionToken(d.token);
    awayLocked = false;
    await enterDashboard();
  } catch (e) {
    btn.disabled = false; btn.textContent = "Unlock";
    setErr("unlock-err", e.message);
  }
  return false;
}
async function memberUnlock(ev) {
  ev.preventDefault();
  const email = document.getElementById("member-email").value.trim();
  const pin = document.getElementById("member-pin").value.replace(/\D/g, "");
  const code = document.getElementById("member-code").value.trim();
  const btn = document.getElementById("member-unlock-btn");
  btn.disabled = true; btn.textContent = "Signing in…";
  try {
    const d = await rpc("dash_member_unlock", { p_email: email, p_pin: pin, p_code: code });
    setSessionToken(d.token);
    awayLocked = false;
    await enterDashboard();
  } catch (e) {
    btn.disabled = false; btn.textContent = "Sign in";
    setErr("unlock-err", e.message);
  }
  return false;
}
function inviteEntry(ev) {
  ev.preventDefault();
  const c = document.getElementById("invite-code-entry").value.trim().toUpperCase();
  if (!c) { setErr("unlock-err", "Enter the invite code the owner gave you."); return false; }
  renderMemberSetup(c);
  return false;
}

/* ---------------- member setup (from invite code) ---------------- */
const memberSetup = { code: "", info: null, secret: null, step: 1, recovery: null, role: "" };

async function renderMemberSetup(code) {
  memberSetup.code = code;
  memberSetup.secret = null;
  memberSetup.step = 1;
  memberSetup.recovery = null;
  lockShell("Setting up your login", `<p class="dim" style="margin-top:1rem">Checking your invite code…</p>`);
  try {
    const info = await rpc("dash_invite_info", { p_invite_code: code });
    memberSetup.info = info;
    if (!info.found) {
      lockShell("Invite code not found", `
        <p class="dim" style="margin-top:1rem">That invite code doesn't match any invite. Check the code the owner gave you and try again.</p>
        <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="renderUnlock('')">Back to unlock</button>`);
      return;
    }
    if (info.status === "revoked") {
      lockShell("Invite revoked", `
        <p class="dim" style="margin-top:1rem">This invite was revoked by the owner. Ask them for a new invite if this is a mistake.</p>
        <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="renderUnlock('')">Back to unlock</button>`);
      return;
    }
    if (info.status === "active") {
      lockShell("Already set up", `
        <p class="dim" style="margin-top:1rem">Your login is already set up — sign in with your PIN + authenticator code instead.</p>
        <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="switchToMemberSignIn()">Go to team member sign-in</button>`);
      return;
    }
    drawMemberSetupStep();
  } catch (e) {
    lockShell("Something went wrong", `
      <p class="err" style="margin-top:1rem">${esc(e.message)}</p>
      <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="renderUnlock('')">Back to unlock</button>`);
  }
}

/* QR for authenticator setup: dashboard on a computer, phone scans the
   screen. Generated locally (qrcode.js) — the setup key never leaves
   this page. Manual key entry below stays as the fallback. */
function authQrHtml(otpauthUrl) {
  try {
    const qr = qrcode(0, "M");
    qr.addData(otpauthUrl);
    qr.make();
    return `<div class="qr-box" role="img" aria-label="QR code to scan with your authenticator app">${qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div>`;
  } catch (e) { return ""; }
}
function memberOtpauthUrl() {
  const label = encodeURIComponent("TrekCan Dashboard:" + (memberSetup.info.name || "Team member"));
  return `otpauth://totp/${label}?secret=${memberSetup.secret}&issuer=${encodeURIComponent("TrekCan Dashboard")}`;
}

function switchToMemberSignIn() { unlockMode = "member"; drawUnlock(""); }
function drawMemberSetupStep() {
  const info = memberSetup.info;
  const roleLabel = info.role === "manager" ? "Manager" : "Accountant";
  if (memberSetup.recovery) {
    lockShell("Save your recovery codes", `
      <p class="dim" style="margin-top:1rem">Your login is on: <strong style="color:var(--text)">PIN + authenticator code</strong> every time.
      These 8 codes are your backup if you lose your phone — each works once, in place of the authenticator code.
      Write them down somewhere safe. They won't be shown again.</p>
      <ul class="recovery-grid">${memberSetup.recovery.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      <button type="button" class="btn btn-ghost" onclick="copyRecoveryMember(this)">Copy codes</button>
      <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="finishMemberSetup()">I saved them — open my dashboard</button>`);
    return;
  }
  if (memberSetup.step === 1 || !memberSetup.secret) {
    lockShell(`Welcome, ${esc(info.name)}`, `
      <p class="dim" style="margin-top:1rem">The owner invited you as a <strong style="color:var(--text)">${roleLabel}</strong>.
      You'll set up your own lock: a <strong style="color:var(--text)">PIN</strong> plus an
      <strong style="color:var(--text)">authenticator code</strong> from an app on your phone — the dashboard
      itself works fine on a computer; your phone just shows the 6-digit code when you sign in.</p>
      <p class="dim">Step 1 of 3: get your personal setup key.</p>
      <button type="button" class="btn btn-primary btn-big" id="ms-begin-btn" onclick="memberSetupBegin()">Get my setup key</button>
      ${errBox("ms-err")}
      <div class="mode-links">
        <button type="button" class="btn btn-ghost" onclick="renderUnlock('')">Cancel</button>
      </div>`);
    return;
  }
  if (memberSetup.step === 2) {
    const grouped = memberSetup.secret.replace(/(.{4})/g, "$1 ").trim();
    lockShell("Add the key to your authenticator app", `
      <p class="dim" style="margin-top:1rem">Step 2 of 3: the dashboard can stay on this computer — the code lives on
      your phone. In your authenticator app (Google Authenticator, Microsoft Authenticator, Authy — any of them),
      add a new account and <strong style="color:var(--text)">scan this QR code</strong> with your phone:</p>
      ${authQrHtml(memberOtpauthUrl())}
      <p class="dim" style="margin-top:1rem">No camera handy? Choose <strong style="color:var(--text)">“Enter a setup key”</strong>
      in the app instead and type this key:</p>
      <p class="secret-box" style="margin-top:1rem">${esc(grouped)}</p>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.75rem">
        <button type="button" class="btn btn-ghost" onclick="copyMemberSecret(this)">Copy key</button>
      </div>
      <p class="dim small" style="margin-top:.75rem">Keep this key private — anyone with it can make your codes.</p>
      <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="memberSetupToStep3()">I added it — next</button>
      ${errBox("ms-err")}`);
    return;
  }
  lockShell("Choose your PIN and prove the code", `
    <p class="dim" style="margin-top:1rem">Step 3 of 3: choose a PIN of at least 6 digits, then enter the 6-digit code
    your authenticator app is showing for this account right now.</p>
    <form onsubmit="return memberSetupConfirm(event)">
      <div class="field" style="margin-top:1rem">
        <label class="lbl" for="ms-pin">New PIN (6+ digits)</label>
        <input class="inp" id="ms-pin" type="password" inputmode="numeric" autocomplete="new-password" required>
      </div>
      <div class="field">
        <label class="lbl" for="ms-pin2">Type the PIN again</label>
        <input class="inp" id="ms-pin2" type="password" inputmode="numeric" autocomplete="new-password" required>
      </div>
      <div class="field">
        <label class="lbl" for="ms-code">6-digit authenticator code</label>
        <input class="inp" id="ms-code" inputmode="numeric" autocomplete="one-time-code" required>
      </div>
      <button type="submit" class="btn btn-primary btn-big" id="ms-confirm-btn">Turn on my login</button>
      <button type="button" class="btn btn-ghost" style="margin-top:.75rem" onclick="memberSetupBackToStep2()">← Back to the QR code / setup key</button>
      ${errBox("ms-err")}
    </form>`);
}
async function memberSetupBegin() {
  const btn = document.getElementById("ms-begin-btn");
  if (btn) { btn.disabled = true; btn.textContent = "Getting your key…"; }
  try {
    const d = await rpc("dash_begin_member_setup", { p_invite_code: memberSetup.code });
    memberSetup.secret = d.totp_secret;
    memberSetup.step = 2;
    drawMemberSetupStep();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = "Get my setup key"; }
    setErr("ms-err", e.message);
  }
}
function copyMemberSecret(btn) { copyText(memberSetup.secret || "", btn); }
function copyRecoveryMember(btn) { copyText((memberSetup.recovery || []).join("\n"), btn); }
function memberSetupToStep3() { memberSetup.step = 3; drawMemberSetupStep(); }
function memberSetupBackToStep2() { memberSetup.step = 2; drawMemberSetupStep(); }
async function memberSetupConfirm(ev) {
  ev.preventDefault();
  const pin = document.getElementById("ms-pin").value.replace(/\D/g, "");
  const pin2 = document.getElementById("ms-pin2").value.replace(/\D/g, "");
  const code = document.getElementById("ms-code").value.trim();
  if (pin.length < 6) { setErr("ms-err", "Use a numeric PIN of at least 6 digits."); return false; }
  if (pin !== pin2) { setErr("ms-err", "The two PINs don't match. Type them again."); return false; }
  const btn = document.getElementById("ms-confirm-btn");
  btn.disabled = true; btn.textContent = "Turning on your login…";
  try {
    const d = await rpc("dash_confirm_member_setup", {
      p_invite_code: memberSetup.code, p_pin: pin, p_totp_secret: memberSetup.secret, p_code: code,
    });
    setSessionToken(d.token);
    memberSetup.recovery = d.recovery_codes;
    memberSetup.role = d.role;
    drawMemberSetupStep();
  } catch (e) {
    btn.disabled = false; btn.textContent = "Turn on my login";
    setErr("ms-err", e.message);
  }
  return false;
}
async function finishMemberSetup() {
  memberSetup.recovery = null;
  try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch {}
  await enterDashboard();
}


/* ---------------- entering the dashboard ---------------- */
async function enterDashboard() {
  try {
    const st = await rpc("dash_lock_status", { p_token: sessionToken });
    if (!st.configured) { renderSetupLock(); return; }
    if (!st.unlocked) {
      setSessionToken("");
      renderUnlock("Your session ended — unlock with your PIN and code to get back in.");
      return;
    }
    S.role = st.role; S.memberName = st.member_name || ""; S.roles = st.roles || [];
    S.tab = S.role === "accountant" ? "payments" : "overview";
    S.country = "CA";
    await loadDashboard();
    stampLastSeen();
    renderDashboard();
    startAutoLock();
    refreshAlertsBadge();
    // Kick off live registration counts for every connected app.
    for (const app of S.data.apps) loadLiveStats(app.slug);
  } catch (e) {
    lockShell("Couldn't load the dashboard", `
      <p class="err" style="margin-top:1rem">${esc(e.message)}</p>
      <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="enterDashboard()">Try again</button>`);
  }
}

async function reloadDashboard(keepTab) {
  await loadDashboard();
  renderDashboard();
  refreshAlertsBadge();
}

/* ---------------- live registration counts ---------------- */
function parseLiveStats(raw) {
  if (!raw || typeof raw !== "object") return null;
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const total = num(raw.total_accounts);
  if (total == null) return null;
  const byEdition = {};
  if (raw.by_edition && typeof raw.by_edition === "object") {
    for (const [k, v] of Object.entries(raw.by_edition)) { const n = num(v); if (n != null) byEdition[k] = n; }
  }
  return {
    totalAccounts: total, confirmedAccounts: num(raw.confirmed_accounts) ?? 0,
    signups7d: num(raw.signups_7d) ?? 0, signups30d: num(raw.signups_30d) ?? 0, byEdition,
  };
}

async function loadLiveStats(slug) {
  const app = (S.data?.apps || []).find((a) => a.slug === slug);
  if (!app) return;
  const name = APP_META[slug]?.name || slug;
  S.live[slug] = { status: "checking", stats: null, statsAsOf: null, detail: "", host: app.host || "" };
  if (S.tab === "overview" && S.country === "CA") renderDashboard(false);
  try {
    const conn = await rpc("dash_live_connection", { p_token: sessionToken, p_app: slug });
    const cached = parseLiveStats(conn.cached_stats);
    const base = { host: conn.host || "", stats: cached, statsAsOf: conn.cached_asof || null };
    if (!conn.configured) {
      S.live[slug] = { ...base, status: "not_configured",
        detail: `${name} has no database connected yet. Add its Supabase project URL and publishable key when it has one, and its registrations will show here.` };
      return;
    }
    const headers = { apikey: conn.key, Authorization: `Bearer ${conn.key}`, "Content-Type": "application/json" };
    try {
      const health = await fetch(`${conn.url}/auth/v1/health`, { headers, signal: AbortSignal.timeout(8000) });
      if (!health.ok) {
        S.live[slug] = { ...base, status: "unreachable",
          detail: `Reached ${conn.host} but its login service answered ${health.status}. Showing the last good counts, if any.` };
        return;
      }
    } catch {
      S.live[slug] = { ...base, status: "unreachable",
        detail: `Could not reach ${conn.host} just now. Showing the last good counts, if any — tap Refresh to try again.` };
      return;
    }
    const rpcRes = await fetch(`${conn.url}/rest/v1/rpc/owner_stats`, {
      method: "POST", headers, body: JSON.stringify({ p_secret: conn.stats_secret }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!rpcRes) {
      S.live[slug] = { ...base, status: "unreachable",
        detail: `Connected to ${conn.host}, but the counts request didn't answer. Showing the last good counts, if any.` };
      return;
    }
    if (rpcRes.status === 404) {
      S.live[slug] = { ...base, status: "needs_setup",
        detail: `Connected to ${name}'s database (${conn.host}) — logins are live there. One last step: paste the short SQL below into that project's SQL Editor once, and registration counts will flow in automatically.` };
      return;
    }
    if (rpcRes.status === 400 || rpcRes.status === 401 || rpcRes.status === 403) {
      S.live[slug] = { ...base, status: "needs_setup",
        detail: `Connected to ${name}'s database (${conn.host}), but the counts function there doesn't match this dashboard's private key yet. Paste the SQL below into that project's SQL Editor once more, then tap Refresh.` };
      return;
    }
    if (!rpcRes.ok) {
      S.live[slug] = { ...base, status: "unreachable",
        detail: `Connected to ${conn.host}, but the counts request answered ${rpcRes.status}. Showing the last good counts, if any.` };
      return;
    }
    const rawStats = await rpcRes.json().catch(() => null);
    const parsed = parseLiveStats(rawStats);
    if (!parsed) {
      S.live[slug] = { ...base, status: "unreachable",
        detail: `Connected to ${conn.host}, but the counts came back in an unexpected shape. Showing the last good counts, if any.` };
      return;
    }
    const nowIso = new Date().toISOString();
    S.live[slug] = { status: "live", host: conn.host, stats: parsed, statsAsOf: nowIso,
      detail: `Live from ${name}'s database (${conn.host}). Counts only — no names or emails leave the app database.` };
    try { await rpc("dash_save_live_stats", { p_token: sessionToken, p_app: slug, p_stats: rawStats }); } catch {}
  } catch (e) {
    S.live[slug] = { status: "unreachable", stats: null, statsAsOf: null, host: app.host || "", detail: e.message };
  } finally {
    if (S.data && S.tab === "overview" && S.country === "CA") renderDashboard(false);
  }
}

/* ---------------- dashboard shell ---------------- */
const ALL_TABS = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "sponsors", label: "Sponsors", icon: "👥" },
  { id: "payments", label: "Payments", icon: "💳" },
  { id: "slots", label: "Slots", icon: "🗺" },
  { id: "promos", label: "Coupons", icon: "🎟" },
  { id: "ads", label: "Ads", icon: "📣" },
  { id: "vaultcan", label: "VaultCan", icon: "🏛" },
  { id: "access", label: "Access", icon: "🔑" },
  { id: "alerts", label: "Alerts", icon: "🛡" },
];
function visibleTabs() {
  if (S.role === "owner") return ALL_TABS;
  if (S.role === "manager") return ALL_TABS.filter((t) => ["overview", "sponsors", "slots", "promos", "ads", "vaultcan"].includes(t.id));
  return ALL_TABS.filter((t) => t.id === "payments");
}
function setTab(id) {
  S.tab = id;
  renderDashboard();
  if (id === "alerts") loadAlerts();
}
function setCountry(c) { S.country = c; renderDashboard(); }

async function refreshAlertsBadge() {
  if (S.role !== "owner") return;
  try {
    const d = await rpc("dash_list_alerts", { p_token: sessionToken });
    S.alerts = d;
    const banner = document.getElementById("alert-banner-slot");
    if (banner) banner.innerHTML = alertBannerHtml();
  } catch {}
}
function alertBannerHtml() {
  if (S.role !== "owner" || S.country !== "CA" || !S.alerts) return "";
  const pending = (S.alerts.alerts || []).filter((a) => a.needs_review);
  if (pending.length === 0) return "";
  return `
  <button type="button" class="panel alert-banner" onclick="openSecurityAlerts()" aria-label="Security alerts: ${pending.length} need your review. Open the Alerts section.">
    <span style="font-size:1.6rem">🛡</span>
    <span>
      <span class="t">Security alert — ${pending.length} item${pending.length === 1 ? "" : "s"} need${pending.length === 1 ? "s" : ""} your review</span>
      <span class="dim" style="display:block;margin-top:.15rem">${pending.map((a) => esc(a.title)).join(" · ")} — tap to open Security Alerts.</span>
    </span>
  </button>`;
}
function openSecurityAlerts() {
  S.tab = "alerts";
  renderDashboard();
  loadAlerts(true);
}

function renderDashboard(scrollTop = true) {
  const data = S.data;
  if (!data) return;
  const isOwner = S.role === "owner";
  const tabs = visibleTabs();
  if (!tabs.some((t) => t.id === S.tab)) S.tab = tabs[0].id;
  let body = "";
  if (S.country === "US") body = usSectionHtml();
  else if (S.country === "MX") body = mxSectionHtml();
  else {
    if (S.tab === "overview") body = overviewHtml();
    else if (S.tab === "sponsors") body = sponsorsHtml();
    else if (S.tab === "payments" && S.role !== "manager") body = paymentsHtml();
    else if (S.tab === "slots") body = slotMapHtml();
    else if (S.tab === "promos") body = promosHtml();
    else if (S.tab === "ads") body = adsHtml();
    else if (S.tab === "vaultcan") body = vaultcanHtml();
    else if (S.tab === "access" && isOwner) body = accessHtml();
    else if (S.tab === "alerts" && isOwner) body = alertsHtml();
  }
  $app.innerHTML = `
  <div class="wrap">
    <header class="top">
      <div class="logo">⛽</div>
      <div class="grow">
        <h1>TrekCan Owner</h1>
        <p class="dim" style="margin:.15rem 0 0;font-size:.92rem">
          <span class="accent" style="font-weight:700">🔒 ${isOwner ? "Owner only" : `${S.role === "manager" ? "Manager" : "Accountant"} · ${esc(S.memberName)}`}</span>
          <span> · </span>
          <span class="accent" style="font-weight:700">${data.launchDate ? `Launch ${fmtDate(data.launchDate)}` : "Pre-launch — not launched yet"}</span>
        </p>
      </div>
      <div style="display:flex;gap:.5rem;flex:none">
        ${isOwner ? `<button type="button" class="btn btn-ghost" onclick="openSecurity()">🛡 Security</button>` : ""}
        <button type="button" class="btn btn-outline" onclick="lockNow()">🔒 Lock now</button>
      </div>
    </header>
    <p class="autolock-note"><span style="color:var(--green)">🔒</span><span><strong style="color:var(--text)">Auto-lock is on.</strong>
      Leave the app for 10 minutes — or leave it untouched for 10 minutes — and it locks itself. You don't need to log out.</span></p>
    <div id="alert-banner-slot">${alertBannerHtml()}</div>
    <div class="country-row" role="group" aria-label="Country">
      ${[["CA", "🇨🇦 Canada · CAD", "Live structure"], ["US", "🇺🇸 United States · USD", "Planned"], ["MX", "🇲🇽 Mexico · MXN", "Later"]]
        .map(([code, label, note]) => `
          <button type="button" class="chip" aria-pressed="${S.country === code}" onclick="setCountry('${code}')">${label} <span style="opacity:.8">· ${note}</span></button>`).join("")}
      <span class="dim small">One dashboard for every country — amounts show in that country's currency.</span>
    </div>
    ${S.country === "CA" ? `
    <nav class="tabs" aria-label="Dashboard sections">
      <div class="tabbar ${tabs.length >= 9 ? "many" : ""}">
        ${tabs.map((t) => `
          <button type="button" class="tabbtn" aria-pressed="${S.tab === t.id}" onclick="setTab('${t.id}')">
            <span class="ic">${t.icon}</span>${t.label}
          </button>`).join("")}
      </div>
    </nav>` : ""}
    ${body}
    <footer class="foot">TrekCan Owner Dashboard · 18456585 Canada Inc.</footer>
  </div>
  <div id="modal-slot"></div>`;
  if (scrollTop) window.scrollTo(0, 0);
}

/* ---------------- overview ---------------- */
function overviewHtml() {
  const data = S.data;
  const s = stats(data);
  const warnings = s.expiring.length + s.overdue.length;
  const canSettings = S.role === "owner";
  const liveApps = data.apps.map((a) => S.live[a.slug]).filter(Boolean);
  const anyLive = liveApps.some((l) => l.status === "live");
  const liveTotal = liveApps.reduce((sum, l) => sum + (l.stats ? l.stats.totalAccounts : 0), 0);
  const cards = [
    {
      label: anyLive ? "Registered accounts · live" : "Subscribers",
      value: (anyLive ? liveTotal : s.subsTotal).toLocaleString("en-CA"),
      sub: anyLive ? "Counted live from your apps' databases below"
        : s.subsTotal === 0 ? "Not launched yet — live counts connect below" : "Manual counts across all 6 editions",
      color: "var(--blue)", action: canSettings ? "Update counts" : "", onclick: canSettings ? "openSettings()" : "",
    },
    {
      label: "Sponsor money / month · CAD", value: money(s.paidMonthly),
      sub: s.paidMonthly === 0 ? "No paid sponsors yet — free until launch" : `${money(s.contractedMonthly)}/mo contracted incl. free pre-launch`,
      color: "var(--green)", action: S.role === "manager" ? "" : "See payments",
      onclick: S.role === "manager" ? "" : "setTab('payments')",
    },
    {
      label: "Banner slots taken", value: `${s.occupying.length} / ${TOTAL_SLOTS}`,
      sub: `${s.byStatus("paid_active").length} paid · ${s.byStatus("free_prelaunch").length} free pre-launch · ${TOTAL_SLOTS - s.occupying.length} empty`,
      color: "var(--accent)", action: "See slot map", onclick: "setTab('slots')",
    },
    {
      label: "Warnings", value: String(warnings),
      sub: warnings === 0 ? "Nothing expiring or overdue" : `${s.expiring.length} contract(s) ending ≤60 days · ${s.overdue.length} overdue payment(s)`,
      color: warnings ? "var(--amber)" : "var(--dim)", action: "Review sponsors", onclick: "setTab('sponsors')",
    },
  ];
  return `
  <main>
    <div class="grid grid-cards" style="gap:.75rem">
      ${cards.map((c) => `
        <button type="button" class="stat" ${c.onclick ? `onclick="${c.onclick}"` : ""} style="box-shadow: inset 0 2px 0 ${c.color}">
          <span class="lab">${c.label}</span>
          <span class="val num" style="color:${c.color}">${esc(c.value)}</span>
          <span class="sub">${esc(c.sub)}</span>
          ${c.action ? `<span class="act" style="color:${c.color}">${c.action} →</span>` : ""}
        </button>`).join("")}
    </div>

    <section class="card" style="margin-top:1.5rem" aria-label="App registrations">
      <h2 class="plain">🗄 App registrations</h2>
      <p class="dim" style="margin-top:.4rem">This dashboard links to where each app's sign-ups live — TrekCan first, every future app gets its own
      section here feeding this same overview. Counts only: no names or emails ever leave an app's database.</p>
      <div style="margin-top:1rem;display:grid;gap:1rem">
        ${data.apps.map((app) => appRegistrationHtml(app)).join("")}
      </div>
    </section>

    ${(s.expiring.length > 0 || s.overdue.length > 0) ? `
    <section class="card" style="margin-top:1.5rem;border-color:rgba(255,176,32,.55);background:rgba(255,176,32,.07)" aria-label="Warnings">
      <h2 class="plain" style="color:var(--amber)">⚠ Needs your attention</h2>
      <ul class="clean" style="margin-top:.75rem;display:grid;gap:.6rem">
        ${s.overdue.map((p) => {
          const sp = data.sponsors.find((x) => x.id === p.sponsorId);
          return `<li><button type="button" class="btn btn-ghost" style="width:100%;justify-content:flex-start;text-align:left" onclick="${S.role === "manager" ? "setTab('sponsors')" : "setTab('payments')"}">
            <span><strong>${esc(sp?.company ?? "Sponsor")}</strong> — ${money(p.amountCents)} overdue since ${fmtDate(p.dueDate)}.
            <span style="color:var(--red-bright);font-weight:700">Banner should be paused until paid.</span></span></button></li>`;
        }).join("")}
        ${s.expiring.map((sp) => {
          const d = sp.contractEnd ? daysUntil(sp.contractEnd) : 0;
          return `<li><button type="button" class="btn btn-ghost" style="width:100%;justify-content:flex-start;text-align:left" onclick="openSponsorForm(${sp.id})">
            <span><strong>${esc(sp.company)}</strong> — contract ${d < 0
              ? `<span style="color:var(--red-bright);font-weight:700">ended ${fmtDate(sp.contractEnd)}</span>`
              : `ends ${fmtDate(sp.contractEnd)} (<span style="font-weight:700;color:${d <= 30 ? "var(--red-bright)" : "var(--amber)"}">${d} days${d <= 30 ? " — under 30!" : " — under 60"}</span>)`}.
            Start renewal talks or resell the slot.</span></button></li>`;
        }).join("")}
      </ul>
    </section>` : ""}

    <div class="grid grid-2" style="margin-top:1.5rem">
      <section class="card" aria-label="Sponsor pipeline">
        <h2 class="plain">Sponsor pipeline</h2>
        <ul class="clean" style="margin-top:.75rem;display:grid;gap:.5rem">
          ${Object.keys(STATUS_META).map((st) => `
            <li style="display:flex;justify-content:space-between;align-items:center;gap:.75rem">
              ${pill(st)}<span class="num" style="font-size:1.1rem;font-weight:700">${s.byStatus(st).length}</span>
            </li>`).join("")}
        </ul>
        <p class="dim" style="margin-top:1rem">Collected so far: <strong class="num" style="color:var(--text)">${money(s.collected)}</strong> ·
        Outstanding: <strong class="num" style="color:var(--text)">${money(s.outstanding)}</strong></p>
        <button type="button" class="btn btn-primary" style="margin-top:.75rem" onclick="setTab('sponsors')">Open sponsors</button>
      </section>

      <section class="card" aria-label="Subscribers by edition">
        <h2 class="plain">Subscribers by edition <span class="dim" style="font-size:.95rem;font-weight:700">(manual, until live edition counts land)</span></h2>
        <ul class="clean" style="margin-top:.75rem;display:grid;gap:.6rem">
          ${EDITIONS.map((e) => {
            const n = data.subscribers[e] ?? 0;
            const pct = s.subsTotal > 0 ? Math.round((n / s.subsTotal) * 100) : 0;
            return `<li>
              <div style="display:flex;justify-content:space-between"><span>${esc(e)}</span><span class="num" style="font-weight:700">${n.toLocaleString("en-CA")}</span></div>
              <div class="bar"><div style="width:${pct}%;background:var(--blue)"></div></div>
            </li>`;
          }).join("")}
        </ul>
        <p class="dim" style="margin-top:1rem">${data.launchDate
          ? `Launch day: ${fmtDate(data.launchDate)}${daysUntil(data.launchDate) >= 0 ? ` (${daysUntil(data.launchDate)} days away)` : ""}. First sponsor payments fall due that day.`
          : "No launch date set yet. Set one when it's firm — first sponsor payments fall due on launch day."}</p>
        ${canSettings ? `<button type="button" class="btn btn-outline" style="margin-top:.75rem" onclick="openSettings()">Set launch date & counts</button>` : ""}
      </section>
    </div>

    <section class="card" style="margin-top:1.5rem" aria-label="Founding sponsor terms">
      <h2 class="plain">📅 Founding sponsor terms</h2>
      <ul style="margin:.75rem 0 0;padding-left:1.4rem;color:var(--dim);display:grid;gap:.35rem">
        <li>Free banner placement from sign-up until launch day.</li>
        <li>Paid term starts on launch day, at the founding rate in the signed contract.</li>
        <li>First payment due launch day, upfront for the first month.</li>
        <li>Unpaid = banner paused. Either side can cancel before launch at no cost.</li>
        <li>Max 3 non-competing sponsors per region — fuel + tire + food, never rivals.</li>
      </ul>
    </section>
  </main>`;
}

const LIVE_STATUS_META = {
  live:           { label: "Live", color: "var(--green)", bg: "rgba(61,220,151,.14)" },
  needs_setup:    { label: "Connected — one step left", color: "var(--amber)", bg: "rgba(255,176,32,.14)" },
  unreachable:    { label: "Can't reach database", color: "var(--red-bright)", bg: "rgba(255,107,107,.12)" },
  not_configured: { label: "Not connected yet", color: "var(--dim)", bg: "rgba(168,184,179,.14)" },
  checking:       { label: "Checking…", color: "var(--dim)", bg: "rgba(168,184,179,.14)" },
};

function appRegistrationHtml(app) {
  const live = S.live[app.slug] || { status: "checking", stats: null, statsAsOf: null, detail: "", host: app.host || "" };
  const meta = LIVE_STATUS_META[live.status] || LIVE_STATUS_META.checking;
  const canConnect = S.role === "owner";
  const st = live.stats;
  return `
  <div class="plate" id="appreg-${app.slug}">
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:.6rem">
      <h3>${esc(app.name)}</h3>
      <span class="pill" style="color:${meta.color};background:${meta.bg}">${meta.label}</span>
      <span class="dim small">${esc(live.host || app.host || "No database yet")}</span>
      <button type="button" class="btn btn-ghost btn-sm" style="margin-left:auto" onclick="loadLiveStats('${app.slug}')">Refresh</button>
    </div>
    ${live.status === "checking" ? `<p class="dim" style="margin-top:.75rem">Checking ${esc(app.name)}'s database…</p>` : ""}
    ${st ? `
      <div class="grid grid-4" style="gap:.6rem;margin-top:.9rem">
        ${[["Total accounts", st.totalAccounts], ["Confirmed", st.confirmedAccounts], ["New · 7 days", st.signups7d], ["New · 30 days", st.signups30d]]
          .map(([lab, n]) => `<div class="plate" style="padding:.7rem"><span class="dim small" style="font-weight:700;text-transform:uppercase">${lab}</span><span class="num" style="display:block;font-size:1.5rem;font-weight:800">${Number(n).toLocaleString("en-CA")}</span></div>`).join("")}
      </div>
      ${Object.keys(st.byEdition).length ? `
      <ul class="clean" style="margin-top:.75rem;display:grid;gap:.3rem">
        ${Object.entries(st.byEdition).sort((a, b) => b[1] - a[1]).map(([e, n]) => `
          <li style="display:flex;justify-content:space-between"><span class="dim">${esc(e)}</span><span class="num" style="font-weight:700">${Number(n).toLocaleString("en-CA")}</span></li>`).join("")}
      </ul>` : ""}
      ${live.statsAsOf ? `<p class="dim small" style="margin-top:.5rem">Counts as of ${fmtDateTime(live.statsAsOf)}</p>` : ""}` : ""}
    ${live.detail ? `<p class="dim" style="margin-top:.6rem">${esc(live.detail)}</p>` : ""}
    ${live.status === "needs_setup" ? `
      <div style="margin-top:.75rem">
        <label class="lbl" for="setupsql-${app.slug}">One-time setup SQL for ${esc(app.name)}'s Supabase SQL Editor</label>
        <textarea class="sql-box" id="setupsql-${app.slug}" readonly placeholder="Tap “Get the setup SQL” and it appears here."></textarea>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.5rem">
          <button type="button" class="btn btn-outline btn-sm" onclick="fetchSetupSql('${app.slug}')">Get the setup SQL</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="copySetupSql('${app.slug}', this)">Copy SQL</button>
        </div>
      </div>` : ""}
    ${canConnect ? `
      <details style="margin-top:.9rem">
        <summary style="font-weight:700;cursor:pointer">${app.configured ? `Change ${esc(app.name)}'s database connection` : `Connect ${esc(app.name)}'s database`}</summary>
        <form onsubmit="return connectApp(event, '${app.slug}')" style="margin-top:.75rem">
          <div class="field">
            <label class="lbl" for="conn-url-${app.slug}">Supabase project URL</label>
            <input class="inp" id="conn-url-${app.slug}" placeholder="https://yourproject.supabase.co" value="${esc(live.host ? `https://${live.host}` : "")}">
          </div>
          <div class="field">
            <label class="lbl" for="conn-key-${app.slug}">Publishable key</label>
            <input class="inp" id="conn-key-${app.slug}" placeholder="sb_publishable_… — never the secret key" autocomplete="off">
          </div>
          <p class="dim small">Leave both blank and save to disconnect. The publishable key is the public one that ships inside the app — never paste the secret / service-role key here.</p>
          <button type="submit" class="btn btn-primary btn-sm" style="margin-top:.5rem">Save connection</button>
          <span id="conn-msg-${app.slug}" class="small" style="margin-left:.6rem"></span>
        </form>
      </details>` : `
      <p class="dim small" style="margin-top:.6rem">App database connections are owner-only — a Manager sees the counts, not the connection settings.</p>`}
  </div>`;
}

async function fetchSetupSql(slug) {
  const box = document.getElementById(`setupsql-${slug}`);
  if (!box) return;
  box.value = "Getting the SQL…";
  try {
    const d = await rpc("dash_get_setup_sql", { p_token: sessionToken, p_app: slug });
    box.value = d.sql;
  } catch (e) { box.value = ""; alert(e.message); }
}
function copySetupSql(slug, btn) {
  const box = document.getElementById(`setupsql-${slug}`);
  if (box && box.value) copyText(box.value, btn);
}
async function connectApp(ev, slug) {
  ev.preventDefault();
  const url = document.getElementById(`conn-url-${slug}`).value.trim();
  const key = document.getElementById(`conn-key-${slug}`).value.trim();
  const msg = document.getElementById(`conn-msg-${slug}`);
  try {
    await rpc("dash_connect_app", { p_token: sessionToken, p_app: slug, p_url: url, p_publishable_key: key });
    if (msg) { msg.textContent = "Saved."; msg.style.color = "var(--green)"; }
    await reloadDashboard();
    loadLiveStats(slug);
  } catch (e) {
    if (msg) { msg.textContent = e.message; msg.style.color = "var(--red-bright)"; }
  }
  return false;
}


/* ---------------- modal helper ---------------- */
function openModal(title, inner) {
  const slot = document.getElementById("modal-slot");
  if (!slot) return;
  slot.innerHTML = `
  <div class="modal-back" role="dialog" aria-label="${esc(title)}" onclick="if(event.target===this) closeModal()">
    <div class="modal">
      <div class="modal-head"><h2>${esc(title)}</h2>
      <button type="button" class="x-btn" aria-label="Close" onclick="closeModal()">✕</button></div>
      ${inner}
    </div>
  </div>`;
}
function closeModal() { const slot = document.getElementById("modal-slot"); if (slot) slot.innerHTML = ""; }

/* ---------------- sponsors ---------------- */
function sponsorsHtml() {
  const data = S.data;
  const list = data.sponsors.filter((x) =>
    (S.sponsorFilter === "all" || x.status === S.sponsorFilter) &&
    `${x.company} ${x.category} ${x.region}`.toLowerCase().includes(S.sponsorSearch.toLowerCase()));
  return `
  <main>
    <div style="display:flex;flex-wrap:wrap;gap:.75rem;align-items:center">
      <input class="inp" style="flex:1;min-width:13rem" aria-label="Search sponsors" placeholder="Search company, category, region…"
        value="${esc(S.sponsorSearch)}" oninput="S.sponsorSearch=this.value; renderDashboard(false); restoreFocus('sponsor-search')" id="sponsor-search">
      <button type="button" class="btn btn-primary" onclick="openSponsorForm(null)">＋ Add sponsor</button>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1rem" role="group" aria-label="Filter by status">
      ${["all", ...Object.keys(STATUS_META)].map((f) => `
        <button type="button" class="chip" aria-pressed="${S.sponsorFilter === f}" onclick="S.sponsorFilter='${f}'; renderDashboard(false)">
          ${f === "all" ? `All (${data.sponsors.length})` : `${STATUS_META[f].label} (${data.sponsors.filter((x) => x.status === f).length})`}
        </button>`).join("")}
    </div>
    ${list.length === 0 ? `
      <div style="padding:3rem 0;text-align:center">
        <p class="dim" style="font-size:1.1rem">${data.sponsors.length === 0 ? "No sponsors yet. Add your first prospect above." : "Nothing matches that filter."}</p>
        ${data.sponsors.length === 0 ? `<button type="button" class="btn btn-outline" style="margin-top:1rem" onclick="seedProspects()">Load the 4 first-wave prospects</button>
        <p id="seed-msg" class="small" style="margin-top:.5rem"></p>` : ""}
      </div>` : `
    <div class="grid grid-2" style="margin-top:1.25rem">
      ${list.map((sp) => {
        const pays = data.payments.filter((p) => p.sponsorId === sp.id);
        const paidSum = pays.filter((p) => p.paidAt).reduce((a, p) => a + p.amountCents, 0);
        const dueSum = pays.filter((p) => !p.paidAt).reduce((a, p) => a + p.amountCents, 0);
        const overdue = pays.some(isOverdue);
        const endDays = sp.contractEnd ? daysUntil(sp.contractEnd) : null;
        return `
        <article class="card">
          <div style="display:flex;justify-content:space-between;gap:.75rem;align-items:flex-start">
            <div>
              <h3 style="font-size:1.25rem">${esc(sp.company)}</h3>
              <p class="dim" style="margin:.15rem 0 0">${esc(sp.category || "No category")}${sp.region ? ` · ${esc(sp.region)}` : ""}${sp.slot != null ? ` · Slot ${sp.slot}${sp.status === "prospect" ? " (proposed)" : ""}` : ""}</p>
            </div>
            ${pill(sp.status)}
          </div>
          <dl class="kv">
            <div><dt>Founding rate</dt><dd class="num" style="font-weight:700">${sp.monthlyRateCents != null ? `${money(sp.monthlyRateCents)}/mo` : "Not set"}</dd></div>
            <div><dt>Editions</dt><dd>${esc(sp.editions || "—")}</dd></div>
            <div><dt>Contract</dt><dd>${sp.contractStart || sp.contractEnd ? `${fmtDate(sp.contractStart)} → ${fmtDate(sp.contractEnd)}` : "Not signed"}
              ${endDays != null && OCCUPYING.includes(sp.status) && endDays <= 60 ? `<span style="display:block;font-weight:700;color:${endDays <= 30 ? "var(--red-bright)" : "var(--amber)"}">${endDays < 0 ? `Ended ${-endDays} days ago` : `Ends in ${endDays} days`}</span>` : ""}</dd></div>
            <div><dt>Payments</dt><dd><span class="num">${money(paidSum)} paid</span>
              ${dueSum > 0 ? `<span class="num" style="display:block;font-weight:700;color:${overdue ? "var(--red-bright)" : "var(--amber)"}">${money(dueSum)} ${overdue ? "OVERDUE" : "due"}</span>` : ""}</dd></div>
          </dl>
          ${sp.contact ? `<p class="dim small" style="margin-top:.75rem;word-break:break-word">${esc(sp.contact)}</p>` : ""}
          ${sp.notes ? `<p class="dim" style="margin-top:.4rem">${esc(sp.notes)}</p>` : ""}
          <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1rem">
            <button type="button" class="btn btn-outline btn-sm" onclick="openSponsorForm(${sp.id})">✏ Edit</button>
            ${S.role === "owner" ? `<button type="button" class="btn btn-ghost btn-sm" onclick="openPaymentForm(null, ${sp.id})">＋ Add payment</button>` : ""}
          </div>
        </article>`;
      }).join("")}
    </div>`}
  </main>`;
}
function restoreFocus(id) {
  const el = document.getElementById(id);
  if (el) { el.focus(); const v = el.value; el.value = ""; el.value = v; }
}
async function seedProspects() {
  const msg = document.getElementById("seed-msg");
  try {
    const d = await rpc("dash_seed_prospects", { p_token: sessionToken });
    if (msg) msg.textContent = d.seeded ? `Loaded ${d.seeded} prospects.` : "Sponsors already exist — nothing loaded.";
    if (d.seeded) await reloadDashboard();
  } catch (e) { if (msg) { msg.textContent = e.message; msg.style.color = "var(--red-bright)"; } }
}

let sponsorDraft = null;
function openSponsorForm(id, region, slot) {
  const sp = id != null ? S.data.sponsors.find((x) => x.id === id) : null;
  sponsorDraft = sp ? { ...sp } : {
    id: null, company: "", category: "", region: region || "", editions: "",
    slot: slot ?? null, status: "prospect", monthlyRateCents: null,
    contractStart: null, contractEnd: null, contact: "", notes: "",
  };
  const d = sponsorDraft;
  const cats = [...new Set(S.data.sponsors.map((x) => x.category).filter(Boolean))];
  const editionChecked = (e) => {
    if (d.editions === "All editions") return e === "__all";
    return d.editions.split(",").map((x) => x.trim()).includes(e);
  };
  openModal(sp ? "Edit sponsor" : "Add sponsor", `
  <form onsubmit="return saveSponsor(event)">
    <div class="field">
      <label class="lbl" for="sp-company">Company *</label>
      <input class="inp" id="sp-company" value="${esc(d.company)}" placeholder="e.g. Smith Fuel Services Ltd." required>
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="sp-category">Category</label>
        <input class="inp" id="sp-category" value="${esc(d.category)}" list="sp-categories" placeholder="Fuel, tire, food…">
        <datalist id="sp-categories">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      </div>
      <div class="field">
        <label class="lbl" for="sp-status">Status</label>
        <select class="inp" id="sp-status">
          ${Object.keys(STATUS_META).map((st) => `<option value="${st}" ${d.status === st ? "selected" : ""}>${STATUS_META[st].label}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="sp-region">Region</label>
        <select class="inp" id="sp-region">
          <option value="">Not set</option>
          ${d.region && !ALL_CA_REGIONS.includes(d.region) ? `<option value="${esc(d.region)}" selected>${esc(d.region)}</option>` : ""}
          ${CA_REGIONS.map((g) => `<optgroup label="${esc(g.province)}">${g.regions.map((r) => `<option value="${esc(r)}" ${d.region === r ? "selected" : ""}>${esc(r)}</option>`).join("")}</optgroup>`).join("")}
        </select>
      </div>
      <div class="field">
        <label class="lbl" for="sp-slot">Slot</label>
        <select class="inp" id="sp-slot">
          <option value="">—</option>
          ${[1, 2, 3].map((n) => `<option value="${n}" ${d.slot === n ? "selected" : ""}>${n}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="field">
      <span class="lbl">Editions the banner runs in</span>
      <div class="checkrow">
        <label><input type="checkbox" class="sp-ed" value="__all" ${editionChecked("__all") ? "checked" : ""}> All editions</label>
        ${EDITIONS.map((e) => `<label><input type="checkbox" class="sp-ed" value="${esc(e)}" ${editionChecked(e) ? "checked" : ""}> ${esc(e)}</label>`).join("")}
      </div>
    </div>
    <div class="field">
      <label class="lbl" for="sp-rate">Founding rate ($ / month, from launch day)</label>
      <input class="inp" id="sp-rate" inputmode="decimal" value="${d.monthlyRateCents != null ? (d.monthlyRateCents / 100) : ""}" placeholder="e.g. 1500 — leave blank until agreed">
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="sp-start">Contract start</label>
        <input class="inp" id="sp-start" type="date" value="${esc(d.contractStart || "")}">
      </div>
      <div class="field">
        <label class="lbl" for="sp-end">Contract end</label>
        <input class="inp" id="sp-end" type="date" value="${esc(d.contractEnd || "")}">
      </div>
    </div>
    <div class="field">
      <label class="lbl" for="sp-contact">Contact</label>
      <input class="inp" id="sp-contact" value="${esc(d.contact)}" placeholder="Name, email, or contact page">
    </div>
    <div class="field">
      <label class="lbl" for="sp-notes">Notes</label>
      <textarea class="inp" id="sp-notes">${esc(d.notes)}</textarea>
    </div>
    <p id="sp-err" class="err" role="alert"></p>
    <button type="submit" class="btn btn-primary btn-big" id="sp-save">${sp ? "Save changes" : "Add sponsor"}</button>
    ${sp ? `<button type="button" class="btn btn-danger-outline btn-big" style="margin-top:.6rem" onclick="deleteSponsor(${sp.id})">Delete this sponsor (and its payments)</button>` : ""}
  </form>`);
}
async function saveSponsor(ev) {
  ev.preventDefault();
  const eds = [...document.querySelectorAll(".sp-ed:checked")].map((x) => x.value);
  const editions = eds.includes("__all") ? "All editions" : eds.filter((x) => x !== "__all").join(", ");
  const rateRaw = document.getElementById("sp-rate").value.trim();
  const args = {
    p_token: sessionToken,
    p_company: document.getElementById("sp-company").value.trim(),
    p_category: document.getElementById("sp-category").value.trim(),
    p_region: document.getElementById("sp-region").value,
    p_editions: editions,
    p_slot: document.getElementById("sp-slot").value ? Number(document.getElementById("sp-slot").value) : null,
    p_status: document.getElementById("sp-status").value,
    p_monthly_rate_cents: rateRaw === "" ? null : Math.round(Number(rateRaw) * 100),
    p_contract_start: document.getElementById("sp-start").value || null,
    p_contract_end: document.getElementById("sp-end").value || null,
    p_contact: document.getElementById("sp-contact").value.trim(),
    p_notes: document.getElementById("sp-notes").value.trim(),
  };
  const btn = document.getElementById("sp-save");
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    if (sponsorDraft.id != null) await rpc("dash_update_sponsor", { ...args, p_id: sponsorDraft.id });
    else await rpc("dash_create_sponsor", args);
    closeModal();
    await reloadDashboard();
  } catch (e) {
    btn.disabled = false; btn.textContent = sponsorDraft.id != null ? "Save changes" : "Add sponsor";
    setErr("sp-err", e.message);
  }
  return false;
}
async function deleteSponsor(id) {
  const sp = S.data.sponsors.find((x) => x.id === id);
  if (!confirm(`Delete ${sp?.company ?? "this sponsor"} and all of its payment records? This can't be undone.`)) return;
  try {
    await rpc("dash_delete_sponsor", { p_token: sessionToken, p_id: id });
    closeModal();
    await reloadDashboard();
  } catch (e) { setErr("sp-err", e.message); }
}

/* ---------------- payments ---------------- */
function paymentsHtml() {
  const data = S.data;
  const s = stats(data);
  const readOnly = S.role === "accountant";
  const list = data.payments.filter((p) =>
    S.paymentFilter === "all" ? true
    : S.paymentFilter === "paid" ? !!p.paidAt
    : S.paymentFilter === "overdue" ? isOverdue(p) : !p.paidAt);
  return `
  <main>
    <div class="grid grid-3" style="gap:.75rem">
      ${[["Collected", money(s.collected), "var(--green)"], ["Outstanding", money(s.outstanding), "var(--amber)"], ["Overdue", money(s.overdue.reduce((a, p) => a + p.amountCents, 0)), "var(--red-bright)"]]
        .map(([lab, val, color]) => `
        <div class="card" style="padding:1rem;box-shadow: inset 0 2px 0 ${color}">
          <span class="dim small" style="font-weight:700;text-transform:uppercase">${lab}</span>
          <span class="num" style="display:block;font-size:1.6rem;font-weight:800;color:${color}">${val}</span>
        </div>`).join("")}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-top:1.25rem">
      <div style="display:flex;flex-wrap:wrap;gap:.5rem" role="group" aria-label="Filter payments">
        ${["all", "unpaid", "overdue", "paid"].map((f) => `
          <button type="button" class="chip" aria-pressed="${S.paymentFilter === f}" style="text-transform:capitalize" onclick="S.paymentFilter='${f}'; renderDashboard(false)">${f}</button>`).join("")}
      </div>
      <button type="button" class="btn btn-ghost" style="margin-left:auto" onclick="exportPaymentsCsv()">Export CSV (CAD)</button>
      ${!readOnly ? `<button type="button" class="btn btn-primary" onclick="openPaymentForm(null, null)">＋ Add payment</button>` : ""}
    </div>
    ${readOnly ? `<p class="dim" style="margin-top:.75rem">You're signed in as an <strong style="color:var(--text)">Accountant</strong> — payments and sponsor billing are view + export only. Ask the owner if something needs changing.</p>` : ""}
    <p id="pay-err" class="err" role="alert" style="margin-top:.5rem"></p>
    ${list.length === 0 ? `
      <p class="dim" style="padding:3rem 0;text-align:center;font-size:1.1rem">${data.payments.length === 0
        ? "No payments recorded yet. Founding sponsors pay first on launch day, upfront."
        : "Nothing in this view."}</p>` : `
    <div style="display:grid;gap:.6rem;margin-top:1rem">
      ${list.map((p) => {
        const sp = data.sponsors.find((x) => x.id === p.sponsorId);
        const od = isOverdue(p);
        return `
        <div class="plate" style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
          <div style="flex:1;min-width:12rem">
            <strong>${esc(sp?.company ?? "Sponsor")}</strong>
            <span class="dim"> · due ${fmtDate(p.dueDate)}</span>
            ${p.note ? `<span class="dim" style="display:block">${esc(p.note)}</span>` : ""}
          </div>
          <span class="num" style="font-size:1.15rem;font-weight:800">${money(p.amountCents)}</span>
          ${p.paidAt
            ? `<span class="pill" style="color:var(--green);background:rgba(61,220,151,.14)">Paid ${fmtDate(p.paidAt)}</span>`
            : `<span class="pill" style="color:${od ? "var(--red-bright)" : "var(--amber)"};background:${od ? "rgba(255,107,107,.12)" : "rgba(255,176,32,.14)"}">${od ? "Overdue" : "Unpaid"}</span>`}
          ${!readOnly ? `
          <button type="button" class="btn btn-ghost btn-sm" onclick="togglePaid(${p.id})">${p.paidAt ? "Mark unpaid" : "Mark paid"}</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="openPaymentForm(${p.id})">Edit</button>` : ""}
        </div>`;
      }).join("")}
    </div>`}
  </main>`;
}
function exportPaymentsCsv() {
  const data = S.data;
  const rows = [["Sponsor", "Region", "Due date", "Amount CAD", "Paid date", "Status", "Note"]];
  for (const pay of data.payments) {
    const sp = data.sponsors.find((x) => x.id === pay.sponsorId);
    rows.push([sp?.company ?? "", sp?.region ?? "", pay.dueDate, (pay.amountCents / 100).toFixed(2),
      pay.paidAt ?? "", pay.paidAt ? "Paid" : isOverdue(pay) ? "Overdue" : "Unpaid", pay.note]);
  }
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url; a.download = "trekcan-payments-canada-cad.csv"; a.click();
  URL.revokeObjectURL(url);
}
async function togglePaid(id) {
  const p = S.data.payments.find((x) => x.id === id);
  if (!p) return;
  try {
    await rpc("dash_update_payment", {
      p_token: sessionToken, p_id: p.id, p_due_date: p.dueDate, p_amount_cents: p.amountCents,
      p_paid_at: p.paidAt ? null : todayStr(), p_note: p.note,
    });
    await reloadDashboard();
  } catch (e) { setErr("pay-err", e.message); }
}
let paymentDraft = null;
function openPaymentForm(id, sponsorId) {
  const p = id != null ? S.data.payments.find((x) => x.id === id) : null;
  paymentDraft = p ? { ...p } : { id: null, sponsorId: sponsorId ?? null, dueDate: todayStr(), amountCents: 0, paidAt: null, note: "" };
  const d = paymentDraft;
  openModal(p ? "Edit payment" : "Add payment", `
  <form onsubmit="return savePayment(event)">
    <div class="field">
      <label class="lbl" for="pay-sponsor">Sponsor</label>
      <select class="inp" id="pay-sponsor" required>
        <option value="">Pick a sponsor…</option>
        ${S.data.sponsors.map((sp) => `<option value="${sp.id}" ${d.sponsorId === sp.id ? "selected" : ""}>${esc(sp.company)}${sp.region ? ` — ${esc(sp.region)}` : ""}</option>`).join("")}
      </select>
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="pay-due">Due date</label>
        <input class="inp" id="pay-due" type="date" value="${esc(d.dueDate || "")}" required>
      </div>
      <div class="field">
        <label class="lbl" for="pay-amount">Amount ($ CAD)</label>
        <input class="inp" id="pay-amount" inputmode="decimal" value="${d.amountCents ? d.amountCents / 100 : ""}" placeholder="e.g. 500" required>
      </div>
    </div>
    <div class="field">
      <label class="lbl" for="pay-paid">Paid date (leave blank if not paid yet)</label>
      <input class="inp" id="pay-paid" type="date" value="${esc(d.paidAt || "")}">
    </div>
    <div class="field">
      <label class="lbl" for="pay-note">Note</label>
      <input class="inp" id="pay-note" value="${esc(d.note)}" placeholder="e.g. First month + deposit, e-transfer">
    </div>
    <p id="payf-err" class="err" role="alert"></p>
    <button type="submit" class="btn btn-primary btn-big" id="pay-save">${p ? "Save changes" : "Add payment"}</button>
    ${p ? `<button type="button" class="btn btn-danger-outline btn-big" style="margin-top:.6rem" onclick="deletePayment(${p.id})">Delete this payment</button>` : ""}
  </form>`);
}
async function savePayment(ev) {
  ev.preventDefault();
  const amtRaw = document.getElementById("pay-amount").value.trim();
  const args = {
    p_token: sessionToken,
    p_sponsor_id: Number(document.getElementById("pay-sponsor").value),
    p_due_date: document.getElementById("pay-due").value,
    p_amount_cents: Math.round(Number(amtRaw) * 100),
    p_paid_at: document.getElementById("pay-paid").value || null,
    p_note: document.getElementById("pay-note").value.trim(),
  };
  const btn = document.getElementById("pay-save");
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    if (paymentDraft.id != null) await rpc("dash_update_payment", { ...args, p_id: paymentDraft.id });
    else await rpc("dash_create_payment", args);
    closeModal();
    await reloadDashboard();
  } catch (e) {
    btn.disabled = false; btn.textContent = paymentDraft.id != null ? "Save changes" : "Add payment";
    setErr("payf-err", e.message);
  }
  return false;
}
async function deletePayment(id) {
  if (!confirm("Delete this payment record? This can't be undone.")) return;
  try {
    await rpc("dash_delete_payment", { p_token: sessionToken, p_id: id });
    closeModal();
    await reloadDashboard();
  } catch (e) { setErr("payf-err", e.message); }
}

/* ---------------- slot map (Canada) ---------------- */
function slotMapHtml() {
  const data = S.data;
  const occupying = new Map();
  const proposed = new Map();
  for (const sp of data.sponsors) {
    if (!sp.region || sp.slot == null) continue;
    const key = `${sp.region}|${sp.slot}`;
    if (OCCUPYING.includes(sp.status)) occupying.set(key, sp);
    else if (sp.status === "prospect" && !proposed.has(key)) proposed.set(key, sp);
  }
  const s = stats(data);
  return `
  <main>
    <p style="font-size:1.1rem"><strong>${ALL_CA_REGIONS.length} regions × 3 slots = ${TOTAL_SLOTS}.</strong>
    <span class="dim">${s.occupying.length} taken · ${TOTAL_SLOTS - s.occupying.length} empty (house banner showing). Tap an empty slot to add a sponsor there.</span></p>
    <div style="display:flex;flex-wrap:wrap;gap:1rem;margin-top:.6rem;font-weight:700;font-size:.95rem">
      <span style="color:var(--green)">■ Paid active</span>
      <span style="color:var(--blue)">■ Free pre-launch</span>
      <span style="color:var(--amber)">■ Paused</span>
      <span class="dim">□ Prospect (proposed) / empty</span>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1rem">
      <select class="inp" style="width:auto" aria-label="Filter by province" onchange="S.slotProvince=this.value; renderDashboard(false)">
        <option ${S.slotProvince === "All" ? "selected" : ""}>All</option>
        ${CA_REGIONS.map((g) => `<option ${S.slotProvince === g.province ? "selected" : ""}>${esc(g.province)}</option>`).join("")}
      </select>
      <input class="inp" style="flex:1;min-width:12rem" id="slot-search" aria-label="Search regions" placeholder="Search regions…"
        value="${esc(S.slotSearch)}" oninput="S.slotSearch=this.value; renderDashboard(false); restoreFocus('slot-search')">
    </div>
    ${CA_REGIONS.filter((g) => S.slotProvince === "All" || g.province === S.slotProvince).map((g) => {
      const regions = g.regions.filter((r) => r.toLowerCase().includes(S.slotSearch.toLowerCase()));
      if (regions.length === 0) return "";
      return `
      <section aria-label="${esc(g.province)}" style="margin-top:1.75rem">
        <h2 class="plain" style="color:var(--blue)">${esc(g.province)} <span class="dim" style="font-size:1rem">(${g.regions.length} regions)</span></h2>
        <div class="grid grid-2" style="margin-top:.75rem">
          ${regions.map((region) => `
          <div class="card" style="padding:1rem">
            <h3 style="font-size:1.02rem">${esc(region)}</h3>
            <div class="slot-grid">
              ${[1, 2, 3].map((slot) => {
                const key = `${region}|${slot}`;
                const occ = occupying.get(key);
                const prop = proposed.get(key);
                if (occ) {
                  const m = STATUS_META[occ.status];
                  return `<button type="button" class="slot" style="border-color:${m.color};background:${m.bg}" onclick="openSponsorForm(${occ.id})"
                    aria-label="Slot ${slot} in ${esc(region)}: ${esc(occ.company)}, ${m.label}. Edit sponsor.">
                    <span class="sl" style="color:${m.color}">Slot ${slot} · ${m.label}</span>
                    <span class="sc">${esc(occ.company)}</span>
                    <span class="sn">${esc(occ.category)}</span></button>`;
                }
                return `<button type="button" class="slot empty" onclick="${prop ? `openSponsorForm(${prop.id})` : `openSponsorForm(null, '${esc(region)}', ${slot})`}"
                  aria-label="${prop ? `Slot ${slot} in ${esc(region)}: prospect ${esc(prop.company)}. Edit sponsor.` : `Slot ${slot} in ${esc(region)} is empty. Add a sponsor.`}">
                  <span class="sl dim">Slot ${slot} · ${prop ? "Prospect" : "Empty"}</span>
                  <span class="sc dim">${prop ? esc(prop.company) : "House banner"}</span>
                  <span class="sn" style="color:var(--accent-bright);font-weight:700">${prop ? "Not signed" : "+ Add sponsor"}</span></button>`;
              }).join("")}
            </div>
          </div>`).join("")}
        </div>
      </section>`;
    }).join("")}
    <p class="dim" style="margin-top:2rem">Nova Scotia, Prince Edward Island and the territories aren't mapped into regions yet.</p>
  </main>`;
}

/* ---------------- United States (planned) ---------------- */
function usSectionHtml() {
  const totalRegions = US_REGIONS.reduce((n, g) => n + g.regions.length, 0);
  const tierCount = (t) => US_REGIONS.reduce((n, g) => n + g.regions.filter((r) => r.tier === t).length, 0);
  const ceiling = Object.keys(US_TIER_RATES_USD).reduce((sum, t) => sum + tierCount(t) * 3 * US_TIER_RATES_USD[t], 0);
  const q = S.usSearch.toLowerCase();
  const tierMeta = {
    Major: { color: "var(--accent-bright)", bg: "var(--accent-dim)" },
    Mid: { color: "var(--blue)", bg: "rgba(111,195,223,.14)" },
    Small: { color: "var(--dim)", bg: "rgba(168,184,179,.14)" },
  };
  return `
  <main>
    <section class="card" aria-label="United States banner plan">
      <h2 class="plain" style="font-size:1.5rem">🇺🇸 United States — planned</h2>
      <p class="dim" style="margin-top:.5rem">Regions are mapped, sponsors aren't sold yet. Same rules as Canada: 3 rotating, non-competing sponsors per
      region, parked screens only — no banners while driving. All amounts in <strong style="color:var(--text)">USD</strong>.</p>
      <div class="grid grid-4" style="gap:.75rem;margin-top:1.25rem">
        ${[["Regions mapped", totalRegions.toLocaleString("en-CA"), "var(--text)"],
           ["Major regions", tierCount("Major"), "var(--accent-bright)"],
           ["Mid regions", tierCount("Mid"), "var(--blue)"],
           ["Small regions", tierCount("Small"), "var(--dim)"]]
          .map(([lab, val, color]) => `<div class="plate"><span class="dim small" style="font-weight:700;text-transform:uppercase">${lab}</span><span class="num" style="display:block;font-size:1.6rem;font-weight:800;color:${color}">${val}</span></div>`).join("")}
      </div>
      <p style="margin-top:1rem">Full sell-out ceiling: <strong class="num">${money(ceiling * 100)}/month USD</strong>
      <span class="dim">if every region sold all 3 slots at its tier rate (Major ${money(US_TIER_RATES_USD.Major * 100)}, Mid ${money(US_TIER_RATES_USD.Mid * 100)}, Small ${money(US_TIER_RATES_USD.Small * 100)} per slot).</span></p>
      <div style="display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1rem">
        <input class="inp" style="flex:1;min-width:12rem" id="us-search" aria-label="Search US regions" placeholder="Search states or regions…"
          value="${esc(S.usSearch)}" oninput="S.usSearch=this.value; renderDashboard(false); restoreFocus('us-search')">
        <div style="display:flex;gap:.5rem" role="group" aria-label="Filter by tier">
          ${["All", "Major", "Mid", "Small"].map((t) => `<button type="button" class="chip" aria-pressed="${S.usTier === t}" onclick="S.usTier='${t}'; renderDashboard(false)">${t}</button>`).join("")}
        </div>
      </div>
      ${US_REGIONS.map((g) => {
        const regions = g.regions.filter((r) =>
          (S.usTier === "All" || r.tier === S.usTier) &&
          (g.state.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)));
        if (regions.length === 0) return "";
        return `
        <section aria-label="${esc(g.state)}" style="margin-top:1.5rem">
          <h3 style="color:var(--blue)">${esc(g.state)} <span class="dim" style="font-size:.95rem">(${g.regions.length} regions)</span></h3>
          <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.6rem">
            ${regions.map((r) => {
              const m = tierMeta[r.tier];
              return `<span class="plate" style="padding:.5rem .8rem;display:inline-flex;gap:.5rem;align-items:center">${esc(r.name)}
                <span class="pill" style="color:${m.color};background:${m.bg}">${r.tier} · ${money(US_TIER_RATES_USD[r.tier] * 100)}/slot</span></span>`;
            }).join("")}
          </div>
        </section>`;
      }).join("")}
    </section>
  </main>`;
}

/* ---------------- Mexico (later) ---------------- */
function mxSectionHtml() {
  return `
  <main>
    <section class="card" aria-label="Mexico planned">
      <h2 class="plain" style="font-size:1.5rem">🇲🇽 Mexico — latest, not ready yet</h2>
      <p class="dim" style="margin-top:.5rem">Mexico comes last. Regions and slots will be mapped here when Mexico is ready, in MXN, in this same dashboard. Not set up yet — nothing invented in the meantime.</p>
      <ul style="margin:1rem 0 0;padding-left:1.4rem;color:var(--dim);display:grid;gap:.35rem">
        <li>Currency: <strong style="color:var(--text)">MXN</strong> (Canada stays CAD)</li>
        <li>Regions: to be mapped — Canada's 54 regions × 3 slots is the template</li>
        <li>Same rules: max 3 non-competing sponsors per region, free pre-launch, paid from that country's launch day</li>
        <li>Same lock and roles: Owner full access, Manager operations, Accountant payments/billing view + export</li>
      </ul>
      <button type="button" class="btn btn-primary" style="margin-top:1.25rem" onclick="setCountry('CA')">Back to Canada</button>
    </section>
  </main>`;
}


/* ---------------- promo codes / coupons ---------------- */
function promoState(p) {
  if (p.status === "revoked") return { label: "Revoked", color: "var(--red-bright)", bg: "rgba(255,107,107,.12)" };
  if (p.expiresOn && daysUntil(p.expiresOn) < 0) return { label: "Expired", color: "var(--red-bright)", bg: "rgba(255,107,107,.12)" };
  if (p.usedCount >= p.maxUses) return { label: "Used up", color: "var(--amber)", bg: "rgba(255,176,32,.14)" };
  if (p.usedCount > 0) return { label: "Partly redeemed", color: "var(--blue)", bg: "rgba(111,195,223,.14)" };
  return { label: "Unused", color: "var(--green)", bg: "rgba(61,220,151,.14)" };
}
function promoBenefit(p) {
  return p.benefitType === "free_months"
    ? `${p.benefitValue} free month${p.benefitValue === 1 ? "" : "s"}` : `${p.benefitValue}% off`;
}
function promosHtml() {
  const data = S.data;
  const campaigns = ["All", ...new Set(data.promoCodes.map((c) => c.campaign).filter(Boolean))];
  const list = data.promoCodes.filter((c) =>
    (S.promoFilter === "All" || c.campaign === S.promoFilter) &&
    `${c.code} ${c.campaign} ${c.sentTo}`.toLowerCase().includes(S.promoSearch.toLowerCase()));
  return `
  <main>
    <div class="panel">
      <div class="section-head"><span class="ring">🎟</span>
        <div><h2>Coupon generator</h2>
        <p>Create promo codes for any of your apps. Redemption is wired into each app as it launches — codes you make here are the record of what was promised, to whom, and how many times each can be used.</p></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;margin-top:1.25rem">
        <input class="inp" style="flex:1;min-width:12rem" id="promo-search" aria-label="Search promo codes" placeholder="Search code, campaign, sent to…"
          value="${esc(S.promoSearch)}" oninput="S.promoSearch=this.value; renderDashboard(false); restoreFocus('promo-search')">
        <select class="inp" style="width:auto" aria-label="Filter by campaign" onchange="S.promoFilter=this.value; renderDashboard(false)">
          ${campaigns.map((c) => `<option ${S.promoFilter === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
        </select>
        <button type="button" class="btn btn-primary" onclick="openPromoForm(null)">＋ New code</button>
      </div>
      ${list.length === 0 ? `
        <p class="dim" style="padding:2.5rem 0;text-align:center;font-size:1.05rem">${data.promoCodes.length === 0
          ? "No promo codes yet. Create the first one — leave the code blank and one is generated for you."
          : "Nothing matches that filter."}</p>` : `
      <div style="display:grid;gap:.6rem;margin-top:1.25rem">
        ${list.map((c) => {
          const st = promoState(c);
          return `
          <div class="plate" style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
            <div style="flex:1;min-width:13rem">
              <span class="num" style="font-size:1.15rem;font-weight:800;letter-spacing:.06em">${esc(c.code)}</span>
              <span class="pill" style="color:${st.color};background:${st.bg};margin-left:.4rem">${st.label}</span>
              <span class="dim" style="display:block">${esc(APP_META[c.app]?.name || c.app)}${c.edition ? ` · ${esc(c.edition)}` : ""} · ${esc(promoBenefit(c))} · used ${c.usedCount} of ${c.maxUses}
              ${c.campaign ? ` · ${esc(c.campaign)}` : ""}${c.sentTo ? ` · sent to ${esc(c.sentTo)}` : ""}${c.expiresOn ? ` · expires ${fmtDate(c.expiresOn)}` : ""}</span>
              ${c.notes ? `<span class="dim small" style="display:block">${esc(c.notes)}</span>` : ""}
            </div>
            <button type="button" class="btn btn-ghost btn-sm" onclick="copyText('${esc(c.code)}', this)">Copy code</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="openPromoForm(${c.id})">Edit</button>
          </div>`;
        }).join("")}
      </div>`}
    </div>
  </main>`;
}
let promoDraft = null;
function openPromoForm(id) {
  const c = id != null ? S.data.promoCodes.find((x) => x.id === id) : null;
  promoDraft = c ? { ...c } : {
    id: null, code: "", campaign: "", app: "trekcan", edition: "", benefitType: "free_months",
    benefitValue: 1, maxUses: 1, usedCount: 0, expiresOn: null, sentTo: "", status: "active", notes: "",
  };
  const d = promoDraft;
  openModal(c ? "Edit promo code" : "New promo code", `
  <form onsubmit="return savePromo(event)">
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="pr-code">Code (blank = generate one)</label>
        <input class="inp" id="pr-code" value="${esc(d.code)}" placeholder="TREK-XXXXXX" style="text-transform:uppercase">
      </div>
      <div class="field">
        <label class="lbl" for="pr-campaign">Campaign</label>
        <input class="inp" id="pr-campaign" value="${esc(d.campaign)}" placeholder="e.g. Launch week">
      </div>
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="pr-app">App</label>
        <select class="inp" id="pr-app">
          ${Object.keys(APP_META).map((a) => `<option value="${a}" ${d.app === a ? "selected" : ""}>${APP_META[a].name}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label class="lbl" for="pr-edition">Edition (blank = any)</label>
        <input class="inp" id="pr-edition" value="${esc(d.edition)}" list="pr-editions" placeholder="e.g. Semi Truck">
        <datalist id="pr-editions">${EDITIONS.map((e) => `<option value="${esc(e)}">`).join("")}</datalist>
      </div>
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="pr-btype">Benefit</label>
        <select class="inp" id="pr-btype">
          <option value="free_months" ${d.benefitType === "free_months" ? "selected" : ""}>Free months</option>
          <option value="percent_off" ${d.benefitType === "percent_off" ? "selected" : ""}>Percent off</option>
        </select>
      </div>
      <div class="field">
        <label class="lbl" for="pr-bval">Benefit amount (months, or % off)</label>
        <input class="inp" id="pr-bval" type="number" min="1" max="120" value="${d.benefitValue}">
      </div>
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="pr-max">Max uses</label>
        <input class="inp" id="pr-max" type="number" min="1" max="100000" value="${d.maxUses}">
      </div>
      <div class="field">
        <label class="lbl" for="pr-used">Used so far</label>
        <input class="inp" id="pr-used" type="number" min="0" max="100000" value="${d.usedCount}">
      </div>
    </div>
    <div class="grid grid-2" style="gap:.75rem">
      <div class="field">
        <label class="lbl" for="pr-exp">Expires on</label>
        <input class="inp" id="pr-exp" type="date" value="${esc(d.expiresOn || "")}">
      </div>
      <div class="field">
        <label class="lbl" for="pr-status">Status</label>
        <select class="inp" id="pr-status">
          <option value="active" ${d.status === "active" ? "selected" : ""}>Active</option>
          <option value="revoked" ${d.status === "revoked" ? "selected" : ""}>Revoked</option>
        </select>
      </div>
    </div>
    <div class="field">
      <label class="lbl" for="pr-sent">Sent to</label>
      <input class="inp" id="pr-sent" value="${esc(d.sentTo)}" placeholder="Name or email it was given to">
    </div>
    <div class="field">
      <label class="lbl" for="pr-notes">Notes</label>
      <textarea class="inp" id="pr-notes">${esc(d.notes)}</textarea>
    </div>
    <p id="pr-err" class="err" role="alert"></p>
    <button type="submit" class="btn btn-primary btn-big" id="pr-save">${c ? "Save changes" : "Create code"}</button>
    ${c ? `<button type="button" class="btn btn-danger-outline btn-big" style="margin-top:.6rem" onclick="deletePromo(${c.id})">Delete this code</button>` : ""}
  </form>`);
}
async function savePromo(ev) {
  ev.preventDefault();
  const args = {
    p_token: sessionToken,
    p_code: document.getElementById("pr-code").value.trim(),
    p_campaign: document.getElementById("pr-campaign").value.trim(),
    p_app: document.getElementById("pr-app").value,
    p_edition: document.getElementById("pr-edition").value.trim(),
    p_benefit_type: document.getElementById("pr-btype").value,
    p_benefit_value: Number(document.getElementById("pr-bval").value),
    p_max_uses: Number(document.getElementById("pr-max").value),
    p_used_count: Number(document.getElementById("pr-used").value),
    p_expires_on: document.getElementById("pr-exp").value || null,
    p_sent_to: document.getElementById("pr-sent").value.trim(),
    p_status: document.getElementById("pr-status").value,
    p_notes: document.getElementById("pr-notes").value.trim(),
  };
  const btn = document.getElementById("pr-save");
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    if (promoDraft.id != null) await rpc("dash_update_promo", { ...args, p_id: promoDraft.id });
    else await rpc("dash_create_promo", args);
    closeModal();
    await reloadDashboard();
  } catch (e) {
    btn.disabled = false; btn.textContent = promoDraft.id != null ? "Save changes" : "Create code";
    setErr("pr-err", e.message);
  }
  return false;
}
async function deletePromo(id) {
  if (!confirm("Delete this promo code record? This can't be undone.")) return;
  try {
    await rpc("dash_delete_promo", { p_token: sessionToken, p_id: id });
    closeModal();
    await reloadDashboard();
  } catch (e) { setErr("pr-err", e.message); }
}

/* ---------------- advertising control ---------------- */
function adSlotCard(label, slot) {
  const meta = slot.kind === "sold"
    ? { tag: "Sold", color: "var(--green)", bg: "rgba(61,220,151,.13)", border: "#2c7a56" }
    : slot.kind === "house"
      ? { tag: "House ad", color: "var(--accent-bright)", bg: "var(--accent-dim)", border: "var(--border2)" }
      : { tag: "Open", color: "var(--amber)", bg: "rgba(255,176,32,.08)", border: "#8a6d2f" };
  return `
  <div class="plate" style="padding:.75rem;${slot.kind === "open" ? `border-style:dashed;border-color:${meta.border}` : `border-color:${meta.border}`}">
    <span style="display:flex;justify-content:space-between;gap:.5rem;font-size:.72rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em">
      <span class="dim">${esc(label)}</span>
      <span class="pill" style="color:${meta.color};background:${meta.bg}">${meta.tag}</span>
    </span>
    <span style="display:block;margin-top:.3rem;font-weight:800;line-height:1.3">${slot.kind === "open" ? "Available spot" : esc(slot.content)}</span>
    ${slot.note ? `<span class="dim small" style="display:block;margin-top:.15rem">${esc(slot.note)}</span>` : ""}
    ${slot.kind === "open" ? `<span class="accent small" style="display:block;margin-top:.15rem;font-weight:700">Open — available to sell</span>` : ""}
  </div>`;
}
function adsHtml() {
  const data = S.data;
  const s = stats(data);
  const available = TOTAL_SLOTS - s.occupying.length;
  const peaceRegion = "BC — Northeast / Peace";
  const peaceSlots = [1, 2, 3].map((n) => {
    const occ = data.sponsors.find((x) => x.region === peaceRegion && x.slot === n && OCCUPYING.includes(x.status));
    if (occ) return { content: occ.company, kind: "sold", note: `${occ.category || "Sponsor"} · ${STATUS_META[occ.status].label}` };
    const prop = data.sponsors.find((x) => x.region === peaceRegion && x.slot === n && x.status === "prospect");
    if (prop) return { content: "Available spot", kind: "open", note: `Prospect not signed yet: ${prop.company}` };
    return { content: "Available spot", kind: "open" };
  });
  return `
  <main>
    <section class="panel" aria-label="Advertising control">
      <div class="section-head"><span class="ring">📣</span>
        <div><h2>Advertising control</h2>
        <p>The one place you run the banners across all three apps — TrekCan, GateCan and VaultCan. What is running where, and what is still available to sell.</p></div>
      </div>
      <div class="grid grid-3" style="gap:.75rem;margin-top:1.25rem">
        ${[["Slots sold / taken", String(s.occupying.length), "var(--green)", "TrekCan Canada count is live from Sponsors; house count spans all three apps"],
           ["House ads running", "5", "var(--accent-bright)", ""],
           ["Available spots", String(available), "var(--amber)", ""]]
          .map(([lab, val, color, note]) => `
          <div class="plate"><span class="dim small" style="font-weight:700;text-transform:uppercase">${lab}</span>
          <span class="num" style="display:block;font-size:1.7rem;font-weight:800;color:${color}">${val}</span>
          ${note ? `<span class="dim small" style="display:block">${note}</span>` : ""}</div>`).join("")}
      </div>
    </section>

    <section class="panel" style="margin-top:1.25rem" aria-label="TrekCan banners">
      <div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
        <h3 class="accent" style="font-size:1.3rem">TrekCan</h3>
        <span class="pill" style="color:var(--green);background:rgba(61,220,151,.13)">Live from your sponsors</span>
      </div>
      <div class="grid grid-2" style="gap:.75rem;margin-top:.9rem">
        <div class="plate"><span class="dim small" style="font-weight:700">Placements</span>
          <p style="margin:.3rem 0 0">Banner on edition home screens and the Public Transportation page — parked screens only. <strong>Never in Drive Mode</strong> (no ads while driving).</p></div>
        <div class="plate"><span class="dim small" style="font-weight:700">Regions</span>
          <p style="margin:.3rem 0 0">Canada: ${ALL_CA_REGIONS.length} regions × 3 rotating slots = ${TOTAL_SLOTS}. United States: 233 regions mapped, planned — not sold yet.</p></div>
      </div>
      <p style="margin-top:1rem"><strong class="num">${s.occupying.length} of ${TOTAL_SLOTS}</strong> Canadian slots taken ·
      <strong class="num" style="color:var(--amber)">${available} Available spots</strong> still open across Canada. Every empty slot shows the house banner until it sells.</p>
      <h3 style="margin-top:1rem">${esc(peaceRegion)} — your launch region</h3>
      <div class="slot-grid">${peaceSlots.map((slot, i) => adSlotCard(`Slot ${i + 1}`, slot)).join("")}</div>
      <button type="button" class="btn btn-primary" style="margin-top:1rem" onclick="setTab('slots')">Open the full slot map</button>
    </section>

    <section class="panel" style="margin-top:1.25rem" aria-label="GateCan banners">
      <div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
        <h3 class="accent" style="font-size:1.3rem">GateCan</h3><span class="sample-badge">Sample / preview data</span>
      </div>
      <div class="grid grid-2" style="gap:.75rem;margin-top:.9rem">
        <div class="plate"><span class="dim small" style="font-weight:700">Placements</span>
          <p style="margin:.3rem 0 0">Banner on the GateCan home and trip screens (sample layout — GateCan is not connected to this dashboard yet).</p></div>
        <div class="plate"><span class="dim small" style="font-weight:700">Regions</span>
          <p style="margin:.3rem 0 0">One rotation for all regions at launch (sample). Regional slots come later, the same way TrekCan's map works.</p></div>
      </div>
      <h3 style="margin-top:1rem">Rotating slots</h3>
      <div class="slot-grid">
        ${adSlotCard("Slot 1", { content: "TrekCan — house ad", kind: "house", note: "Sister app" })}
        ${adSlotCard("Slot 2", { content: "VaultCan — house ad", kind: "house", note: "Sister app" })}
        ${adSlotCard("Slot 3", { content: "Available spot", kind: "open" })}
      </div>
    </section>

    <section class="panel" style="margin-top:1.25rem" aria-label="VaultCan banners">
      <div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
        <h3 class="accent" style="font-size:1.3rem">VaultCan</h3><span class="sample-badge">Sample / preview data</span>
      </div>
      <p class="dim" style="margin-top:.5rem">Exactly how the banner works inside VaultCan itself — two placements, and Pro never carries a banner.</p>
      <h3 style="margin-top:1rem">Login screen banner — everyone sees this one</h3>
      <p class="dim small">Two-tier rotation on the VaultCan login screen.</p>
      <div class="slot-grid slot-grid-2">
        ${adSlotCard("Tier 1", { content: "GateCan — house ad", kind: "house", note: "Sister app" })}
        ${adSlotCard("Tier 2", { content: "TrekCan — house ad", kind: "house", note: "Sister app" })}
      </div>
      <h3 style="margin-top:1.25rem">In-vault banner — Basic accounts only</h3>
      <p class="dim small">Four-tier rotation inside the vault, shown on Basic only.</p>
      <div class="slot-grid slot-grid-4">
        ${adSlotCard("Tier 1", { content: "GateCan — house ad", kind: "house", note: "Sister app" })}
        ${adSlotCard("Tier 2", { content: "TrekCan — house ad", kind: "house", note: "Sister app" })}
        ${adSlotCard("Tier 3", { content: "VaultCan — house ad", kind: "house", note: "VaultCan's own offer" })}
        ${adSlotCard("Tier 4", { content: "Available spot", kind: "open" })}
      </div>
      <div class="plate" style="margin-top:1.25rem;display:flex;gap:.75rem;align-items:center">
        <span style="font-size:1.4rem;color:var(--green)">🛡</span>
        <p style="margin:0"><strong>VaultCan Pro carries no banner.</strong> Pro accounts never see an ad inside the vault — that is part of what Pro pays for.</p>
      </div>
    </section>
  </main>`;
}

/* ---------------- VaultCan tab (sample figures, as in the original) ---------------- */
const VAULTCAN_SAMPLE = { total: 128, basic: 86, pro: 42, mrrCents: 61200, collectedCents: 58800 };
function vaultcanHtml() {
  const v = VAULTCAN_SAMPLE;
  const basicPct = Math.round((v.basic / v.total) * 100);
  const proPct = 100 - basicPct;
  return `
  <main>
    <section class="panel" aria-label="VaultCan overview">
      <div style="display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-start;justify-content:space-between">
        <div class="section-head"><span class="ring">🏛</span>
          <div><h2>VaultCan</h2><p>Your document vault app — subscribers, Basic vs Pro, revenue, and the sister-app banner rotation.</p></div>
        </div>
        <span class="sample-badge">Sample / preview data</span>
      </div>
      <p class="dim" style="margin-top:.9rem">These are <strong class="accent">sample / preview figures</strong> so you can see the shape of the
      section. VaultCan's live counts connect through App registrations on the Overview tab once its counts
      function is installed — nothing on this page is a live number yet.</p>
      <div class="grid grid-4" style="gap:.75rem;margin-top:1.25rem">
        ${[["Subscribers · sample", v.total.toLocaleString("en-CA"), "var(--accent-bright)"],
           ["Basic · sample", v.basic.toLocaleString("en-CA"), "var(--blue)"],
           ["Pro · sample", v.pro.toLocaleString("en-CA"), "var(--green)"],
           ["Revenue / month · sample", money(v.mrrCents), "var(--accent-bright)"]]
          .map(([lab, val, color]) => `<div class="plate"><span class="dim small" style="font-weight:700;text-transform:uppercase">${lab}</span><span class="num" style="display:block;font-size:1.7rem;font-weight:800;color:${color}">${val}</span></div>`).join("")}
      </div>
      <h3 style="margin-top:1.5rem">Basic vs Pro split <span class="dim small">(sample)</span></h3>
      <div style="display:grid;gap:.9rem;margin-top:.75rem">
        ${[["Basic", v.basic, basicPct, "var(--blue)", "Sees the in-vault banner rotation"],
           ["Pro", v.pro, proPct, "var(--green)", "No banner — ever"]].map(([name, n, pct, color, note]) => `
          <div>
            <div style="display:flex;justify-content:space-between"><span>${name} <span class="dim">· ${note}</span></span><span class="num" style="font-weight:700">${Number(n).toLocaleString("en-CA")} · ${pct}%</span></div>
            <div class="bar" style="height:.65rem"><div style="width:${pct}%;background:${color}"></div></div>
          </div>`).join("")}
      </div>
      <p class="dim" style="margin-top:1rem">Collected this month (sample): <strong class="num accent">${money(v.collectedCents)}</strong> of
      <strong class="num accent">${money(v.mrrCents)}</strong> expected. The login-screen banner
      (GateCan + TrekCan) reaches every VaultCan user; the in-vault rotation reaches Basic only.</p>
    </section>

    <section class="panel" style="margin-top:1.25rem" aria-label="VaultCan banner rotation">
      <h3 class="accent" style="font-size:1.3rem">Sister-app banner rotation</h3>
      <div class="grid grid-2" style="gap:.75rem;margin-top:.9rem">
        <div class="plate"><h3 style="font-size:1.05rem">Login screen — 2 tiers, everyone</h3>
          <ol style="margin:.5rem 0 0;padding-left:1.4rem;color:var(--dim);display:grid;gap:.3rem">
            <li><strong style="color:var(--text)">GateCan</strong> house ad</li>
            <li><strong style="color:var(--text)">TrekCan</strong> house ad</li>
          </ol></div>
        <div class="plate"><h3 style="font-size:1.05rem">Inside the vault — 4 tiers, Basic only</h3>
          <ol style="margin:.5rem 0 0;padding-left:1.4rem;color:var(--dim);display:grid;gap:.3rem">
            <li><strong style="color:var(--text)">GateCan</strong> house ad</li>
            <li><strong style="color:var(--text)">TrekCan</strong> house ad</li>
            <li><strong style="color:var(--text)">VaultCan</strong> house ad</li>
            <li><strong class="accent">Available spot</strong> — open, available to sell</li>
          </ol></div>
      </div>
      <p class="dim" style="margin-top:.9rem">Pro accounts carry <strong style="color:var(--text)">no banner at all</strong>. Full slot-by-slot control lives in the Ads tab.</p>
    </section>
  </main>`;
}

/* ---------------- access (owner only) ---------------- */
let membersCache = null;
function accessHtml() {
  const roles = S.roles || [];
  const roleMeta = {
    owner: { badge: "Full access — that's you", color: "var(--green)", bg: "rgba(61,220,151,.14)" },
    manager: { badge: "Limited access", color: "var(--accent-bright)", bg: "var(--accent-dim)" },
    accountant: { badge: "Limited access", color: "var(--accent-bright)", bg: "var(--accent-dim)" },
  };
  return `
  <main>
    <section class="panel" aria-label="Access levels">
      <div class="section-head"><span class="ring">🔑</span>
        <div><h2>Access levels</h2><p>Who can sign in to this dashboard, and exactly how much each level can see and do.</p></div>
      </div>
      <p class="dim" style="margin-top:.9rem">People you invite below get their <strong class="accent">own login with their own PIN +
      authenticator code</strong> (never yours), and the server only ever shows them their slice — the limits below
      are enforced on every screen and every action, not just hidden.
      Unlocking locked accounts stays <strong class="accent">owner-only</strong> — limited accounts can never do it.</p>
      <ul class="clean grid grid-3" style="gap:.75rem;margin-top:1.25rem">
        ${roles.map((r) => {
          const m = roleMeta[r.role] || roleMeta.manager;
          return `
          <li class="plate">
            <p style="margin:0;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;font-weight:800">${esc(r.label)}
              <span class="pill" style="color:${m.color};background:${m.bg}">${r.status === "active" ? m.badge : `${m.badge} · Planned`}</span></p>
            <ul style="margin:.6rem 0 0;padding-left:1.2rem;color:var(--dim);display:grid;gap:.25rem">
              ${(r.permissions || []).map((perm) => `<li>${esc(perm)}</li>`).join("")}
            </ul>
            ${r.role === "manager" ? `<p class="small" style="margin-top:.6rem;font-weight:700;color:var(--red-bright)">Cannot: change settings, connect app databases, edit payments, touch security, invite people — or unlock locked accounts.</p>` : ""}
            ${r.role === "accountant" ? `<p class="small" style="margin-top:.6rem;font-weight:700;color:var(--red-bright)">Cannot: edit anything — sponsors, banners, coupons, settings or security — or unlock locked accounts.</p>` : ""}
          </li>`;
        }).join("")}
      </ul>
    </section>

    <section class="panel" style="margin-top:1.25rem" aria-label="Team members">
      <div class="section-head"><span class="ring">👥</span>
        <div><h2>Team members</h2><p>Invite someone with their own login — their own PIN + authenticator, never yours.</p></div>
      </div>
      <p class="dim" style="margin-top:.9rem">Create the invite, then give them the <strong class="accent">invite code</strong> (text, email,
      in person — your pick). They open this dashboard, tap
      <strong class="accent">“Have an invite code?”</strong> on the unlock screen, and set up their
      own login with their email. Revoking ends that person's access right away — their open sessions stop working
      immediately, and nobody else is affected.</p>
      <form onsubmit="return inviteMember(event)" style="margin-top:1rem">
        <div class="grid grid-2" style="gap:.75rem">
          <div class="field">
            <label class="lbl" for="invite-name">Their name</label>
            <input class="inp" id="invite-name" placeholder="e.g. Alex Example" autocomplete="off">
          </div>
          <div class="field">
            <label class="lbl" for="invite-email">Their email</label>
            <input class="inp" id="invite-email" type="email" placeholder="name@example.com" autocomplete="off">
          </div>
        </div>
        <div class="field">
          <span class="lbl">Their role</span>
          <div style="display:flex;flex-wrap:wrap;gap:.5rem" role="group" aria-label="Role for the invite">
            <button type="button" class="chip" id="role-manager" aria-pressed="true" onclick="pickInviteRole('manager')">Manager — operations</button>
            <button type="button" class="chip" id="role-accountant" aria-pressed="false" onclick="pickInviteRole('accountant')">Accountant — payments view</button>
          </div>
        </div>
        <button type="submit" class="btn btn-primary" id="invite-btn">＋ Create invite</button>
        <p id="invite-err" class="err" role="alert" style="margin-top:.5rem"></p>
      </form>
      <div id="just-invited"></div>
      <h3 class="accent" style="margin-top:1.5rem">Who has access</h3>
      <div id="member-list"><p class="dim" style="margin-top:.75rem">Loading members…</p></div>
    </section>

    <section class="panel" style="margin-top:1.25rem" aria-label="Restricted view preview">
      <div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
        <h3 class="accent" style="font-size:1.3rem">👁 Preview a limited view</h3><span class="sample-badge">Preview</span>
      </div>
      <p class="dim" style="margin-top:.5rem">See this dashboard the way a limited login will see it. Read-only — nothing here can be changed from a limited view.</p>
      <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1rem" role="group" aria-label="Preview as role">
        ${["owner", "accountant", "manager"].map((r) => `
          <button type="button" class="chip" aria-pressed="${S.accessPreview === r}" onclick="S.accessPreview='${r}'; renderDashboard(false)">
            ${r === "owner" ? "Owner (full)" : `${r[0].toUpperCase() + r.slice(1)} (limited)`}</button>`).join("")}
      </div>
      ${S.accessPreview === "owner" ? `
        <p class="dim" style="margin-top:1rem">The Owner sees <strong class="accent">everything</strong>: all tabs, all settings, banner
        control, the coupon generator, security — and only the Owner can unlock locked accounts.</p>` : ""}
      ${S.accessPreview === "manager" ? `
        <p class="dim" style="margin-top:1rem">A <strong class="accent">Manager</strong> sees: Overview, Sponsors, Slots, Coupons, Ads and VaultCan —
        and can add and edit sponsors, slots and promo codes. They never see Payments, Access, Alerts, launch settings,
        app database connections or Security, and the server refuses those actions for their login too.</p>` : ""}
      ${S.accessPreview === "accountant" ? `
        <p class="dim" style="margin-top:1rem">An <strong class="accent">Accountant</strong> sees one thing: the Payments tab — sponsor
        billing and payments, view and CSV export only. No contacts, notes, slots, promo codes, settings or security,
        and the server only ever sends them the billing slice.</p>` : ""}
    </section>
  </main>`;
}
let inviteRole = "manager";
function pickInviteRole(r) {
  inviteRole = r;
  const m = document.getElementById("role-manager");
  const a = document.getElementById("role-accountant");
  if (m) m.setAttribute("aria-pressed", String(r === "manager"));
  if (a) a.setAttribute("aria-pressed", String(r === "accountant"));
}
async function inviteMember(ev) {
  ev.preventDefault();
  const name = document.getElementById("invite-name").value.trim();
  const email = document.getElementById("invite-email").value.trim();
  if (!name) { setErr("invite-err", "Enter their name first."); return false; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr("invite-err", "Enter their email — they sign in with it after setup."); return false; }
  const btn = document.getElementById("invite-btn");
  btn.disabled = true; btn.textContent = "Creating invite…";
  try {
    const d = await rpc("dash_invite_member", { p_token: sessionToken, p_name: name, p_email: email, p_role: inviteRole });
    const slot = document.getElementById("just-invited");
    if (slot) slot.innerHTML = `
      <div class="plate" style="margin-top:1rem;border-color:rgba(61,220,151,.55);background:rgba(61,220,151,.08)">
        <p style="margin:0;font-weight:700;color:var(--green)">Invite created for ${esc(name)}. Give them this code:</p>
        <p class="num" style="margin:.6rem 0 0;display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;font-size:1.5rem;font-weight:800;letter-spacing:.15em">
          ${esc(d.invite_code)}
          <button type="button" class="btn btn-ghost btn-sm" style="letter-spacing:normal" onclick="copyText('${esc(d.invite_code)}', this)">Copy code</button>
        </p>
        <p class="dim small" style="margin:.5rem 0 0">The code stays saved in the member list below, so you can copy it again any time until they finish setup.</p>
      </div>`;
    document.getElementById("invite-name").value = "";
    document.getElementById("invite-email").value = "";
    setErr("invite-err", "");
    await loadMembers();
    const st = await rpc("dash_lock_status", { p_token: sessionToken }).catch(() => null);
    if (st) S.roles = st.roles || S.roles;
  } catch (e) {
    setErr("invite-err", e.message);
  }
  btn.disabled = false; btn.textContent = "＋ Create invite";
  return false;
}
async function loadMembers() {
  const slot = document.getElementById("member-list");
  if (!slot) return;
  try {
    const d = await rpc("dash_list_members", { p_token: sessionToken });
    membersCache = d.members || [];
    slot.innerHTML = memberListHtml();
  } catch (e) {
    slot.innerHTML = `<p class="err" style="margin-top:.75rem">Couldn't load the member list. <button type="button" class="btn btn-ghost btn-sm" onclick="loadMembers()">Try again</button></p>`;
  }
}
function memberListHtml() {
  const members = membersCache || [];
  if (members.length === 0) return `<p class="dim" style="margin-top:.75rem">Nobody invited yet — you're the only person who can sign in.</p>`;
  const statusMeta = {
    invited: { label: "Invited — waiting for setup", color: "var(--amber)", bg: "rgba(255,176,32,.14)" },
    active: { label: "Active", color: "var(--green)", bg: "rgba(61,220,151,.14)" },
    revoked: { label: "Revoked", color: "var(--red-bright)", bg: "rgba(255,107,107,.12)" },
  };
  return `<ul class="clean" style="display:grid;gap:.75rem;margin-top:.75rem">
    ${members.map((m) => {
      const sm = statusMeta[m.status];
      return `
      <li class="plate">
        <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center">
          <span style="font-size:1.1rem;font-weight:800">${esc(m.name)}</span>
          <span class="pill" style="color:var(--accent-bright);background:var(--accent-dim);text-transform:capitalize">${esc(m.role)}</span>
          <span class="pill" style="color:${sm.color};background:${sm.bg}">${sm.label}</span>
        </div>
        <p class="dim" style="margin:.3rem 0 0">${esc(m.email)} · Invited ${new Date(m.created_at).toLocaleDateString("en-CA", { dateStyle: "medium" })}</p>
        ${m.status === "invited" ? `
        <p class="num" style="margin:.6rem 0 0;display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;font-size:1.1rem;font-weight:800;letter-spacing:.12em">
          Invite code: ${esc(m.invite_code)}
          <button type="button" class="btn btn-ghost btn-sm" style="letter-spacing:normal" onclick="copyText('${esc(m.invite_code)}', this)">Copy code</button>
        </p>` : ""}
        <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.75rem" id="member-actions-${m.id}">
          ${m.status !== "revoked" ? `<button type="button" class="btn btn-danger-outline btn-sm" onclick="confirmMemberAction(${m.id}, 'revoke')">Revoke access</button>` : ""}
          ${m.status === "revoked" ? `<button type="button" class="btn btn-ghost btn-sm" onclick="confirmMemberAction(${m.id}, 'remove')">🗑 Remove record</button>` : ""}
        </div>
      </li>`;
    }).join("")}
  </ul>`;
}
function confirmMemberAction(id, kind) {
  const m = (membersCache || []).find((x) => x.id === id);
  const slot = document.getElementById(`member-actions-${id}`);
  if (!slot || !m) return;
  slot.innerHTML = `
    <span style="font-weight:700;color:var(--red-bright)">${kind === "revoke"
      ? `Cut ${esc(m.name)}'s access now? Their sessions end immediately.`
      : `Delete ${esc(m.name)}'s record for good?`}</span>
    <button type="button" class="btn btn-danger btn-sm" onclick="doMemberAction(${id}, '${kind}')">${kind === "revoke" ? "Yes, revoke" : "Yes, remove"}</button>
    <button type="button" class="btn btn-ghost btn-sm" onclick="loadMembers()">Cancel</button>`;
}
async function doMemberAction(id, kind) {
  try {
    await rpc(kind === "revoke" ? "dash_revoke_member" : "dash_remove_member", { p_token: sessionToken, p_id: id });
    await loadMembers();
  } catch (e) { alert(e.message); }
}

/* ---------------- alerts (owner only, real server events) ---------------- */
async function loadAlerts(scroll) {
  try {
    S.alerts = await rpc("dash_list_alerts", { p_token: sessionToken });
  } catch { S.alerts = null; }
  if (S.tab === "alerts" && S.country === "CA" && S.data) {
    renderDashboard(false);
    if (scroll) {
      setTimeout(() => document.getElementById("security-alerts-section")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  }
}
const SEV_META = {
  High: { color: "var(--red-bright)", bg: "rgba(255,107,107,.12)" },
  Medium: { color: "var(--amber)", bg: "rgba(255,176,32,.14)" },
  Low: { color: "var(--dim)", bg: "rgba(168,184,179,.14)" },
};
function alertsHtml() {
  const d = S.alerts;
  if (!d) return `<main><p class="dim" style="padding:3rem 0;text-align:center;font-size:1.1rem">Loading security alerts…</p></main>`;
  const alerts = d.alerts || [];
  const locked = d.locked_members || [];
  return `
  <main>
    <section class="panel" id="security-alerts-section" aria-label="Security alerts" style="scroll-margin-top:6rem">
      <div class="section-head"><span class="ring">🛡</span>
        <div><h2>Security alerts</h2><p>Recorded by the server as things happen — failed unlocks, lockouts, invites and lock changes on this dashboard.</p></div>
      </div>
      ${alerts.length === 0 ? `<p class="dim" style="margin-top:1rem">No security events recorded yet. When something happens — a failed unlock, a lockout, a new invite — it shows up here.</p>` : `
      <ul class="clean" style="display:grid;gap:.6rem;margin-top:1rem">
        ${alerts.map((a) => {
          const sev = SEV_META[a.severity] || SEV_META.Low;
          return `
          <li class="plate">
            <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center">
              <strong>${esc(a.title)}</strong>
              <span class="pill" style="color:${sev.color};background:${sev.bg}">${esc(a.severity)}</span>
              ${a.needs_review ? `<span class="pill" style="color:var(--on-accent);background:var(--amber)">Needs review</span>` : ""}
              <span class="dim small" style="margin-left:auto">${fmtDateTime(a.created_at)}</span>
            </div>
            ${a.detail ? `<p class="dim" style="margin:.35rem 0 0">${esc(a.detail)}</p>` : ""}
            <p class="dim small" style="margin:.25rem 0 0">${esc(a.scope)}</p>
            ${a.needs_review ? `<button type="button" class="btn btn-outline btn-sm" style="margin-top:.6rem" onclick="markAlertReviewed(${a.id})">Mark reviewed</button>` : ""}
          </li>`;
        }).join("")}
      </ul>`}
    </section>

    <section class="panel" style="margin-top:1.25rem" aria-label="Locked accounts">
      <div class="section-head"><span class="ring">🔒</span>
        <div><h2>Locked accounts</h2><p>Accounts lock after repeated failed sign-ins. Review, then unlock — owner-only.</p></div>
      </div>
      <p class="dim" style="margin-top:.9rem;display:flex;gap:.5rem;align-items:flex-start"><span class="accent">🔑</span><span>
        <strong class="accent">Owner-only control.</strong> Accountant and Manager (limited)
        logins can see that an account is locked — they can never unlock one. Only you can, from here.</span></p>
      ${d.owner_locked_until ? `
        <div class="plate" style="margin-top:1rem">
          <strong>Your owner account</strong> is locked until ${fmtDateTime(d.owner_locked_until)} after too many wrong tries.
          It unlocks on its own — nobody else can unlock it for you.
        </div>` : ""}
      ${locked.length === 0 && !d.owner_locked_until ? `<p class="dim" style="margin-top:1rem">No accounts are locked right now.</p>` : ""}
      <ul class="clean" style="display:grid;gap:.6rem;margin-top:1rem">
        ${locked.map((m) => `
          <li class="plate">
            <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center">
              <strong style="font-size:1.1rem">${esc(m.name)}</strong>
              <span class="pill" style="color:var(--accent-bright);background:var(--accent-dim);text-transform:capitalize">${esc(m.role)} · limited</span>
              <span class="pill" style="color:var(--red-bright);background:rgba(255,107,107,.14)">Locked</span>
            </div>
            <p class="dim" style="margin:.35rem 0 0"><strong style="color:var(--text)">Why:</strong> locked after 5 failed sign-in attempts in a row.</p>
            <p class="dim small" style="margin:.2rem 0 0"><strong style="color:var(--text)">Locked until:</strong> ${fmtDateTime(m.locked_until)} (${esc(m.email)})</p>
            <button type="button" class="btn btn-primary btn-sm" style="margin-top:.6rem" onclick="unlockMemberAccount(${m.member_id})">🔓 Unlock account</button>
          </li>`).join("")}
      </ul>
      <p class="dim" style="margin-top:1rem">Your own owner account locks itself for 15 minutes after 5 wrong tries and unlocks on its own — it never
      needs an unlock here, and nobody else can unlock it for you.</p>
    </section>
  </main>`;
}
async function markAlertReviewed(id) {
  try {
    await rpc("dash_mark_alert_reviewed", { p_token: sessionToken, p_id: id });
    await loadAlerts();
    refreshAlertsBadge();
  } catch (e) { alert(e.message); }
}
async function unlockMemberAccount(memberId) {
  try {
    await rpc("dash_unlock_member", { p_token: sessionToken, p_member_id: memberId });
    await loadAlerts();
  } catch (e) { alert(e.message); }
}

/* ---------------- settings (owner only) ---------------- */
function openSettings() {
  const data = S.data;
  openModal("Launch date & subscribers", `
  <form onsubmit="return saveSettings(event)">
    <div class="field">
      <label class="lbl" for="set-launch">Launch day (leave blank until it's firm)</label>
      <input class="inp" id="set-launch" type="date" value="${esc(data.launchDate || "")}">
      <p class="dim small" style="margin-top:.35rem">Founding sponsors advertise free until this day; first payments fall due on it.</p>
    </div>
    <div class="field">
      <span class="lbl">Subscribers by edition</span>
      <div class="grid grid-2" style="gap:.75rem">
        ${EDITIONS.map((e) => `
        <div>
          <label class="lbl" for="set-${esc(e)}" style="font-size:.82rem">${esc(e)}</label>
          <input class="inp" id="set-${esc(e)}" inputmode="numeric" value="${data.subscribers[e] ?? 0}"
            oninput="this.value=this.value.replace(/[^0-9]/g,'')">
        </div>`).join("")}
      </div>
    </div>
    <p id="set-err" class="err" role="alert"></p>
    <button type="submit" class="btn btn-primary btn-big" id="set-save">Save</button>
  </form>`);
}
async function saveSettings(ev) {
  ev.preventDefault();
  const subscribers = {};
  for (const e of EDITIONS) subscribers[e] = Math.max(0, Math.floor(Number(document.getElementById(`set-${e}`).value) || 0));
  const btn = document.getElementById("set-save");
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    await rpc("dash_update_settings", {
      p_token: sessionToken,
      p_launch_date: document.getElementById("set-launch").value || null,
      p_subscribers: subscribers,
    });
    closeModal();
    await reloadDashboard();
  } catch (e) {
    btn.disabled = false; btn.textContent = "Save";
    setErr("set-err", e.message);
  }
  return false;
}

/* ---------------- security panel (owner only) ---------------- */
function openSecurity() {
  const roles = S.roles || [];
  openModal("Security & access", `
  <div style="display:grid;gap:1.5rem">
    <section aria-label="Two-factor lock">
      <h3>🛡 Two-factor lock is on</h3>
      <p class="dim" style="margin-top:.4rem">PIN + authenticator code to get in. Every part of this dashboard — sponsors, payments, promo codes, app
      connections — refuses to load until you unlock. <strong style="color:var(--text)">You don't need to
      log out:</strong> it locks itself 10 minutes after you leave the app, or after 10 minutes untouched, and
      always after 8 hours. Lock now locks it instantly.</p>
      <button type="button" class="btn btn-outline" style="margin-top:.75rem" onclick="closeModal(); lockNow()">🔒 Lock now</button>
    </section>
    <section aria-label="Face ID and fingerprint">
      <h3>👆 Face ID / fingerprint</h3>
      <p class="dim" style="margin-top:.4rem">Quick unlock with your phone's face or fingerprint check is a store-app feature — it isn't part of
      this website build, so on the web it's PIN + code every time. Your face never leaves your phone either way,
      and no face picture or template is ever stored here.</p>
    </section>
    <section aria-label="Who can access">
      <h3>Who can access</h3>
      <p class="dim" style="margin-top:.4rem">You invite Managers and Accountants from the Access tab. Each person gets their own login with their own
      PIN + authenticator — never yours — and sees only their role's slice. Revoking someone there ends their
      access immediately; your lock is never touched.</p>
      <ul class="clean" style="display:grid;gap:.75rem;margin-top:.75rem">
        ${roles.map((r) => `
        <li class="plate">
          <p style="margin:0;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;font-weight:800">${esc(r.label)}
            <span class="pill" style="color:${r.status === "active" ? "var(--green)" : "var(--dim)"};background:${r.status === "active" ? "rgba(61,220,151,.14)" : "rgba(168,184,179,.14)"}">
              ${r.status === "active" ? (r.role === "owner" ? "Active — that's you" : "Active — members invited") : "Planned — not invited yet"}</span></p>
          <ul style="margin:.5rem 0 0;padding-left:1.2rem;color:var(--dim);display:grid;gap:.25rem">
            ${(r.permissions || []).map((perm) => `<li>${esc(perm)}</li>`).join("")}
          </ul>
        </li>`).join("")}
      </ul>
    </section>
    <section aria-label="Save this page">
      <h3>Save this page</h3>
      <p class="dim" style="margin-top:.4rem">Add this dashboard to your phone's home screen so it's one tap away. The saved page
      still asks for your PIN + code — saving it doesn't weaken the lock.</p>
    </section>
    <section aria-label="Reset lock">
      <button type="button" class="btn btn-ghost btn-sm" style="color:var(--red-bright)" onclick="document.getElementById('reset-form').classList.toggle('hidden')">Reset the lock (new PIN / new authenticator)</button>
      <form id="reset-form" class="hidden" style="margin-top:.75rem" onsubmit="return resetLock(event)">
        <p class="dim">Prove it's you with your current PIN + code. The old lock and all sessions are removed, then you set up a fresh one.</p>
        <div class="field" style="margin-top:.75rem">
          <label class="lbl" for="reset-pin">Current PIN</label>
          <input class="inp" id="reset-pin" type="password" inputmode="numeric" autocomplete="current-password">
        </div>
        <div class="field">
          <label class="lbl" for="reset-code">Current 6-digit code (or recovery code)</label>
          <input class="inp" id="reset-code" autocomplete="one-time-code">
        </div>
        <p id="reset-err" class="err" role="alert"></p>
        <button type="submit" class="btn btn-danger" id="reset-btn">Remove lock and set up again</button>
      </form>
    </section>
  </div>`);
}
async function resetLock(ev) {
  ev.preventDefault();
  const pin = document.getElementById("reset-pin").value.replace(/\D/g, "");
  const code = document.getElementById("reset-code").value.trim();
  const btn = document.getElementById("reset-btn");
  btn.disabled = true; btn.textContent = "Resetting…";
  try {
    await rpc("dash_reset_lock", { p_pin: pin, p_code: code });
    stopAutoLockWatch();
    setSessionToken("");
    closeModal();
    renderSetupLock();
  } catch (e) {
    btn.disabled = false; btn.textContent = "Remove lock and set up again";
    setErr("reset-err", e.message);
  }
  return false;
}

/* ---------------- boot ---------------- */
function inviteCodeFromHash() {
  try {
    const m = window.location.hash.match(/invite=([A-Za-z0-9-]+)/);
    return (m?.[1] ?? "").toUpperCase();
  } catch { return ""; }
}

(async function boot() {
  const invite = inviteCodeFromHash();
  if (invite) { renderMemberSetup(invite); return; }
  if (!sessionToken) {
    // No stored session: find out whether a lock exists at all.
    try {
      const st = await rpc("dash_lock_status", { p_token: "" });
      if (!st.configured) { renderSetupLock(); return; }
      S.roles = st.roles || [];
    } catch (e) {
      lockShell("Couldn't check the lock just now", `
        <p class="err" style="margin-top:1rem">${esc(e.message)}</p>
        <button type="button" class="btn btn-primary btn-big" style="margin-top:1rem" onclick="location.reload()">Try again</button>`);
      return;
    }
    renderUnlock(lockNotice);
    return;
  }
  if (awayLocked) {
    // Validate the stored token with the server before trusting it; the
    // screen still starts locked because the owner was away past grace.
    try {
      const st = await rpc("dash_lock_status", { p_token: sessionToken });
      if (!st.configured) { setSessionToken(""); renderSetupLock(); return; }
      if (!st.unlocked) setSessionToken("");
      S.roles = st.roles || [];
    } catch {}
    renderUnlock(lockNotice);
    return;
  }
  await enterDashboard();
})();
