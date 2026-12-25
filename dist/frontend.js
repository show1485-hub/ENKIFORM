// src/parse.ts
/*!
 * 봇카드 즉시 파서 (AI 없이)
 * 붙여넣은 캐릭터 프롬프트의 머리말(이름:, ## 성격, [외형], **첫 메시지** 등)을 읽어
 * 봇카드 필드로 나눠 담는다. 봇카드 JSON(chara_card v1/v2)도 그대로 인식.
 */
var ALIASES = [
  ["name", ["이름", "캐릭터명", "캐릭터이름", "캐릭명", "봇이름", "성명", "name", "charname", "charactername"]],
  ["first_mes", ["첫메시지", "첫메세지", "첫대사", "첫인사", "인사말", "시작메시지", "시작메세지", "첫상황", "도입부", "프롤로그", "오프닝", "greeting", "firstmessage", "firstmes", "first_mes", "intro", "opening"]],
  ["alternate_greetings", ["대체첫메시지", "대체인사말", "추가첫메시지", "추가인사말", "다른첫메시지", "대체시작", "alternategreetings", "alternate_greetings", "altgreetings"]],
  ["mes_example", ["예시대화", "대화예시", "예시대사", "대사예시", "말투예시", "예시", "샘플대화", "exampledialogue", "exampledialog", "examplemessages", "mes_example", "mesexample", "dialogueexamples", "examples"]],
  ["personality", ["성격", "성격요약", "성향", "특징", "성격및특징", "성격특징", "말투", "말투와성격", "성격과말투", "화법", "습관", "버릇", "personality", "traits", "personalitysummary", "speech", "speechstyle"]],
  ["scenario", ["시나리오", "세계관", "상황", "상황설정", "배경상황", "세계관설정", "장소", "관계", "유저와의관계", "user와의관계", "{{user}}와의관계", "scenario", "world", "setting", "worldsetting", "lore", "relationship"]],
  ["tags", ["태그", "키워드", "해시태그", "tags", "keywords"]],
  ["creator_notes", ["제작자노트", "제작노트", "제작자메모", "작가노트", "주의사항", "유의사항", "참고사항", "공지", "creatornotes", "creator_notes", "notes"]],
  ["description", ["설명", "캐릭터설명", "소개", "캐릭터소개", "외형", "외모", "외관", "생김새", "배경", "배경설정", "배경스토리", "과거", "전사", "프로필", "기본정보", "기본프로필", "정보", "설정", "캐릭터설정", "신상", "능력", "특기", "좋아하는것", "싫어하는것", "호불호", "description", "appearance", "background", "backstory", "profile", "bio", "info", "basicinfo", "details", "abilities", "likes", "dislikes"]]
];
var ALIAS_MAP = new Map;
for (const [k, list] of ALIASES)
  for (const a of list)
    if (!ALIAS_MAP.has(a))
      ALIAS_MAP.set(a, k);
