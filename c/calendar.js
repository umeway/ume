// 予定調整カレンダー — people mark each day ○ / △ / ✕ and the calendar shows the combined result.
// Everything about a calendar (title, months, people) comes from its settings in textdb (see textdb.js),
// written on /new/. The page picks its calendar with ?id=… ; the old /calendar/ and /hina/ links redirect here.
"use strict";

(() => {
  const DB = window.UmeDB;
  const { isObject, escapeHTML, fetchKey, writeKey } = DB;

  const CAL_ID = new URLSearchParams(location.search).get("id") || "";
  // The first two calendars predate ?id= links; keep the names people already picked on those devices
  const LEGACY_PREFIX = { "7Qm2Vx9LpR4sKd8Hn3Wt": "ume-calendar", UQuzuRYesxpASPp4R9ve: "ume-hina-calendar" };
  const PREFIX = LEGACY_PREFIX[CAL_ID] || `ume-cal:${CAL_ID}`; // localStorage
  const CONFIG_CACHE = `${PREFIX}:config`;
  const ANSWERS_CACHE = `${PREFIX}:answers`; // merged view { date: { personId: mark } }
  const UNSYNCED_CACHE = `${PREFIX}:unsynced`; // edits not yet saved remotely, kept across reloads
  const PERSON_CACHE = `${PREFIX}:person`;
  const CONFIG_KEY = DB.configKey(CAL_ID);
  const POLL_MS = 15000;
  const SCROLL_TABS_FROM = 4; // this many months or more: the month tabs scroll sideways

  const MARKS = { o: "○", a: "△", x: "✕" };
  const BRUSHES = [
    { id: "o", label: "○" },
    { id: "a", label: "△" },
    { id: "x", label: "✕" },
    { id: "", label: "空白" },
  ];
  const WEEKDAYS = "月火水木金土日";
  const SUMMARY_MARK = { best: "◎", maybe: "△", no: "✕", wait: "–" };
  const SUMMARY_SHORT = { best: "全員OK", maybe: "△あり", no: "✕あり", wait: "未入力あり" };
  const SUMMARY_LABEL = { best: "全員参加できる", maybe: "△あり", no: "✕あり", wait: "未入力あり", "": "未入力" };

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false; // storage full or blocked: keep working in memory
    }
  }

  function parseJSON(text) {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  // ---- Settings ----
  // Validated settings, or null when unusable
  function cleanConfig(raw) {
    if (!isObject(raw) || !Array.isArray(raw.members) || !Array.isArray(raw.months)) return null;
    const months = [...new Set(raw.months.filter(DB.isMonth))].sort();
    const seen = new Set();
    const people = raw.members
      .filter((p) => isObject(p) && DB.isPersonId(p.id) && typeof p.name === "string" && p.name.trim() && !seen.has(p.id) && seen.add(p.id))
      .map((p) => {
        const shared = p.mode !== "own" && DB.isKey(p.availKey);
        return {
          id: p.id,
          name: p.name.trim().slice(0, 12),
          color: DB.isColor(p.color) ? p.color : "#5c5446",
          own: !shared,
          availKey: shared ? p.availKey : "",
        };
      });
    if (!months.length || !people.length) return null;
    const answersKey = DB.isKey(raw.answersKey) ? raw.answersKey : DB.defaultAnswersKey(CAL_ID);
    for (const p of people) p.key = p.own ? answersKey : p.availKey; // where this person's answers live
    shortNames(people);
    return { title: typeof raw.title === "string" ? raw.title.trim().slice(0, 40) : "", months, people, answersKey };
  }

  // One letter per person in each day's mini table: the first letter, or else the first letter that
  // tells them apart from everyone sharing it (テスト1/テスト2 → 1/2, 山田/山本 → 田/本)
  function shortNames(people) {
    for (const p of people) {
      const chars = [...p.name];
      const clash = people.filter((q) => q !== p && [...q.name][0] === chars[0]);
      const i = clash.length ? chars.findIndex((c, k) => clash.every((q) => [...q.name][k] !== c)) : 0;
      p.short = chars[Math.max(i, 0)];
    }
  }

  const PLAIN = { id: "plain", kicker: "", tabSub: "", color: "#f3f2ee", specials: () => ({}) };

  function buildMonths(months) {
    return months.map((ym) => {
      const y = Number(ym.slice(0, 4));
      const m = Number(ym.slice(5)) - 1;
      const theme = (window.UmeThemes && window.UmeThemes[m + 1]) || PLAIN;
      return { y, m, theme, tab: `${m + 1}月`, title: `${m + 1}月の予定`, specials: theme.specials(y) };
    });
  }

  function showError(message, retry) {
    document.body.dataset.theme = "plain";
    $("hero-kicker").textContent = "";
    $("hero-title").textContent = retry ? "読み込めませんでした" : "カレンダーが見つかりません";
    $("hero-group").textContent = message;
    document.querySelectorAll(".panel").forEach((el) => (el.hidden = true));
    document.body.classList.remove("is-loading");
    if (retry) {
      // the home-screen app has no reload button of its own
      const btn = Object.assign(document.createElement("button"), { type: "button", className: "btn retry", textContent: "再読み込み" });
      btn.addEventListener("click", () => location.reload());
      $("hero-group").after(btn);
    }
  }

  // ---- Boot: cached settings render at once; fetched ones replace them (reloading if they changed) ----
  async function boot() {
    if (!DB.isCalendarId(CAL_ID)) return showError("リンクを確認してください");
    const cachedText = readStorage(CONFIG_CACHE);
    const cached = cleanConfig(parseJSON(cachedText));
    if (cached) return start(cached, cachedText);
    try {
      // index.html already started this request in <head> (first visit only), so it overlaps loading the scripts
      const early = window.__umeConfig && (await window.__umeConfig.catch(() => null));
      const raw = early != null ? parseJSON(early || "{}") : await fetchKey(CONFIG_KEY);
      const config = cleanConfig(raw);
      if (!config) return showError("リンクを確認してください");
      const text = JSON.stringify(raw);
      writeStorage(CONFIG_CACHE, text);
      start(config, text, true);
    } catch {
      showError("通信できませんでした。電波のよい所でもう一度お試しください", true);
    }
  }

  function start(config, configText, freshConfig = false) {
    const PEOPLE = config.people;
    const MONTHS = buildMonths(config.months);
    const person = (id) => PEOPLE.find((p) => p.id === id);
    const inMonths = (date) => config.months.includes(date.slice(0, 7));

    const grid = $("grid");
    const undoBtn = $("undo");
    const detail = $("detail");
    const bestDays = $("best-days");
    const syncStatus = $("sync-status");
    const toast = $("toast");

    // ---- State ----
    let today = new Date();
    const thisMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
    let monthIndex = config.months.findIndex((ym) => ym >= thisMonth); // this month, else the next one ahead
    if (monthIndex < 0) monthIndex = MONTHS.length - 1;
    const current = () => MONTHS[monthIndex];
    let me = person(readStorage(PERSON_CACHE)) ? readStorage(PERSON_CACHE) : ""; // "" = view mode
    let brush = "o";
    let selectedDate = "";
    let undoStack = []; // each entry: [{ date, person, before }]
    let stroke = null; // finger/mouse drag in progress: { value, step, seen }
    let savedNote = ""; // describes the last bulk/undo action; shown together with "保存しました"
    let toastTimer = 0;

    const answers = onlyAnswers(parseJSON(readStorage(ANSWERS_CACHE)));
    const unsynced = onlyUnsynced(parseJSON(readStorage(UNSYNCED_CACHE))); // "date|person" -> mark ("" = cleared)
    let pending = 0; // writes queued or in flight; refreshes wait for them
    let writeGen = 0; // bumped on every edit so a refresh that started earlier is discarded
    let pullSeq = 0; // only the newest refresh may apply
    let writeQueue = Promise.resolve(); // one write at a time so writes don't overwrite each other
    let pullCount = freshConfig ? 1 : 0; // settings fetched a moment ago: the first refresh needn't check them again
    const configRaw = parseJSON(configText); // what "unchanged settings" looks like

    // Keep only valid { date: { person: mark } } entries from untrusted data
    function onlyAnswers(data) {
      const out = {};
      if (!isObject(data)) return out;
      for (const [date, row] of Object.entries(data)) {
        if (!DB.isDate(date) || !isObject(row) || !inMonths(date)) continue;
        for (const p of PEOPLE) if (MARKS[row[p.id]]) (out[date] ||= {})[p.id] = row[p.id];
      }
      return out;
    }

    function onlyUnsynced(data) {
      const out = {};
      if (!isObject(data)) return out;
      for (const [k, v] of Object.entries(data)) {
        const [date, who] = k.split("|");
        if (DB.isDate(date) && inMonths(date) && person(who) && (v === "" || MARKS[v])) out[k] = v;
      }
      return out;
    }

    const getAnswer = (data, date, who) => (data[date] && data[date][who]) || "";

    function setAnswer(data, date, who, value) {
      if (value) (data[date] ||= {})[who] = value;
      else if (data[date]) {
        delete data[date][who];
        if (!Object.keys(data[date]).length) delete data[date];
      }
    }

    const saveLocal = () => writeStorage(ANSWERS_CACHE, JSON.stringify(answers));
    const saveUnsynced = () => writeStorage(UNSYNCED_CACHE, JSON.stringify(unsynced));
    const hasUnsynced = () => Object.keys(unsynced).length > 0;

    // ---- The combined result for a day ----
    // ◎ everyone ○ / ✕ anyone ✕ / △ everyone answered, no ✕, at least one △ / – someone still to answer
    function summarize(date) {
      const marks = PEOPLE.map((p) => getAnswer(answers, date, p.id));
      if (marks.every((m) => !m)) return "";
      if (marks.includes("x")) return "no";
      if (marks.includes("")) return "wait";
      return marks.every((m) => m === "o") ? "best" : "maybe";
    }

    // ---- Rendering ----
    // View mode: big mark = combined result (colour = result only).
    // Edit mode: big mark = the editor's own answer, "–" while still unanswered.
    function updateDay(cell) {
      const date = cell.dataset.date;
      const sum = summarize(date);
      const mine = me ? getAnswer(answers, date, me) : "";
      cell.className = cell.className.replace(/\b(is-sum|mine)-\w+/g, "").replace(/\s+/g, " ").trim();
      if (me) cell.classList.add(mine ? `mine-${mine}` : "mine-empty");
      else if (sum) cell.classList.add(`is-sum-${sum}`);
      cell.querySelector(".day-sum").textContent = me ? MARKS[mine] || "–" : SUMMARY_MARK[sum] || "";
      cell.querySelector(".day-people").hidden = !sum; // nobody answered yet: keep the cell clean
      cell.querySelectorAll(".day-person").forEach((el) => {
        const m = getAnswer(answers, date, el.dataset.person);
        el.dataset.mark = m || "none";
        el.classList.toggle("is-me", el.dataset.person === me);
        el.lastChild.textContent = MARKS[m] || "–";
      });
      const each = PEOPLE.map((p) => `${p.name}${MARKS[getAnswer(answers, date, p.id)] || "未入力"}`).join("、");
      // read aloud instead of the visual bits (which are aria-hidden), so the name matches what a screen reader says
      cell.querySelector(".sr-only").textContent = `${cell.dataset.label}：${SUMMARY_LABEL[sum]}（${each}）`;
    }

    function dayCell(y, m, d, weekday, isToday) {
      const cell = document.createElement("button");
      const holiday = Holidays.name(y, m, d);
      cell.type = "button";
      cell.className = "day";
      cell.dataset.date = dateKey(y, m, d);
      const special = current().specials[cell.dataset.date.slice(5)];
      const note = [holiday, special && special.label].filter(Boolean).join(" ");
      cell.dataset.label = `${m + 1}月${d}日（${WEEKDAYS[weekday]}）${note ? ` ${note}` : ""}`;
      if (special) cell.classList.add("is-special", `is-special-${special.kind}`);
      cell.dataset.weekend = weekday >= 5 || holiday ? "1" : "";
      if (weekday === 5) cell.classList.add("is-sat");
      if (weekday === 6 || holiday) cell.classList.add("is-sun");
      if (isToday) {
        cell.classList.add("is-today");
        cell.setAttribute("aria-current", "date");
      }
      if (cell.dataset.date === selectedDate) cell.classList.add("is-selected");
      cell.innerHTML =
        `<span class="sr-only"></span><span class="day-num" aria-hidden="true">${d}</span>` +
        // public holidays read red; other days of note (クリスマス, 七夕 …) stay neutral so they don't look like days off
        (note ? `<span class="day-holiday${holiday ? "" : " is-event"}" aria-hidden="true">${note}</span>` : "") +
        `<span class="day-sum" aria-hidden="true"></span>` +
        `<span class="day-people" aria-hidden="true">${PEOPLE.map((p) =>
          `<span class="day-person" data-person="${p.id}"><i>${escapeHTML(p.short)}</i><b></b></span>`).join("")}</span>`;
      updateDay(cell);
      return cell;
    }

    function render() {
      const { y, m } = current();
      const isThisMonth = y === today.getFullYear() && m === today.getMonth();
      applyTheme();

      const leading = (new Date(y, m, 1).getDay() + 6) % 7;
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const trailing = (7 - ((leading + daysInMonth) % 7)) % 7;
      const cells = [];
      const blank = () => Object.assign(document.createElement("span"), { className: "day-blank" });
      for (let i = 0; i < leading; i++) cells.push(blank());
      for (let d = 1; d <= daysInMonth; d++) cells.push(dayCell(y, m, d, (leading + d - 1) % 7, isThisMonth && d === today.getDate()));
      for (let i = 0; i < trailing; i++) cells.push(blank());
      grid.replaceChildren(...cells);
      renderSummary();
      renderDetail();
    }

    function refreshDays() {
      grid.querySelectorAll(".day").forEach(updateDay);
      renderSummary();
      renderDetail();
    }

    function renderSummary() {
      const days = [...grid.querySelectorAll(".day")];
      const sums = days.map((c) => summarize(c.dataset.date));
      const fmt = (kind) => days.filter((_, i) => sums[i] === kind).map((c) => `<span class="nowrap">${Number(c.dataset.date.slice(8))}日</span>`).join("・");
      const lines = [];
      if (sums.includes("best")) lines.push(`◎ ${fmt("best")}`);
      if (sums.includes("maybe")) lines.push(`△ ${fmt("maybe")}`);
      const progress = PEOPLE.map((p) => {
        const n = days.filter((c) => getAnswer(answers, c.dataset.date, p.id)).length;
        return `<span class="nowrap">${escapeHTML(p.name)} ${n}/${days.length}日</span>`;
      }).join("　");
      renderProgress(days);
      bestDays.innerHTML = (lines.length ? lines.join("<br>") : "まだ候補日はありません") +
        `<span class="progress">入力済み：${progress}</span>`;
    }

    function renderProgress(days) {
      const el = $("my-progress");
      if (!me) return;
      const p = person(me);
      const month = current().m + 1;
      const done = days.filter((c) => getAnswer(answers, c.dataset.date, me)).length;
      const left = days.length - done;
      el.classList.toggle("is-done", left === 0);
      el.innerHTML = `<b>${escapeHTML(p.name)}さん</b>　` + (left
        ? `${month}月 あと <b class="left">${left}</b>日 <span class="count">（${done}/${days.length}）</span>`
        : `✓ ${month}月は全部入力済み`) +
        `<span class="bar"><span style="width:${((done / days.length) * 100).toFixed(1)}%"></span></span>` +
        (p.own ? `<span class="own-note">この予定はこのカレンダーだけ</span>` : "");
    }

    function renderDetail() {
      const cell = selectedDate && grid.querySelector(`[data-date="${selectedDate}"]`);
      if (!cell || me) {
        detail.hidden = true;
        return;
      }
      const sum = summarize(selectedDate);
      detail.hidden = false;
      detail.innerHTML =
        `<p class="detail-head"><b>${escapeHTML(cell.dataset.label)}</b>` +
        (sum ? `<span class="sum sum--${sum}">${SUMMARY_MARK[sum]} ${SUMMARY_SHORT[sum]}</span>` : "") + `</p>` +
        `<ul class="detail-list">${PEOPLE.map((p) => {
          const m = getAnswer(answers, selectedDate, p.id);
          return `<li><span>${escapeHTML(p.name)}</span><b class="mark mark--${m || "none"}">${MARKS[m] || "未入力"}</b></li>`;
        }).join("")}</ul>`;
    }

    // ---- Person and brush pickers ----
    function renderPickers() {
      $("people").innerHTML =
        [{ id: "", name: "結果を見る" }, ...PEOPLE]
          .map((p) => `<button type="button" role="radio" data-person="${p.id}" aria-checked="${p.id === me}"` +
            (p.color ? ` style="--pc:${p.color}"` : "") + `>${escapeHTML(p.name)}</button>`)
          .join("");
      $("brushes").innerHTML = BRUSHES
        .map((b) => `<button type="button" role="radio" data-brush="${b.id}" class="brush brush--${b.id || "clear"}" aria-checked="${b.id === brush}">${b.label}</button>`)
        .join("");
      // more than three people: the day's mini table takes two rows, and 結果を見る gets a row of its own
      const many = PEOPLE.length > 3;
      document.documentElement.style.setProperty("--npc", many ? Math.ceil(PEOPLE.length / 2) : PEOPLE.length);
      $("people").classList.toggle("is-many", many);
      applyPerson();
    }

    function applyPerson() {
      $("who-label").textContent = me ? "入力中の人（タップで切り替え）" : "名前をタップして、自分の予定を入力";
      document.body.classList.toggle("is-editing", Boolean(me));
      const p = person(me);
      document.body.style.setProperty("--me", p ? p.color : "transparent");
      $("people").querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.person === me)));
      if (grid.firstChild) refreshDays();
    }

    $("people").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      me = btn.dataset.person;
      writeStorage(PERSON_CACHE, me);
      undoStack = [];
      undoBtn.disabled = true;
      applyPerson();
      // straight to the days: the hero and pickers above take most of a phone screen
      if (me) document.querySelector(".calendar").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });

    $("brushes").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      brush = btn.dataset.brush;
      $("brushes").querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.brush === brush)));
    });

    // ---- Editing ----
    // Apply one mark to many days for the current person, recording a single undo step
    function paint(dates, value, step) {
      for (const date of dates) {
        const before = getAnswer(answers, date, me);
        if (before === value) continue;
        step.push({ date, person: me, before });
        setAnswer(answers, date, me, value);
        const cell = grid.querySelector(`[data-date="${date}"]`);
        if (cell) updateDay(cell);
      }
    }

    // Queue a finished edit for saving (strokes are only saved once the finger lifts)
    function commit(step) {
      if (!step.length) return;
      for (const { date, person: who } of step) unsynced[`${date}|${who}`] = getAnswer(answers, date, who);
      undoStack.push(step);
      if (undoStack.length > 30) undoStack.shift();
      undoBtn.disabled = false;
      saveLocal();
      saveUnsynced();
      renderSummary();
      writeGen++;
      flush();
    }

    undoBtn.addEventListener("click", () => {
      const step = undoStack.pop();
      undoBtn.disabled = !undoStack.length;
      if (!step) return;
      for (const { date, person: who, before } of step.reverse()) {
        setAnswer(answers, date, who, before);
        unsynced[`${date}|${who}`] = before;
      }
      saveLocal();
      saveUnsynced();
      refreshDays();
      writeGen++;
      flush();
      savedNote = "ひとつ戻";
    });

    document.querySelectorAll("[data-bulk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.bulk;
        const days = [...grid.querySelectorAll(".day")].filter((c) =>
          kind === "all" ||
          (kind === "weekday" && !c.dataset.weekend) ||
          (kind === "weekend" && c.dataset.weekend) ||
          (kind === "empty" && !getAnswer(answers, c.dataset.date, me)));
        const step = [];
        paint(days.map((c) => c.dataset.date), brush, step);
        commit(step);
        const label = BRUSHES.find((b) => b.id === brush).label;
        if (step.length) savedNote = `${step.length}日を「${label}」に`;
        else showToast("変更はありません");
      });
    });

    // Tap a day to set it; drag across days to set them all. Starting on a day that already
    // has the chosen mark clears instead, so a tap toggles.
    function dayAt(x, y) {
      const el = document.elementFromPoint(x, y);
      return el && el.closest ? el.closest(".day") : null;
    }

    // View mode: tap a day to see everyone's answers. Uses click, which Safari skips after a scroll.
    grid.addEventListener("click", (e) => {
      const cell = e.target.closest(".day");
      if (!cell || me) return;
      selectedDate = selectedDate === cell.dataset.date ? "" : cell.dataset.date;
      grid.querySelectorAll(".is-selected").forEach((c) => c.classList.remove("is-selected"));
      if (selectedDate) cell.classList.add("is-selected");
      renderDetail();
    });

    // Edit mode. The grid allows vertical panning (touch-action: pan-y), so a vertical swipe
    // scrolls the page: Safari then sends pointercancel and the stroke is rolled back.
    grid.addEventListener("pointerdown", (e) => {
      const cell = e.target.closest(".day");
      if (!cell || !me || !e.isPrimary) return;
      const value = getAnswer(answers, cell.dataset.date, me) === brush ? "" : brush;
      stroke = { value, step: [], seen: new Set([cell.dataset.date]) };
      paint([cell.dataset.date], value, stroke.step);
    });

    grid.addEventListener("pointermove", (e) => {
      if (!stroke) return;
      const cell = dayAt(e.clientX, e.clientY);
      if (!cell || stroke.seen.has(cell.dataset.date)) return;
      stroke.seen.add(cell.dataset.date);
      paint([cell.dataset.date], stroke.value, stroke.step);
    });

    function endStroke() {
      if (!stroke) return;
      commit(stroke.step);
      stroke = null;
    }

    function cancelStroke() {
      if (!stroke) return;
      for (const { date, person: who, before } of stroke.step.reverse()) setAnswer(answers, date, who, before);
      stroke = null;
      refreshDays();
    }
    window.addEventListener("pointerup", endStroke);
    window.addEventListener("pointercancel", cancelStroke);

    function showToast(message) {
      toast.textContent = message;
      toast.classList.add("is-shown");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("is-shown"), 1800);
    }

    // ---- Shared storage ----
    // Each person's answers live in exactly one key (p.key): their personal key ("shared") or this calendar's ("own").
    const sourceKeys = [...new Set(PEOPLE.map((p) => p.key))];
    const isCalendarKey = (key) => key === config.answersKey; // { date: { who: mark } }; personal keys are { date: mark }

    function setSyncStatus(ok) {
      syncStatus.textContent = ok && !hasUnsynced() ? "" : "オフライン：この端末に保存中。つながり次第送ります";
    }

    // Everyone's answers from all their keys. A key that can't be read keeps what's on screen for its people.
    async function fetchAll() {
      const results = await Promise.allSettled(sourceKeys.map(fetchKey));
      const merged = {};
      let ok = true;
      sourceKeys.forEach((key, i) => {
        const result = results[i];
        if (result.status !== "fulfilled") ok = false;
        for (const p of PEOPLE.filter((q) => q.key === key)) {
          if (result.status !== "fulfilled") {
            for (const date of Object.keys(answers)) if (answers[date][p.id]) (merged[date] ||= {})[p.id] = answers[date][p.id];
            continue;
          }
          for (const [date, v] of Object.entries(result.value)) {
            const m = isCalendarKey(key) ? (isObject(v) ? v[p.id] : "") : v;
            if (MARKS[m] && DB.isDate(date) && inMonths(date)) (merged[date] ||= {})[p.id] = m;
          }
        }
      });
      return { merged, ok };
    }

    // Show remote answers plus any local edits that haven't been saved yet
    function showRemote(merged) {
      for (const [k, value] of Object.entries(unsynced)) {
        const [date, who] = k.split("|");
        setAnswer(merged, date, who, value);
      }
      if (JSON.stringify(merged) === JSON.stringify(answers)) return;
      for (const key of Object.keys(answers)) delete answers[key];
      Object.assign(answers, merged);
      saveLocal();
      refreshDays();
    }

    async function writeUnsynced() {
      const groups = {}; // textdb key -> [[date, who, value]]
      for (const [k, value] of Object.entries(unsynced)) {
        const [date, who] = k.split("|");
        const p = person(who);
        if (p) (groups[p.key] ||= []).push([date, who, value]);
        else delete unsynced[k];
      }
      let ok = true;
      for (const [key, entries] of Object.entries(groups)) {
        try {
          const data = await fetchKey(key); // re-read so other people's changes are kept
          for (const [date, who, value] of entries) {
            if (!isCalendarKey(key)) {
              if (value) data[date] = value;
              else delete data[date];
              continue;
            }
            if (!isObject(data[date])) delete data[date];
            setAnswer(data, date, who, value);
          }
          await writeKey(key, data);
          for (const [date, who, value] of entries) if (unsynced[`${date}|${who}`] === value) delete unsynced[`${date}|${who}`];
        } catch {
          ok = false;
        }
      }
      saveUnsynced();
      setSyncStatus(ok);
      if (ok && !hasUnsynced()) {
        showToast(`✓ ${savedNote ? `${savedNote}して` : ""}保存しました`);
        savedNote = "";
      }
    }

    function flush() {
      pending++;
      writeQueue = writeQueue
        .then(writeUnsynced)
        .catch(() => setSyncStatus(false)) // a failure must never leave the queue rejected for good
        .finally(() => {
          pending--;
          if (!pending && !hasUnsynced()) pull(); // show what others saved meanwhile
        });
    }

    async function pull() {
      if (document.hidden || pending || stroke) return;
      if (hasUnsynced()) return flush(); // retry earlier failed writes first
      const seq = ++pullSeq;
      const gen = writeGen;
      const withConfig = pullCount++ % 4 === 0; // settings change rarely: check them every minute, answers every 15 s
      const [all, rawConfig] = await Promise.all([fetchAll(), withConfig ? fetchKey(CONFIG_KEY).catch(() => null) : configRaw]);
      if (seq !== pullSeq || gen !== writeGen || pending || stroke) return;
      // Settings changed on /new/: start over with the new ones (nothing is unsaved at this point).
      // Only reload once the new settings are stored, or every load would see the old ones and loop.
      const text = rawConfig && JSON.stringify(rawConfig);
      if (text && text !== configText && cleanConfig(rawConfig) && writeStorage(CONFIG_CACHE, text) && readStorage(CONFIG_CACHE) === text) {
        location.reload();
        return;
      }
      showRemote(all.merged);
      setSyncStatus(all.ok && Boolean(rawConfig));
    }

    // ---- Months and themes ----
    function renderTabs() {
      const scroll = MONTHS.length >= SCROLL_TABS_FROM;
      $("months").style.setProperty("--n", Math.min(MONTHS.length, SCROLL_TABS_FROM - 1));
      $("months").classList.toggle("is-scroll", scroll);
      $("months").innerHTML = MONTHS.map((mo, i) =>
        `<button type="button" role="tab" data-index="${i}" aria-selected="${i === monthIndex}">` +
        `<span class="tab-year">${mo.y}</span><span class="tab-main">${mo.tab}</span><span class="tab-sub">${mo.theme.tabSub}</span></button>`).join("");
    }

    function applyTheme() {
      const mo = current();
      const t = mo.theme;
      document.body.dataset.theme = t.id;
      writeStorage("ume:theme", t.id); // index.html paints this background before the scripts run
      document.querySelector('meta[name="theme-color"]').content = t.color;
      $("hero-kicker").textContent = t.kicker;
      $("hero-kicker").classList.toggle("is-latin", Boolean(t.kickerLatin));
      $("hero-title").textContent = mo.title;
      $("hero-group").textContent = config.title;
      $("hero-art").innerHTML = t.art ? t.art() : "";
      $("hero-art").hidden = !t.art;
      $("months").querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(Number(b.dataset.index) === monthIndex)));
      centreTab();
      makeParticles(t.particles);
    }

    // keep the current month's tab in the middle of the scrolling row (also after rotating the phone)
    function centreTab() {
      const box = $("months");
      const tab = box.querySelector('[aria-selected="true"]');
      if (MONTHS.length < SCROLL_TABS_FROM || !tab) return;
      box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2; // without scrolling the page
    }
    window.addEventListener("resize", centreTab);

    $("months").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn || Number(btn.dataset.index) === monthIndex) return;
      monthIndex = Number(btn.dataset.index);
      selectedDate = "";
      undoStack = [];
      undoBtn.disabled = true;
      render();
    });

    function wake() {
      const now = new Date();
      if (now.toDateString() !== today.toDateString()) {
        today = now;
        render();
      }
      pull();
    }

    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", (e) => { if (e.persisted) wake(); }); // Safari's back/forward cache
    setInterval(wake, POLL_MS);

    const names = config.months.map((ym) => `${Number(ym.slice(5))}月`).join("・");
    document.title = config.title ? `${config.title}｜${names}の予定` : `${names}の予定`;
    // the name under the home-screen icon
    document.querySelector('meta[name="apple-mobile-web-app-title"]').content = config.title || `${names}の予定`;
    renderTabs();
    renderPickers();
    render();
    document.body.classList.remove("is-loading");
    pull();
  }

  // ---- Falling / floating decoration (snow, petals, …), styled per kind in calendar.css ----
  let particleKind = "";
  function makeParticles(spec) {
    const el = $("particles");
    const kind = spec ? spec.kind : "";
    if (kind === particleKind) return;
    particleKind = kind;
    el.dataset.kind = kind;
    el.hidden = !kind;
    if (!kind || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.replaceChildren();
      return;
    }
    const r = (a, b) => (a + Math.random() * (b - a)).toFixed(1);
    el.innerHTML = Array.from({ length: spec.count || 20 }, () =>
      `<span style="--x:${r(0, 100)}%;--s:${r(0.6, 1.4)};--d:${r(9, 19)}s;--w:${r(3, 6)}s;--delay:-${r(0, 18)}s;--o:${r(0.35, 0.85)}"></span>`).join("");
  }

  // Offline start for the home-screen app (see sw.js)
  if ("serviceWorker" in navigator && window.isSecureContext) {
    const register = () => navigator.serviceWorker.register("sw.js").catch(() => {});
    if (document.readyState === "complete") register();
    else addEventListener("load", register, { once: true }); // after the page, so it doesn't compete with first load
  }

  boot();
})();
