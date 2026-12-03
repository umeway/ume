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

  const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Loading / error / missing-key message shown instead of the app; retry only where it can help
  function setStatus(text, { retry = false, error = false } = {}) {
    $("status").hidden = !text;
    $("status").classList.toggle("is-error", error);
    $("status-text").textContent = text;
    $("status-retry").hidden = !retry;
  }

  // While a request is running: block double taps and say what is happening
  async function busy(btn, label, task) {
    const before = btn.textContent;
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
    btn.textContent = label;
    try {
      return await task();
    } finally {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
      btn.textContent = before;
    }
  }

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
      ? registry.calendars.map((c, i) => {
        const label = `cal-name-${i}`; // so each 編集 / 開く button is announced with its calendar
        return `<li class="row cal"><div class="cal-text" id="${label}">` +
          `<p class="cal-title">${escapeHTML(c.title || "（名前なし）")}</p>` +
          (c.summary ? `<p class="cal-sub">${escapeHTML(c.summary)}</p>` : "") +
          (c.external ? `<p class="cal-sub">ほかのページ（ここでは編集できません）</p>` : "") + `</div>` +
          `<div class="cal-actions">` +
          `<button type="button" class="btn btn--small" data-copy="${escapeHTML(c.id)}" aria-describedby="${label}">リンクをコピー</button>` +
          `<a class="btn btn--small" href="${escapeHTML(linkOf(c))}" target="_blank" rel="noopener" aria-describedby="${label}">開く</a>` +
          // pages outside this system (e.g. the original home page) can be opened and shared, not edited here
          (c.external ? "" : `<button type="button" class="btn btn--small" data-edit="${escapeHTML(c.id)}" aria-describedby="${label}">編集</button>`) +
          `</div></li>`;
      }).join("")
      : `<li class="row empty">まだありません。下のボタンから作れます</li>`;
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
    if (edit) busy(edit, "読み込み中…", () => openEditor(edit.dataset.edit));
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
    // The editor takes the place of the calendar list until it is saved or cancelled
    $("calendars-section").hidden = true;
    $("editor").hidden = false;
    document.body.classList.add("is-editing");
    window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    $("editor-label").focus({ preventScroll: true });
  }

  function closeEditor() {
    const id = editing && editing.id;
    editing = null;
    $("editor").hidden = true;
    $("calendars-section").hidden = false;
    document.body.classList.remove("is-editing");
    // put keyboard/VoiceOver focus back on the button that opened the editor (the list may have been redrawn)
    const opener = id ? document.querySelector(`[data-edit="${CSS.escape(id)}"]`) : $("new-calendar");
    (opener || $("calendars-title")).focus();
  }

  function renderMonths() {
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const years = new Set([now.getFullYear(), now.getFullYear() + 1]);
    for (const ym of editing.months) years.add(Number(ym.slice(0, 4)));
    $("cal-months").innerHTML = [...years].sort().map((y) =>
      `<p class="months-year">${y}年</p><div class="months-grid" role="group" aria-label="${y}年">` +
      Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`)
        .filter((ym) => ym >= thisMonth || editing.months.has(ym)) // past months only appear if already chosen
        .map((ym) => {
          const now = ym === thisMonth ? ` aria-current="date"` : "";
          return `<button type="button" data-month="${ym}" aria-pressed="${editing.months.has(ym)}"${now}>${Number(ym.slice(5))}月</button>`;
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
      const pid = escapeHTML(p.id);
      const radio = (value, text) =>
        `<label><input type="radio" name="mode-${pid}" value="${value}" data-field="mode"${m.mode === value ? " checked" : ""}><span>${text}</span></label>`;
      return `<li class="row member" data-person="${pid}">` +
        `<label class="member-toggle"><input type="checkbox" data-field="on"${m.on ? " checked" : ""}>` +
        `<span class="dot" style="background:${isColor(p.color) ? p.color : "#999"}" aria-hidden="true"></span>` +
        `<span class="member-name">${escapeHTML(p.name)}</span></label>` +
        `<div class="member-detail"${m.on ? "" : " hidden"}>` +
        `<label class="field"><span class="field-label field-label--small">このカレンダーでの表示名</span>` +
        `<input type="text" data-field="name" maxlength="12" value="${escapeHTML(m.name)}" autocomplete="off"></label>` +
        `<div class="segmented" role="radiogroup" aria-label="${escapeHTML(p.name)}の予定">${radio("shared", "共通")}${radio("own", "このグループ専用")}</div>` +
        `</div></li>`;
    }).join("") || `<li class="row empty">先に「人」を追加してください（やめる → 人を追加）</li>`;
  }

  const onMemberInput = (e) => {
    const li = e.target.closest("[data-person]");
    if (!li || !editing) return;
    const m = editing.members.get(li.dataset.person);
    const field = e.target.dataset.field;
    if (field === "on") {
      m.on = e.target.checked;
      li.querySelector(".member-detail").hidden = !m.on;
    } else if (field === "name") m.name = e.target.value;
    else if (field === "mode" && e.target.checked) m.mode = e.target.value;
  };
  $("cal-members").addEventListener("input", onMemberInput);
  $("cal-members").addEventListener("change", onMemberInput);

  $("cal-cancel").addEventListener("click", closeEditor);

  $("cal-save").addEventListener("click", async () => {
    const months = [...editing.months].sort();
    const chosen = registry.people.filter((p) => editing.members.get(p.id)?.on);
    if (!months.length) return showToast("月を選んでください");
    if (!chosen.length) return showToast("メンバーを選んでください");
    if (chosen.some((p) => !editing.members.get(p.id).name.trim())) return showToast("表示名を入れてください");

    const btn = $("cal-save");
    btn.disabled = true;
    $("cal-cancel").disabled = true; // closing mid-save would let the finished save wipe a newer editor
    btn.textContent = "保存中…";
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
      renderCalendars();
      closeEditor();
      showToast("保存しました");
    } catch {
      showToast("保存できませんでした。もう一度試してください");
    } finally {
      btn.disabled = false;
      $("cal-cancel").disabled = false;
      btn.textContent = "保存";
    }
  });

  $("new-calendar").addEventListener("click", () => openEditor(""));
  // Return in the title field shouldn't do anything surprising; just close the keyboard
  $("cal-title").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); });

  // ---- People ----
  function renderPeople() {
    $("people").innerHTML = registry.people.map((p) =>
      `<li class="row person" data-person="${escapeHTML(p.id)}">` +
      `<label class="swatch"><span class="sr-only">${escapeHTML(p.name)}の色</span>` +
      `<input type="color" value="${isColor(p.color) ? p.color : "#999999"}"></label>` +
      `<label class="person-name"><span class="sr-only">名前</span>` +
      `<input type="text" maxlength="12" value="${escapeHTML(p.name)}" autocomplete="off"></label>` +
      `<button type="button" class="btn btn--small" data-save>保存</button></li>`).join("") ||
      `<li class="row empty">まだいません。下の欄から追加してください</li>`;
  }

  $("people").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-save]");
    if (!btn) return;
    const li = e.target.closest("[data-person]");
    const p = registry.people.find((x) => x.id === li.dataset.person);
    const name = li.querySelector('input[type="text"]').value.trim();
    if (!name) return showToast("名前を入れてください");
    const before = { name: p.name, color: p.color };
    p.name = name.slice(0, 12);
    p.color = li.querySelector('input[type="color"]').value;
    await busy(btn, "保存中…", async () => {
      try {
        await saveRegistry();
        showToast("保存しました（カレンダー内の表示名と色は各カレンダーの編集で）");
      } catch {
        Object.assign(p, before);
        showToast("保存できませんでした");
      }
    });
  });

  $("person-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if ($("person-add").disabled) return;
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
    await busy($("person-add"), "追加中…", async () => {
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
  });

  // ---- Start ----
  async function start() {
    if (!adminKey) return setStatus("管理用リンク（#k=…）から開いてください", { error: true });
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
      setStatus("読み込めませんでした。通信を確認してください", { retry: true, error: true });
    }
  }

  $("status-retry").addEventListener("click", start);

  start();
})();
