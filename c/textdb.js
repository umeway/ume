// Shared textdb.online helpers and the storage rules, used by the calendar page (c/) and the admin page (new/).
// textdb needs no account: whoever knows a key can read and write it, so every key carries a random part.
//   ume-cal-<id>-config   { v, title, months: ["YYYY-MM"], answersKey?, ownSeeded?: [personId],
//                           members: [{ id, name, color, mode: "shared"|"own", availKey? }] }
//   ume-avail-<…>         one person's shared answers { "YYYY-MM-DD": "o"|"a"|"x" }, reused by every calendar
//   answersKey            answers of a calendar's "own" members { "YYYY-MM-DD": { personId: mark } }
"use strict";

window.UmeDB = (() => {
  const TEXTDB = "https://textdb.online";
  const MARK_IDS = ["o", "a", "x"];

  const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  // RegExp#test turns undefined into the string "undefined", so check the type first
  const matches = (re) => (v) => typeof v === "string" && re.test(v);
  const isKey = matches(/^[\w-]{6,80}$/);
  const isCalendarId = matches(/^[\w-]{6,64}$/);
  const isPersonId = matches(/^[\w-]{1,40}$/);
  const isDate = matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
  const isMonth = matches(/^\d{4}-(0[1-9]|1[0-2])$/);
  const isColor = matches(/^#[0-9a-f]{6}$/i);
  const isMark = (v) => MARK_IDS.includes(v);

  const configKey = (calId) => `ume-cal-${calId}-config`;
  const defaultAnswersKey = (calId) => `ume-cal-${calId}`;

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // An unused key reads as empty; anything that isn't a JSON object throws, so it is never overwritten
  async function fetchKey(key) {
    const res = await fetch(`${TEXTDB}/${key}?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`GET ${res.status}`);
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!isObject(data)) throw new Error("unexpected shared data");
    return data;
  }

  async function writeKey(key, data) {
    const res = await fetch(`${TEXTDB}/update`, {
      method: "POST",
      signal: AbortSignal.timeout(10000), // a request frozen by Safari suspending the tab must not stall the queue
      body: new URLSearchParams({ key, value: JSON.stringify(data) }),
    });
    if (!res.ok || (await res.json()).status !== 1) throw new Error("write failed");
  }

  return {
    MARK_IDS, isObject, isKey, isCalendarId, isPersonId, isDate, isMonth, isColor, isMark,
    configKey, defaultAnswersKey, escapeHTML, fetchKey, writeKey,
  };
})();
