// カレンダー管理 — only the owner uses this page. It edits the list of people and the calendars.
// The registry lives in one textdb key that is not in this repo: open /new/#k=<key> once per device.
//   <admin key>           { people: [{ id, name, color, availKey }], calendars: [{ id, title }] }
//   ume-cal-<id>-config   what each calendar page reads (see c/textdb.js)
"use strict";

(() => {
  const DB = window.UmeDB;
  const { isObject, escapeHTML, fetchKey, writeKey, isColor, isMonth } = DB;
  const KEY_STORE = "ume-admin:key";
  const PALETTE = ["#b23a6f", "#2d4f8a", "#6e4a9e", "#c2612a", "#2f6b4f", "#8a6d1f", "#1f7a8a", "#a33a3a"];

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, "0");
  const safeUrl = (u) => (typeof u === "string" && /^https:\/\//.test(u) ? u : "");

  function randomId(n) {
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => abc[b % abc.length]).join("");
  }

  let toastTimer = 0;
  function showToast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("is-shown");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("is-shown"), 2200);
  }

  const setStatus = (text) => ($("status").textContent = text);

  // ---- Admin key ----
  const fromHash = new URLSearchParams(location.hash.slice(1)).get("k");
  const validKey = (k) => typeof k === "string" && /^[\w-]{16,80}$/.test(k);
  let adminKey = "";
  if (validKey(fromHash)) {
    adminKey = fromHash;
    try {
      localStorage.setItem(KEY_STORE, fromHash);
      history.replaceState(null, "", location.pathname); // keep the key out of the address bar and history
    } catch { /* private mode: keep using the hash */ }
  } else {
    try { adminKey = validKey(localStorage.getItem(KEY_STORE)) ? localStorage.getItem(KEY_STORE) : ""; } catch { /* ignore */ }
  }

  let registry = { people: [], calendars: [] };
  let editing = null; // { id, config|null, months:Set, members: Map(personId -> { on, name, mode }) }

  async function saveRegistry() {
    await writeKey(adminKey, registry);
  }

  const calendarUrl = (id) => new URL(`../c/?id=${encodeURIComponent(id)}`, location.href).href;
  const linkOf = (c) => safeUrl(c.url) || calendarUrl(c.id);

  // ---- Calendars list ----
  function renderCalendars() {
    $("calendars").innerHTML = registry.calendars.length
      ? registry.calendars.map((c) =>
        `<li><span class="grow"><b>${escapeHTML(c.title || "（名前なし）")}</b>` +
        `<span class="sub">${escapeHTML(c.summary || "")}</span></span>` +
        `<button type="button" class="btn btn--small" data-copy="${escapeHTML(c.id)}">リンクをコピー</button>` +
        `<a class="btn btn--small" href="${escapeHTML(linkOf(c))}" target="_blank" rel="noopener">開く</a>` +
        `<button type="button" class="btn btn--small" data-edit="${escapeHTML(c.id)}">編集</button></li>`).join("")
      : `<li>まだありません</li>`;
  }

  $("calendars").addEventListener("click", async (e) => {
    const copy = e.target.closest("[data-copy]");
    const edit = e.target.closest("[data-edit]");
    if (copy) {
      const c = registry.calendars.find((x) => x.id === copy.dataset.copy);
      const url = linkOf(c);
      try {
        await navigator.clipboard.writeText(url);
        showToast("リンクをコピーしました");
      } catch {
        prompt("リンク", url);
      }
    }
    if (edit) openEditor(edit.dataset.edit);
  });

  // ---- Calendar editor ----
  async function openEditor(id) {
    let config = null;
    if (id) {
      try {
        config = await fetchKey(DB.configKey(id));
      } catch {
        return showToast("読み込めませんでした");
      }
    }
    const members = new Map();
    for (const p of registry.people) members.set(p.id, { on: false, name: p.name, mode: "shared" });
    const missing = [];
    for (const m of (config && Array.isArray(config.members) ? config.members : [])) {
      if (!isObject(m) || !members.has(m.id)) {
        missing.push(m && m.name);
        continue;
      }
      members.set(m.id, { on: true, name: String(m.name || ""), mode: m.mode === "own" ? "own" : "shared" });
    }
    // Saving would drop anyone the registry doesn't know, so refuse instead
    if (missing.length) return showToast(`登録されていない人がいます（${missing.join("・")}）。先に「人」に追加してください`);
    const months = config && Array.isArray(config.months) ? config.months.filter(isMonth) : [];
    editing = { id, config, months: new Set(months), members };
    $("editor-label").textContent = id ? "カレンダーを編集" : "新しいカレンダー";
    $("cal-title").value = (config && config.title) || "";
    renderMonths();
    renderMembers();
    $("editor").hidden = false;
    $("editor").scrollIntoView({ behavior: "smooth" });
  }

  function renderMonths() {
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const years = new Set([now.getFullYear(), now.getFullYear() + 1]);
    for (const ym of editing.months) years.add(Number(ym.slice(0, 4)));
    $("cal-months").innerHTML = [...years].sort().map((y) =>
      `<p class="months-year">${y}年</p><div class="months-grid">` +
      Array.from({ length: 12 }, (_, i) => {
        const ym = `${y}-${pad(i + 1)}`;
        const past = ym < thisMonth && !editing.months.has(ym); // past months only stay if already chosen
        return `<button type="button" data-month="${ym}" aria-pressed="${editing.months.has(ym)}"${past ? " disabled" : ""}>${i + 1}月</button>`;
      }).join("") + `</div>`).join("");
  }

  $("cal-months").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-month]");
    if (!btn) return;
    const ym = btn.dataset.month;
    if (editing.months.has(ym)) editing.months.delete(ym);
    else editing.months.add(ym);
    btn.setAttribute("aria-pressed", String(editing.months.has(ym)));
  });

  function renderMembers() {
    $("cal-members").innerHTML = registry.people.map((p) => {
      const m = editing.members.get(p.id);
      return `<li data-person="${escapeHTML(p.id)}"><input type="checkbox" data-field="on" ${m.on ? "checked" : ""} aria-label="${escapeHTML(p.name)}を入れる">` +
        `<span class="dot" style="background:${isColor(p.color) ? p.color : "#999"}"></span>` +
        `<input type="text" data-field="name" maxlength="12" value="${escapeHTML(m.name)}" aria-label="表示名">` +
        `<select data-field="mode" aria-label="予定の種類"><option value="shared" ${m.mode === "shared" ? "selected" : ""}>共通</option>` +
        `<option value="own" ${m.mode === "own" ? "selected" : ""}>このグループ専用</option></select></li>`;
    }).join("") || `<li>先に「人」を追加してください</li>`;
  }

  const onMemberInput = (e) => {
    const li = e.target.closest("[data-person]");
    if (!li || !editing) return;
    const m = editing.members.get(li.dataset.person);
    const field = e.target.dataset.field;
    if (field === "on") m.on = e.target.checked;
    else if (field === "name") m.name = e.target.value;
    else if (field === "mode") m.mode = e.target.value;
  };
  $("cal-members").addEventListener("input", onMemberInput);
  $("cal-members").addEventListener("change", onMemberInput);

  $("cal-cancel").addEventListener("click", () => {
    editing = null;
    $("editor").hidden = true;
  });

  $("cal-save").addEventListener("click", async () => {
    const months = [...editing.months].sort();
    const chosen = registry.people.filter((p) => editing.members.get(p.id)?.on);
    if (!months.length) return showToast("月を選んでください");
    if (!chosen.length) return showToast("メンバーを選んでください");
    if (chosen.some((p) => !editing.members.get(p.id).name.trim())) return showToast("表示名を入れてください");

    const btn = $("cal-save");
    btn.disabled = true;
    try {
      const id = (editing.id ||= randomId(16)); // a retry after a failed save reuses the same calendar
      const old = editing.config;
      const answersKey = old && DB.isKey(old.answersKey) ? old.answersKey : DB.defaultAnswersKey(id);
      const members = chosen.map((p) => {
        const m = editing.members.get(p.id);
        const member = { id: p.id, name: m.name.trim().slice(0, 12), color: p.color, mode: m.mode };
        if (m.mode === "shared") member.availKey = p.availKey; // own members don't reveal their personal key
        return member;
      });
      // The first time someone becomes "own" here, their own answers start as a copy of their shared ones.
      // ownSeeded remembers who has been copied, so switching back and forth later keeps their own answers.
      const seeded = new Set(old && Array.isArray(old.ownSeeded) ? old.ownSeeded.filter(DB.isPersonId) : []);
      const toSeed = members.filter((m) => m.mode === "own" && !seeded.has(m.id));
      if (toSeed.length) {
        const answers = await fetchKey(answersKey);
        for (const m of toSeed) {
          for (const row of Object.values(answers)) if (isObject(row)) delete row[m.id]; // no stale leftovers
          const avail = await fetchKey(registry.people.find((p) => p.id === m.id).availKey);
          for (const [date, mark] of Object.entries(avail)) {
            if (!DB.isDate(date) || !DB.isMark(mark)) continue;
            if (!isObject(answers[date])) answers[date] = {};
            answers[date][m.id] = mark;
          }
          seeded.add(m.id);
        }
        for (const date of Object.keys(answers)) if (!isObject(answers[date]) || !Object.keys(answers[date]).length) delete answers[date];
        await writeKey(answersKey, answers); // before the settings, so a failed save simply copies again next time
      }
      const config = { v: 1, title: $("cal-title").value.trim().slice(0, 40), months, answersKey, members };
      if (seeded.size) config.ownSeeded = [...seeded];
      await writeKey(DB.configKey(id), config);

      const summary = `${months.map((ym) => `${Number(ym.slice(5))}月`).join("・")}　${members.map((m) => m.name).join("・")}`;
      const next = registry.calendars.some((c) => c.id === id)
        ? registry.calendars.map((c) => (c.id === id ? { ...c, title: config.title, summary } : c))
        : [{ id, title: config.title, summary }, ...registry.calendars];
      await writeKey(adminKey, { ...registry, calendars: next });
      registry.calendars = next; // only once saved, so a failed save leaves nothing half-done
      editing = null;
      $("editor").hidden = true;
      renderCalendars();
      showToast("保存しました");
    } catch {
      showToast("保存できませんでした。もう一度試してください");
    } finally {
      btn.disabled = false;
    }
  });

  $("new-calendar").addEventListener("click", () => openEditor(""));

  // ---- People ----
  function renderPeople() {
    $("people").innerHTML = registry.people.map((p) =>
      `<li data-person="${escapeHTML(p.id)}"><input type="color" value="${isColor(p.color) ? p.color : "#999999"}" aria-label="色">` +
      `<input type="text" maxlength="12" value="${escapeHTML(p.name)}" aria-label="名前">` +
      `<button type="button" class="btn btn--small" data-save>保存</button></li>`).join("") || `<li>まだいません</li>`;
  }

  $("people").addEventListener("click", async (e) => {
    if (!e.target.closest("[data-save]")) return;
    const li = e.target.closest("[data-person]");
    const p = registry.people.find((x) => x.id === li.dataset.person);
    const name = li.querySelector('input[type="text"]').value.trim();
    if (!name) return showToast("名前を入れてください");
    const before = { name: p.name, color: p.color };
    p.name = name.slice(0, 12);
    p.color = li.querySelector('input[type="color"]').value;
    try {
      await saveRegistry();
      showToast("保存しました（カレンダー内の表示名と色は各カレンダーの編集で）");
    } catch {
      Object.assign(p, before);
      showToast("保存できませんでした");
    }
  });

  $("person-add").addEventListener("click", async () => {
    const name = $("person-name").value.trim();
    if (!name) return showToast("名前を入れてください");
    const used = new Set(registry.people.map((p) => p.color));
    const id = randomId(8);
    registry.people.push({
      id,
      name: name.slice(0, 12),
      color: PALETTE.find((c) => !used.has(c)) || PALETTE[registry.people.length % PALETTE.length],
      availKey: `ume-avail-${id}-${randomId(16)}`,
    });
    try {
      await saveRegistry();
      $("person-name").value = "";
      renderPeople();
      if (editing) {
        editing.members.set(id, { on: false, name: name.slice(0, 12), mode: "shared" });
        renderMembers();
      }
      showToast(`${name}さんを追加しました`);
    } catch {
      registry.people.pop();
      showToast("保存できませんでした");
    }
  });

  // ---- Start ----
  async function start() {
    if (!adminKey) return setStatus("管理用リンク（#k=…）から開いてください");
    setStatus("読み込み中…");
    try {
      const data = await fetchKey(adminKey);
      registry = {
        people: Array.isArray(data.people) ? data.people : [],
        calendars: Array.isArray(data.calendars) ? data.calendars : [],
      };
      setStatus("");
      $("app").hidden = false;
      renderCalendars();
      renderPeople();
    } catch {
      setStatus("読み込めませんでした。通信を確認して開き直してください");
    }
  }

  start();
})();
