// Run by .github/workflows/reminders.yml every few minutes.
// Finds event reminders that are due and pushes them to every phone that turned notifications on.
import webpush from "web-push";
import fs from "node:fs";
import vm from "node:vm";

const { CAL_KEY, VAPID_PRIVATE_KEY } = process.env;
if (!CAL_KEY || !VAPID_PRIVATE_KEY) throw new Error("CAL_KEY and VAPID_PRIVATE_KEY secrets are required");

// Reuse the settings the app itself uses.
const ctx = {};
vm.runInNewContext(fs.readFileSync(new URL("../events.js", import.meta.url), "utf8") +
  "\nthis.out = { CALENDAR, FIREBASE_CONFIG, VAPID_PUBLIC_KEY };", ctx);
const { CALENDAR, FIREBASE_CONFIG, VAPID_PUBLIC_KEY } = ctx.out;

const SITE = "https://lachlan-barnett.github.io/Shared-Calendar/";
webpush.setVapidDetails(SITE, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const ROOT = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents`;
const KEY = `key=${FIREBASE_CONFIG.apiKey}`;
const calPath = `calendars/${CAL_KEY}`;

const decode = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) =>
  [k, v.stringValue ?? (v.integerValue !== undefined ? Number(v.integerValue) : v.doubleValue ?? v.booleanValue ?? null)]));

async function list(coll) {
  const out = [];
  let page = "";
  do {
    const r = await fetch(`${ROOT}/${calPath}/${coll}?pageSize=300&${KEY}${page ? "&pageToken=" + page : ""}`);
    if (!r.ok) throw new Error(`read ${coll}: ${r.status} ${await r.text()}`);
    const j = await r.json();
    for (const d of j.documents || []) out.push({ id: d.name.split("/").pop(), ...decode(d.fields) });
    page = j.nextPageToken || "";
  } while (page);
  return out;
}

// Claims a reminder so it is only ever sent once, even if two runs overlap.
async function claim(id) {
  const r = await fetch(`${ROOT}/${calPath}/sent?documentId=${encodeURIComponent(id)}&${KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { at: { integerValue: String(Date.now()) } } }),
  });
  if (r.status === 409) return false;
  if (!r.ok) throw new Error(`claim ${id}: ${r.status} ${await r.text()}`);
  return true;
}

// ---------- time zones: wall-clock time in a zone -> UTC ms ----------
function zoneFor(dateStr) {
  const z = (CALENDAR.timeZones || []).find(r => dateStr >= r.from && dateStr <= r.to);
  return z ? z.zone : CALENDAR.homeTimeZone || "UTC";
}
function offsetMs(utcMs, zone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .formatToParts(new Date(utcMs)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - utcMs;
}
function wallToUtc(dateStr, timeStr) {
  const [y, m, d] = dateStr.split("-").map(Number), [hh, mm] = timeStr.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm), zone = zoneFor(dateStr);
  let utc = guess - offsetMs(guess, zone);
  utc = guess - offsetMs(utc, zone);
  return utc;
}

const ymd = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const addMonths = (s, n) => {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + n, d));
  return ymd(dt);
};

function occurrenceDates(e, untilStr) {
  const out = [];
  for (let i = 0; i < 1000; i++) {
    let s;
    switch (e.repeat) {
      case "weekly": s = addDays(e.date, 7 * i); break;
      case "fortnightly": s = addDays(e.date, 14 * i); break;
      case "monthly": s = addMonths(e.date, i); break;
      case "yearly": s = addMonths(e.date, 12 * i); break;
      default: s = i === 0 ? e.date : null;
    }
    if (!s || s > untilStr || (e.until && s > e.until)) break;
    out.push(s);
  }
  return out;
}

const fmt12 = t => { const [h, m] = t.split(":").map(Number); return `${(h % 12) || 12}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`; };

// ---------- main ----------
const now = Date.now();
const LOOKBACK = 90 * 60 * 1000; // GitHub's scheduler can run late; still send anything due in the last 90 min.
const horizon = ymd(new Date(now + 3 * 864e5));

const [events, subs] = await Promise.all([list("events"), list("subs")]);
const due = [];

for (const e of events) {
  if (!e.date || !e.title) continue;
  if (e.remindAt) {
    const [d, t] = e.remindAt.split("T");
    due.push({ e, occ: e.date, fire: wallToUtc(d, t), tag: `${e.id}@${e.remindAt}` });
  } else if (e.remind !== undefined && e.remind !== null && e.remind !== "") {
    const mins = Number(e.remind);
    for (const occ of occurrenceDates(e, horizon))
      due.push({ e, occ, fire: wallToUtc(occ, e.time || "09:00") - mins * 60000, tag: `${e.id}@${occ}@${mins}` });
  }
}

const ready = due.filter(x => x.fire <= now && x.fire > now - LOOKBACK);
console.log(`${events.length} events, ${subs.length} phones, ${ready.length} reminder(s) due`);

for (const { e, occ, tag } of ready) {
  if (!(await claim(tag.replace(/[^\w@.-]/g, "_")))) { console.log("already sent:", tag); continue; }
  const when = e.time ? fmt12(e.time) + (e.endTime ? "–" + fmt12(e.endTime) : "") : "All day";
  const dateLabel = new Date(occ + "T00:00:00Z").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const payload = JSON.stringify({ title: e.title, body: [`${dateLabel} · ${when}`, e.location].filter(Boolean).join("\n"), tag, url: SITE });

  for (const s of subs) {
    try {
      await webpush.sendNotification(JSON.parse(s.sub), payload, { TTL: 6 * 3600 });
      console.log("sent", tag, "→", s.id);
    } catch (err) {
      console.log("failed", tag, "→", s.id, err.statusCode || err.message);
      if (err.statusCode === 404 || err.statusCode === 410)
        await fetch(`${ROOT}/${calPath}/subs/${s.id}?${KEY}`, { method: "DELETE" });
    }
  }
}
