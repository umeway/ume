// Month themes for the calendar page — one entry per month (1–12), all Japanese seasonal motifs.
// Each theme is self-contained: CSS lives in calendar.css under body[data-theme="<id>"], everything else here.
//
//   id         body[data-theme] value; its CSS block sets the colour variables (see calendar.css "Themes")
//   kicker     small line above the title (和風月名 etc.); kickerLatin: true → latin italic font
//   tabSub     small line on the month tab
//   color      <meta name="theme-color"> — Safari's status-bar / toolbar tint; match the page background top
//   art()      hero illustration, an inline SVG string (drawn ~96px tall; keep it light: no filters, < ~4 KB)
//   specials(y) days with a small ornament { "MM-DD": { kind, label } }; kind → .is-special-<kind> in CSS
//   particles  optional falling/floating decoration { kind, count } → .particles[data-kind=<kind>] in CSS
"use strict";

window.UmeThemes = (() => {
  const themes = {};

  // ---- 1月 お正月 ----
  themes[1] = {
    id: "newyear",
    kicker: "謹賀新年",
    tabSub: "お正月",
    color: "#f6f0e4",
    specials: () => ({
      "01-01": { kind: "sun", label: "" },
      "01-02": { kind: "plum", label: "三が日" },
      "01-03": { kind: "plum", label: "三が日" },
    }),
    art() {
      const plum = (x, y, s) => {
        const petals = [0, 72, 144, 216, 288].map((a) =>
          `<circle cx="${x}" cy="${y - 5 * s}" r="${4.2 * s}" transform="rotate(${a} ${x} ${y})"/>`).join("");
        return `<g fill="#f2c4c4">${petals}</g><circle cx="${x}" cy="${y}" r="${1.8 * s}" fill="#d4a94f"/>`;
      };
      return `<svg viewBox="0 0 180 110" aria-hidden="true">` +
        `<circle cx="90" cy="54" r="32" fill="#c0392b"/>` +
        `<g fill="#d8b86a"><rect x="22" y="62" width="78" height="8" rx="4"/><rect x="74" y="76" width="86" height="8" rx="4"/>` +
        `<rect x="40" y="90" width="56" height="6" rx="3" opacity=".7"/></g>` +
        `<path d="M8 30 Q20 22 30 30" stroke="#5a3a2a" stroke-width="1.6" fill="none"/>` +
        plum(30, 30, 1) + plum(16, 44, 0.8) + plum(160, 26, 0.9) + `</svg>`;
    },
  };

  // ---- 12月 クリスマス ----
  themes[12] = {
    id: "xmas",
    kicker: "Merry Christmas",
    kickerLatin: true,
    tabSub: "Christmas",
    color: "#0e2a22",
    particles: { kind: "snow", count: 28 },
    specials: () => ({
      "12-24": { kind: "star", label: "クリスマスイブ" },
      "12-25": { kind: "star", label: "クリスマス" },
      "12-31": { kind: "bell", label: "大晦日" },
    }),
    art() {
      const leaves = [];
      for (let i = 0; i < 28; i++) {
        const a = i * (360 / 28);
        const fill = ["#24503d", "#3a6e52", "#2d5e47"][i % 3];
        leaves.push(`<ellipse cx="60" cy="24" rx="5.5" ry="12" fill="${fill}" transform="rotate(${a} 60 60) rotate(${i % 2 ? 28 : -28} 60 24)"/>`);
      }
      const dots = (angles, r, size, fill) => angles.map((a) => {
        const t = (a * Math.PI) / 180;
        return `<circle cx="${(60 + r * Math.sin(t)).toFixed(1)}" cy="${(60 - r * Math.cos(t)).toFixed(1)}" r="${size}" fill="${fill}"/>`;
      }).join("");
      return `<svg viewBox="0 0 120 120" aria-hidden="true">${leaves.join("")}` +
        dots([20, 75, 130, 200, 250, 310], 36, 3.2, "#a3263a") + dots([45, 105, 165, 225, 285, 345], 40, 1.8, "#d8b86a") +
        `<g fill="#9b2335"><path d="M60 96 L44 88 Q40 96 44 104 Z"/><path d="M60 96 L76 88 Q80 96 76 104 Z"/>` +
        `<path d="M58 97 L50 116 L55 113 L58 118 L60 98 Z"/><path d="M62 97 L70 116 L65 113 L62 118 L60 98 Z"/></g>` +
        `<circle cx="60" cy="96" r="4" fill="#b83246"/></svg>`;
    },
  };

  // ---- 2月–11月 (each in its own block so its helpers stay local) ----
  {
    // ---- 2月 如月：梅・節分 — 水墨の枝に紅白の梅、鶯ひとつ ----
    themes[2] = {
      id: "kisaragi",
      kicker: "如月",
      tabSub: "梅・節分",
      color: "#f4f1ec",
      // 節分 = the day before 立春: 2/2 in 2021, 2025, 2029 …, 2/3 in the other years of this era
      specials: (y) => ({
        [(y - 2021) % 4 === 0 ? "02-02" : "02-03"]: { kind: "m02-setsubun", label: "節分" },
        "02-14": { kind: "m02-heart", label: "バレンタイン" },
      }),
      art() {
        const ume = (x, y, s, fill, stroke) => {
          const p = [0, 72, 144, 216, 288].map((a) =>
            `<circle cx="${x}" cy="${y - 4.6 * s}" r="${4 * s}" transform="rotate(${a} ${x} ${y})"/>`).join("");
          return `<g fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width=".8"` : ""}>${p}</g>` +
            `<circle cx="${x}" cy="${y}" r="${1.5 * s}" fill="#d4a94f"/>`;
        };
        const bud = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#c4415f"/>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true">` +
          `<circle cx="96" cy="54" r="44" fill="#ebe3da"/>` +
          `<g fill="none" stroke="#3b3238" stroke-linecap="round">` +
          `<path d="M14 104 C40 92 52 76 70 66 S112 44 150 22" stroke-width="5"/>` +
          `<path d="M70 66 C78 52 76 40 86 28" stroke-width="2.6"/>` +
          `<path d="M112 46 C126 50 140 60 162 62" stroke-width="2.4"/>` +
          `<path d="M44 84 C36 72 38 62 30 52" stroke-width="2"/></g>` +
          ume(86, 30, 1.05, "#c4415f") + ume(150, 22, 0.95, "#fffaf6", "#e2a7b2") + ume(96, 52, 0.85, "#fffaf6", "#e2a7b2") +
          ume(132, 55, 0.9, "#c4415f") + ume(30, 52, 0.8, "#c4415f") + ume(60, 74, 0.75, "#fffaf6", "#e2a7b2") +
          bud(162, 62, 2.6) + bud(78, 40, 2.2) + bud(40, 66, 2) + bud(118, 38, 2.2) +
          // 鶯 on the branch
          `<g transform="translate(104 41) rotate(-18)"><path d="M0 0 C2 -8 10 -11 16 -8 C20 -6 22 -3 21 0 L28 -1 L22 3 C16 7 6 7 0 0 Z" fill="#7d7b3b"/>` +
          `<circle cx="17" cy="-5" r="1.1" fill="#2b2327"/><path d="M21 -5 L25 -4.5 L21 -3.5 Z" fill="#5a5726"/>` +
          `<path d="M6 -2 C9 -5 13 -4 15 -1" stroke="#9c9a55" stroke-width="1.2" fill="none"/></g>` +
          `</svg>`;
      },
    };
  }

  {
    // ---- 3月 弥生：桃の節句 — 金屏風の前のお雛様、菱餅と桃の花 ----
    themes[3] = {
      id: "yayoi",
      kicker: "弥生",
      tabSub: "桃の節句",
      color: "#fbf0ea",
      specials: () => ({
        "03-03": { kind: "m03-hina", label: "ひな祭り" },
        "03-14": { kind: "m03-white", label: "ホワイトデー" },
      }),
      art() {
        const momo = (x, y, s) => {
          const p = [0, 72, 144, 216, 288].map((a) =>
            `<ellipse cx="${x}" cy="${y - 4.4 * s}" rx="${3.2 * s}" ry="${4.4 * s}" transform="rotate(${a} ${x} ${y})"/>`).join("");
          return `<g fill="#f1a7b4">${p}</g><circle cx="${x}" cy="${y}" r="${1.4 * s}" fill="#c4415f"/>`;
        };
        // a doll: layered robe (outer → inner), face, hair/crown
        const doll = (x, outer, mid, inner, head) =>
          `<path d="M${x - 26} 92 Q${x - 22} 58 ${x} 52 Q${x + 22} 58 ${x + 26} 92 Z" fill="${outer}"/>` +
          `<path d="M${x - 9} 54 L${x} 74 L${x + 9} 54" fill="none" stroke="${mid}" stroke-width="4"/>` +
          `<path d="M${x - 5} 53 L${x} 64 L${x + 5} 53" fill="none" stroke="${inner}" stroke-width="2.4"/>` +
          `<circle cx="${x}" cy="44" r="9" fill="#fbf3ea"/>` + head +
          `<path d="M${x - 4.5} 45 q1.5 1 3 0 M${x + 1.5} 45 q1.5 1 3 0" stroke="#2b2224" stroke-width=".9" fill="none"/><circle cx="${x}" cy="49" r=".9" fill="#c4415f"/>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true">` +
          `<g fill="#e3c27c"><rect x="38" y="20" width="25" height="68" rx="2"/><rect x="64" y="16" width="25" height="72" rx="2"/>` +
          `<rect x="91" y="16" width="25" height="72" rx="2"/><rect x="117" y="20" width="25" height="68" rx="2"/></g>` +
          `<rect x="30" y="90" width="120" height="6" rx="3" fill="#b03f50"/>` +
          doll(70, "#2f3a52", "#c9a24f", "#f6efe6", `<path d="M61 41 Q70 31 79 41 Q70 37 61 41 Z" fill="#2b2224"/><rect x="67" y="26" width="6" height="9" rx="1.5" fill="#2b2224"/>`) +
          doll(110, "#c4415f", "#f1a7b4", "#f2d17a", `<path d="M100 46 Q100 32 110 33 Q120 32 120 46 Q116 38 110 38 Q104 38 100 46 Z" fill="#2b2224"/><path d="M104 32 L110 27 L116 32" fill="none" stroke="#c9a24f" stroke-width="1.6"/>`) +
          // 菱餅 (pink / white / green)
          `<g transform="translate(90 108.5) scale(1.25)"><path d="M-11 -9 L11 -9 L15 -6 L-7 -6 Z" fill="#e88aa0"/><path d="M-7 -6 L15 -6 L11 -3 L-11 -3 Z" fill="#fffaf5"/>` +
          `<path d="M-11 -3 L11 -3 L15 0 L-7 0 Z" fill="#7fa865"/></g>` +
          `<path d="M8 26 Q18 34 22 52" stroke="#6b4a3a" stroke-width="1.6" fill="none"/>` +
          momo(12, 26, 1) + momo(22, 48, 0.85) + momo(166, 30, 0.95) +
          `<path d="M172 30 Q162 42 160 60" stroke="#6b4a3a" stroke-width="1.6" fill="none"/>` + momo(160, 58, 0.8) +
          `<path d="M20 38 q6 -3 9 2 q-6 3 -9 -2 Z M158 44 q-6 -3 -9 2 q6 3 9 -2 Z" fill="#7fa865"/>` +
          `</svg>`;
      },
    };
  }

  {
    // ---- 4月 卯月：桜 — 枝垂れる桜と霞、花びらが舞う ----
    themes[4] = {
      id: "uzuki",
      kicker: "卯月",
      tabSub: "桜",
      color: "#faf2f3",
      particles: { kind: "m04-petal", count: 18 },
      specials: () => ({}),
      art() {
        // one notched sakura petal pointing up from (0,0); a flower is five of them plus stamens (defined once, reused)
        const rot = (href) => [0, 72, 144, 216, 288].map((a) => `<use href="${href}" transform="rotate(${a})"/>`).join("");
        const flower = (x, y, s, fill) => `<use href="#m04f" transform="translate(${x} ${y}) scale(${s})" fill="${fill}"/>`;
        const loose = (x, y, a, s) => `<use href="#m04p" transform="translate(${x} ${y}) rotate(${a}) scale(${s})" fill="#f3b8c6"/>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true"><defs>` +
          `<path id="m04p" d="M0 0 C-6 -3 -7 -10 -3 -13 L0 -11 L3 -13 C7 -10 6 -3 0 0 Z"/><circle id="m04s" cy="-4.2" r=".85"/>` +
          `<g id="m04f">${rot("#m04p")}<circle r="3.4" fill="#e690a6"/><g fill="#c99a3e">${rot("#m04s")}</g></g></defs>` +
          `<g fill="#f1d9de"><rect x="14" y="74" width="92" height="8" rx="4"/><rect x="62" y="88" width="104" height="8" rx="4"/>` +
          `<rect x="30" y="100" width="60" height="5" rx="2.5" opacity=".7"/></g>` +
          `<g fill="none" stroke="#5a3f44" stroke-linecap="round"><path d="M180 6 C150 8 126 18 104 36 S70 58 46 60" stroke-width="3.6"/>` +
          `<path d="M126 20 C120 34 122 48 116 60" stroke-width="2"/><path d="M84 46 C78 36 70 30 62 28" stroke-width="1.8"/></g>` +
          flower(102, 37, 1.6, "#f5b9c8") + flower(64, 28, 1.25, "#fad7e0") + flower(44, 60, 1.35, "#f5b9c8") +
          flower(118, 62, 1.25, "#fad7e0") + flower(148, 14, 1.2, "#f5b9c8") + flower(82, 54, 0.95, "#fad7e0") +
          `<g fill="#e48ea3"><ellipse cx="130" cy="34" rx="2.4" ry="3.4" transform="rotate(30 130 34)"/><ellipse cx="72" cy="40" rx="2" ry="3" transform="rotate(-20 72 40)"/></g>` +
          loose(30, 88, 40, 0.6) + loose(140, 80, -30, 0.55) + loose(96, 76, 110, 0.5) + loose(160, 50, 70, 0.5) +
          `</svg>`;
      },
    };
  }

  {
    // ---- 5月 皐月：新緑・こいのぼり — 矢車と吹き流し、三匹の鯉 ----
    themes[5] = {
      id: "satsuki",
      kicker: "皐月",
      tabSub: "新緑",
      color: "#eff4e8",
      // 母の日 = second Sunday of May
      specials: (y) => {
        const first = new Date(y, 4, 1).getDay(); // 0 = Sunday
        const day = 1 + ((7 - first) % 7) + 7;
        return {
          "05-05": { kind: "m05-koi", label: "" },
          [`05-${String(day).padStart(2, "0")}`]: { kind: "m05-carnation", label: "母の日" },
        };
      },
      art() {
        // a carp streaming right from the pole: mouth at x, body length len
        const koi = (x, y, len, body, belly, tilt) =>
          `<g transform="translate(${x} ${y}) rotate(${tilt})">` +
          `<path d="M0 -8 Q${len * 0.45} -12 ${len * 0.82} -6 L${len} -12 L${len * 0.93} 0 L${len} 12 L${len * 0.82} 6 Q${len * 0.45} 12 0 8 Z" fill="${body}"/>` +
          `<path d="M${len * 0.22} 3 Q${len * 0.45} 8 ${len * 0.72} 4" stroke="${belly}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
          `<g stroke="#fff" stroke-opacity=".35" stroke-width="1.1" fill="none"><path d="M${len * 0.34} -6 q4 4 0 8 M${len * 0.48} -6 q4 4 0 8 M${len * 0.62} -5 q4 4 0 7"/></g>` +
          `<ellipse cx="1" cy="0" rx="1.6" ry="7" fill="#fbf3e6"/>` +
          `<circle cx="9" cy="-2" r="3.2" fill="#fff"/><circle cx="9" cy="-2" r="1.6" fill="#1f2a22"/></g>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true">` +
          `<g fill="#d9e7c9"><rect x="96" y="96" width="78" height="6" rx="3"/><rect x="4" y="88" width="34" height="5" rx="2.5" opacity=".8"/></g>` +
          `<path d="M0 110 Q30 86 64 100 T120 110 Z" fill="#a9c98f"/><path d="M40 110 Q80 92 130 104 T180 110 Z" fill="#7fae6a"/>` +
          `<rect x="44" y="10" width="3" height="94" rx="1.5" fill="#6b4a3a"/>` +
          `<g transform="translate(45.5 10)"><circle r="7" fill="none" stroke="#c9a24f" stroke-width="1.4"/>` +
          `<path d="M0 -7 L0 7 M-7 0 L7 0 M-5 -5 L5 5 M-5 5 L5 -5" stroke="#c9a24f" stroke-width="1.2"/><circle r="2" fill="#c9a24f"/></g>` +
          // 吹き流し (five colours)
          `<g transform="translate(47 18)">${["#2b4a7a", "#c8463d", "#e7c35a", "#fbf6ea", "#4b7a33"].map((c, i) =>
            `<path d="M0 ${i * 3} Q34 ${i * 3 - 4} 74 ${i * 3 + 3} L74 ${i * 3 + 6} Q34 ${i * 3 - 1} 0 ${i * 3 + 3} Z" fill="${c}"/>`).join("")}</g>` +
          koi(47, 44, 92, "#2b3442", "#c9a24f", 3) + koi(47, 65, 78, "#c8463d", "#f3c7b8", 5) + koi(47, 84, 64, "#3e6fb0", "#cfe0f2", 7) +
          `</svg>`;
      },
    };
  }

  {
    // ---- 6月 水無月：紫陽花・梅雨 — 雨に咲く紫陽花 ----
    themes[6] = {
      id: "minazuki",
      kicker: "水無月",
      tabSub: "紫陽花",
      color: "#edeff6",
      particles: { kind: "m06-rain", count: 16 },
      // 父の日 = third Sunday of June; 夏至 is June 21 through the 2020s
      specials: (y) => {
        const first = new Date(y, 5, 1).getDay();
        const day = 1 + ((7 - first) % 7) + 14;
        const out = { "06-21": { kind: "m06-geshi", label: "夏至" } };
        out[`06-${day}`] = { kind: "m06-father", label: day === 21 ? "父の日 夏至" : "父の日" };
        return out;
      },
      art() {
        const colors = ["#8f86c8", "#6f7fc4", "#a99ad6", "#7f9bd0", "#b7a6dc", "#6a6cb8"];
        // a dome of four-petal florets around (cx, cy)
        const bloom = (cx, cy, r, n, seed) => {
          let s = `<ellipse cx="${cx}" cy="${cy}" rx="${r + 5}" ry="${(r + 5) * 0.82}" fill="#cfc9ea"/>`;
          for (let i = 0; i < n; i++) {
            const a = i * 2.39996 + seed; // golden angle spiral
            const d = r * Math.sqrt((i + 0.5) / n);
            const x = (cx + d * Math.cos(a)).toFixed(1);
            const y = (cy + d * Math.sin(a) * 0.82).toFixed(1);
            s += `<use href="#m06f" transform="translate(${x} ${y}) rotate(${(i * 37) % 90})" fill="${colors[(i + seed) % colors.length]}"/>`;
          }
          return s;
        };
        const leaf = (x, y, a, s) => `<path d="M0 0 C8 -10 26 -12 38 0 C26 12 8 10 0 0 Z M2 0 L34 0" transform="translate(${x} ${y}) rotate(${a}) scale(${s})" fill="#5f8a6a" stroke="#4a7356" stroke-width=".9"/>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true"><defs><g id="m06f"><rect x="-6.5" y="-6.5" width="13" height="13" rx="5.4"/>` +
          `<circle r="1.3" fill="#f4f2fb"/></g></defs>` +
          `<g stroke="#9aa6cf" stroke-width="1.2" stroke-linecap="round" opacity=".7"><path d="M18 8 l-3 10 M40 22 l-3 10 M150 6 l-3 10 M166 30 l-3 10 M132 22 l-2 7 M28 48 l-2 7"/></g>` +
          leaf(78, 82, 160, 1.15) + leaf(104, 82, 20, 1.2) + leaf(92, 90, 95, 0.9) +
          bloom(90, 54, 30, 20, 0) + bloom(140, 74, 15, 7, 3) +
          leaf(136, 90, 30, 0.7) +
          `<g fill="#b9c2e2"><path d="M36 80 q4 6 0 9 q-4 -3 0 -9 Z"/><path d="M152 46 q3 5 0 7 q-3 -2 0 -7 Z"/></g>` +
          `</svg>`;
      },
    };
  }

  {
    // ---- 7月 七夕・朝顔・風鈴 (light, cool indigo) ----
    themes[7] = {
      id: "tanabata",
      kicker: "文月",
      tabSub: "七夕",
      color: "#eef2f9",
      specials: () => ({
        "07-07": { kind: "m7-tanzaku", label: "七夕" },
      }),
      art() {
        // 天の川: a faint diagonal band of small stars
        const stars = [];
        for (let i = 0; i < 18; i++) {
          const x = 6 + i * 9.6;
          const y = 30 - i * 1.5 + ((i * 37) % 11) - 5;
          stars.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 3 ? 0.9 : 1.6}"/>`);
        }
        // 朝顔: round bloom with a pale five-point throat
        const asagao = (x, y, r, c) => {
          const p = [];
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI / 2;
            const rr = i % 2 ? r * 0.5 : r * 0.9;
            p.push(`${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`);
          }
          return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.82}" fill="none" stroke="#fff" stroke-opacity=".18"/>` +
            `<path d="M${p.join(" ")}Z" fill="#fff" opacity=".3"/><circle cx="${x}" cy="${y}" r="${(r * 0.3).toFixed(1)}" fill="#fff" opacity=".75"/><circle cx="${x}" cy="${y}" r="${(r * 0.13).toFixed(1)}" fill="#f1e3a2"/>`;
        };
        const leaf = (x, y, rot) =>
          `<path d="M0 0 C-6 -3 -8 -10 -3 -12 Q0 -10 0 -9 Q0 -10 3 -12 C8 -10 6 -3 0 0Z" transform="translate(${x} ${y}) rotate(${rot})"/>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true">` +
          `<defs><linearGradient id="m7g"><stop offset="0" stop-color="#b8c6ea" stop-opacity="0"/><stop offset=".5" stop-color="#b8c6ea" stop-opacity=".5"/><stop offset="1" stop-color="#b8c6ea" stop-opacity="0"/></linearGradient></defs>` +
          `<path d="M0 40 Q90 8 180 14 L180 4 Q90 -6 0 24Z" fill="url(#m7g)"/>` +
          `<g fill="#8d6b2a" opacity=".75">${stars.join("")}</g>` +
          // vine
          `<path d="M8 108 C18 86 4 74 22 62 S44 58 40 44" stroke="#5f8f6f" stroke-width="1.4" fill="none"/>` +
          `<path d="M172 108 C160 92 174 84 156 74" stroke="#5f8f6f" stroke-width="1.4" fill="none"/>` +
          `<g fill="#6f9e7c">${leaf(14, 86, -30)}${leaf(30, 60, 40)}${leaf(166, 92, 30)}</g>` +
          asagao(42, 50, 17, "#3653b4") + asagao(20, 78, 11.5, "#7a5cb8") + asagao(152, 68, 14, "#2f6bb8") +
          // 風鈴
          `<path d="M90 0 V26" stroke="#4a5374" stroke-width="1"/>` +
          `<path d="M74 50 Q73 26 90 26 Q107 26 106 50Z" fill="#f6f9ff" stroke="#2c4796" stroke-width="1.5"/>` +
          `<path d="M76 44 q3.5 -3 7 0 t7 0 t7 0 t7 0" stroke="#3653b4" stroke-width="1.1" fill="none" opacity=".55"/>` +
          `<path d="M83 30 Q78 34 77.5 41" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
          `<rect x="72" y="49" width="36" height="3" rx="1.5" fill="#2c4796"/>` +
          `<path d="M90 52 V64" stroke="#4a5374" stroke-width="1"/>` +
          `<rect x="85.5" y="64" width="9" height="34" rx="1" fill="#c4485c" transform="rotate(4 90 64)"/>` +
          `</svg>`;
      },
    };
  }

  {
    // ---- 8月 花火・夏祭り (night navy) ----
    themes[8] = {
      id: "hanabi",
      kicker: "葉月",
      tabSub: "花火",
      color: "#141c38",
      particles: { kind: "m8-spark", count: 14 },
      specials: () => ({
        "08-13": { kind: "m8-lantern", label: "お盆" },
        "08-14": { kind: "m8-lantern", label: "お盆" },
        "08-15": { kind: "m8-lantern", label: "お盆" },
        "08-16": { kind: "m8-lantern", label: "お盆" },
      }),
      art() {
        // a burst = dotted rays (round dashes) from an inner to an outer radius
        const burst = (cx, cy, r, n, c, w, tilt = 0) => {
          let d = "";
          for (let i = 0; i < n; i++) {
            const a = ((i * 360) / n + tilt) * (Math.PI / 180);
            const s = Math.sin(a), k = Math.cos(a);
            d += `M${(cx + r * 0.3 * s).toFixed(1)} ${(cy - r * 0.3 * k).toFixed(1)}L${(cx + r * s).toFixed(1)} ${(cy - r * k).toFixed(1)}`;
          }
          return `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0.1 ${(w * 2.4).toFixed(1)}" fill="none"/>`;
        };
        return `<svg viewBox="0 0 180 110" aria-hidden="true">` +
          `<path d="M92 110 Q91 86 92 66" stroke="#e2b65e" stroke-width="1.2" stroke-dasharray="0.1 3" stroke-linecap="round" fill="none" opacity=".7"/>` +
          `` +
          burst(92, 42, 38, 28, "#f2cf7e", 2.2) + burst(92, 42, 22, 18, "#f7a7a0", 1.8, 10) +
          `<circle cx="92" cy="42" r="2.4" fill="#fff3d6"/>` +
          burst(36, 30, 22, 18, "#ff8f8a", 1.8, 5) + burst(36, 30, 10, 10, "#ffe0a8", 1.4) +
          burst(150, 26, 19, 16, "#a9cbff", 1.7) + burst(150, 26, 8, 8, "#e9f1ff", 1.3, 20) +
          burst(152, 80, 10, 12, "#f2cf7e", 1.3) + burst(24, 82, 7, 10, "#a9cbff", 1.2) +
          `</svg>`;
      },
    };
  }

  {
    // ---- 9月 お月見 (twilight purple-navy) ----
    themes[9] = {
      id: "tsukimi",
      kicker: "長月",
      tabSub: "お月見",
      color: "#2c2c52",
      specials: (y) => {
        const jugoya = { 2026: "09-25", 2027: "09-15", 2029: "09-22", 2030: "09-12" }[y]; // 2028 falls on 10-03
        return jugoya ? { [jugoya]: { kind: "m9-moon", label: "十五夜" } } : {};
      },
      art() {
        // すすき: a curved stalk ending in a feathery plume
        const susuki = (x0, y0, x1, y1, bend, lean) => {
          const L = lean;
          const plume = `M${x1} ${y1}q${L * 13} -1 ${L * 17} ${22}q${L * -9} -6 ${L * -17} -22Z`;
          const hair = [0, 1, 2, 3].map((i) =>
            `M${x1 + L * i * 1.2} ${y1 + i * 0.6}q${L * (9 + i)} ${1 + i} ${L * (11 + i * 1.5)} ${17 + i * 2}`).join("");
          return `<path d="M${x0} ${y0} Q${x0 + bend} ${(y0 + y1) / 2} ${x1} ${y1}" stroke="#bda97a" stroke-width="1.3" fill="none"/>` +
            `<path d="${plume}" fill="#e9dcb4" opacity=".5"/>` +
            `<path d="${hair}" stroke="#f1e7c6" stroke-width=".8" stroke-linecap="round" fill="none" opacity=".9"/>`;
        };
        const dango = (x, y) => `<circle cx="${x}" cy="${y}" r="6.6"/>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true">` +
          `<circle cx="112" cy="42" r="40" fill="#f4e6b4" opacity=".07"/><circle cx="112" cy="42" r="33" fill="#f4e6b4" opacity=".1"/>` +
          `<circle cx="112" cy="42" r="27" fill="#f6e8b8"/>` +
          `<g fill="#e3cf8e" opacity=".22"><circle cx="103" cy="34" r="5"/><circle cx="121" cy="50" r="3.6"/><circle cx="117" cy="31" r="2.2"/></g>` +
          susuki(20, 110, 34, 18, -18, 1) + susuki(34, 110, 54, 34, 4, 1) + susuki(8, 110, 22, 50, -8, -1) +
          susuki(168, 110, 160, 40, 8, -1) +
          // 団子 on a 三方
          `<path d="M58 96 H110 L106 108 H62Z" fill="#a98352"/><rect x="54" y="92" width="60" height="5" rx="1.5" fill="#c79d63"/>` +
          `<g fill="#fbf6ea">${dango(70, 85)}${dango(84, 85)}${dango(98, 85)}${dango(77, 74)}${dango(91, 74)}${dango(84, 63)}</g>` +
          `<g fill="#e7dfcb" opacity=".6"><circle cx="72" cy="88" r="3"/><circle cx="86" cy="88" r="3"/><circle cx="100" cy="88" r="3"/><circle cx="79" cy="77" r="3"/><circle cx="93" cy="77" r="3"/><circle cx="86" cy="66" r="3"/></g>` +
          `</svg>`;
      },
    };
  }

  {
    // ---- 10月 紅葉 (warm light, persimmon and maple) ----
    themes[10] = {
      id: "momiji",
      kicker: "神無月",
      tabSub: "紅葉",
      color: "#f8efe3",
      particles: { kind: "m10-leaf", count: 16 },
      specials: (y) => ({
        ...(y === 2028 ? { "10-03": { kind: "m10-moon", label: "十五夜" } } : {}),
        "10-31": { kind: "m10-pumpkin", label: "ハロウィン" },
      }),
      art() {
        const LEAF = "M-1.1 2.9-2.4 3.5-4.5 4.2-3.1 2.4-1.9 1.4-5 1.1-7.9-.4-4.6-.8-2.5-.4-4.6-2.7-6.1-6.3-2.9-4.2-1.2-2.2-1.3-5.7 0-10 1.3-5.7 1.2-2.2 2.9-4.2 6.1-6.3 4.6-2.7 2.5-.4 4.6-.8 7.9-.4 5 1.1 1.9 1.4 3.1 2.4 4.5 4.2 2.4 3.5 1.1 2.9Z";
        const leaf = (x, y, s, rot, c) =>
          `<use href="#m10l" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" fill="${c}"/>`;
        const kaki = (x, y, r) =>
          `<circle cx="${x}" cy="${y}" r="${r}" fill="#e2782e"/><path d="M${x - r * 0.55} ${y - r * 0.2}a${r * 0.7} ${r * 0.6} 0 0 0 ${r * 0.4} ${r * 0.75}" stroke="#f4a35c" stroke-width="1.4" fill="none" opacity=".7"/>` +
          `<path d="M${x} ${y - r}l-4 -1.5 2.5 3.2-3 1.6 4.5-.2 0 3.2 0-3.2 4.5.2-3-1.6 2.5-3.2Z" fill="#5f6b3c"/>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true"><defs><path id="m10l" d="${LEAF}"/></defs>` +
          // branch
          `<path d="M0 22 C40 18 70 30 104 22 S150 12 180 20" stroke="#6b4a36" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
          `<path d="M58 26 Q62 40 58 50 M126 16 Q132 30 130 44 M104 22 Q100 30 96 34" stroke="#6b4a36" stroke-width="1.2" fill="none"/>` +
          leaf(22, 34, 1.7, 10, "#c8452a") + leaf(40, 28, 1.4, -30, "#d9772b") + leaf(58, 62, 2.2, 6, "#b5322a") +
          leaf(80, 36, 1.5, 28, "#e09a3a") + leaf(96, 46, 1.6, -18, "#c8452a") + leaf(148, 34, 1.8, -12, "#b5322a") +
          leaf(166, 30, 1.3, 30, "#d9772b") + leaf(30, 92, 1.2, -40, "#d9772b") + leaf(150, 94, 1.1, 50, "#c8452a") +
          `<path d="M130 44 V50" stroke="#5f6b3c" stroke-width="1.4"/>` + kaki(130, 60, 10) +
          `</svg>`;
      },
    };
  }

  {
    // ---- 11月 銀杏・七五三 (ivory and ginkgo gold) ----
    themes[11] = {
      id: "ichou",
      kicker: "霜月",
      tabSub: "七五三",
      color: "#f8f4e5",
      particles: { kind: "m11-ginkgo", count: 12 },
      specials: () => ({
        "11-15": { kind: "m11-753", label: "七五三" },
      }),
      art() {
        // 銀杏の葉: a fan with a shallow notch, veins radiating from the stem
        const ginkgo = (x, y, s, rot, c) =>
          `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><use href="#m11g" fill="${c}"/><use href="#m11v"/></g>`;
        return `<svg viewBox="0 0 180 110" aria-hidden="true"><defs>` +
          `<path id="m11g" d="M0 0 C-2 -5 -9 -9 -12.5 -14 Q-8 -21.5 -1.2 -20 L0 -16 L1.2 -20 Q8 -21.5 12.5 -14 C9 -9 2 -5 0 0Z M-.25 0 L-.35 9 H.35 L.25 0Z"/>` +
          `<path id="m11v" d="M0 0 L-7 -18 M0 0 L-2.5 -19 M0 0 L2.5 -19 M0 0 L7 -18" stroke="#fff" stroke-opacity=".22" stroke-width=".4"/>` +
          `</defs>` +
          // 千歳飴: a slim red-and-white stick behind the leaves
          `<g transform="rotate(-24 90 60)"><rect x="87" y="10" width="6" height="96" rx="3" fill="#fbf7ee" stroke="#e2d5b4" stroke-width=".8"/>` +
          `<path d="M87 16 h6 M87 26 h6 M87 36 h6 M87 46 h6 M87 56 h6 M87 66 h6 M87 76 h6 M87 86 h6 M87 96 h6" stroke="#c23b3b" stroke-width="3.2"/></g>` +
          ginkgo(90, 78, 2.6, -8, "#e2ad2a") + ginkgo(62, 74, 2, -42, "#d49a1e") + ginkgo(118, 76, 2.1, 36, "#eac04a") +
          ginkgo(30, 40, 1.3, -24, "#e2ad2a") + ginkgo(152, 34, 1.4, 30, "#d49a1e") + ginkgo(150, 96, 1, 70, "#eac04a") + ginkgo(22, 96, 0.9, -60, "#d49a1e") +
          `</svg>`;
      },
    };
  }

  return themes;
})();