function norm(label) {
  return label.toLowerCase().replace(/[\s·・‧\-_/&()（）]+/g, "").replace(/^(캐릭터의?|char'?s?)/, (m) => m.startsWith("캐릭터") ? "캐릭터" : "").replace(/[:：]+$/, "");
}
function lookup(label) {
  const n = norm(label);
  if (!n || n.length > 16)
    return null;
  if (ALIAS_MAP.has(n))
    return ALIAS_MAP.get(n);
  const stripped = n.replace(/^(캐릭터|봇|char|character)/, "");
  if (stripped && ALIAS_MAP.has(stripped))
    return ALIAS_MAP.get(stripped);
  return null;
}
function parseHeader(line) {
  const s = line.trim();
  if (!s || s.length > 80)
    return null;
  let m;
  if (m = s.match(/^#{1,6}\s*(.+?)\s*(?:[:：]\s*(.*))?$/)) {
    const k = lookup(stripDeco(m[1]));
    if (k)
      return { key: k, label: m[1], inline: (m[2] || "").trim(), bullet: false };
  }
  if (m = s.match(/^[\[【〔「<]\s*([^\]】〕」>]{1,20})\s*[\]】〕」>]\s*[:：]?\s*(.*)$/)) {
    const k = lookup(m[1]);
    if (k)
      return { key: k, label: m[1], inline: m[2].trim(), bullet: false };
  }
  if (m = s.match(/^\*\*\s*([^*]{1,20}?)\s*[:：]?\s*\*\*\s*[:：]?\s*(.*)$/)) {
    const k = lookup(m[1]);
    if (k)
      return { key: k, label: m[1], inline: m[2].trim(), bullet: false };
  }
  const bulletRe = /^(?:[-*•▶▷■□◆◇●○★☆※✦✧❖➤→]|\d{1,2}[.)])\s*/;
  const bullet = bulletRe.test(s);
  const body = s.replace(bulletRe, "");
  if (m = body.match(/^([^:：\n]{1,16}?)\s*[:：]\s*(.*)$/)) {
    const k = lookup(stripDeco(m[1]));
    if (k)
      return { key: k, label: m[1], inline: m[2].trim(), bullet };
  }
  if (body.length <= 12) {
    const k = lookup(stripDeco(body));
    if (k)
      return { key: k, label: body, inline: "", bullet };
  }
  return null;
}
function stripDeco(s) {
  return s.replace(/^[\s*_~`#\[【〔「<]+|[\s*_~`\]】〕」>]+$/g, "").trim();
}
function tryJson(text) {
  const t = text.trim();
  if (!t.startsWith("{"))
    return null;
  let o;
  try {
    o = JSON.parse(t);
  } catch {
    return null;
  }
  const d = o && typeof o.data === "object" ? o.data : o;
  if (!d || typeof d !== "object")
    return null;
  const out = {};
  const pick = (k, ...cands) => {
    for (const c of cands) {
      const v = d[c];
      if (v == null || v === "")
        continue;
      out[k] = Array.isArray(v) ? v.map(String).join(k === "tags" ? ", " : `

---

`) : String(v);
      return;
    }
  };
  pick("name", "name", "char_name");
  pick("description", "description", "char_persona");
  pick("personality", "personality");
  pick("scenario", "scenario", "world_scenario");
  pick("first_mes", "first_mes", "char_greeting", "greeting");
  pick("mes_example", "mes_example", "example_dialogue");
  pick("tags", "tags");
  pick("alternate_greetings", "alternate_greetings");
  pick("creator_notes", "creator_notes", "creatorcomment");
  return Object.keys(out).length ? out : null;
}
function tryXml(text) {
  const out = {};
  const re = /<([a-zA-Z_가-힣][\w가-힣 ]{0,20})>([\s\S]*?)<\/\1>/g;
  let m;
  let hits = 0;
  while (m = re.exec(text)) {
    const k = lookup(m[1]);
    if (!k)
      continue;
    const v = m[2].trim();
    if (!v)
      continue;
    out[k] = out[k] ? out[k] + `

` + v : v;
    hits++;
  }
  return hits >= 2 ? out : null;
}
function quickParse(text) {
  const src = String(text || "").replace(/\r\n?/g, `
`);
  if (!src.trim())
    return { card: {}, sections: 0, source: "none" };
  const j = tryJson(src);
  if (j)
    return { card: j, sections: Object.keys(j).length, source: "json" };
  const x = tryXml(src);
  if (x)
    return { card: x, sections: Object.keys(x).length, source: "xml" };
  const buckets = {};
  const push = (k, line) => {
    (buckets[k] = buckets[k] || []).push(line);
  };
  let cur = null;
  let curLabel = "";
  const preamble = [];
  let sections = 0;
  let inFence = false;
  for (const raw of src.split(`
`)) {
    if (/^\s*```/.test(raw)) {
      inFence = !inFence;
      if (cur)
        push(cur, raw);
      else
        preamble.push(raw);
      continue;
    }
    const h = inFence ? null : parseHeader(raw);
    if (h) {
      if (h.bullet && h.inline && cur !== h.key && h.key !== "name") {
        push(h.key, h.inline);
        sections++;
        continue;
      }
      if (h.key === "name") {
        if (h.inline && !buckets.name) {
          buckets.name = [h.inline];
          sections++;
        }
        if (!h.inline) {
          cur = "name";
          curLabel = h.label;
        }
        continue;
      }
      const existing = !!(buckets[h.key] && buckets[h.key].some((l) => l.trim()));
      if (existing)
        push(h.key, "");
      if (existing || h.key === "description" && !isPlainLabel(h.key, h.label))
        push(h.key, "[" + stripDeco(h.label) + "]");
      cur = h.key;
      curLabel = h.label;
      sections++;
      if (h.inline)
        push(cur, h.inline);
      continue;
    }
    if (cur === "name") {
      if (raw.trim()) {
        if (!buckets.name)
          buckets.name = [raw.trim()];
        cur = null;
      }
      continue;
    }
    if (cur)
      push(cur, raw);
    else
      preamble.push(raw);
  }
  const card = {};
  for (const k of Object.keys(buckets)) {
    const v = trimBlock(buckets[k].join(`
`));
    if (v)
      card[k] = v;
  }
  if (card.name)
    card.name = card.name.split(`
`)[0].replace(/^["'「『]|["'」』]$/g, "").trim();
  const pre = trimBlock(preamble.join(`
`));
  if (pre) {
    if (sections === 0)
      return { card: {}, sections: 0, source: "none" };
    card.description = card.description ? pre + `

` + card.description : pre;
  }
  if (card.alternate_greetings)
    card.alternate_greetings = card.alternate_greetings.split(/\n\s*\n|\n(?=\s*(?:\d+[.)]|[-*•])\s)/).map((s) => s.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").trim()).filter(Boolean).join(`

---

`);
  if (card.tags)
    card.tags = splitTags(card.tags).join(", ");
  return { card, sections, source: sections ? "headers" : "none" };
}
function splitTags(s) {
  let parts;
  if (/[,，、\n]/.test(s))
    parts = s.split(/[,，、\n]+/);
  else if (s.includes("#"))
    parts = s.split("#");
  else
    parts = s.split(/\s+/);
  return parts.map((t) => t.replace(/^#/, "").trim()).filter(Boolean);
}
function isPlainLabel(k, label) {
  const n = norm(stripDeco(label));
  const list = ALIASES.find(([key]) => key === k)?.[1] || [];
  return n === list[0] || n === k || n === "캐릭터" + list[0];
}
function trimBlock(s) {
  return s.replace(/^\s*\n+/, "").replace(/\n{3,}/g, `

`).replace(/\s+$/, "");
}

// src/chatfix.ts
/*!
 * 엔키폼 채팅 보정
 * 모델이 <span style="color"> 같은 인라인 스타일을 쓰면 루미버스는 그 답변을
 * Shadow DOM(격리 상자) 안에 그려서 테마 CSS가 닿지 않는다.
 * 여기서 열린 shadowRoot에 직접 스타일을 넣어 문단 간격을 넓히고,
 * 따옴표로 시작하는 색상 대사만 골라 제 줄로 떼어 준다.
 * 상태창·폰 UI 같은 커스텀 HTML(not-prose, 기본 스타일 제거된 상자)은 건드리지 않는다.
 */
var STYLE_ATTR = "data-enkiform-chatfix";
var DLG_ATTR = "data-enki-dlg";
var KEY = "enkiform.chatfix";
var Q_ATTR = "data-enki-q";
var QUOTE_RE = /"[^"\n]{1,600}"|“[^”\n]{1,600}”|「[^」\n]{1,600}」|『[^』\n]{1,600}』/g;
var UI = '.not-prose, .not-island-prose, table, ul, ol, li, button, details, summary, [style*="display:flex"], [style*="display: flex"], [style*="grid"]';
var CSS = `
  p:not(:is(${UI}) p) { margin: 0 0 1.1em !important; line-height: inherit; }
  p:not(:is(${UI}) p):last-child { margin-bottom: 0 !important; }
  em:not(:is(${UI}) em) { font-style: normal !important; color: var(--lumiverse-prose-italic, inherit); }
  [${DLG_ATTR}] { display: block !important; margin: 0.45em 0 !important; }
  p > [${DLG_ATTR}]:first-child { margin-top: 0 !important; }
  [${Q_ATTR}] { color: var(--enki-dialogue-color, var(--lumiverse-prose-dialogue, inherit)) !important; }
`;
var COLOR_CSS = `
  span[style*="color"]:not(:is(${UI}) span), font[color]:not(:is(${UI}) font) { color: var(--enki-dialogue-color) !important; }
  span[style*="color"]:not(:is(${UI}) span) *, font[color]:not(:is(${UI}) font) * { color: inherit !important; }
`;
var QUOTE_START = /^[\s\u200b]*["“「『‘'«]/;
function isChatFixOn() {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}
function setChatFixOn(on) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {}
}
function startChatFix(doc) {
  const watched = new WeakSet;
  const observers = [];
  let scheduled = false;
  let stopped = false;
  const isProseIsland = (sr) => {
    for (const p of Array.from(sr.querySelectorAll("p"))) {
      if (!p.closest(UI) && (p.textContent || "").trim().length > 0)
        return true;
    }
    for (const el of Array.from(sr.querySelectorAll('span[style*="color"], font[color]'))) {
      if (!el.closest(UI) && QUOTE_START.test(el.textContent || ""))
        return true;
    }
    return false;
  };
  const unwrapQuotes = (sr) => {
    sr.querySelectorAll(`[${Q_ATTR}]`).forEach((n) => {
      const t = doc.createTextNode(n.textContent || "");
      n.replaceWith(t);
      t.parentNode?.normalize();
    });
  };
  const wrapQuotes = (sr) => {
    const walker = doc.createTreeWalker(sr, NodeFilter.SHOW_TEXT);
    const targets = [];
    let n;
    while (n = walker.nextNode()) {
      const t = n;
      const par = t.parentElement;
      if (!par || !t.data || !/["“「『]/.test(t.data))
        continue;
      if (par.closest(`style, script, textarea, code, pre, [${Q_ATTR}], span[style*="color"], font[color]`))
        continue;
      if (par.closest(UI))
        continue;
      targets.push(t);
    }
    for (const t of targets) {
      const text = t.data;
      QUOTE_RE.lastIndex = 0;
      if (!QUOTE_RE.test(text))
        continue;
      QUOTE_RE.lastIndex = 0;
      const frag = doc.createDocumentFragment();
      let last = 0;
      let m;
      while (m = QUOTE_RE.exec(text)) {
        if (m.index > last)
          frag.appendChild(doc.createTextNode(text.slice(last, m.index)));
        const sp = doc.createElement("span");
        sp.setAttribute(Q_ATTR, "");
        sp.textContent = m[0];
        frag.appendChild(sp);
        last = m.index + m[0].length;
      }
      if (last < text.length)
        frag.appendChild(doc.createTextNode(text.slice(last)));
      t.replaceWith(frag);
    }
  };
  const patchRoot = (sr) => {
    if (stopped)
      return;
    const on = isChatFixOn() && isProseIsland(sr);
    let st = sr.querySelector(`style[${STYLE_ATTR}]`);
    if (!on) {
      if (st)
        st.remove();
      sr.querySelectorAll(`[${DLG_ATTR}]`).forEach((n) => n.removeAttribute(DLG_ATTR));
      unwrapQuotes(sr);
      return;
    }
    const host = sr.host;
    const dlgColor = host ? getComputedStyle(host).getPropertyValue("--enki-dialogue-color").trim() : "";
    const css = CSS + (dlgColor ? COLOR_CSS : "");
    if (!st) {
      st = doc.createElement("style");
      st.setAttribute(STYLE_ATTR, "");
      sr.appendChild(st);
    }
    if (st.textContent !== css)
      st.textContent = css;
    sr.querySelectorAll('span[style*="color"], font[color]').forEach((el) => {
      if (el.hasAttribute(DLG_ATTR))
        return;
      if (el.closest(UI))
        return;
      const parent = el.parentElement;
      if (parent && parent.tagName === "SPAN")
        return;
      const txt = el.textContent || "";
      if (txt.length < 2 || !QUOTE_START.test(txt))
        return;
      el.setAttribute(DLG_ATTR, "");
    });
    wrapQuotes(sr);
  };
  const watchRoot = (sr) => {
    if (watched.has(sr))
      return;
    watched.add(sr);
    const mo = new MutationObserver(() => {
      queueMicrotask(() => patchRoot(sr));
    });
    mo.observe(sr, { childList: true, subtree: true, characterData: false });
    observers.push(mo);
  };
  const scan = () => {
    scheduled = false;
    if (stopped)
      return;
    doc.querySelectorAll("[data-lumiverse-html-island]").forEach((host) => {
      const sr = host.shadowRoot;
      if (!sr)
        return;
      watchRoot(sr);
      patchRoot(sr);
    });
  };
  const schedule = () => {
    if (scheduled || stopped)
      return;
    scheduled = true;
    requestAnimationFrame(() => setTimeout(scan, 0));
  };
  const docObserver = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.addedNodes.length) {
        schedule();
        return;
      }
    }
  });
  docObserver.observe(doc.body, { childList: true, subtree: true });
  const iv = setInterval(scan, 2500);
  schedule();
  return {
    refresh: () => {
      doc.querySelectorAll("[data-lumiverse-html-island]").forEach((h) => {
        const sr = h.shadowRoot;
        if (sr)
          patchRoot(sr);
      });
    },
    stop: () => {
      stopped = true;
      docObserver.disconnect();
      clearInterval(iv);
      observers.forEach((o) => o.disconnect());
      doc.querySelectorAll("[data-lumiverse-html-island]").forEach((h) => {
        const sr = h.shadowRoot;
        if (!sr)
          return;
        sr.querySelector(`style[${STYLE_ATTR}]`)?.remove();
        sr.querySelectorAll(`[${DLG_ATTR}]`).forEach((n) => n.removeAttribute(DLG_ATTR));
        unwrapQuotes(sr);
      });
    }
  };
}

// src/frontend.ts
/*!
 * 엔키폼 (Enkiform) — frontend
 * 드로어 탭 + 입력바 액션으로 여는 봇카드 편집 패널.
 * 이식(붙여넣기/이미지 → 자동 분류) · 제작(연결된 AI로 필드 생성) → 루미버스 캐릭터 저장.
 */
var ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9" r="2.4"/><path d="M8 16c.8-1.8 2.2-2.6 4-2.6S15.2 14.2 16 16M8 20.5h8"/></svg>';
var CSS2 = `
.bcm{font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;color:var(--lumiverse-text,#e7e9ee);padding:12px 12px 28px;max-width:560px;margin:0 auto}
.bcm *{box-sizing:border-box}
.bcm-seg{display:flex;background:var(--lumiverse-surface,#1c2029);border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;padding:3px;margin-bottom:14px}
.bcm-seg button{flex:1;border:0;background:transparent;color:var(--lumiverse-text-muted,#9aa3ae);font:inherit;font-weight:700;padding:9px 0;border-radius:9px;cursor:pointer}
.bcm-seg button.on{background:var(--lumiverse-primary,#7c6cf0);color:#fff}
.bcm-card{background:var(--lumiverse-surface,#1c2029);border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;padding:12px;margin-bottom:12px}
.bcm-top{margin-bottom:14px}
.bcm-lbl{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;font-weight:700;color:var(--lumiverse-text-muted,#9aa3ae);margin:0 2px 5px}
.bcm input[type=text],.bcm input[type=search],.bcm textarea{width:100%;background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47);border-radius:9px;padding:9px 11px;font:inherit;font-size:14px;transition:border-color .2s,box-shadow .2s,background-color .2s}
.bcm textarea{min-height:64px;line-height:1.6;resize:none;overflow:hidden;display:block}
.bcm textarea.bcm-big{min-height:130px}
.bcm-cnt{font-weight:600;font-size:11px;opacity:.7;margin-left:6px}
.bcm-flash{animation:bcmflash 1.2s ease-out}
@keyframes bcmflash{0%{border-color:var(--lumiverse-primary,#7c6cf0);box-shadow:0 0 0 3px color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 45%,transparent);background-color:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 14%,var(--lumiverse-bg,#12151c))}100%{box-shadow:0 0 0 0 transparent}}
.bcm-chip{display:none;margin-top:8px;font-size:12.5px;line-height:1.5;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 12%,transparent);color:var(--lumiverse-text,#e7e9ee)}
.bcm-chip.warn{background:color-mix(in srgb,#e0a84f 16%,transparent)}
.bcm-prof{display:flex;gap:14px;align-items:flex-start}
.bcm-av{width:100px;height:100px;flex:none;border-radius:22px;border:2px dashed var(--lumiverse-border,#333a47);display:flex;align-items:center;justify-content:center;text-align:center;font-size:11.5px;font-weight:700;line-height:1.35;color:var(--lumiverse-text-muted,#9aa3ae);cursor:pointer;position:relative;overflow:hidden;background:var(--lumiverse-bg,#12151c);transition:border-color .2s}
.bcm-av:hover{border-color:var(--lumiverse-primary,#7c6cf0)}
.bcm-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.bcm-av.has{border-style:solid}.bcm-av.has .bcm-avph{visibility:hidden}
.bcm-avx{position:absolute;top:5px;right:5px;width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;border:0;font-size:15px;line-height:1;z-index:2;display:none;cursor:pointer}
.bcm-av.new .bcm-avx{display:block}
.bcm-pmain{flex:1;min-width:0}
.bcm .bcm-name{font-size:17px;font-weight:800}
.bcm-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-height:40px;border:1px solid var(--lumiverse-border,#333a47);border-radius:9px;padding:5px 7px;background:var(--lumiverse-bg,#12151c);cursor:text}
.bcm .bcm-chips input{flex:1;min-width:90px;width:auto;border:0;background:transparent;padding:4px 2px}
.bcm-chiptag{display:inline-flex;align-items:center;gap:3px;background:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 18%,transparent);border-radius:999px;padding:3px 6px 3px 10px;font-size:12.5px;font-weight:700}
.bcm-chiptag button{border:0;background:transparent;color:inherit;opacity:.65;cursor:pointer;padding:0 3px;font-size:14px;line-height:1}
.bcm-sech{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px}
.bcm-sect{font-weight:800;font-size:14.5px}
.bcm-secs{font-size:11.5px;color:var(--lumiverse-text-muted,#9aa3ae);margin:0 1px 8px}
.bcm-prev{margin-top:12px;display:flex;gap:9px;align-items:flex-start;padding-top:12px;border-top:1px dashed var(--lumiverse-border,#333a47)}
.bcm-prev .pa{width:36px;height:36px;border-radius:50%;flex:none;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;background:var(--lumiverse-primary,#7c6cf0)}
.bcm-prev .pa img{width:100%;height:100%;object-fit:cover}
.bcm-prev .pb{flex:1;min-width:0}
.bcm-prev .pn{font-size:12px;font-weight:800;margin:0 0 4px 2px}
.bcm-prev .pt{background:var(--lumiverse-bg,#12151c);border:1px solid var(--lumiverse-border,#333a47);border-radius:4px 16px 16px 16px;padding:10px 13px;font-size:13.5px;line-height:1.7;word-break:break-word}
.bcm-prev em{opacity:.72}
.bcm-prev .dq{color:var(--lumiverse-prose-dialogue,var(--lumiverse-primary,#9a8cff))}
.bcm-adv{background:var(--lumiverse-surface,#1c2029);border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;padding:12px;margin-bottom:12px}
.bcm-adv summary{cursor:pointer;font-weight:800;font-size:13.5px;color:var(--lumiverse-text-muted,#9aa3ae)}
.bcm-adv .bcm-sec{margin-bottom:8px}
.bcm-lhead{display:flex;gap:6px;align-items:center;margin-bottom:6px}
.bcm .bcm-lhead input{flex:1;min-width:0}
.bcm-sel{background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47);border-radius:9px;padding:8px 6px;font:inherit;font-size:13px}
.bcm-reload{font-size:15px;padding:6px 10px}
.bcm-hint.err{color:#ef6b7d}
.bcm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.bcm-cc{display:flex;flex-direction:column;text-align:left;padding:0;border:1px solid var(--lumiverse-border,#333a47);background:var(--lumiverse-surface,#1c2029);border-radius:14px;overflow:hidden;cursor:pointer;color:inherit;font:inherit;transition:transform .12s,border-color .2s}
.bcm-cc:active{transform:scale(.98)}.bcm-cc:hover{border-color:var(--lumiverse-primary,#7c6cf0)}
.bcm-ccimg{position:relative;aspect-ratio:3/4;width:100%;background:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 18%,var(--lumiverse-bg,#12151c));overflow:hidden}
.bcm-ccimg img,.bcm-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.bcm-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:800;color:color-mix(in srgb,var(--lumiverse-text,#fff) 55%,transparent)}
.bcm-ccname{position:absolute;left:0;right:0;bottom:0;padding:22px 10px 8px;background:linear-gradient(to top,rgba(0,0,0,.78),transparent);color:#fff;font-weight:800;font-size:14.5px;text-shadow:0 1px 2px rgba(0,0,0,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bcm-ccmeta{padding:8px 10px 10px;display:flex;flex-direction:column;gap:5px;min-height:62px}
.bcm-cctags{display:flex;gap:4px;flex-wrap:wrap}
.bcm-cctags span{font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 18%,transparent)}
.bcm-ccblurb{font-size:11.5px;line-height:1.45;color:var(--lumiverse-text-muted,#9aa3ae);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bcm-new{border-style:dashed;align-items:center;justify-content:center;min-height:220px;color:var(--lumiverse-text-muted,#9aa3ae);background:transparent}
.bcm-newin{display:flex;flex-direction:column;align-items:center;gap:6px;font-weight:800}
.bcm-pbar{margin-bottom:10px}
.bcm-hero{position:relative;width:100%;aspect-ratio:1/1;max-height:62vh;border-radius:18px;overflow:hidden;background:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 18%,var(--lumiverse-bg,#12151c));cursor:zoom-in}
.bcm-hero .bcm-ph{font-size:72px}
.bcm-heroov{position:absolute;left:0;right:0;bottom:0;padding:48px 16px 14px;background:linear-gradient(to top,rgba(0,0,0,.82),transparent);color:#fff}
.bcm-heroname{font-size:24px;font-weight:900;text-shadow:0 2px 6px rgba(0,0,0,.5)}
.bcm-herosub{font-size:12px;opacity:.85;margin-top:2px}
.bcm-ptags{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}
.bcm-pmeta{font-size:12px;color:var(--lumiverse-text-muted,#9aa3ae);margin:10px 2px 12px}
.bcm-pacts{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}
.bcm-pacts .bcm-btn{flex:1 1 auto;width:auto;font-size:14px;padding:12px 10px;white-space:nowrap}
.bcm-psec .bcm-sect{display:block;margin-bottom:7px}
.bcm-ptext{font-size:13.5px;line-height:1.7;white-space:pre-wrap;word-break:break-word}
.bcm-ptext.clamp{display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.bcm-more{margin-top:6px;border:0;background:transparent;color:var(--lumiverse-primary,#9a8cff);font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;padding:2px 0}
.bcm-prev0{border-top:0;margin-top:4px;padding-top:4px}
.bcm-gsw{gap:6px}
.bcm-gal{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
.bcm-gal img{width:84px;height:112px;object-fit:cover;border-radius:10px;flex:none;cursor:zoom-in;border:1px solid var(--lumiverse-border,#333a47)}
.bcm-chatrow{display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left;border:0;border-top:1px solid var(--lumiverse-border,#333a47);background:transparent;color:inherit;font:inherit;font-size:13.5px;padding:10px 2px;cursor:pointer}
.bcm-chatrow:first-of-type{border-top:0}
.bcm-chatrow .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bcm-chatrow .tm{flex:none;font-size:11.5px;color:var(--lumiverse-text-muted,#9aa3ae)}
.bcm-danger{display:block;width:100%;margin:6px 0 10px;border:1px solid color-mix(in srgb,#ef6b7d 45%,transparent);background:transparent;color:#ef6b7d;font:inherit;font-weight:700;font-size:13px;border-radius:10px;padding:10px;cursor:pointer}
.bcm-danger.armed{background:#ef6b7d;color:#fff}
.bcm-editbar{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.bcm-edittitle{font-weight:800;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bcm-toast{position:sticky;bottom:12px;margin:0 auto;width:fit-content;max-width:92%;background:var(--lumiverse-text,#e7e9ee);color:var(--lumiverse-bg,#12151c);font-weight:700;font-size:13px;padding:9px 14px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.35);opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:none}
.bcm-toast.on{opacity:1;transform:none}
.bcm-lb{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out}
.bcm-lb img{max-width:100%;max-height:100%;border-radius:12px;object-fit:contain}
.bcm-seg button{font-size:13.5px}
.bcm{--tpf:color-mix(in srgb,var(--lumiverse-text,#e7e9ee) 8%,transparent);--tpf2:color-mix(in srgb,var(--lumiverse-text,#e7e9ee) 13%,transparent);--tpg:#1fb36b;--tpgt:#05351d;--tpm:var(--lumiverse-text-muted,#9aa3ae);--tpb:var(--lumiverse-border,#333a47)}
.tp-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}
.tp-chips::-webkit-scrollbar{display:none}
.tp-chip{flex:none;border:1px solid var(--tpb);background:transparent;color:var(--lumiverse-text,#e7e9ee);font:inherit;font-size:12.5px;font-weight:600;border-radius:999px;padding:6px 13px;cursor:pointer;white-space:nowrap}
.tp-chip.on{background:var(--tpg);border-color:var(--tpg);color:#fff}
.bcm-grid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:18px 10px}
.tc{display:flex;flex-direction:column;gap:3px;text-align:left;border:0;background:transparent;color:inherit;font:inherit;padding:0;cursor:pointer;min-width:0}
.tc-img{position:relative;aspect-ratio:3/4;width:100%;border-radius:12px;overflow:hidden;background:var(--tpf);margin-bottom:5px}
.tc-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .25s}
.tc:hover .tc-img img{transform:scale(1.03)}
.tc-fav{position:absolute;top:7px;left:7px;width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,.5);color:#ff6b8a;font-size:13px;display:flex;align-items:center;justify-content:center}
.tc-name{font-weight:800;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tc-blurb{font-size:12px;line-height:1.45;color:var(--tpm);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tc-newimg{border:2px dashed var(--tpb);background:transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-weight:800;color:var(--tpm)}
.tp-handle{display:inline-block;width:fit-content;font-size:12px;font-weight:700;color:#9b7cf6;background:color-mix(in srgb,#9b7cf6 15%,transparent);border-radius:6px;padding:2px 7px;margin-top:3px}
.tp-handle.sm{font-size:11px;padding:1px 6px}
.tp{position:relative;margin:-12px -12px 0}
.tp-main{display:flex;flex-direction:column}
.tp-hero{position:relative;width:100%;aspect-ratio:1/1;max-height:72vh;overflow:hidden;background:var(--tpf);cursor:zoom-in}
.tp-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.tp-hero .bcm-ph{font-size:80px}
.tp-ics{position:absolute;top:12px;right:12px;display:flex;gap:8px;z-index:2}
.tp-ic{width:42px;height:42px;border-radius:50%;border:0;background:rgba(0,0,0,.42);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.tp-stats{position:absolute;right:12px;bottom:12px;display:flex;gap:14px;align-items:center;background:rgba(0,0,0,.5);color:#fff;border-radius:999px;padding:8px 15px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);z-index:2}
.tp-stat{display:inline-flex;align-items:center;gap:5px;font-size:13.5px}
.tp-stat b{font-weight:700}
.tp-menu{position:absolute;top:62px;right:12px;z-index:5;min-width:200px;background:var(--lumiverse-surface,#1c2029);border:1px solid var(--tpb);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:6px;display:flex;flex-direction:column;cursor:default}
.tp-menu button{border:0;background:transparent;color:var(--lumiverse-text,#e7e9ee);font:inherit;font-size:13.5px;text-align:left;padding:10px 12px;border-radius:8px;cursor:pointer}
.tp-menu button:hover{background:var(--tpf)}
.tp-menu .danger{color:#ef6b7d}.tp-menu .danger.armed{background:#ef6b7d;color:#fff}
.tp-info{padding:18px 16px 4px;display:flex;flex-direction:column}
.tp-titlerow{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.tp-name{margin:0;font-size:26px;font-weight:900;line-height:1.25;word-break:keep-all}
.tp-creator{display:flex;align-items:center;gap:9px;flex:none}
.tp-cav{width:44px;height:44px;border-radius:50%;background:var(--tpf2);display:flex;align-items:center;justify-content:center;font-weight:800}
.tp-ctext{display:flex;flex-direction:column;align-items:flex-start}
.tp-cname{font-size:14px;font-weight:700}
.tp-h{margin:22px 0 8px;font-size:17px;font-weight:800}
.tp-intro{font-size:14.5px;line-height:1.65;color:color-mix(in srgb,var(--lumiverse-text,#e7e9ee) 82%,transparent);white-space:pre-wrap;word-break:break-word}
.tp.wide .tp-intro{margin-top:10px}
.tp-galhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.tp-galcnt{font-weight:700;font-size:14px}
.tp-link{border:0;background:transparent;color:var(--tpm);font:inherit;font-size:13.5px;display:inline-flex;align-items:center;gap:2px;cursor:pointer;padding:0}
.tp-galbig{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:12px;cursor:zoom-in;display:block}
.tp-thumbs{display:flex;gap:6px;overflow-x:auto}
.tp-thumbs img{width:56px;height:56px;object-fit:cover;border-radius:8px;flex:none;cursor:zoom-in}
.tp-label{font-size:12.5px;color:var(--tpm);margin:18px 0 7px}
.tp-pills{display:flex;flex-wrap:wrap;gap:7px;margin-top:18px}
.tp-label + .tp-pills{margin-top:0}
.tp-pill{font-size:13.5px;font-weight:600;padding:7px 15px;border-radius:999px;background:var(--tpf2)}
.tp-dates{margin:18px 16px 0;background:var(--tpf);border-radius:10px;padding:12px 14px;font-size:13.5px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}
.tp-dates .k{color:var(--tpm)}
.tp-dates .sep{width:1px;height:12px;background:var(--tpb);margin:0 8px}
.tp-tabs{display:flex;gap:4px;margin:22px 16px 0;border-bottom:1px solid var(--tpb)}
.tp-tabs button{border:0;background:transparent;color:var(--tpm);font:inherit;font-size:15.5px;font-weight:700;padding:10px 12px 11px;cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-1px}
.tp-tabs button.on{color:var(--lumiverse-text,#e7e9ee);border-bottom-color:var(--tpg)}
.tp-panels{padding:4px 16px 20px}
.tp-guide{background:var(--tpf);border-radius:14px;padding:4px 14px 14px}
.tp-subtabs{display:flex;gap:2px;overflow-x:auto;border-bottom:1px solid var(--tpb);margin-bottom:12px;scrollbar-width:none}
.tp-subtabs button{flex:none;border:0;background:transparent;color:var(--tpm);font:inherit;font-weight:800;font-size:14px;padding:11px 10px 9px;border-bottom:2px solid transparent;margin-bottom:-1px;cursor:pointer}
.tp-subtabs button.on{color:var(--lumiverse-text,#e7e9ee);border-bottom-color:var(--lumiverse-text,#e7e9ee)}
.tp-gtext{font-size:14px;line-height:1.75;white-space:pre-wrap;word-break:break-word}
.tp-gtext.clamp{display:-webkit-box;-webkit-line-clamp:10;-webkit-box-orient:vertical;overflow:hidden}
.tp-expand{display:flex;align-items:center;justify-content:center;gap:4px;width:100%;margin-top:10px;border:0;background:transparent;color:var(--tpm);font:inherit;font-size:13px;font-weight:700;cursor:pointer}
.tp-ghead{display:flex;align-items:center;justify-content:space-between;gap:8px}
.tp-note{font-size:12px;color:var(--tpm);margin-top:10px}
.tp-empty{padding:26px 0;text-align:center;color:var(--tpm);font-size:13.5px}
.tp-newrow{width:100%;margin:12px 0 4px;border:1px dashed var(--tpb);background:transparent;color:var(--lumiverse-text,#e7e9ee);font:inherit;font-weight:700;font-size:14px;border-radius:10px;padding:11px;cursor:pointer}
.tp-bar{position:sticky;bottom:0;z-index:4;display:flex;gap:10px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:var(--lumiverse-bg,#12151c);border-top:1px solid var(--tpb)}
.tp-favbox{flex:none;width:64px;height:56px;border:1px solid var(--tpb);border-radius:12px;background:transparent;color:var(--lumiverse-text,#e7e9ee);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font:inherit;font-size:11.5px;cursor:pointer}
.tp-favbox .ic{display:flex}
.tp-favbox.on,.tp-fav.on{color:#ff5c7c}
.tp-cta{flex:1;height:56px;border:0;border-radius:12px;background:var(--tpg);color:var(--tpgt);font:inherit;font-size:17px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}
.tp-cta:active{filter:brightness(.95)}
.tp-cta:disabled{opacity:.7}
.bcm-sheetbg{position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center}
.bcm.tp-sheet{width:min(520px,100%);max-width:none;margin:0;background:var(--lumiverse-surface,#1c2029);border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
.tp-sheettitle{font-weight:800;font-size:16px;margin:0 2px 4px}
.tp-opt{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;border:1px solid var(--tpb);background:var(--lumiverse-bg,#12151c);color:inherit;font:inherit;border-radius:12px;padding:12px 14px;cursor:pointer}
.tp-opt b{font-size:15px}.tp-opt span{font-size:12.5px;color:var(--tpm);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.tp-cancel{border:0;background:transparent;color:var(--tpm);font:inherit;font-weight:700;padding:10px;cursor:pointer}
.bcm-lbgrid{align-items:flex-start;overflow:auto}
.bcm-lbgrid .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;width:min(900px,100%);margin:auto}
.bcm-lbgrid .grid img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:10px;cursor:zoom-in}
.bcm-pop{position:fixed;inset:0;z-index:99990;background:rgba(0,0,0,.55);overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:28px 16px}
.bcm.tpwrap{max-width:920px;width:100%;margin:0 auto;background:var(--lumiverse-bg,#12151c);border:1px solid var(--tpb);border-radius:18px;padding:18px 28px 28px;box-shadow:0 30px 80px rgba(0,0,0,.45)}
.tp.wide{margin:0}
.tp-topbar{display:flex;align-items:center;gap:6px;margin-bottom:14px}
.tp-plain{border:0;background:transparent;color:var(--lumiverse-text,#e7e9ee);width:38px;height:38px;border-radius:10px;display:flex;align-items:center;justify-content:center;cursor:pointer}
.tp-plain:hover{background:var(--tpf)}
.tp-topname{font-size:20px;font-weight:900}
.tp.wide .tp-main{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:26px;align-items:stretch}
.tp.wide .tp-hero{border-radius:14px}
.tp.wide .tp-gal{margin-top:12px;padding-top:10px;border-top:1px solid var(--tpb)}
.tp.wide .tp-info{padding:0}
.tp.wide .tp-name{font-size:22px}
.tp-menuwrap{position:relative}
.tp-acts{display:flex;gap:2px}
.tp-menuwrap .tp-menu{top:44px;right:0}
.tp-grow{flex:1;min-height:16px}
.tp.wide .tp-cta{flex:none;height:48px;font-size:15px}
.tp.wide .tp-dates,.tp.wide .tp-tabs{margin-left:0;margin-right:0}
.tp.wide .tp-panels{padding-left:0;padding-right:0}
.bcm-cfrow{display:flex;gap:10px;align-items:flex-start;margin:22px 0 6px;padding:12px;border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;cursor:pointer;font-size:13.5px;line-height:1.45}
.bcm-cfrow input{width:18px;height:18px;margin-top:2px;accent-color:#1fb36b;flex:none}
.bcm-cfrow small{color:var(--lumiverse-text-muted,#9aa3ae);font-size:11.5px}
.bcm-btn2{display:flex;gap:8px}.bcm-btn2 .bcm-btn{flex:1;font-size:14px;width:auto}
.bcm input:focus,.bcm textarea:focus{outline:none;border-color:var(--lumiverse-primary,#7c6cf0)}
.bcm-field{margin-bottom:11px}
.bcm-ai{border:1px solid var(--lumiverse-border,#333a47);background:transparent;color:var(--lumiverse-primary,#9a8cff);font:inherit;font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 10px;cursor:pointer}
.bcm-ai:hover{background:var(--lumiverse-fill-hover,#ffffff14)}
.bcm-ai:disabled{opacity:.5;cursor:default}
.bcm-btn{border:0;border-radius:10px;font:inherit;font-weight:700;padding:11px 14px;cursor:pointer}
.bcm-btn.pri{background:var(--lumiverse-primary,#7c6cf0);color:#fff;width:100%;font-size:15px}
.bcm-btn.sec{background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47)}
.bcm-btn:disabled{opacity:.55;cursor:default}
.bcm-row{display:flex;gap:8px;align-items:center}
.bcm-imgrow{display:flex;gap:10px;align-items:center;margin-bottom:12px}
.bcm-thumb{width:52px;height:52px;border-radius:10px;object-fit:cover;border:1px solid var(--lumiverse-border,#333a47);flex:none;background:var(--lumiverse-bg,#12151c)}
.bcm-savebar{position:sticky;bottom:0;background:linear-gradient(to top,var(--lumiverse-bg,#12151c) 70%,transparent);padding:12px 0 4px;margin-top:6px}
.bcm-copy{border:1px solid var(--lumiverse-border,#333a47);background:transparent;color:var(--lumiverse-text-muted,#9aa3ae);font:inherit;font-size:11px;font-weight:700;border-radius:7px;padding:2px 8px;cursor:pointer}
.bcm-copy:hover{background:var(--lumiverse-fill-hover,#ffffff14)}
.bcm-status{font-size:12.5px;text-align:center;min-height:18px;margin-top:8px;color:var(--lumiverse-text-muted,#9aa3ae)}
.bcm-status.err{color:#ef6b7d}.bcm-status.ok{color:#4fd09a}
.bcm-hint{font-size:11.5px;color:var(--lumiverse-text-muted,#9aa3ae);margin:0 2px 8px;line-height:1.5}
.bcm-sp{display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:bcmspin .7s linear infinite;vertical-align:-1px;margin-right:5px}
@keyframes bcmspin{to{transform:rotate(360deg)}}
`;
var FIELDS = [
  { k: "name", label: "이름", ta: false, ai: false, ph: "캐릭터 이름" },
  { k: "tags", label: "태그", ta: false, ai: false, ph: "태그 입력 후 Enter" },
  { k: "description", label: "캐릭터 설명", icon: "\uD83D\uDCDD", hint: "외형 · 배경 · 프로필 등 캐릭터의 기본 정보", ta: true, ai: true, ph: "나이, 외모, 직업, 과거사…" },
  { k: "personality", label: "성격 · 말투", icon: "\uD83D\uDCAD", hint: "성격, 말버릇, 행동 습관", ta: true, ai: true, ph: "츤데레, 반말, 욕을 자주 함…" },
  { k: "scenario", label: "세계관 · 상황", icon: "\uD83C\uDF0D", hint: "배경 세계와 {{user}}와의 관계, 시작 상황", ta: true, ai: true, ph: "현대 서울, 수인 보호 관리소…" },
  { k: "first_mes", label: "첫 메시지", icon: "\uD83D\uDCAC", hint: "대화가 시작될 때 캐릭터가 보내는 첫 메시지", ta: true, ai: true, ph: '*서술* "대사" 형식으로 적어도 돼요' },
  { k: "mes_example", label: "예시 대화", icon: "\uD83D\uDDE8️", hint: "말투를 보여주는 예시 ({{user}}: / {{char}}:)", ta: true, ai: true, ph: `{{user}}: 안녕
{{char}}: "꺼져."` },
  { k: "alternate_greetings", label: "대체 첫 메시지", icon: "\uD83D\uDD01", hint: "인사말 사이를 --- 한 줄로 구분 (여러 줄 인사말 OK)", ta: true, ai: false, adv: true },
  { k: "creator_notes", label: "제작자 노트", icon: "\uD83D\uDCCC", hint: "이용자에게 보여줄 안내 · 주의사항", ta: true, ai: false, adv: true }
];
function setup(ctx) {
  const doc = document;
  const style = doc.createElement("style");
  style.textContent = CSS2;
  doc.head.appendChild(style);
  const card = {};
  let image = null;
  let mode = "studio";
  let editingId = null;
  let avatarUrl = null;
  let reqSeq = 0;
  const pending = {};
  const inputs = {};
  const counters = {};
  const userEdited = new Set;
  const el = (t, cls, txt) => {
    const e = doc.createElement(t);
    if (cls)
      e.className = cls;
    if (txt != null)
      e.textContent = txt;
    return e;
  };
  function bytesToB64(bytes) {
    let bin = "";
    const ch = 32768;
    for (let i = 0;i < bytes.length; i += ch)
      bin += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes.subarray(i, i + ch)));
    return btoa(bin);
  }
  const root = el("div", "bcm");
  const seg = el("div", "bcm-seg");
  const segStudio = el("button", "on", "\uD83D\uDDC2️ 내 캐릭터");
  const segImport = el("button", "", "이식");
  const segCreate = el("button", "", "제작");
  seg.append(segStudio, segImport, segCreate);
  const top = el("div", "bcm-top");
  const impWrap = el("div", "bcm-card");
  impWrap.append(elLabel("캐릭터 프롬프트 붙여넣기"));
  const impHint = el("div", "bcm-hint", '붙여넣는 즉시 "이름:", "## 성격", "[외형]", "**첫 메시지**" 같은 머리말을 읽어서 아래 칸에 자동으로 나눠 담아요 (봇카드 JSON도 인식). 머리말 없는 줄글이면 \uD83E\uDD16 AI 정리를 눌러 주세요.');
  const impTa = el("textarea", "bcm-big");
  impTa.placeholder = `예)
이름: 제르델
## 외형
…
## 성격
…
## 첫 메시지
…`;
  const impBtns = el("div", "bcm-btn2");
  const quickBtn = el("button", "bcm-btn pri", "⚡ 바로 채우기");
  const impBtn = el("button", "bcm-btn sec", "\uD83E\uDD16 AI 정리");
  impBtns.append(quickBtn, impBtn);
  const impChip = el("div", "bcm-chip");
  const gap = el("div");
  gap.style.height = "8px";
  impWrap.append(impHint, impTa, gap, impBtns, impChip);
  const crWrap = el("div", "bcm-card");
  crWrap.append(elLabel("컨셉 한 줄"));
  const crHint = el("div", "bcm-hint", '컨셉을 적고 "전체 초안 생성"을 누르면 연결된 AI가 카드 전체를 만들어요. 각 칸의 ✨ 버튼으로 항목별 재생성도 됩니다.');
  const crIn = el("input");
  crIn.type = "text";
  crIn.placeholder = "예) 비 오는 날 헌책방을 지키는 다정한 유령 사서";
  const crBtn = el("button", "bcm-btn pri", "✨ 전체 초안 AI 생성");
  crWrap.append(crHint, crIn, el("div"), crBtn);
  crWrap.lastChild.previousSibling.style.height = "8px";
  crWrap.style.display = "none";
  top.append(impWrap, crWrap);
  const fieldsCard = el("div");
  const prof = el("div", "bcm-card bcm-prof");
  const av = el("div", "bcm-av");
  av.setAttribute("role", "button");
  const avPh = el("div", "bcm-avph");
  avPh.innerHTML = '<div style="font-size:24px;line-height:1">＋</div><div>프로필<br>이미지</div>';
  const thumb = el("img");
  thumb.alt = "";
  thumb.style.display = "none";
  const imgClear = el("button", "bcm-avx", "×");
  imgClear.title = "이미지 제거";
  av.append(avPh, thumb, imgClear);
  const pmain = el("div", "bcm-pmain");
  const chipBox = el("div", "bcm-chips");
  const chipIn = el("input");
  chipIn.type = "text";
  chipIn.placeholder = "태그 입력 후 Enter";
  const flashTarget = { tags: chipBox };
  const preview = el("div", "bcm-prev");
  const pvAv = el("div", "pa");
  const pvBody = el("div", "pb");
  const pvName = el("div", "pn");
  const pvText = el("div", "pt");
  pvBody.append(pvName, pvText);
  preview.append(pvAv, pvBody);
  const adv = el("details", "bcm-adv");
  const advSum = el("summary", "", "고급 — 대체 첫 메시지 · 제작자 노트");
  const advBody = el("div");
  advBody.style.marginTop = "10px";
  adv.append(advSum, advBody);
  adv.addEventListener("toggle", () => requestAnimationFrame(refreshAll));
  for (const f of FIELDS) {
    const inp = f.ta ? el("textarea") : el("input");
    if (!f.ta)
      inp.type = "text";
    if (f.ph)
      inp.placeholder = f.ph.replace(/\\n/g, `
`);
    inp.addEventListener("input", () => {
      card[f.k] = inp.value;
      userEdited.add(f.k);
      refresh(f.k);
    });
    inputs[f.k] = inp;
    const cnt = el("span", "bcm-cnt", "");
    counters[f.k] = cnt;
    if (f.k === "name") {
      inp.classList.add("bcm-name");
      const l = el("div", "bcm-lbl");
      const t = el("span", "", "이름 *");
      t.append(cnt);
      l.append(t);
      pmain.append(l, inp);
      continue;
    }
    if (f.k === "tags") {
      inp.type = "hidden";
      const l = el("div", "bcm-lbl");
      l.style.marginTop = "10px";
      l.append(el("span", "", "태그"));
      chipBox.append(chipIn);
      pmain.append(l, chipBox, inp);
      continue;
    }
    const sec = el("div", "bcm-card bcm-sec");
    const head = el("div", "bcm-sech");
    const title = el("span", "bcm-sect", (f.icon ? f.icon + " " : "") + f.label);
    title.append(cnt);
    const right = el("span", "bcm-row");
    const copy = el("button", "bcm-copy", "복사");
    copy.addEventListener("click", () => copyText(String(inputs[f.k].value || ""), copy));
    if (f.ai) {
      const ai = el("button", "bcm-ai", "✨ AI");
      ai.addEventListener("click", () => genField(f.k, ai));
      right.append(ai);
    }
    right.append(copy);
    head.append(title, right);
    sec.append(head);
    if (f.hint)
      sec.append(el("div", "bcm-secs", f.hint));
    if (f.k === "first_mes" || f.k === "description")
      inp.classList.add("bcm-big");
    sec.append(inp);
    if (f.k === "first_mes")
      sec.append(preview);
    (f.adv ? advBody : fieldsCard).append(sec);
  }
  prof.append(av, pmain);
  fieldsCard.prepend(prof);
  fieldsCard.append(adv);
  const saveBar = el("div", "bcm-savebar");
  const saveBtn = el("button", "bcm-btn pri", "루미버스 캐릭터로 저장");
  const jsonBtn = el("button", "bcm-btn sec", "JSON 복사");
  jsonBtn.style.marginTop = "8px";
  jsonBtn.style.width = "100%";
  const status = el("div", "bcm-status");
  saveBar.append(saveBtn, jsonBtn, status);
  const API = "/api/v1";
  let listItems = [];
  let listLoaded = false;
  let listStale = false;
  let profId = null;
  let profData = null;
  const studioWrap = el("div");
  const listView = el("div");
  const lhead = el("div", "bcm-lhead");
  const search = el("input");
  search.type = "search";
  search.placeholder = "\uD83D\uDD0D 이름·태그 검색";
  const sortSel = el("select", "bcm-sel");
  sortSel.innerHTML = '<option value="upd">최근 수정</option><option value="new">최근 생성</option><option value="name">이름순</option>';
  const reloadBtn = el("button", "bcm-copy bcm-reload", "↻");
  reloadBtn.title = "새로고침";
  lhead.append(search, sortSel, reloadBtn);
  const lcount = el("div", "bcm-hint", "");
  const lchips = el("div", "tp-chips");
  const grid = el("div", "bcm-grid");
  const cfRow = el("label", "bcm-cfrow");
  const cfBox = el("input");
  cfBox.type = "checkbox";
  cfBox.checked = isChatFixOn();
  const cfText = el("span", "");
  cfText.innerHTML = "<b>\uD83D\uDCAC 채팅 보정</b><br><small>대사 색이 들어간 답변도 문단 간격을 넓히고 대사를 제 줄로 떼어 줘요 (티팟풍)</small>";
  cfRow.append(cfBox, cfText);
  listView.append(lhead, lchips, lcount, grid, cfRow);
  const profView = el("div");
  profView.style.display = "none";
  studioWrap.append(listView, profView);
  const editBar = el("div", "bcm-editbar");
  editBar.style.display = "none";
  const editBack = el("button", "bcm-copy", "← 프로필로");
  const editTitle = el("span", "bcm-edittitle", "");
  editBar.append(editBack, editTitle);
  const toast = el("div", "bcm-toast");
  let lightboxEl = null;
  root.append(seg, studioWrap, top, editBar, fieldsCard, saveBar, toast);
  function elLabel(t) {
    const d = el("div", "bcm-lbl");
    d.append(el("span", "", t));
    return d;
  }
  function scrollParent(n) {
    for (let p = n && n.parentElement;p; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight)
        return p;
    }
    return null;
  }
  function autosize(ta) {
    if (!ta || ta.tagName !== "TEXTAREA")
      return;
    if (!ta.offsetParent)
      return;
    const sp = scrollParent(ta);
    const keep = sp ? sp.scrollTop : 0;
    ta.style.height = "auto";
    ta.style.height = ta.scrollHeight + 2 + "px";
    if (sp)
      sp.scrollTop = keep;
  }
  function refresh(k) {
    const inp = inputs[k];
    if (!inp)
      return;
    autosize(inp);
    const n = [...String(inp.value || "")].length;
    if (counters[k])
      counters[k].textContent = n ? n.toLocaleString() + "자" : "";
    if (k === "tags")
      renderChips();
    if (k === "first_mes" || k === "name")
      renderPreview();
  }
  function tagList() {
    return String(inputs.tags.value || "").split(/[,，、]+/).map((x) => x.trim()).filter(Boolean);
  }
  function setTags(list) {
    inputs.tags.value = list.join(", ");
    card.tags = inputs.tags.value;
    userEdited.add("tags");
    renderChips();
  }
  function renderChips() {
    chipBox.querySelectorAll(".bcm-chiptag").forEach((n) => n.remove());
    for (const t of tagList()) {
      const c = el("span", "bcm-chiptag", "#" + t);
      const x = el("button", "", "×");
      x.title = "삭제";
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        setTags(tagList().filter((y) => y !== t));
      });
      c.append(x);
      chipBox.insertBefore(c, chipIn);
    }
  }
  function fmtMsg(raw, name) {
    const t = esc(String(raw || "").replace(/\{\{char\}\}/gi, name).replace(/\{\{user\}\}/gi, "나"));
    return t.replace(/\*([^*\n]+)\*/g, "<em>$1</em>").replace(/(["“][^"”\n]*["”])/g, '<span class="dq">$1</span>').replace(/\n/g, "<br>");
  }
  function splitGreetings(v) {
    return v.split(/\n\s*-{3,}\s*\n/).map((x) => x.trim()).filter(Boolean);
  }
  function esc(t) {
    return t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  }
  function renderPreview() {
    const name = String(inputs.name.value || "").trim() || "캐릭터";
    pvName.textContent = name;
    pvAv.innerHTML = image ? '<img src="data:' + image.mime + ";base64," + image.b64 + '" alt="">' : avatarUrl ? '<img src="' + avatarUrl + '" alt="">' : esc(name.slice(0, 1));
    let t = String(inputs.first_mes.value || "");
    if (!t.trim()) {
      preview.style.display = "none";
      return;
    }
    preview.style.display = "";
    pvText.innerHTML = fmtMsg(t, name);
  }
  function refreshAll() {
    for (const f of FIELDS)
      refresh(f.k);
    autosize(impTa);
  }
  function valueOf(k, v) {
    return Array.isArray(v) ? v.join(k === "alternate_greetings" ? `

---

` : ", ") : v || "";
  }
  function syncInputs() {
    for (const f of FIELDS)
      inputs[f.k].value = valueOf(f.k, card[f.k]);
    refreshAll();
  }
  const LABEL = { name: "이름", description: "설명", personality: "성격", scenario: "시나리오", first_mes: "첫 메시지", mes_example: "예시 대화", tags: "태그", alternate_greetings: "대체 첫 메시지", creator_notes: "제작자 노트" };
  let fillTimers = [];
  function fillCard(src, opts) {
    fillTimers.forEach(clearTimeout);
    fillTimers = [];
    const keys = FIELDS.map((f) => f.k).filter((k) => src[k] != null && String(valueOf(k, src[k])).trim() && !(opts.skipEdited && userEdited.has(k)));
    keys.forEach((k, i) => {
      card[k] = src[k];
      fillTimers.push(setTimeout(() => {
        const inp = inputs[k];
        inp.value = valueOf(k, src[k]);
        refresh(k);
        const ft = flashTarget[k] || inp;
        ft.classList.remove("bcm-flash");
        ft.offsetWidth;
        ft.classList.add("bcm-flash");
        userEdited.delete(k);
      }, i * 110));
    });
    return keys;
  }
  function showChip(msg, warn = false) {
    impChip.className = "bcm-chip" + (warn ? " warn" : "");
    impChip.textContent = msg;
    impChip.style.display = msg ? "block" : "none";
  }
  function runQuick(manual) {
    const text = impTa.value;
    if (!text.trim()) {
      showChip("");
      if (manual)
        setStatus("붙여넣을 프롬프트를 먼저 넣어 주세요.", "err");
      return;
    }
    const r = quickParse(text);
    if (!Object.keys(r.card).length) {
      showChip("\uD83E\uDD14 머리말(이름:, ## 성격 등)을 못 찾았어요. 줄글이면 \uD83E\uDD16 AI 정리를 눌러 주세요.", true);
      return;
    }
    const filled = fillCard(r.card, { skipEdited: !manual });
    const kind = r.source === "json" ? "봇카드 JSON을" : r.source === "xml" ? "XML 태그를" : "머리말을";
    if (filled.length) {
      showChip("✨ " + kind + " 읽어서 " + filled.length + "칸 채웠어요: " + filled.map((k) => LABEL[k] || k).join(" · ") + (r.card.name ? "" : `
(이름은 직접 적어 주세요)`));
      setStatus("");
      if (manual)
        setTimeout(() => {
          try {
            fieldsCard.scrollIntoView({ behavior: "smooth", block: "start" });
          } catch {}
        }, 150);
    } else {
      showChip("직접 고친 칸은 그대로 뒀어요. 덮어쓰려면 ⚡ 바로 채우기를 누르세요.", true);
    }
  }
  function setStatus(msg, kind) {
    status.className = "bcm-status" + (kind ? " " + kind : "");
    status.textContent = msg;
  }
  function busy(b, who, label) {
    if (who) {
      who.disabled = b;
      if (b && label)
        who.innerHTML = '<span class="bcm-sp"></span>' + label;
      else if (!b && label)
        who.textContent = label;
    }
  }
  function copyText(t, btn) {
    if (!t) {
      setStatus("복사할 내용이 없어요.", "err");
      return;
    }
    try {
      navigator.clipboard.writeText(t);
      if (btn) {
        const o = btn.textContent;
        btn.textContent = "복사됨";
        setTimeout(() => {
          btn.textContent = o;
        }, 1200);
      }
    } catch {
      setStatus("클립보드 사용 불가 — 길게 눌러 복사하세요.", "err");
    }
  }
  function send(type, extra) {
    const reqId = type + "_" + ++reqSeq;
    return new Promise((resolve) => {
      pending[reqId] = resolve;
      try {
        ctx.sendToBackend({ type, reqId, ...extra });
      } catch (e) {
        delete pending[reqId];
        resolve({ type: "error", message: "백엔드 전송 실패" });
      }
      setTimeout(() => {
        if (pending[reqId]) {
          delete pending[reqId];
          resolve({ type: "error", message: "시간 초과예요. 다시 시도해 주세요." });
        }
      }, 120000);
    });
  }
  const offMsg = ctx.onBackendMessage((p) => {
    if (!p || !p.reqId)
      return;
    const r = pending[p.reqId];
    if (!r)
      return;
    delete pending[p.reqId];
    r(p);
  });
  function cardForSend() {
    const c = {};
    for (const f of FIELDS) {
      const v = inputs[f.k].value;
      if (v && v.trim())
        c[f.k] = v;
    }
    if (c.alternate_greetings)
      c.alternate_greetings = splitGreetings(String(c.alternate_greetings));
    return c;
  }
  async function doImport() {
    const text = impTa.value.trim();
    if (!text && !image) {
      setStatus("붙여넣을 설정 텍스트나 이미지를 먼저 넣어 주세요.", "err");
      return;
    }
    busy(true, impBtn, "정리 중…");
    setStatus("AI가 설정을 분류하고 있어요…");
    const r = await send("parse", { text, image });
    busy(false, impBtn, "\uD83E\uDD16 AI 정리");
    if (r.type === "parsed") {
      const ks = fillCard(r.card, { skipEdited: false });
      showChip("\uD83E\uDD16 AI가 " + ks.length + "칸 정리했어요: " + ks.map((k) => LABEL[k] || k).join(" · "));
      setStatus("칸을 채웠어요. 검토 후 저장하세요.", "ok");
    } else
      setStatus(r.message || "분석 실패", "err");
  }
  async function doDraft() {
    const concept = crIn.value.trim();
    if (!concept && !image) {
      setStatus("컨셉을 적거나 이미지를 넣어 주세요.", "err");
      return;
    }
    busy(true, crBtn, "생성 중…");
    setStatus("AI가 카드 초안을 만들고 있어요…");
    const r = await send("draft", { concept, image });
    busy(false, crBtn, "✨ 전체 초안 AI 생성");
    if (r.type === "parsed") {
      fillCard(r.card, { skipEdited: false });
      setStatus("초안을 만들었어요. 다듬어 보세요.", "ok");
    } else
      setStatus(r.message || "생성 실패", "err");
  }
  async function genField(field, btn) {
    busy(true, btn, "");
    btn.innerHTML = '<span class="bcm-sp"></span>';
    setStatus("「" + field + "」 생성 중…");
    const r = await send("field", { field, card: cardForSend(), image });
    busy(false, btn);
    btn.textContent = "✨ AI";
    if (r.type === "field") {
      fillCard({ [r.field]: r.value }, { skipEdited: false });
      setStatus("항목을 생성했어요.", "ok");
    } else
      setStatus(r.message || "생성 실패", "err");
  }
  function saveLabel() {
    return editingId ? "변경사항 저장" : "루미버스 캐릭터로 저장";
  }
  async function doCreate() {
    const c = cardForSend();
    if (!c.name || !c.name.trim()) {
      setStatus("이름은 필수예요.", "err");
      return;
    }
    if (editingId) {
      busy(true, saveBtn, "저장 중…");
      setStatus("변경사항을 저장하는 중…");
      const r = await send("update", { id: editingId, card: c, image });
      busy(false, saveBtn, saveLabel());
      if (r.type === "updated") {
        const id = editingId;
        leaveEdit();
        resetForm();
        listStale = true;
        await openProfile(id);
        showToast('✅ "' + r.name + '" 저장했어요!');
      } else
        setStatus(r.message || "저장 실패", "err");
      return;
    }
    busy(true, saveBtn, "저장 중…");
    setStatus("루미버스에 캐릭터를 만드는 중…");
    const r = await send("create", { card: c, image });
    busy(false, saveBtn, saveLabel());
    if (r.type === "created") {
      listStale = true;
      resetForm();
      await openProfile(r.id);
      showToast('✅ "' + r.name + '" 만들었어요!');
    } else
      setStatus(r.message || "저장 실패", "err");
  }
  async function pickImage() {
    try {
      const files = await ctx.uploads.pickFile({ accept: ["image/*", ".png", ".jpg", ".jpeg", ".webp"], multiple: false, maxSizeBytes: 8 * 1024 * 1024 });
      if (!files || !files.length)
        return;
      const f = files[0];
      const b64 = bytesToB64(f.bytes);
      image = { b64, mime: f.mimeType || "image/png", filename: f.name || "avatar.png" };
      thumb.src = "data:" + image.mime + ";base64," + b64;
      thumb.style.display = "block";
      av.classList.add("has", "new");
      renderPreview();
      setStatus("프로필 이미지를 넣었어요 (아바타 + AI 외형 참고).", "ok");
    } catch (e) {
      setStatus("이미지 첨부 실패: " + (e && e.message ? e.message : e), "err");
    }
  }
  function clearImage() {
    image = null;
    av.classList.remove("new");
    if (avatarUrl) {
      thumb.src = avatarUrl;
      thumb.style.display = "block";
      av.classList.add("has");
    } else {
      thumb.removeAttribute("src");
      thumb.style.display = "none";
      av.classList.remove("has");
    }
    renderPreview();
  }
  function setMode(m) {
    if (editingId && m !== "edit") {
      leaveEdit();
      resetForm();
    }
    mode = m;
    segStudio.className = m === "studio" || m === "edit" ? "on" : "";
    segImport.className = m === "import" ? "on" : "";
    segCreate.className = m === "create" ? "on" : "";
    const editor = m !== "studio";
    studioWrap.style.display = editor ? "none" : "";
    top.style.display = m === "import" || m === "create" ? "" : "none";
    impWrap.style.display = m === "import" ? "" : "none";
    crWrap.style.display = m === "create" ? "" : "none";
    editBar.style.display = m === "edit" ? "" : "none";
    fieldsCard.style.display = editor ? "" : "none";
    saveBar.style.display = editor ? "" : "none";
    saveBtn.textContent = saveLabel();
    if (m === "studio" && profId === null && (listStale || !listLoaded))
      loadList();
    requestAnimationFrame(refreshAll);
  }
  function imgUrl(c, size) {
    const q = [];
    if (size)
      q.push("size=" + size);
    if (c.updated_at)
      q.push("v=" + c.updated_at);
    const qs = q.length ? "?" + q.join("&") : "";
    return c.image_id ? API + "/images/" + c.image_id + qs : API + "/characters/" + c.id + "/avatar" + qs;
  }
  function ago(sec) {
    if (!sec)
      return "";
    const d = Date.now() / 1000 - sec;
    if (d < 60)
      return "방금";
    if (d < 3600)
      return Math.floor(d / 60) + "분 전";
    if (d < 86400)
      return Math.floor(d / 3600) + "시간 전";
    if (d < 86400 * 30)
      return Math.floor(d / 86400) + "일 전";
    const t = new Date(sec * 1000);
    return t.getFullYear() + "." + (t.getMonth() + 1) + "." + t.getDate();
  }
  function picture(src, name, cls) {
    const w = el("div", cls);
    w.append(el("div", "bcm-ph", (name || "?").slice(0, 1)));
    const im = el("img");
    im.loading = "lazy";
    im.alt = "";
    im.src = src;
    im.addEventListener("error", () => im.remove());
    w.append(im);
    return w;
  }
  let toastT = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove("on"), 2600);
  }
  function go(path) {
    try {
      history.pushState({}, "", path);
      window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
    } catch {
      location.href = path;
    }
  }
  function lightbox(src) {
    closeLightbox();
    const lb = el("div", "bcm-lb");
    const im = el("img");
    im.src = src;
    im.alt = "";
    lb.append(im);
    lb.addEventListener("click", closeLightbox);
    doc.body.appendChild(lb);
    lightboxEl = lb;
  }
  function closeLightbox() {
    try {
      lightboxEl && lightboxEl.remove();
    } catch {}
    lightboxEl = null;
  }
  async function loadList() {
    grid.innerHTML = "";
    lcount.className = "bcm-hint";
    lcount.innerHTML = '<span class="bcm-sp"></span>캐릭터를 불러오는 중…';
    const r = await send("list", {});
    if (r.type !== "list") {
      lcount.className = "bcm-hint err";
      lcount.textContent = (r.message || "불러오기 실패") + " (↻ 로 다시 시도)";
      return;
    }
    listItems = r.items || [];
    listLoaded = true;
    listStale = false;
    renderGrid();
  }
  let filt = "all";
  function renderChipsRow() {
    lchips.innerHTML = "";
    const counts = new Map;
    for (const c of listItems)
      for (const t of c.tags || [])
        counts.set(t, (counts.get(t) || 0) + 1);
    const top = [...counts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 10).map((e) => e[0]);
    const favN = listItems.filter((c) => c.fav).length;
    const defs = [["all", "전체"]];
    if (favN)
      defs.push(["fav", "♥ 찜 " + favN]);
    for (const t of top)
      defs.push(["t:" + t, t]);
    if (!defs.some((d) => d[0] === filt))
      filt = "all";
    for (const [k, lab] of defs) {
      const b = el("button", "tp-chip" + (k === filt ? " on" : ""), lab);
      b.addEventListener("click", () => {
        filt = k;
        renderGrid();
      });
      lchips.append(b);
    }
  }
  function renderGrid() {
    renderChipsRow();
    const q = search.value.trim().toLowerCase();
    const items = listItems.filter((c) => {
      if (filt === "fav" && !c.fav)
        return false;
      if (filt.startsWith("t:") && !(c.tags || []).includes(filt.slice(2)))
        return false;
      return !q || String(c.name).toLowerCase().includes(q) || (c.tags || []).some((t) => String(t).toLowerCase().includes(q));
    });
    const so = sortSel.value;
    items.sort((a, b) => so === "name" ? String(a.name).localeCompare(String(b.name), "ko") : so === "new" ? b.created_at - a.created_at : b.updated_at - a.updated_at);
    lcount.className = "bcm-hint";
    lcount.textContent = q || filt !== "all" ? items.length + "명 / 전체 " + listItems.length + "명" : "캐릭터 " + listItems.length + "명";
    grid.innerHTML = "";
    if (!q && filt === "all") {
      const nc = el("button", "tc tc-new");
      nc.innerHTML = '<div class="tc-img tc-newimg"><div style="font-size:30px;line-height:1">＋</div><div>새 캐릭터</div></div>';
      nc.addEventListener("click", () => {
        resetForm();
        setMode("create");
      });
      grid.append(nc);
    }
    for (const c of items) {
      const cc = el("button", "tc");
      const pic = picture(imgUrl(c, "sm"), c.name, "tc-img");
      if (c.fav)
        pic.append(el("span", "tc-fav", "♥"));
      cc.append(pic, el("div", "tc-name", c.name));
      if (c.blurb)
        cc.append(el("div", "tc-blurb", c.blurb));
      if (c.creator)
        cc.append(el("span", "tp-handle sm", "@" + c.creator));
      cc.addEventListener("click", () => openProfile(c.id));
      grid.append(cc);
    }
    if (!items.length)
      grid.append(el("div", "bcm-hint", q ? "검색 결과가 없어요." : "해당하는 캐릭터가 없어요."));
  }
  function showList() {
    profId = null;
    profData = null;
    closeLightbox();
    closePop();
    profView.style.display = "none";
    listView.style.display = "";
    if (listStale || !listLoaded)
      loadList();
  }
  let gIdx = 0;
  const SVG = {
    share: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v13M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-9.2-9A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z"/></svg>',
    heartOn: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-9.2-9A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.5-5.2A8.5 8.5 0 1 1 21 12z"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    image: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/></svg>',
    greet: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M15 2v3"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>'
  };
  const isWide = () => (window.innerWidth || 0) >= 900;
  let popEl = null;
  let sheetEl = null;
  function closePop() {
    try {
      popEl && popEl.remove();
    } catch {}
    popEl = null;
    closeSheet();
  }
  function closeSheet() {
    try {
      sheetEl && sheetEl.remove();
    } catch {}
    sheetEl = null;
  }
  function profHost() {
    if (isWide()) {
      if (!popEl) {
        popEl = el("div", "bcm-pop");
        const inner = el("div", "bcm tpwrap");
        popEl.append(inner);
        popEl.addEventListener("click", (e) => {
          if (e.target === popEl)
            showList();
        });
        doc.body.appendChild(popEl);
      }
      listView.style.display = "";
      profView.style.display = "none";
      return popEl.firstChild;
    }
    if (popEl)
      closePop();
    listView.style.display = "none";
    profView.style.display = "";
    return profView;
  }
  const onKey = (e) => {
    if (e.key === "Escape") {
      if (sheetEl)
        closeSheet();
      else if (lightboxEl)
        closeLightbox();
      else if (popEl)
        showList();
    }
  };
  doc.addEventListener("keydown", onKey);
  function iconBtn(svg, title, cls = "tp-ic") {
    const b = el("button", cls);
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = svg;
    return b;
  }
  function fmtDate(sec) {
    if (!sec)
      return "-";
    const t = new Date(sec * 1000);
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  }
  function short(n) {
    return n >= 1000 ? (n / 1000).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "k" : String(n);
  }
  async function openProfile(id) {
    profId = id;
    gIdx = 0;
    setMode("studio");
    const host = profHost();
    host.innerHTML = '<div class="bcm-hint" style="padding:48px 0;text-align:center"><span class="bcm-sp"></span>불러오는 중…</div>';
    if (!popEl) {
      try {
        root.scrollIntoView({ block: "start" });
      } catch {}
    }
    const r = await send("get", { id });
    if (profId !== id)
      return;
    if (r.type !== "character") {
      const h = profHost();
      h.innerHTML = "";
      const back = el("button", "bcm-copy", "← 목록");
      back.addEventListener("click", showList);
      h.append(back, el("div", "bcm-status err", r.message || "불러오기 실패"));
      return;
    }
    profData = r;
    renderProfile();
  }
  async function toggleFav(btns) {
    const c = profData && profData.character;
    if (!c)
      return;
    const now = !(c.extensions && c.extensions.lv_botcard_maker && c.extensions.lv_botcard_maker.fav);
    c.extensions = { ...c.extensions || {}, lv_botcard_maker: { ...(c.extensions || {}).lv_botcard_maker || {}, fav: now } };
    paintFav(btns, now);
    const r = await send("fav", { id: c.id, fav: now });
    if (r.type !== "fav") {
      c.extensions.lv_botcard_maker.fav = !now;
      paintFav(btns, !now);
      showToast(r.message || "찜하지 못했어요");
      return;
    }
    const it = listItems.find((x) => x.id === c.id);
    if (it) {
      it.fav = now;
      renderGrid();
    }
    showToast(now ? "♥ 찜했어요" : "찜을 해제했어요");
  }
  function paintFav(btns, on) {
    for (const b of btns) {
      b.classList.toggle("on", on);
      const ic = b.querySelector(".ic");
      if (ic)
        ic.innerHTML = on ? SVG.heartOn : SVG.heart;
      else
        b.innerHTML = on ? SVG.heartOn : SVG.heart;
    }
  }
  function renderProfile() {
    const host = profHost();
    const c = profData.character;
    const chats = profData.chats || [];
    const gal = profData.gallery || [];
    const greets = [String(c.first_mes || ""), ...(c.alternate_greetings || []).map(String)];
    if (gIdx >= greets.length)
      gIdx = 0;
    const wide = !!popEl;
    const fav = !!(c.extensions && c.extensions.lv_botcard_maker && c.extensions.lv_botcard_maker.fav);
    const favBtns = [];
    const intro = String(c.creator_notes || "").trim() || String(c.description || "").trim().split(`
`).slice(0, 2).join(`
`);
    host.innerHTML = "";
    const tp = el("div", "tp" + (wide ? " wide" : ""));
    host.append(tp);
    if (wide) {
      const tb = el("div", "tp-topbar");
      const bk = iconBtn(SVG.back, "목록으로", "tp-plain");
      bk.addEventListener("click", showList);
      tb.append(bk, el("span", "tp-topname", c.name));
      tp.append(tb);
    }
    const main = el("div", "tp-main");
    const media = el("div", "tp-media");
    const info = el("div", "tp-info");
    main.append(media, info);
    tp.append(main);
    const hero = picture(imgUrl(c, "lg"), c.name, "tp-hero");
    hero.addEventListener("click", (e) => {
      if (e.target.closest("button,.tp-menu"))
        return;
      lightbox(imgUrl(c));
    });
    const stats = el("div", "tp-stats");
    const stat = (svg, n, t) => {
      const s = el("span", "tp-stat");
      s.title = t;
      s.innerHTML = svg + "<b>" + short(n) + "</b>";
      stats.append(s);
    };
    stat(SVG.chat, profData.chatTotal || 0, "대화");
    stat(SVG.greet, greets.filter((g) => g.trim()).length, "인사말");
    stat(SVG.image, gal.length, "갤러리");
    hero.append(stats);
    const menu = el("div", "tp-menu");
    menu.style.display = "none";
    const mEdit = el("button", "", "✏️ 캐릭터 수정");
    mEdit.addEventListener("click", () => {
      closePop();
      startEdit();
    });
    const mJson = el("button", "", "\uD83D\uDCCB 봇카드 JSON 복사");
    mJson.addEventListener("click", () => {
      menu.style.display = "none";
      copyCharJson(c);
    });
    const mDel = el("button", "danger", "\uD83D\uDDD1️ 캐릭터 삭제");
    let armT = null;
    mDel.addEventListener("click", async () => {
      if (!mDel.classList.contains("armed")) {
        mDel.classList.add("armed");
        mDel.textContent = "한 번 더 누르면 삭제돼요";
        armT = setTimeout(() => {
          mDel.classList.remove("armed");
          mDel.textContent = "\uD83D\uDDD1️ 캐릭터 삭제";
        }, 4000);
        return;
      }
      clearTimeout(armT);
      mDel.disabled = true;
      mDel.innerHTML = '<span class="bcm-sp"></span>삭제 중…';
      const r = await send("delete", { id: c.id });
      if (r.type === "deleted") {
        listStale = true;
        showList();
        showToast('"' + c.name + '" 삭제했어요.');
      } else {
        mDel.disabled = false;
        mDel.textContent = "\uD83D\uDDD1️ 캐릭터 삭제";
        showToast(r.message || "삭제 실패");
      }
    });
    menu.append(mEdit, mJson, mDel);
    const toggleMenu = (e) => {
      e.stopPropagation();
      menu.style.display = menu.style.display === "none" ? "" : "none";
    };
    tp.addEventListener("click", (e) => {
      if (!e.target.closest(".tp-menu,.tp-morebtn"))
        menu.style.display = "none";
    });
    if (!wide) {
      const ics = el("div", "tp-ics");
      const mb = iconBtn(SVG.more, "더보기", "tp-ic tp-morebtn");
      mb.addEventListener("click", toggleMenu);
      const sb = iconBtn(SVG.share, "봇카드 JSON 복사");
      sb.addEventListener("click", (e) => {
        e.stopPropagation();
        copyCharJson(c);
      });
      const xb = iconBtn(SVG.close, "닫기");
      xb.addEventListener("click", (e) => {
        e.stopPropagation();
        showList();
      });
      ics.append(mb, sb, xb);
      hero.append(ics, menu);
    }
    media.append(hero);
    const titleRow = el("div", "tp-titlerow");
    const nm = el("h2", "tp-name", c.name);
    titleRow.append(nm);
    if (wide) {
      const acts = el("div", "tp-acts");
      const sb = iconBtn(SVG.share, "봇카드 JSON 복사", "tp-plain");
      sb.addEventListener("click", () => copyCharJson(c));
      const mb = iconBtn(SVG.more, "더보기", "tp-plain tp-morebtn");
      mb.addEventListener("click", toggleMenu);
      const fb = iconBtn(fav ? SVG.heartOn : SVG.heart, "찜", "tp-plain tp-fav" + (fav ? " on" : ""));
      fb.addEventListener("click", () => toggleFav(favBtns));
      favBtns.push(fb);
      acts.append(sb, mb, fb);
      const mwrap = el("div", "tp-menuwrap");
      mwrap.append(acts, menu);
      titleRow.append(mwrap);
    } else if (c.creator) {
      const cr = el("div", "tp-creator");
      cr.append(el("div", "tp-cav", String(c.creator).slice(0, 1)));
      const ct = el("div", "tp-ctext");
      ct.append(el("div", "tp-cname", c.creator), el("span", "tp-handle", "@" + c.creator));
      cr.append(ct);
      titleRow.append(cr);
    }
    info.append(titleRow);
    if (wide && c.creator)
      info.append(el("span", "tp-handle", "@" + c.creator));
    if (intro) {
      if (!wide)
        info.append(el("h3", "tp-h", "소개"));
      info.append(el("div", "tp-intro", intro));
    }
    if (gal.length) {
      const g = el("div", "tp-gal");
      const head = el("div", "tp-galhead");
      head.append(el("span", "tp-galcnt", (wide ? "갤러리 " : "") + gal.length + "장"));
      const all = el("button", "tp-link", "");
      all.innerHTML = "전체보기 " + SVG.chev;
      all.addEventListener("click", () => galleryAll(gal));
      head.append(all);
      if (!wide)
        g.append(el("h3", "tp-h", "갤러리"));
      g.append(head);
      if (wide) {
        const strip = el("div", "tp-thumbs");
        for (const it of gal.slice(0, 8)) {
          const t = el("img");
          t.loading = "lazy";
          t.alt = "";
          t.src = API + "/images/" + it.image_id + "?size=sm";
          t.addEventListener("click", () => lightbox(API + "/images/" + it.image_id));
          t.addEventListener("error", () => t.remove());
          strip.append(t);
        }
        g.append(strip);
        media.append(g);
      } else {
        const big = el("img", "tp-galbig");
        big.loading = "lazy";
        big.alt = "";
        big.src = API + "/images/" + gal[0].image_id + "?size=lg";
        big.addEventListener("click", () => lightbox(API + "/images/" + gal[0].image_id));
        big.addEventListener("error", () => big.remove());
        g.append(big);
        info.append(g);
      }
    }
    if ((c.tags || []).length) {
      if (wide)
        info.append(el("div", "tp-label", "태그"));
      const pills = el("div", "tp-pills");
      for (const t of c.tags)
        pills.append(el("span", "tp-pill", t));
      info.append(pills);
    }
    if (wide) {
      const cta = el("button", "tp-cta", "");
      cta.innerHTML = SVG.chat + "<span>대화시작</span>";
      cta.addEventListener("click", () => startChat(cta));
      const sp = el("div", "tp-grow");
      info.append(sp, cta);
    }
    const dates = el("div", "tp-dates");
    dates.innerHTML = '<span class="k">최근 수정일</span> <b>' + fmtDate(c.updated_at) + '</b><span class="sep"></span><span class="k">만든 날</span> <b>' + fmtDate(c.created_at) + "</b>";
    tp.append(dates);
    const tabs = el("div", "tp-tabs");
    const panels = el("div", "tp-panels");
    const tabDefs = [
      ["정보", () => infoPanel(c)],
      ["첫 메시지", () => greetPanel(c, greets)],
      ["대화 " + (profData.chatTotal || 0), () => chatsPanel(c, chats)]
    ];
    let cur = 0;
    const drawTab = () => {
      tabs.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === cur));
      panels.innerHTML = "";
      panels.append(tabDefs[cur][1]());
    };
    tabDefs.forEach(([t], i) => {
      const b = el("button", "", t);
      b.addEventListener("click", () => {
        cur = i;
        drawTab();
      });
      tabs.append(b);
    });
    tp.append(tabs, panels);
    drawTab();
    if (!wide) {
      const bar = el("div", "tp-bar");
      const fb = el("button", "tp-favbox" + (fav ? " on" : ""));
      fb.innerHTML = '<span class="ic">' + (fav ? SVG.heartOn : SVG.heart) + '</span><span class="t">찜</span>';
      fb.addEventListener("click", () => toggleFav(favBtns));
      favBtns.push(fb);
      const cta = el("button", "tp-cta", "대화시작");
      cta.addEventListener("click", () => startChat(cta));
      bar.append(fb, cta);
      tp.append(bar);
    }
  }
  function infoPanel(c) {
    const wrap = el("div");
    const parts = [
      ["설명", c.description],
      ["성격 · 말투", c.personality],
      ["세계관", c.scenario],
      ["예시 대화", c.mes_example]
    ].filter(([, v]) => v && String(v).trim());
    if (!parts.length) {
      wrap.append(el("div", "tp-empty", "아직 적힌 설정이 없어요. ⋮ → 캐릭터 수정에서 채워 보세요."));
      return wrap;
    }
    wrap.append(el("h3", "tp-h", "캐릭터 가이드라인"));
    const box = el("div", "tp-guide");
    const sub = el("div", "tp-subtabs");
    const body = el("div", "tp-gbody");
    const text = el("div", "tp-gtext clamp");
    const more = el("button", "tp-expand", "");
    let cur = 0;
    const draw = () => {
      sub.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === cur));
      text.textContent = String(parts[cur][1]).trim();
      text.classList.add("clamp");
      more.innerHTML = "펼쳐보기 " + SVG.down;
      more.style.display = "";
      requestAnimationFrame(() => {
        if (text.scrollHeight <= text.clientHeight + 4)
          more.style.display = "none";
      });
    };
    parts.forEach(([t], i) => {
      const b = el("button", "", t);
      b.addEventListener("click", () => {
        cur = i;
        draw();
      });
      sub.append(b);
    });
    more.addEventListener("click", () => {
      const open = text.classList.toggle("clamp");
      more.innerHTML = open ? "펼쳐보기 " + SVG.down : "접기";
    });
    body.append(text, more);
    box.append(sub, body);
    wrap.append(box);
    draw();
    return wrap;
  }
  function greetPanel(c, greets) {
    const wrap = el("div");
    if (!greets.some((g) => g.trim())) {
      wrap.append(el("div", "tp-empty", "첫 메시지가 없어요."));
      return wrap;
    }
    const head = el("div", "tp-ghead");
    head.append(el("h3", "tp-h", "첫 메시지"));
    const bub = el("div", "bcm-prev bcm-prev0");
    const pa = el("div", "pa");
    const im = el("img");
    im.src = imgUrl(c, "sm");
    im.alt = "";
    im.addEventListener("error", () => {
      pa.textContent = String(c.name).slice(0, 1);
    });
    pa.append(im);
    const pb = el("div", "pb");
    const pn = el("div", "pn", c.name);
    const pt = el("div", "pt");
    pb.append(pn, pt);
    bub.append(pa, pb);
    const draw = () => {
      const g = greets[gIdx] || "";
      pt.innerHTML = g.trim() ? fmtMsg(g, c.name) : '<span style="opacity:.6">(이 인사말은 비어 있어요)</span>';
    };
    if (greets.length > 1) {
      const sw = el("span", "bcm-row bcm-gsw");
      const prev = el("button", "bcm-copy", "◀");
      const nxt = el("button", "bcm-copy", "▶");
      const lab = el("span", "bcm-cnt", "");
      const upd = () => {
        lab.textContent = "인사말 " + (gIdx + 1) + " / " + greets.length;
        draw();
      };
      prev.addEventListener("click", () => {
        gIdx = (gIdx - 1 + greets.length) % greets.length;
        upd();
      });
      nxt.addEventListener("click", () => {
        gIdx = (gIdx + 1) % greets.length;
        upd();
      });
      sw.append(prev, lab, nxt);
      head.append(sw);
      upd();
    } else
      draw();
    wrap.append(head, bub, el("div", "tp-note", "「대화시작」으로 새 대화를 열면 지금 보이는 인사말로 시작해요."));
    return wrap;
  }
  function chatsPanel(c, chats) {
    const wrap = el("div");
    const nb = el("button", "tp-newrow", "");
    nb.innerHTML = "＋ 새 대화 시작" + (gIdx ? " (인사말 " + (gIdx + 1) + ")" : "");
    nb.addEventListener("click", () => newChat(c.id, gIdx, nb));
    wrap.append(nb);
    if (!chats.length) {
      wrap.append(el("div", "tp-empty", "아직 대화가 없어요."));
      return wrap;
    }
    for (const ch of chats) {
      const row = el("button", "bcm-chatrow");
      row.append(el("span", "nm", ch.name || "(이름 없는 대화)"), el("span", "tm", ago(ch.updated_at)));
      row.addEventListener("click", () => {
        closePop();
        go("/chat/" + ch.id);
      });
      wrap.append(row);
    }
    if ((profData.chatTotal || 0) > chats.length)
      wrap.append(el("div", "tp-note", "최근 " + chats.length + "개만 보여요."));
    return wrap;
  }
  function startChat(btn) {
    const c = profData.character;
    const chats = profData.chats || [];
    if (!chats.length) {
      newChat(c.id, gIdx, btn);
      return;
    }
    closeSheet();
    const sh = el("div", "bcm-sheetbg");
    const panel = el("div", "bcm tp-sheet");
    panel.append(el("div", "tp-sheettitle", "대화시작"));
    const o1 = el("button", "tp-opt");
    o1.innerHTML = "<b>\uD83D\uDCAC 이어서 대화</b><span>" + esc(chats[0].name || "최근 대화") + " · " + ago(chats[0].updated_at) + "</span>";
    o1.addEventListener("click", () => {
      closeSheet();
      closePop();
      go("/chat/" + chats[0].id);
    });
    const greets = [String(c.first_mes || ""), ...(c.alternate_greetings || []).map(String)];
    const o2 = el("button", "tp-opt");
    const pv = String(greets[gIdx] || "").replace(/\s+/g, " ").slice(0, 60);
    o2.innerHTML = "<b>＋ 새 대화" + (greets.length > 1 ? " (인사말 " + (gIdx + 1) + ")" : "") + "</b><span>" + esc(pv || "첫 메시지 없이 시작") + "</span>";
    o2.addEventListener("click", () => {
      closeSheet();
      newChat(c.id, gIdx, btn);
    });
    const cancel = el("button", "tp-cancel", "취소");
    cancel.addEventListener("click", closeSheet);
    panel.append(o1, o2, cancel);
    sh.append(panel);
    sh.addEventListener("click", (e) => {
      if (e.target === sh)
        closeSheet();
    });
    doc.body.appendChild(sh);
    sheetEl = sh;
  }
  function galleryAll(gal) {
    closeLightbox();
    const lb = el("div", "bcm-lb bcm-lbgrid");
    const g = el("div", "grid");
    for (const it of gal) {
      const t = el("img");
      t.loading = "lazy";
      t.alt = "";
      t.src = API + "/images/" + it.image_id + "?size=sm";
      t.addEventListener("click", (e) => {
        e.stopPropagation();
        lightbox(API + "/images/" + it.image_id);
      });
      g.append(t);
    }
    lb.append(g);
    lb.addEventListener("click", closeLightbox);
    doc.body.appendChild(lb);
    lightboxEl = lb;
  }
  function copyCharJson(c) {
    const out = { spec: "chara_card_v2", spec_version: "2.0", data: {} };
    for (const k of ["name", "description", "personality", "scenario", "first_mes", "mes_example", "creator_notes", "system_prompt", "post_history_instructions", "tags", "alternate_greetings", "creator"])
      out.data[k] = c[k] ?? (k === "tags" || k === "alternate_greetings" ? [] : "");
    try {
      navigator.clipboard.writeText(JSON.stringify(out, null, 2));
      showToast("\uD83D\uDCCB 봇카드 JSON을 복사했어요");
    } catch {
      showToast("클립보드를 쓸 수 없어요");
    }
  }
  async function newChat(id, gi, btn) {
    const label = btn.textContent || "";
    btn.disabled = true;
    btn.innerHTML = '<span class="bcm-sp"></span>대화방 만드는 중…';
    try {
      const res = await fetch(API + "/chats", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ character_id: id, greeting_index: gi })
      });
      if (!res.ok)
        throw new Error("HTTP " + res.status);
      const chat = await res.json();
      const cid = chat && (chat.id || chat.data && chat.data.id);
      if (!cid)
        throw new Error("no id");
      listStale = true;
      closePop();
      go("/chat/" + cid);
    } catch {
      showToast("새 대화를 바로 못 만들어서 루미버스 캐릭터 화면으로 이동해요.");
      closePop();
      go("/characters/" + id);
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  }
  function startEdit() {
    if (!profData)
      return;
    const c = profData.character;
    resetForm();
    editingId = c.id;
    avatarUrl = imgUrl(c, "lg");
    thumb.src = avatarUrl;
    thumb.style.display = "block";
    av.classList.add("has");
    editTitle.textContent = "✏️ " + c.name + " 수정 중";
    setMode("edit");
    const src = {};
    for (const k of ["name", "description", "personality", "scenario", "first_mes", "mes_example", "creator_notes"])
      src[k] = c[k] || "";
    src.tags = (c.tags || []).join(", ");
    src.alternate_greetings = (c.alternate_greetings || []).join(`

---

`);
    for (const f of FIELDS) {
      inputs[f.k].value = src[f.k] || "";
      card[f.k] = src[f.k] || "";
    }
    userEdited.clear();
    adv.open = !!((c.alternate_greetings || []).length || c.creator_notes);
    requestAnimationFrame(() => {
      refreshAll();
      renderPreview();
    });
    try {
      root.scrollIntoView({ block: "start" });
    } catch {}
  }
  function leaveEdit() {
    editingId = null;
    avatarUrl = null;
  }
  function resetForm() {
    fillTimers.forEach(clearTimeout);
    fillTimers = [];
    for (const f of FIELDS) {
      inputs[f.k].value = "";
      delete card[f.k];
    }
    userEdited.clear();
    image = null;
    avatarUrl = null;
    thumb.removeAttribute("src");
    thumb.style.display = "none";
    av.classList.remove("has", "new");
    impTa.value = "";
    crIn.value = "";
    showChip("");
    setStatus("");
    refreshAll();
    renderPreview();
  }
  editBack.addEventListener("click", () => {
    const id = editingId;
    leaveEdit();
    resetForm();
    if (id)
      openProfile(id);
    else
      setMode("studio");
  });
  search.addEventListener("input", renderGrid);
  sortSel.addEventListener("change", renderGrid);
  reloadBtn.addEventListener("click", loadList);
  segStudio.addEventListener("click", () => {
    if (mode === "studio" && profId)
      showList();
    setMode("studio");
  });
  segImport.addEventListener("click", () => setMode("import"));
  segCreate.addEventListener("click", () => setMode("create"));
  impBtn.addEventListener("click", doImport);
  quickBtn.addEventListener("click", () => runQuick(true));
  let qt = null;
  impTa.addEventListener("paste", () => {
    setTimeout(() => {
      autosize(impTa);
      runQuick(false);
    }, 0);
  });
  impTa.addEventListener("input", () => {
    autosize(impTa);
    clearTimeout(qt);
    qt = setTimeout(() => runQuick(false), 900);
  });
  let ro = null;
  try {
    ro = new ResizeObserver(() => requestAnimationFrame(refreshAll));
    ro.observe(root);
  } catch {}
  crBtn.addEventListener("click", doDraft);
  av.addEventListener("click", (e) => {
    if (e.target === imgClear)
      return;
    pickImage();
  });
  imgClear.addEventListener("click", (e) => {
    e.stopPropagation();
    clearImage();
    setStatus("이미지를 뺐어요.");
  });
  const addTagsFrom = (raw) => {
    const cur = tagList();
    let added = false;
    for (const t of raw.split(/[,，、#\n]+/).map((x) => x.trim()).filter(Boolean))
      if (!cur.includes(t)) {
        cur.push(t);
        added = true;
      }
    if (added)
      setTags(cur);
  };
  chipIn.addEventListener("keydown", (e) => {
    if (e.isComposing)
      return;
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTagsFrom(chipIn.value);
      chipIn.value = "";
    } else if (e.key === "Backspace" && !chipIn.value) {
      const cur = tagList();
      cur.pop();
      setTags(cur);
    }
  });
  chipIn.addEventListener("blur", () => {
    if (chipIn.value.trim()) {
      addTagsFrom(chipIn.value);
      chipIn.value = "";
    }
  });
  chipIn.addEventListener("paste", () => setTimeout(() => {
    if (/[,，、#\n]/.test(chipIn.value)) {
      addTagsFrom(chipIn.value);
      chipIn.value = "";
    }
  }, 0));
  chipBox.addEventListener("click", (e) => {
    if (e.target === chipBox)
      chipIn.focus();
  });
  saveBtn.addEventListener("click", doCreate);
  jsonBtn.addEventListener("click", () => copyText(JSON.stringify(cardForSend(), null, 2), jsonBtn));
  setMode("studio");
  let chatFix = null;
  try {
    chatFix = startChatFix(doc);
  } catch {}
  cfBox.addEventListener("change", () => {
    setChatFixOn(cfBox.checked);
    try {
      chatFix && chatFix.refresh();
    } catch {}
    showToast(cfBox.checked ? "채팅 보정을 켰어요" : "채팅 보정을 껐어요");
  });
  const handles = [];
  let tab = null;
  try {
    if (typeof ctx.ui?.registerDrawerTab === "function") {
      tab = ctx.ui.registerDrawerTab({
        id: "botcard-maker",
        title: "엔키폼",
        shortName: "엔키폼",
        headerTitle: "엔키폼",
        description: "내 캐릭터 목록·플랫폼식 프로필·제작·이식을 한곳에서",
        keywords: ["엔키폼", "enkiform", "봇카드", "캐릭터", "제작", "이식", "import", "character", "card", "bot"],
        iconSvg: ICON
      });
      handles.push(tab);
      tab.root.appendChild(root);
    } else {
      root.style.cssText = "position:fixed;right:12px;bottom:76px;width:min(560px,94vw);max-height:80vh;overflow:auto;z-index:99999;background:var(--lumiverse-bg,#12151c);border:1px solid var(--lumiverse-border,#333a47);border-radius:14px;display:none;box-shadow:0 20px 60px rgba(0,0,0,.5)";
      doc.body.appendChild(root);
    }
  } catch {}
  try {
    if (typeof ctx.ui?.registerInputBarAction === "function") {
      const action = ctx.ui.registerInputBarAction({ id: "botcard-maker-open", label: "엔키폼", iconSvg: ICON });
      handles.push(action);
      if (typeof action.onClick === "function")
        action.onClick(() => {
          try {
            if (tab && tab.activate)
              tab.activate();
            else
              root.style.display = root.style.display === "none" ? "block" : "none";
          } catch {}
        });
    }
  } catch {}
  return () => {
    try {
      offMsg && offMsg();
    } catch {}
    closeLightbox();
    closePop();
    clearTimeout(toastT);
    try {
      chatFix && chatFix.stop();
    } catch {}
    doc.removeEventListener("keydown", onKey);
    try {
      ro && ro.disconnect();
    } catch {}
    fillTimers.forEach(clearTimeout);
    clearTimeout(qt);
    for (const h of handles.reverse()) {
      try {
        h.destroy && h.destroy();
      } catch {}
    }
    try {
      if (!tab)
        root.remove();
    } catch {}
    try {
      style.remove();
    } catch {}
  };
}
export {
  setup
};
