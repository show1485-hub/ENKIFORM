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

// src/memory.ts
/*!
 * 엔키폼 — 🧠 기억 탭
 * (1) 자동 기억 보기: 루미버스 메모리 코텍스가 쌓은 인물·사물, 관계, 줄거리, 지난 답변 때 떠올린 기억
 * (2) 기억 노트: 내가 적은 사실/정정을 일정 주기로 프롬프트에 보조 삽입 (백엔드 인터셉터)
 */
var MEM_CSS = `
.em{display:flex;flex-direction:column;gap:12px}
.em-body{display:flex;flex-direction:column;gap:12px}
.em-chat{display:flex;gap:8px;align-items:center}
.em-chat select{flex:1;min-width:0;background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47);border-radius:10px;padding:10px;font:inherit;font-size:14px}
.em-ib{flex:0 0 auto;width:42px;height:42px;border-radius:10px;border:1px solid var(--lumiverse-border,#333a47);background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);font-size:17px;cursor:pointer}
.em-stats{display:flex;flex-wrap:wrap;gap:6px}
.em-stat{font-size:12px;padding:5px 10px;border-radius:999px;background:var(--lumiverse-surface,#1c2029);border:1px solid var(--lumiverse-border,#333a47);color:var(--lumiverse-text-muted,#9aa3ae)}
.em-stat b{color:var(--lumiverse-text,#e7e9ee);font-weight:700}
.em-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
.em-tabs::-webkit-scrollbar{display:none}
.em-tabs button{flex:0 0 auto;border:1px solid var(--lumiverse-border,#333a47);background:transparent;color:var(--lumiverse-text-muted,#9aa3ae);border-radius:999px;padding:8px 13px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
.em-tabs button.on{background:var(--lumiverse-text,#e7e9ee);color:var(--lumiverse-bg,#12151c);border-color:transparent}
.em-box{background:var(--lumiverse-surface,#1c2029);border:1px solid var(--lumiverse-border,#333a47);border-radius:14px;padding:13px}
.em-h{font-size:14px;font-weight:800;margin:0 0 8px;display:flex;align-items:center;gap:6px}
.em-sub{font-size:12px;color:var(--lumiverse-text-muted,#9aa3ae);line-height:1.55}
.em-empty{white-space:pre-line;font-size:13px;color:var(--lumiverse-text-muted,#9aa3ae);text-align:center;padding:22px 10px;line-height:1.6}
.em-note{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-top:1px solid var(--lumiverse-border,#333a47)}
.em-note:first-child{border-top:0;padding-top:2px}
.em-note .t{flex:1;min-width:0;font-size:14px;line-height:1.6;white-space:pre-wrap;word-break:break-word}
.em-note.off .t{opacity:.45;text-decoration:line-through}
.em-kind{display:inline-block;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:6px;margin-right:6px;vertical-align:1px}
.em-kind.note{background:rgba(31,179,107,.16);color:var(--lumiverse-primary,#1fb36b)}
.em-kind.fix{background:rgba(240,160,40,.18);color:#e8a23a}
.em-acts{display:flex;gap:2px;flex:0 0 auto}
.em-acts button{width:32px;height:32px;border:0;background:transparent;color:var(--lumiverse-text-muted,#9aa3ae);border-radius:8px;cursor:pointer;font-size:15px}
.em-acts button:active{background:var(--lumiverse-bg,#12151c)}
.em-sw{position:relative;width:38px;height:22px;flex:0 0 auto;margin-top:2px}
.em-sw input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer;z-index:1}
.em-sw span{position:absolute;inset:0;border-radius:999px;background:var(--lumiverse-border,#333a47);transition:background .15s}
.em-sw span:after{content:'';position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}
.em-sw input:checked+span{background:var(--lumiverse-primary,#1fb36b)}
.em-sw input:checked+span:after{transform:translateX(16px)}
.em-add textarea{min-height:76px;resize:none}
.em-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}
.em-row select{background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47);border-radius:9px;padding:8px;font:inherit;font-size:13px}
.em-seg2{display:inline-flex;border:1px solid var(--lumiverse-border,#333a47);border-radius:9px;overflow:hidden}
.em-seg2 button{border:0;background:transparent;color:var(--lumiverse-text-muted,#9aa3ae);font:inherit;font-size:12.5px;font-weight:700;padding:8px 11px;cursor:pointer}
.em-seg2 button.on{background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee)}
.em-pre{margin-top:8px;font-size:12px;line-height:1.6;white-space:pre-wrap;background:var(--lumiverse-bg,#12151c);border:1px dashed var(--lumiverse-border,#333a47);border-radius:10px;padding:10px;color:var(--lumiverse-text-muted,#9aa3ae);max-height:220px;overflow:auto}
.em-ent{border-top:1px solid var(--lumiverse-border,#333a47);padding:12px 0}
.em-ent:first-child{border-top:0;padding-top:2px}
.em-ent-h{display:flex;align-items:center;gap:7px;cursor:pointer}
.em-ent-h .n{font-size:15px;font-weight:800;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.em-badge{font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:6px;background:var(--lumiverse-bg,#12151c);border:1px solid var(--lumiverse-border,#333a47);color:var(--lumiverse-text-muted,#9aa3ae);flex:0 0 auto}
.em-badge.dead{color:#e46a6a;border-color:rgba(228,106,106,.4)}
.em-ent-b{margin-top:8px;display:none}
.em-ent.open .em-ent-b{display:block}
.em-ent .chev{color:var(--lumiverse-text-muted,#9aa3ae);transition:transform .15s;flex:0 0 auto}
.em-ent.open .chev{transform:rotate(90deg)}
.em-desc{font-size:13px;line-height:1.6;margin-bottom:8px}
.em-fact{display:flex;gap:6px;align-items:flex-start;font-size:13px;line-height:1.55;padding:5px 0}
.em-fact .d{flex:0 0 auto;color:var(--lumiverse-text-muted,#9aa3ae)}
.em-fact .x{flex:1;min-width:0}
.em-fix{flex:0 0 auto;border:1px solid var(--lumiverse-border,#333a47);background:transparent;color:var(--lumiverse-text-muted,#9aa3ae);border-radius:7px;font:inherit;font-size:11px;font-weight:700;padding:3px 7px;cursor:pointer}
.em-inl{display:flex;gap:6px;margin-top:8px}
.em-inl input{flex:1;min-width:0}
.em-inl .bcm-btn{padding:8px 12px;font-size:13px;width:auto}
.em-rel{display:flex;align-items:center;gap:7px;padding:9px 0;border-top:1px solid var(--lumiverse-border,#333a47);font-size:13.5px;flex-wrap:wrap}
.em-rel:first-child{border-top:0}
.em-rel .a{font-weight:800}
.em-rel .l{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--lumiverse-bg,#12151c);border:1px solid var(--lumiverse-border,#333a47)}
.em-rel .l.pos{color:var(--lumiverse-primary,#1fb36b)}
.em-rel .l.neg{color:#e46a6a}
.em-arc{padding:11px 0;border-top:1px solid var(--lumiverse-border,#333a47)}
.em-arc:first-child{border-top:0;padding-top:2px}
.em-arc .tt{font-size:14px;font-weight:800;margin-bottom:4px}
.em-arc .ss{font-size:13px;line-height:1.65;white-space:pre-wrap}
.em-arc .mm{font-size:11px;color:var(--lumiverse-text-muted,#9aa3ae);margin-top:4px}
.em-mem{padding:10px 0;border-top:1px solid var(--lumiverse-border,#333a47);font-size:13px;line-height:1.6}
.em-mem:first-child{border-top:0;padding-top:2px}
.em-bar{height:4px;border-radius:2px;background:var(--lumiverse-border,#333a47);margin-top:6px;overflow:hidden}
.em-bar i{display:block;height:100%;background:var(--lumiverse-primary,#1fb36b)}
.em-warn{white-space:pre-line;font-size:12.5px;line-height:1.55;padding:10px 12px;border-radius:10px;background:rgba(240,160,40,.12);color:#e0a040;border:1px solid rgba(240,160,40,.3)}
.em-search{margin-bottom:10px}
`;
var TYPE_KO = { character: "인물", location: "장소", item: "물건", faction: "세력", concept: "개념", event: "사건" };
var STATUS_KO = { active: "활성", inactive: "퇴장", deceased: "사망", destroyed: "파괴", unknown: "불명" };
var REL_KO = {
  ally: "동료",
  enemy: "적",
  rival: "라이벌",
  lover: "연인",
  romantic: "연인",
  family: "가족",
  friend: "친구",
  mentor: "스승",
  student: "제자",
  member_of: "소속",
  owns: "소유",
  owner: "소유",
  located_in: "위치",
  parent: "부모",
  child: "자식",
  sibling: "형제",
  employer: "고용",
  employee: "고용됨",
  knows: "아는 사이",
  protects: "보호",
  serves: "섬김",
  other: "기타"
};
function createMemoryPanel(doc, send, toast) {
  const el = (t, cls, txt) => {
    const e = doc.createElement(t);
    if (cls)
      e.className = cls;
    if (txt != null)
      e.textContent = txt;
    return e;
  };
  const wrap = el("div", "em");
  const chatRow = el("div", "em-chat");
  const chatSel = el("select");
  const reload = el("button", "em-ib", "↻");
  reload.title = "새로고침";
  chatRow.append(chatSel, reload);
  const stats = el("div", "em-stats");
  const warn = el("div", "em-warn");
  warn.style.display = "none";
  const tabs = el("div", "em-tabs");
  const body = el("div", "em-body");
  wrap.append(chatRow, stats, warn, tabs, body);
  const TABS = [["notes", "\uD83D\uDCCC 기억 노트"], ["ents", "\uD83E\uDDE9 인물·사물"], ["rels", "\uD83D\uDD17 관계"], ["arcs", "\uD83D\uDCD6 줄거리"], ["recent", "\uD83D\uDD0E 최근 참고"]];
  let tab = "notes";
  const tabBtns = {};
  for (const [k, label] of TABS) {
    const b = el("button", k === tab ? "on" : "", label);
    b.addEventListener("click", () => {
      tab = k;
      for (const kk in tabBtns)
        tabBtns[kk].className = kk === k ? "on" : "";
      render();
    });
    tabBtns[k] = b;
    tabs.append(b);
  }
  let chats = [];
  let chatId = "";
  let data = null;
  let loading = false;
  const openEnts = new Set;
  let entQuery = "";
  let draftKind = "note";
  let draftText = "";
  function currentChatFromUrl() {
    const m = (location.pathname || "").match(/\/chat\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }
  async function loadChats() {
    const r = await send("mem_chats", {});
    if (r.type !== "mem_chats") {
      body.innerHTML = "";
      body.append(el("div", "em-empty", r.message || "채팅 목록을 불러오지 못했어요."));
      return false;
    }
    chats = r.chats || [];
    return true;
  }
  function fillChatSel() {
    chatSel.innerHTML = "";
    const urlId = currentChatFromUrl();
    if (!chats.length) {
      const o = el("option", "", "채팅이 아직 없어요");
      o.value = "";
      chatSel.append(o);
      return;
    }
    for (const c of chats) {
      const o = el("option");
      o.value = c.id;
      o.textContent = (c.id === urlId ? "\uD83D\uDCAC 지금 채팅 · " : "") + (c.character || "캐릭터") + (c.name ? " — " + c.name : "");
      chatSel.append(o);
    }
    chatSel.value = chatId && chats.some((c) => c.id === chatId) ? chatId : chats[0].id;
  }
  async function open() {
    const urlId = currentChatFromUrl();
    if (!chats.length || urlId && !chats.some((c) => c.id === urlId)) {
      body.innerHTML = "";
      body.append(el("div", "em-empty", "채팅 목록을 불러오는 중…"));
      if (!await loadChats())
        return;
    }
    if (urlId && chats.some((c) => c.id === urlId))
      chatId = urlId;
    if (!chatId && chats.length)
      chatId = chats[0].id;
    fillChatSel();
    if (chatId)
      await loadMem();
    else {
      body.innerHTML = "";
      body.append(el("div", "em-empty", "대화를 시작하면 여기서 그 채팅의 기억을 볼 수 있어요."));
    }
  }
  async function loadMem() {
    if (!chatId || loading)
      return;
    loading = true;
    body.innerHTML = "";
    body.append(el("div", "em-empty", "기억을 불러오는 중…"));
    const r = await send("mem_load", { chatId });
    loading = false;
    if (r.type !== "mem") {
      body.innerHTML = "";
      body.append(el("div", "em-empty", r.message || "불러오지 못했어요."));
      return;
    }
    data = r;
    renderStats();
    render();
  }
  function renderStats() {
    stats.innerHTML = "";
    const add = (label, n) => {
      const s = el("span", "em-stat");
      s.append(doc.createTextNode(label + " "));
      const b = el("b", "", String(n));
      s.append(b);
      stats.append(s);
    };
    add("노트", (data.notes || []).filter((n) => n.on).length);
    add("인물·사물", (data.entities || []).length);
    add("관계", (data.relations || []).length);
    add("줄거리", (data.arcs || []).length);
    if (data.chunkCount)
      add("기억 조각", data.chunkCount);
    const w = [];
    if (data.noMem)
      w.push(data.noMem);
    if (data.interceptor === false)
      w.push("interceptor 권한이 꺼져 있어 기억 노트가 프롬프트에 들어가지 않아요. 확장 설정에서 허용해 주세요.");
    warn.style.display = w.length ? "" : "none";
    warn.textContent = w.join(`
`);
  }
  async function saveNotes(notes, settings, msg) {
    const r = await send("mem_notes_save", { chatId, notes, settings: settings || data.settings });
    if (r.type !== "mem_notes") {
      toast(r.message || "저장하지 못했어요");
      return false;
    }
    data.notes = r.notes;
    data.settings = r.settings;
    data.preview = r.preview;
    renderStats();
    if (tab === "notes")
      render();
    if (msg)
      toast(msg);
    return true;
  }
  function noteBlockPreview() {
    const ns = (data.notes || []).filter((n) => n.on);
    if (!ns.length)
      return "";
    const fx = ns.filter((n) => n.kind === "fix"), pl = ns.filter((n) => n.kind !== "fix");
    const L = ["[기억 노트 — 이 이야기에서 지금까지 확정된 사실. 자연스럽게 반영하고, 아래 내용과 어긋나게 서술하지 말 것]"];
    if (fx.length) {
      L.push("■ 바로잡은 사실 (이전 기억보다 우선)");
      fx.forEach((n) => L.push("- " + n.text));
    }
    if (pl.length) {
      L.push("■ 기억해 둘 것");
      pl.forEach((n) => L.push("- " + n.text));
    }
    return L.join(`
`);
  }
  function autosize(t) {
    t.style.height = "auto";
    t.style.height = Math.max(76, t.scrollHeight + 2) + "px";
  }
  function renderNotes() {
    const add = el("div", "em-box em-add");
    add.append(el("div", "em-h", "✍️ 새 기억 노트"));
    add.append(el("div", "em-sub", "AI가 자꾸 잊거나 틀리게 기억하는 걸 적어 두면, 답변을 만들 때마다 프롬프트에 몰래 넣어 줘요. 「바로잡기」는 자동 기억보다 우선해요."));
    const ta = el("textarea");
    ta.placeholder = draftKind === "fix" ? "예) 제르델은 녹턴의 이름을 이미 알고 있다 (모르는 척 X)" : "예) 녹턴은 수인 보호센터의 보호사, 제르델의 담당이다";
    ta.value = draftText;
    ta.style.marginTop = "10px";
    ta.addEventListener("input", () => {
      draftText = ta.value;
      autosize(ta);
    });
    const row = el("div", "em-row");
    const kseg = el("div", "em-seg2");
    const kNote = el("button", draftKind === "note" ? "on" : "", "\uD83D\uDCCC 기억");
    const kFix = el("button", draftKind === "fix" ? "on" : "", "\uD83D\uDEE0 바로잡기");
    kNote.addEventListener("click", () => {
      draftKind = "note";
      kNote.className = "on";
      kFix.className = "";
      ta.placeholder = "예) 녹턴은 수인 보호센터의 보호사, 제르델의 담당이다";
    });
    kFix.addEventListener("click", () => {
      draftKind = "fix";
      kFix.className = "on";
      kNote.className = "";
      ta.placeholder = "예) 제르델은 녹턴의 이름을 이미 알고 있다 (모르는 척 X)";
    });
    kseg.append(kNote, kFix);
    const addBtn = el("button", "bcm-btn pri", "추가");
    addBtn.style.width = "auto";
    addBtn.style.marginLeft = "auto";
    addBtn.style.fontSize = "14px";
    addBtn.style.padding = "9px 18px";
    addBtn.addEventListener("click", async () => {
      const lines = ta.value.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
      if (!lines.length) {
        ta.focus();
        return;
      }
      const now = Date.now();
      const notes = (data.notes || []).concat(lines.map((t, i) => ({ id: (now + i).toString(36), text: t, on: true, kind: draftKind, created: now + i })));
      addBtn.disabled = true;
      if (await saveNotes(notes, undefined, "기억 노트를 추가했어요")) {
        draftText = "";
      }
      addBtn.disabled = false;
    });
    row.append(kseg, addBtn);
    add.append(ta, row);
    requestAnimationFrame(() => autosize(ta));
    const list = el("div", "em-box");
    const hh = el("div", "em-h", "\uD83D\uDCDA 이 채팅의 기억 노트");
    list.append(hh);
    const notes = data.notes || [];
    if (!notes.length)
      list.append(el("div", "em-empty", `아직 노트가 없어요.
인물·사물 탭에서 틀린 기억 옆 「바로잡기」를 눌러도 여기로 와요.`));
    const listInner = el("div");
    notes.forEach((n, i) => {
      const row2 = el("div", "em-note" + (n.on ? "" : " off"));
      const sw = el("label", "em-sw");
      const cb = el("input");
      cb.type = "checkbox";
      cb.checked = !!n.on;
      sw.append(cb, el("span"));
      cb.addEventListener("change", () => {
        const ns = notes.slice();
        ns[i] = { ...n, on: cb.checked };
        saveNotes(ns, undefined, cb.checked ? "노트를 켰어요" : "노트를 껐어요");
      });
      const t = el("div", "t");
      t.append(el("span", "em-kind " + (n.kind === "fix" ? "fix" : "note"), n.kind === "fix" ? "바로잡기" : "기억"));
      t.append(doc.createTextNode(n.text));
      const acts = el("div", "em-acts");
      const ed = el("button", "", "✏️");
      ed.title = "수정";
      const del = el("button", "", "\uD83D\uDDD1");
      del.title = "삭제";
      ed.addEventListener("click", () => {
        const ta2 = el("textarea");
        ta2.value = n.text;
        const ok = el("button", "bcm-btn pri", "저장");
        ok.style.cssText = "width:auto;font-size:13px;padding:7px 14px";
        const cancel = el("button", "bcm-btn sec", "취소");
        cancel.style.cssText = "font-size:13px;padding:7px 14px";
        const box = el("div");
        box.style.flex = "1";
        const r3 = el("div", "em-row");
        r3.style.justifyContent = "flex-end";
        r3.append(cancel, ok);
        box.append(ta2, r3);
        t.replaceWith(box);
        acts.style.display = "none";
        requestAnimationFrame(() => {
          autosize(ta2);
          ta2.focus();
        });
        ta2.addEventListener("input", () => autosize(ta2));
        cancel.addEventListener("click", () => render());
        ok.addEventListener("click", () => {
          const v = ta2.value.trim();
          if (!v)
            return;
          const ns = notes.slice();
          ns[i] = { ...n, text: v };
          saveNotes(ns, undefined, "수정했어요");
        });
      });
      del.addEventListener("click", () => {
        if (!confirmInline(del))
          return;
        const ns = notes.slice();
        ns.splice(i, 1);
        saveNotes(ns, undefined, "노트를 지웠어요");
      });
      acts.append(ed, del);
      row2.append(sw, t, acts);
      listInner.append(row2);
    });
    list.append(listInner);
    const opt = el("div", "em-box");
    opt.append(el("div", "em-h", "⏱ 넣는 주기"));
    opt.append(el("div", "em-sub", "자주 넣을수록 잘 기억하지만 토큰을 더 써요. 「바로잡기」 노트는 주기와 상관없이 매 턴 들어가요."));
    const r4 = el("div", "em-row");
    const sel = el("select");
    for (const [v, l] of [[1, "매 턴"], [2, "2턴마다"], [3, "3턴마다"], [5, "5턴마다"], [10, "10턴마다"]]) {
      const o = el("option", "", l);
      o.value = String(v);
      sel.append(o);
    }
    sel.value = String(data.settings && data.settings.every || 1);
    sel.addEventListener("change", () => saveNotes(data.notes || [], { every: Number(sel.value) }, "주기를 바꿨어요"));
    r4.append(sel);
    const pv = el("button", "bcm-btn sec", "\uD83D\uDC40 들어가는 내용 보기");
    pv.style.cssText = "font-size:13px;padding:8px 12px";
    const pre = el("div", "em-pre");
    pre.style.display = "none";
    pv.addEventListener("click", () => {
      const t = noteBlockPreview();
      pre.textContent = t || "(켜진 노트가 없어서 아무것도 안 들어가요)";
      pre.style.display = pre.style.display === "none" ? "" : "none";
    });
    r4.append(pv);
    opt.append(r4, pre);
    body.append(add, list, opt);
  }
  function confirmInline(btn) {
    if (btn.dataset.arm === "1")
      return true;
    btn.dataset.arm = "1";
    const o = btn.textContent;
    btn.textContent = "❗";
    btn.title = "한 번 더 누르면 삭제";
    setTimeout(() => {
      btn.dataset.arm = "";
      btn.textContent = o;
    }, 2200);
    return false;
  }
  function goFix(text) {
    draftKind = "fix";
    draftText = text;
    tab = "notes";
    for (const k in tabBtns)
      tabBtns[k].className = k === "notes" ? "on" : "";
    render();
    setTimeout(() => {
      const ta = body.querySelector("textarea");
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    }, 30);
  }
  function renderEnts() {
    const box = el("div", "em-box");
    const ents = data.entities || [];
    if (!ents.length) {
      box.append(el("div", "em-empty", data.noMem ? "자동 기억을 볼 수 없어요." : `아직 쌓인 인물·사물 기억이 없어요.
루미버스 설정에서 「메모리 코텍스」가 켜져 있으면 대화가 쌓일수록 여기에 생겨요.`));
    } else {
      const q = el("input", "em-search");
      q.type = "search";
      q.placeholder = "이름·사실 검색";
      q.value = entQuery;
      box.append(q);
      const list = el("div");
      const draw = () => {
        list.innerHTML = "";
        const qq = entQuery.trim().toLowerCase();
        const shown = ents.filter((e) => !qq || (e.name + " " + e.aliases.join(" ") + " " + e.description + " " + e.facts.join(" ")).toLowerCase().includes(qq));
        if (!shown.length)
          list.append(el("div", "em-empty", "검색 결과가 없어요."));
        for (const e of shown)
          list.append(entCard(e));
      };
      q.addEventListener("input", () => {
        entQuery = q.value;
        draw();
      });
      draw();
      box.append(list);
    }
    body.append(box);
    if (!data.noMem)
      body.append(newEntBox());
  }
  function entCard(e) {
    const c = el("div", "em-ent" + (openEnts.has(e.id) ? " open" : ""));
    const h = el("div", "em-ent-h");
    h.append(el("span", "chev", "›"), el("span", "n", e.name));
    h.append(el("span", "em-badge", TYPE_KO[e.type] || e.type || "기타"));
    if (e.status && e.status !== "active")
      h.append(el("span", "em-badge" + (e.status === "deceased" || e.status === "destroyed" ? " dead" : ""), STATUS_KO[e.status] || e.status));
    if (e.mentions)
      h.append(el("span", "em-badge", e.mentions + "회"));
    h.addEventListener("click", () => {
      if (openEnts.has(e.id))
        openEnts.delete(e.id);
      else
        openEnts.add(e.id);
      c.classList.toggle("open");
    });
    const b = el("div", "em-ent-b");
    if (e.aliases && e.aliases.length)
      b.append(el("div", "em-sub", "다른 이름: " + e.aliases.join(", ")));
    if (e.description)
      b.append(el("div", "em-desc", e.description));
    if (!e.facts.length)
      b.append(el("div", "em-sub", "기억된 사실이 아직 없어요."));
    for (const f of e.facts) {
      const r = el("div", "em-fact");
      r.append(el("span", "d", "•"), el("span", "x", f));
      const fx = el("button", "em-fix", "바로잡기");
      fx.addEventListener("click", () => goFix(e.name + ": 「" + f + "」는 틀림 → "));
      r.append(fx);
      b.append(r);
    }
    const inl = el("div", "em-inl");
    const inp = el("input");
    inp.type = "text";
    inp.placeholder = "이 인물에 사실 추가 (자동 기억에 저장)";
    const ab = el("button", "bcm-btn sec", "추가");
    const doAdd = async () => {
      const v = inp.value.trim();
      if (!v)
        return;
      ab.disabled = true;
      const r = await send("mem_fact_add", { chatId, entityId: e.id, facts: [v] });
      ab.disabled = false;
      if (r.type !== "mem_ok") {
        toast(r.message || "추가하지 못했어요");
        return;
      }
      e.facts = e.facts.concat([v]).slice(-20);
      openEnts.add(e.id);
      toast("자동 기억에 사실을 넣었어요");
      render();
    };
    ab.addEventListener("click", doAdd);
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.isComposing)
        doAdd();
    });
    inl.append(inp, ab);
    b.append(inl);
    const r2 = el("div", "em-row");
    r2.append(el("span", "em-sub", "상태"));
    const st = el("select");
    for (const k of ["active", "inactive", "deceased", "destroyed", "unknown"]) {
      const o = el("option", "", STATUS_KO[k]);
      o.value = k;
      st.append(o);
    }
    st.value = e.status || "active";
    st.addEventListener("change", async () => {
      const r = await send("mem_status", { entityId: e.id, status: st.value });
      if (r.type !== "mem_ok") {
        toast(r.message || "바꾸지 못했어요");
        st.value = e.status;
        return;
      }
      e.status = st.value;
      toast("상태를 바꿨어요");
      render();
    });
    r2.append(st);
    const fixAll = el("button", "em-fix", "이 인물 바로잡기 노트");
    fixAll.style.marginLeft = "auto";
    fixAll.addEventListener("click", () => goFix(e.name + ": "));
    r2.append(fixAll);
    b.append(r2);
    c.append(h, b);
    return c;
  }
  function newEntBox() {
    const box = el("div", "em-box");
    box.append(el("div", "em-h", "➕ 기억에 직접 추가"));
    box.append(el("div", "em-sub", "AI가 아직 못 잡은 인물·장소·물건을 자동 기억에 넣어요. 사실은 한 줄에 하나씩."));
    const r = el("div", "em-row");
    const nm = el("input");
    nm.type = "text";
    nm.placeholder = "이름";
    nm.style.flex = "1";
    nm.style.minWidth = "0";
    const tp = el("select");
    for (const k of Object.keys(TYPE_KO)) {
      const o = el("option", "", TYPE_KO[k]);
      o.value = k;
      tp.append(o);
    }
    r.append(nm, tp);
    const fa = el("textarea");
    fa.placeholder = "사실 (한 줄에 하나)";
    fa.style.marginTop = "8px";
    fa.style.minHeight = "64px";
    const btn = el("button", "bcm-btn pri", "자동 기억에 추가");
    btn.style.marginTop = "8px";
    btn.addEventListener("click", async () => {
      if (!nm.value.trim()) {
        nm.focus();
        return;
      }
      btn.disabled = true;
      const res = await send("mem_entity_add", { chatId, name: nm.value.trim(), etype: tp.value, facts: fa.value });
      btn.disabled = false;
      if (res.type !== "mem_ok") {
        toast(res.message || "추가하지 못했어요");
        return;
      }
      toast("자동 기억에 추가했어요");
      loadMem();
    });
    box.append(r, fa, btn);
    return box;
  }
  function renderRels() {
    const box = el("div", "em-box");
    const rels = data.relations || [];
    if (!rels.length)
      box.append(el("div", "em-empty", "아직 기억된 관계가 없어요."));
    for (const r of rels) {
      const row = el("div", "em-rel");
      row.append(el("span", "a", r.source), el("span", "em-sub", "→"));
      const lab = (REL_KO[r.type] || r.type || "관계") + (r.label ? " · " + r.label : "");
      row.append(el("span", "l" + (r.sentiment > 0.15 ? " pos" : r.sentiment < -0.15 ? " neg" : ""), lab));
      row.append(el("span", "em-sub", "→"), el("span", "a", r.target));
      const fx = el("button", "em-fix", "바로잡기");
      fx.style.marginLeft = "auto";
      fx.addEventListener("click", () => goFix(r.source + " → " + r.target + " 관계: 「" + lab + "」는 틀림 → "));
      row.append(fx);
      box.append(row);
    }
    body.append(box);
  }
  function renderArcs() {
    const box = el("div", "em-box");
    const arcs = data.arcs || [];
    if (!arcs.length)
      box.append(el("div", "em-empty", `아직 정리된 줄거리가 없어요.
대화가 길어지면 루미버스가 자동으로 장(章)별 요약을 만들어요.`));
    for (const a of arcs) {
      const d = el("div", "em-arc");
      d.append(el("div", "tt", (a.tier > 1 ? "\uD83D\uDCDA " : "\uD83D\uDCD6 ") + (a.title || "이야기 요약")));
      d.append(el("div", "ss", a.summary));
      const meta = [];
      if (a.range && a.range[0] != null)
        meta.push("메시지 " + (Number(a.range[0]) + 1) + "~" + (Number(a.range[1]) + 1));
      if (a.tier > 1)
        meta.push("큰 줄기");
      if (meta.length)
        d.append(el("div", "mm", meta.join(" · ")));
      const fx = el("button", "em-fix", "바로잡기");
      fx.style.marginTop = "6px";
      fx.addEventListener("click", () => goFix("줄거리 정정: "));
      d.append(fx);
      box.append(d);
    }
    body.append(box);
    if (!data.noMem) {
      const run = el("button", "bcm-btn sec", "\uD83E\uDDF9 지금 줄거리 정리 돌리기");
      run.style.width = "100%";
      run.addEventListener("click", async () => {
        run.disabled = true;
        const r = await send("mem_consolidate", { chatId });
        run.disabled = false;
        toast(r.type === "mem_ok" ? "정리를 시작했어요. 잠시 뒤 ↻ 를 눌러 주세요" : r.message || "실행하지 못했어요");
      });
      body.append(run);
    }
  }
  function renderRecent() {
    const box = el("div", "em-box");
    box.append(el("div", "em-h", "\uD83D\uDD0E 지난 답변 때 AI가 떠올린 기억"));
    const c = data.cached;
    if (!c || !c.memories.length && !c.arc) {
      box.append(el("div", "em-empty", `최근 기록이 없어요.
이 채팅에서 답변을 한 번 받은 뒤(5분 안에) 다시 열어 보세요.`));
    } else {
      if (c.arc) {
        const a = el("div", "em-desc");
        a.textContent = "지금 흐름: " + c.arc;
        box.append(a);
      }
      const top = Math.max(0.0001, ...c.memories.map((m) => m.score));
      for (const m of c.memories) {
        const d = el("div", "em-mem");
        d.append(el("div", "", m.content));
        const meta = [];
        if (m.range && m.range[0] != null)
          meta.push("메시지 " + (Number(m.range[0]) + 1) + "~" + (Number(m.range[1]) + 1));
        if (m.entities && m.entities.length)
          meta.push(m.entities.slice(0, 4).join(", "));
        if (meta.length)
          d.append(el("div", "em-sub", meta.join(" · ")));
        const bar = el("div", "em-bar");
        const i = el("i");
        i.style.width = Math.round(m.score / top * 100) + "%";
        bar.append(i);
        d.append(bar);
        box.append(d);
      }
    }
    body.append(box);
  }
  function render() {
    body.innerHTML = "";
    if (!data)
      return;
    if (tab === "notes")
      renderNotes();
    else if (tab === "ents")
      renderEnts();
    else if (tab === "rels")
      renderRels();
    else if (tab === "arcs")
      renderArcs();
    else
      renderRecent();
  }
  chatSel.addEventListener("change", () => {
    chatId = chatSel.value;
    draftText = "";
    openEnts.clear();
    entQuery = "";
    loadMem();
  });
  reload.addEventListener("click", async () => {
    await loadChats();
    fillChatSel();
    chatId = chatSel.value || chatId;
    loadMem();
  });
  return { el: wrap, open };
}

// src/jsx-templates.js
var COMMON = `
function parse(raw){
  var meta={}, cur={name:'main',arg:'',rows:[]}, secs=[cur];
  String(raw||'').split('\\n').forEach(function(l){
    l=l.trim(); if(!l) return;
    if(l.charAt(0)==='#'){
      var sp=l.indexOf(' ');
      var k=(sp<0?l.slice(1):l.slice(1,sp)).toLowerCase();
      var v=sp<0?'':l.slice(sp+1).trim();
      if(k==='rooms'||k==='open'){ cur={name:k,arg:v,rows:[]}; secs.push(cur); }
      else meta[k]=v;
      return;
    }
    cur.rows.push(l.split('|').map(function(s){return s.trim();}));
  });
  return {meta:meta, secs:secs};
}
function rest(p,i){ return p.slice(i).join(' | '); }
var D = parse(RAW);
var H = 560;
var PALETTE=['#f4a6a6','#a6c8f4','#b9e3a1','#f4d6a6','#cdb4f4','#a6f0e6','#f4b4dd'];
function hue(s){ var h=0; s=String(s||''); for(var i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))|0; return PALETTE[Math.abs(h)%PALETTE.length]; }
// AVATARS (optional, injected by the runner): [{ name, src }] — persona / character images.
if (typeof AVATARS === 'undefined') var AVATARS = [];
function normName(n){ return String(n||'').replace(/s*[(（][^)）]*[)）]s*/g,'').trim().toLowerCase(); }
function avatarSrc(name){
  var n=normName(name); if(!n) return '';
  for(var i=0;i<AVATARS.length;i++){
    var a=AVATARS[i], k=normName(a.name);
    if(!k||!a.src) continue;
    if(n===k || (n.length>=2 && (k.indexOf(n)===0 || n.indexOf(k)===0))) return a.src;
  }
  return '';
}
function Avatar(props){
  var n=String(props.name||'?'), sz=props.size||34, src=avatarSrc(n);
  if(src) return <img src={src} alt="" style={{width:sz,height:sz,borderRadius:'40%',objectFit:'cover',flexShrink:0,display:'block',background:'#ddd'}}/>;
  return <div style={{width:sz,height:sz,borderRadius:'40%',background:hue(n),flexShrink:0,
    display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:sz*0.42,color:'#3a3a3a'}}>{n.charAt(0)}</div>;
}
function Phone(props){
  return <div style={{maxWidth:380,height:H,margin:'0 auto',borderRadius:18,overflow:'hidden',display:'flex',flexDirection:'column',
    border:'1px solid #00000033',boxShadow:'0 4px 18px #0005',fontFamily:'system-ui,-apple-system,sans-serif'}}>{props.children}</div>;
}
// Scrollable middle area; bottom=true keeps it scrolled to the latest message.
function Scroll(props){
  var ref=React.useRef(null);
  React.useEffect(function(){ if(props.bottom&&ref.current) ref.current.scrollTop=ref.current.scrollHeight; });
  return <div ref={ref} style={Object.assign({flex:1,minHeight:0,overflowY:'auto'},props.style||{})}>{props.children}</div>;
}
// Messenger-style bubbles: squircle avatar + name on the first message of a group, tail on the
// first bubble, time only on the last bubble of a same-sender/same-minute run.
function Bubbles(props){
  var me=props.me, rows=props.rows, out=[], myImg=!!avatarSrc(me);
  rows.forEach(function(p,i){
    var name=p[0]||'', time=p[1]||'', text=rest(p,2);
    var prev=rows[i-1], next=rows[i+1];
    var mine = !!me && name===me;
    var first = !prev || prev[0]!==name;
    var showTime = !next || next[0]!==name || (next[1]||'')!==time;
    var tail = first ? <div style={{position:'absolute',top:0,width:0,height:0,
      borderTop:'9px solid '+(mine?'#fee500':'#ffffff'),
      left: mine?'auto':-5, right: mine?-5:'auto',
      borderLeft: mine?'0 solid transparent':'9px solid transparent',
      borderRight: mine?'9px solid transparent':'0 solid transparent'}}/> : null;
    var bubble = <div style={{position:'relative',maxWidth:'100%',padding:'7px 10px',borderRadius:12,
      background: mine?'#fee500':'#ffffff', color:'#111', fontSize:13.5, lineHeight:1.42,
      whiteSpace:'pre-wrap', wordBreak:'break-word'}}>{tail}{text}</div>;
    var t = showTime ? <div style={{fontSize:9.5,color:'#55606b',alignSelf:'flex-end',margin:'0 5px',whiteSpace:'nowrap',flexShrink:0}}>{time}</div> : null;
    out.push(mine
      ? (myImg
        ? <div key={i} style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:first?12:4,paddingLeft:56}}>
            <div style={{display:'flex',alignItems:'flex-end',minWidth:0}}>{t}{bubble}</div>
            <div style={{width:38,flexShrink:0}}>{first?<Avatar name={name} size={38}/>:null}</div>
          </div>
        : <div key={i} style={{display:'flex',justifyContent:'flex-end',alignItems:'flex-end',marginTop:first?12:4,paddingLeft:56}}>{t}{bubble}</div>)
      : <div key={i} style={{display:'flex',gap:8,marginTop:first?12:4,paddingRight:56}}>
          <div style={{width:38,flexShrink:0}}>{first?<Avatar name={name} size={38}/>:null}</div>
          <div style={{minWidth:0,flex:1}}>
            {first?<div style={{fontSize:11.5,color:'#3e4852',margin:'0 0 4px 2px'}}>{name}</div>:null}
            <div style={{display:'flex',alignItems:'flex-end'}}>{bubble}{t}</div>
          </div>
        </div>);
  });
  return <div>{out}</div>;
}
function Icon(props){ return <span style={{display:'inline-flex',width:22,justifyContent:'center',fontSize:props.size||16,opacity:props.dim?.55:.85}}>{props.c}</span>; }
// Chat room screen shared by !카톡 and the peek view.
function Room(props){
  return <Phone>
    {props.top}
    <div style={{background:'#bacee0',padding:'10px 12px 8px',display:'flex',alignItems:'center',gap:8,color:'#1c2630',flexShrink:0}}>
      <span onClick={props.onBack} style={{fontSize:22,lineHeight:1,cursor:props.onBack?'pointer':'default',padding:'0 4px'}}>‹</span>
      <b style={{fontSize:15,flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{props.title}</b>
      <Icon c="⌕" size={18}/><Icon c="≡" size={18}/>
    </div>
    <Scroll bottom style={{background:'#bacee0',padding:'0 12px 14px'}}>
      {props.date?<div style={{textAlign:'center',margin:'10px 0 2px'}}><span style={{background:'#0000001f',color:'#fff',fontSize:10.5,padding:'3px 10px',borderRadius:10}}>{props.date}</span></div>:null}
      {props.children}
    </Scroll>
    <div style={{background:'#fff',padding:'7px 8px',display:'flex',gap:6,alignItems:'center',flexShrink:0}}>
      <Icon c="＋" size={18} dim/>
      <div style={{flex:1,background:'#f4f4f4',borderRadius:18,padding:'7px 12px',fontSize:12.5,color:'#a3a3a3'}}>메시지 입력</div>
      <Icon c="☺" size={18} dim/>
      <div style={{background:'#fee500',borderRadius:'50%',width:30,height:30,display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,color:'#3c1e1e'}}>➤</div>
    </div>
  </Phone>;
}
`;
var MESSENGER = `
function Messenger(props){
  var m=D.meta, owner=props.owner, spy=props.spy;
  var list=(D.secs.filter(function(s){return s.name==='rooms';})[0]||{rows:[]}).rows;
  var opens={}; D.secs.forEach(function(s){ if(s.name==='open') opens[s.arg]=s.rows; });
  var st=React.useState(null), sel=st[0], setSel=st[1];
  var top = spy ? <div style={{background:'#1f1f1f',color:'#fff',fontSize:11,padding:'6px 12px',display:'flex',justifyContent:'space-between',flexShrink:0}}>
    <span>\uD83D\uDD13 {owner}의 휴대폰</span><span style={{color:'#fca5a5'}}>● 몰래 보는 중</span></div> : null;
  if(sel!==null){
    var rows=opens[sel]||[];
    return <Room top={top} title={sel} onBack={function(){setSel(null);}}>
      {rows.length? <Bubbles rows={rows} me={owner}/> :
        <div style={{textAlign:'center',color:'#55606b',fontSize:12,padding:'40px 0'}}>{spy?'대화 내용이 지워져 있어요…':'이전 대화가 없어요'}</div>}
    </Room>;
  }
  var tabs=[['\uD83D\uDC64',0],['\uD83D\uDCAC',1],['◎',0],['\uD83D\uDECD',0],['⋯',0]];
  return <Phone>{top}
    <div style={{background:'#fff',padding:'14px 16px 8px',display:'flex',justifyContent:'space-between',alignItems:'center',flexShrink:0}}>
      <b style={{fontSize:19,color:'#111'}}>채팅 <span style={{fontSize:12,opacity:.5}}>▾</span></b>
      <span style={{color:'#222'}}><Icon c="⌕" size={19}/><Icon c="⊕" size={17}/><Icon c="⚙" size={16}/></span>
    </div>
    <Scroll style={{background:'#fff'}}>
      {list.map(function(p,i){
        var room=p[0]||'', last=p[1]||'', time=p[2]||'', unread=p[3]||'';
        var hot = !spy && m.room && normName(room)===normName(m.room);
        return <div key={i} onClick={function(){setSel(room);}} style={{display:'flex',gap:12,alignItems:'center',padding:'8px 16px',cursor:'pointer',background:hot?'#fffbe6':'transparent'}}>
          <Avatar name={room} size={46}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:14,fontWeight:700,color:'#111',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{room}</div>
            <div style={{fontSize:12.5,color:'#7b7b7b',marginTop:2,overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',lineHeight:1.35}}>{last}</div>
          </div>
          <div style={{textAlign:'right',flexShrink:0,alignSelf:'flex-start',paddingTop:3}}>
            <div style={{fontSize:10.5,color:'#a0a0a0'}}>{time}</div>
            {unread && unread!=='0' ? <div style={{display:'inline-block',marginTop:5,background:'#ff5b3a',color:'#fff',borderRadius:10,fontSize:10.5,padding:'1px 6px',fontWeight:700,minWidth:8,textAlign:'center'}}>{unread}</div> : null}
          </div>
        </div>;
      })}
    </Scroll>
    <div style={{background:'#fafafa',borderTop:'1px solid #ececec',display:'flex',justifyContent:'space-around',padding:'8px 0 10px',flexShrink:0}}>
      {tabs.map(function(t,i){return <span key={i} style={{fontSize:18,opacity:t[1]?1:.35,filter:t[1]?'none':'grayscale(1)'}}>{t[0]}</span>;})}
    </div>
  </Phone>;
}
`;
var KAKAO = MESSENGER + `
function App(){
  var m=D.meta;
  var hasList=D.secs.some(function(s){return s.name==='rooms';});
  // Old format (#room + lines only) opens the room directly.
  if(!hasList) return <Room title={m.room||'채팅'} date={m.date}><Bubbles rows={D.secs[0].rows} me={m.me}/></Room>;
  return <Messenger owner={m.me||''} spy={false}/>;
}
`;
var KAKAO_PEEK = MESSENGER + `
function App(){ return <Messenger owner={D.meta.owner||'???'} spy={true}/>; }
`;
var BOGGLE_COMMON = `
function Logo(){
  var c=['#7c5cff','#ff6fa3','#ffb547','#36c2a8','#5aa9ff','#ff6fa3'];
  return <span style={{fontWeight:800,fontSize:20,letterSpacing:-.5}}>{'Boggle'.split('').map(function(ch,i){return <span key={i} style={{color:c[i]}}>{ch}</span>;})}</span>;
}
function Results(props){
  return <div>{props.rows.map(function(p,i){
    return <div key={i} style={{padding:'10px 14px',borderTop:i?'1px solid #eef0f3':'none'}}>
      <div style={{fontSize:11,color:'#4b8a5b',marginBottom:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p[1]||''}</div>
      <div style={{fontSize:15,color:'#3b3fd8',fontWeight:600,marginBottom:3}}>{p[0]||''}</div>
      <div style={{fontSize:12.5,color:'#4b5563',lineHeight:1.5}}>{rest(p,2)}</div>
    </div>;
  })}</div>;
}
function Bar(props){
  return <div style={{display:'flex',alignItems:'center',gap:8,padding:'10px 12px',background:'#fff',borderBottom:'1px solid #eef0f3',flexShrink:0}}>
    <Logo/>
    <div style={{flex:1,border:'1px solid #dfe1e5',borderRadius:20,padding:'6px 12px',fontSize:13,color:'#111',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>\uD83D\uDD0D {props.q}</div>
  </div>;
}
`;
var BOGGLE = `
function App(){
  var q=D.meta.q||'', rows=D.secs[0].rows;
  return <Phone>
    <Bar q={q}/>
    <Scroll style={{background:'#fff'}}>
      <div style={{fontSize:11,color:'#9ca3af',padding:'6px 14px 0'}}>검색결과 약 {(rows.length*1234567).toLocaleString()}개</div>
      <Results rows={rows}/>
    </Scroll>
  </Phone>;
}
`;
var BOGGLE_LOG = `
function App(){
  var owner=D.meta.owner||'???';
  var hist=D.secs[0].rows;
  var opens={}; D.secs.forEach(function(s){ if(s.name==='open') opens[s.arg]=s.rows; });
  var st=React.useState(null), sel=st[0], setSel=st[1];
  var top = <div style={{background:'#1f1f1f',color:'#fff',fontSize:11,padding:'6px 12px',display:'flex',justifyContent:'space-between'}}>
    <span>\uD83D\uDD13 {owner}의 휴대폰</span><span style={{color:'#fca5a5'}}>● 몰래 보는 중</span></div>;
  if(sel!==null){
    var rows=opens[sel]||[];
    return <Phone>{top}
      <div style={{padding:'8px 12px 0',background:'#fff'}}><span onClick={function(){setSel(null);}} style={{fontSize:12,cursor:'pointer',color:'#3b3fd8'}}>‹ 검색 기록</span></div>
      <Bar q={sel}/>
      <Scroll style={{background:'#fff'}}>
        {rows.length? <Results rows={rows}/> : <div style={{textAlign:'center',color:'#9ca3af',fontSize:12,padding:'24px 0'}}>기록만 남아 있어요</div>}
      </Scroll>
    </Phone>;
  }
  return <Phone>{top}
    <div style={{padding:'12px 14px 6px',display:'flex',alignItems:'center',gap:8,background:'#fff'}}><Logo/><b style={{fontSize:14,color:'#111'}}>검색 기록</b></div>
    <Scroll style={{background:'#fff'}}>
    {hist.map(function(p,i){
      var time=p[0]||'', q=rest(p,1), has=!!opens[q];
      return <div key={i} onClick={function(){setSel(q);}} style={{display:'flex',gap:10,alignItems:'center',padding:'9px 14px',borderTop:'1px solid #f1f2f4',cursor:'pointer',background:has?'#f5f3ff':'transparent'}}>
        <span style={{fontSize:13,color:'#9ca3af'}}>\uD83D\uDD58</span>
        <span style={{flex:1,fontSize:13.5,color:'#111'}}>{q}</span>
        <span style={{fontSize:10.5,color:'#9ca3af',whiteSpace:'nowrap'}}>{time}</span>
      </div>;
    })}
    </Scroll>
  </Phone>;
}
`;
var BUILTIN_BODIES = {
  kakao: KAKAO,
  kakaopeek: KAKAO_PEEK,
  boggle: BOGGLE_COMMON + BOGGLE,
  bogglelog: BOGGLE_COMMON + BOGGLE_LOG
};
var TEMPLATES = Object.fromEntries(Object.entries(BUILTIN_BODIES).map(([k, v]) => [k, COMMON + v]));
var BUILTIN_SAMPLES = {
  kakao: `#me 희
#room 민지
#rooms
민지|왜? 심심해?|21:04|2
동아리 단톡|내일 7시 정모입니다|20:10|12
#open 민지
희|21:03|야 뭐해
민지|21:04|그냥 누워있음ㅋㅋ
민지|21:04|왜? 심심해?
#open 동아리 단톡
회장|20:10|내일 7시 정모입니다`,
  kakaopeek: `#owner 민지
#rooms
희|그냥 누워있음ㅋㅋ|21:04|0
수아|야 걔한테 말했어?|20:51|5
#open 희
희|21:03|야 뭐해
민지|21:04|그냥 누워있음ㅋㅋ
#open 수아
수아|20:50|야 걔한테 말했어?
민지|20:51|아니ㅠㅠ 아직...`,
  boggle: `#q 고양이 츄르 추천
츄르 고르는 법|blog.cat|성분표부터 확인하세요
인기 츄르 순위|news.pet|이번 달 1위는?`,
  bogglelog: `#owner 민지
02:14|좋아하는 사람한테 고백하는 법
01:58|선물 추천 3만원
#open 좋아하는 사람한테 고백하는 법
고백 성공 팁 10가지|love.blog|진심이 중요해요`
};

// src/components.ts
/*!
 * 엔키폼 — 🧩 컴포넌트 탭
 * 봇카드 안(extensions.jsx_runner_lv.components)에 JSX 컴포넌트를 만들고·넣고·빼는 관리 화면.
 * 실행(채팅 속 렌더·명령어 지시)은 JSX 러너 확장이 맡는다.
 */
var COMP_CSS = `
.ec .bcm-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.ec select{flex:1;min-width:0;background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47);border-radius:9px;padding:9px 10px;font:inherit;font-size:14px}
.ec-ib{border:1px solid var(--lumiverse-border,#333a47);background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border-radius:9px;padding:8px 11px;font:inherit;cursor:pointer}
.ec-item{display:flex;flex-direction:column;gap:6px}
.ec-item .t{display:flex;justify-content:space-between;align-items:center;gap:8px}
.ec-item b{font-size:14.5px}
.ec-meta{font-size:11.5px;color:var(--lumiverse-text-muted,#9aa3ae)}
.ec-tag{display:inline-block;font:11px ui-monospace,monospace;padding:1px 6px;border-radius:6px;background:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 16%,transparent);color:var(--lumiverse-text,#e7e9ee)}
.ec-sw{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--lumiverse-text-muted,#9aa3ae);cursor:pointer}
.ec-off{opacity:.55}
.bcm .ec textarea.ec-code{font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre;overflow:auto;resize:vertical;min-height:200px;tab-size:2}
.bcm .ec textarea.ec-sample{font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre;overflow:auto;resize:vertical;min-height:90px}
.bcm .ec textarea.ec-ins{font-size:12.5px;line-height:1.5;white-space:pre-wrap;overflow:auto;resize:vertical;min-height:90px}
.ec-prev{margin-top:10px}
.ec-prev iframe{width:100%;border:0;background:transparent;display:block;min-height:40px}
.ec-empty{font-size:13px;color:var(--lumiverse-text-muted,#9aa3ae);padding:6px 2px}
`;
var NAMES = { kakao: "카톡 대화방", kakaopeek: "훔쳐보기 카톡", boggle: "Boggle 검색", bogglelog: "슬쩍검색 기록" };
var TAG_RE = /^[a-z][a-z0-9_-]{0,30}$/;
function srcdoc(tag, sample, code, id) {
  const full = "var RAW=" + JSON.stringify(sample || "") + `;
` + COMMON + `
` + code;
  const safe = JSON.stringify(full).replace(/</g, "\\u003c");
  return '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent;color-scheme:dark;color:#e8e6f0;font:14px/1.5 system-ui,sans-serif}#s{padding:6px 8px;font:11px/1.4 ui-monospace,monospace;color:#9aa;white-space:pre-wrap}</style></head><body><div id="root"></div><div id="s">⏳ 미리보기 준비 중…</div><script>' + 'var S=document.getElementById("s");window.__JSX__=' + safe + ";" + 'function ping(){var r=document.getElementById("root"),h=r?Math.ceil(r.getBoundingClientRect().height):0,s=document.getElementById("s");if(s)h+=Math.ceil(s.getBoundingClientRect().height);parent.postMessage({__ecPrev:' + JSON.stringify(id) + ',h:(h||40)+2},"*")}' + 'function load(u){return new Promise(function(r,j){var e=document.createElement("script");e.src=u;e.onload=r;e.onerror=function(){j(new Error("load fail "+u))};document.head.appendChild(e)})}' + '(async function(){try{await load("https://cdn.jsdelivr.net/npm/react@18/umd/react.production.min.js");await load("https://cdn.jsdelivr.net/npm/react-dom@18/umd/react-dom.production.min.js");await load("https://cdn.jsdelivr.net/npm/@babel/standalone/babel.min.js");}catch(e){S.textContent="⚠️ CDN 로드 실패: "+(e&&e.message||e);ping();return;}' + 'try{var out=Babel.transform(window.__JSX__,{presets:[["react",{runtime:"classic"}]]}).code;' + 'var run=new Function("React","ReactDOM","root",out+"\\n;if(typeof App!==\\"undefined\\"){ReactDOM.createRoot(root).render(React.createElement(App));var b=document.getElementById(\\"s\\");if(b)b.remove();}else{document.getElementById(\\"s\\").textContent=\\"⚠️ function App(){...} 이 없어요\\";}");' + 'run(React,ReactDOM,document.getElementById("root"));try{new ResizeObserver(ping).observe(document.getElementById("root"))}catch(e){}}catch(e){S.textContent="⚠️ 렌더 오류: "+(e&&e.message||e);}ping();setTimeout(ping,300);setTimeout(ping,1200);})();' + "</script></body></html>";
}
function createComponentPanel(doc, send, toast, currentCharId) {
  const el = (t, cls, txt) => {
    const e = doc.createElement(t);
    if (cls)
      e.className = cls;
    if (txt != null)
      e.textContent = txt;
    return e;
  };
  const view = doc.defaultView || window;
  const wrap = el("div", "ec");
  let chars = [];
  let charId = "";
  let charName = "";
  let comps = [];
  let editing = null;
  let draft = null;
  let busyMsg = "";
  let prevSeq = 0;
  const frames = {};
  const onMsg = (e) => {
    const d = e.data;
    if (!d || !d.__ecPrev)
      return;
    const f = frames[d.__ecPrev];
    if (f && d.h)
      f.style.height = Math.min(d.h, 4000) + "px";
  };
  view.addEventListener("message", onMsg);
  async function loadChars() {
    const r = await send("list", {});
    chars = r && r.type === "list" ? (r.items || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), "ko")) : [];
  }
  async function loadComps(id) {
    charId = id;
    comps = [];
    editing = null;
    draft = null;
    if (!id) {
      render();
      return;
    }
    busyMsg = "불러오는 중…";
    render();
    const r = await send("comp_load", { id });
    busyMsg = "";
    if (r.type === "comp_state") {
      charName = r.name;
      comps = r.components || [];
    } else
      toast(r.message || "불러오기 실패");
    render();
  }
  async function save(list, msg) {
    busyMsg = "저장 중…";
    render();
    const r = await send("comp_save", { id: charId, components: list });
    busyMsg = "";
    if (r.type === "comp_state") {
      comps = r.components || [];
      editing = null;
      draft = null;
      toast(msg);
    } else
      toast(r.message || "저장 실패");
    render();
  }
  async function aiGen(request, current, btn) {
    if (!request.trim()) {
      toast("어떤 UI가 필요한지 적어 주세요.");
      return null;
    }
    btn.disabled = true;
    const o = btn.textContent;
    btn.innerHTML = '<span class="bcm-sp"></span>만드는 중…';
    const r = await send("comp_gen", { id: charId, request, current });
    btn.disabled = false;
    btn.textContent = o;
    if (r.type !== "comp_gen") {
      toast(r.message || "생성 실패");
      return null;
    }
    return r.component;
  }
  function preview(box, c) {
    box.innerHTML = "";
    const id = "p" + ++prevSeq;
    const f = doc.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("scrolling", "no");
    for (const k in frames)
      delete frames[k];
    frames[id] = f;
    f.srcdoc = srcdoc(c.tag, c.sample, c.code, id);
    box.append(f);
  }
  function renderList() {
    const top = el("div", "bcm-card");
    top.append(el("div", "bcm-lbl", "봇카드 선택"));
    const row = el("div", "bcm-row");
    const sel = el("select");
    sel.append(new Option("— 캐릭터를 고르세요 —", ""));
    for (const c of chars)
      sel.append(new Option(c.name, c.id, false, c.id === charId));
    sel.addEventListener("change", () => loadComps(sel.value));
    const re = el("button", "ec-ib", "↻");
    re.title = "새로고침";
    re.addEventListener("click", async () => {
      await loadChars();
      await loadComps(charId);
    });
    row.append(sel, re);
    top.append(row, el("div", "bcm-hint", "여기서 넣은 컴포넌트는 그 봇카드 안에 저장돼서 카드와 함께 다녀요. 채팅에서 그리고 명령어를 처리하는 건 JSX 러너 확장이 해요."));
    wrap.append(top);
    if (!charId)
      return;
    if (busyMsg) {
      wrap.append(el("div", "ec-empty", busyMsg));
      return;
    }
    const listCard = el("div", "bcm-card");
    listCard.append(el("div", "bcm-sect", "\uD83E\uDDE9 " + charName + "의 컴포넌트"));
    if (!comps.length)
      listCard.append(el("div", "ec-empty", "아직 없어요. 아래에서 AI로 만들거나 기본 템플릿을 가져오세요."));
    comps.forEach((c, i) => {
      const it = el("div", "bcm-card ec-item" + (c.enabled === false ? " ec-off" : ""));
      it.style.margin = "10px 0 0";
      const t = el("div", "t");
      t.append(el("b", "", c.name || c.tag));
      const sw = el("label", "ec-sw");
      const cb = el("input");
      cb.type = "checkbox";
      cb.checked = c.enabled !== false;
      cb.addEventListener("change", () => save(comps.map((x, j) => j === i ? { ...x, enabled: cb.checked } : x), cb.checked ? "봇카드에 넣었어요." : "봇카드에서 뺐어요 (설정은 남아 있어요)."));
      sw.append(cb, doc.createTextNode(cb.checked ? "사용 중" : "제외됨"));
      t.append(sw);
      const meta = el("div", "ec-meta");
      meta.innerHTML = '블록 <span class="ec-tag">```' + esc(c.tag) + "</span>" + (c.command ? ' · 명령어 <span class="ec-tag">' + esc(c.command) + "</span>" : "") + (BUILTIN_BODIES[c.tag] ? " · 기본 디자인 대체" : "");
      const btns = el("div", "bcm-row");
      const eb = el("button", "ec-ib", "편집");
      eb.addEventListener("click", () => {
        editing = i;
        draft = { ...c };
        render();
      });
      const db = el("button", "ec-ib", "삭제");
      db.style.color = "var(--lumiverse-danger,#e66)";
      db.addEventListener("click", () => {
        if (view.confirm && !view.confirm('"' + (c.name || c.tag) + '" 을(를) 봇카드에서 완전히 지울까요?'))
          return;
        save(comps.filter((_, j) => j !== i), "삭제했어요.");
      });
      btns.append(eb, db);
      it.append(t, meta, btns);
      listCard.append(it);
    });
    wrap.append(listCard);
    const ai = el("div", "bcm-card");
    ai.append(el("div", "bcm-sect", "✨ AI로 만들기"));
    ai.append(el("div", "bcm-secs", "필요한 UI를 말로 적으면 연결된 AI가 데이터 형식·명령어·JSX 코드까지 한 번에 만들어요. 봇카드 설정도 참고해요."));
    const req = el("textarea");
    req.placeholder = "예) MMORPG 상태창. 레벨, HP/MP 바, 골드, 장비 슬롯 4칸, 최근 획득 아이템. 명령어는 !상태";
    req.rows = 3;
    const gb = el("button", "bcm-btn pri", "✨ 자동 생성");
    gb.style.marginTop = "8px";
    gb.addEventListener("click", async () => {
      const c = await aiGen(req.value, null, gb);
      if (!c)
        return;
      draft = { ...c, enabled: true };
      editing = -1;
      render();
      toast("만들었어요! 미리보기 확인 후 저장하세요.");
    });
    ai.append(req, gb);
    wrap.append(ai);
    const man = el("div", "bcm-card");
    man.append(el("div", "bcm-sect", "직접 만들기"));
    const r2 = el("div", "bcm-row");
    r2.style.marginTop = "8px";
    const base = el("select");
    for (const k of Object.keys(BUILTIN_BODIES))
      base.append(new Option("기본: " + NAMES[k] + " (" + k + ")", k));
    const cp = el("button", "ec-ib", "가져오기");
    cp.addEventListener("click", () => {
      const k = base.value;
      draft = { name: NAMES[k] + " (수정본)", tag: k, command: "", instruction: "", sample: BUILTIN_SAMPLES[k] || "", code: String(BUILTIN_BODIES[k]).trim() + `
`, enabled: true };
      editing = -1;
      render();
    });
    r2.append(base, cp);
    const nb = el("button", "bcm-btn sec", "＋ 빈 컴포넌트");
    nb.style.marginTop = "8px";
    nb.addEventListener("click", () => {
      draft = { name: "", tag: "", command: "", instruction: "", sample: "", enabled: true, code: `function App(){
  return <div style={{padding:14,borderRadius:12,background:'#17121f',color:'#eee'}}>{RAW}</div>;
}
` };
      editing = -1;
      render();
    });
    man.append(r2, nb, el("div", "bcm-hint", "기본 명령어(!카톡 · !훔쳐보기 카톡 · !검색 · !슬쩍검색)는 JSX 러너에 항상 켜져 있어요. 같은 블록 이름(kakao 등)으로 저장하면 이 캐릭터에서만 디자인이 바뀌어요."));
    wrap.append(man);
  }
  function renderEditor() {
    const c = draft || {};
    const head = el("div", "bcm-row");
    head.style.justifyContent = "space-between";
    head.style.marginBottom = "10px";
    const back = el("button", "ec-ib", "← 목록");
    back.addEventListener("click", () => {
      editing = null;
      draft = null;
      render();
    });
    head.append(back, el("b", "", editing === -1 ? "새 컴포넌트 · " + charName : "컴포넌트 편집 · " + charName));
    wrap.append(head);
    const card = el("div", "bcm-card");
    const field = (label, node, hint) => {
      card.append(el("div", "bcm-lbl", label));
      if (hint)
        card.append(el("div", "bcm-hint", hint));
      card.append(node);
      const g = el("div");
      g.style.height = "10px";
      card.append(g);
    };
    const inp = (v, ph) => {
      const i = el("input");
      i.type = "text";
      i.value = v || "";
      i.placeholder = ph;
      return i;
    };
    const ta = (v, cls, ph = "") => {
      const t = el("textarea", cls);
      t.value = v || "";
      t.placeholder = ph;
      t.spellcheck = false;
      return t;
    };
    const fName = inp(c.name, "예: AMO 상태창");
    const fTag = inp(c.tag, "예: status");
    const fCmd = inp(c.command, "예: !상태 (없어도 돼요)");
    const fIns = ta(c.instruction, "ec-ins", "Show the status. Lines: #name <name> / hp|<now>|<max> …");
    const fSample = ta(c.sample, "ec-sample");
    const fCode = ta(c.code, "ec-code");
    field("이름", fName);
    field("블록 이름", fTag, "모델이 ```이 이름 으로 출력하면 이 컴포넌트로 그려져요. 영문 소문자·숫자·-·_");
    field("명령어", fCmd, "채팅에 이 명령어를 보내면 JSX 러너가 아래 형식 지시를 그 턴에 붙여요. {arg} = 명령어 뒤에 쓴 말");
    field("형식 지시 (모델에게 전달)", fIns);
    field("샘플 데이터 (미리보기용)", fSample);
    field("JSX 코드", fCode, "function App() 필수 · RAW(블록 내용) · D(파싱 결과) · Phone · Scroll · Avatar · Bubbles · Room 사용 가능");
    wrap.append(card);
    const read = () => ({ ...draft || {}, name: fName.value.trim(), tag: fTag.value.trim().toLowerCase(), command: fCmd.value.trim(), instruction: fIns.value, sample: fSample.value, code: fCode.value });
    const fix = el("div", "bcm-card");
    fix.append(el("div", "bcm-sect", "✨ AI로 고치기"));
    const fixReq = el("textarea");
    fixReq.rows = 2;
    fixReq.placeholder = "예) 배경을 어두운 보라색으로, HP 바에 애니메이션 추가";
    const fixBtn = el("button", "bcm-btn sec", "✨ 이대로 고쳐 줘");
    fixBtn.style.marginTop = "8px";
    fixBtn.addEventListener("click", async () => {
      const cur = read();
      const r = await aiGen(fixReq.value, cur, fixBtn);
      if (!r)
        return;
      draft = { ...cur, ...r, tag: cur.tag || r.tag, command: cur.command || r.command, id: cur.id };
      render();
      toast("고쳤어요. 미리보기로 확인하세요.");
    });
    fix.append(fixReq, fixBtn);
    wrap.append(fix);
    const box = el("div", "ec-prev");
    const bar = el("div", "bcm-btn2");
    const pv = el("button", "bcm-btn sec", "\uD83D\uDC40 미리보기");
    const sv = el("button", "bcm-btn pri", "\uD83D\uDCBE 봇카드에 저장");
    pv.addEventListener("click", () => {
      draft = read();
      preview(box, draft);
    });
    sv.addEventListener("click", () => {
      const f = read();
      if (!TAG_RE.test(f.tag) || ["jsx", "tsx", "react"].includes(f.tag)) {
        toast("블록 이름은 영문 소문자로 시작하고 소문자·숫자·-·_ 만 쓸 수 있어요 (jsx·tsx·react 제외).");
        return;
      }
      if (f.command && !f.command.startsWith("!")) {
        toast("명령어는 ! 로 시작해야 해요.");
        return;
      }
      if (!/function\s+App\s*\(/.test(f.code)) {
        toast("JSX 코드에 function App() 이 있어야 해요.");
        return;
      }
      const list = comps.slice();
      if (list.some((x, j) => x.tag === f.tag && j !== editing)) {
        toast('블록 이름 "' + f.tag + '" 은 이미 다른 컴포넌트가 쓰고 있어요.');
        return;
      }
      if (editing !== null && editing >= 0)
        list[editing] = f;
      else
        list.push(f);
      save(list, "✅ 봇카드에 저장했어요!");
    });
    bar.append(pv, sv);
    wrap.append(bar, box);
    if (editing === -1 && draft && draft.code)
      preview(box, draft);
  }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  }
  function render() {
    wrap.innerHTML = "";
    if (editing !== null && charId)
      renderEditor();
    else
      renderList();
  }
  let opened = false;
  async function open() {
    const want = currentCharId();
    if (!opened || !chars.length) {
      await loadChars();
      opened = true;
    }
    if (want && want !== charId)
      await loadComps(want);
    else
      render();
  }
  return { el: wrap, open, destroy: () => view.removeEventListener("message", onMsg) };
}

// src/gallery.ts
/*!
 * 엔키폼 — 🖼 갤러리 관리 (내 캐릭터 프로필)
 * 루미버스 REST(/api/v1/characters/:id/gallery)를 같은 세션으로 호출해서
 * 이미지 추가·설명(캡션)·호출 이름(gallery://이름)·삭제·프사 지정을 한 화면에서 한다.
 * 순서 변경은 루미버스에 기능이 없어서 지원하지 않는다(새 이미지는 뒤에 붙음).
 */
var API = "/api/v1";
var GAL_CSS = `
.eg-top{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap}
.eg-top b{font-size:16px}
.eg-ib{border:1px solid var(--lumiverse-border,#333a47);background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border-radius:9px;padding:8px 11px;font:inherit;font-size:13px;cursor:pointer}
.eg-ib.pri{background:var(--lumiverse-primary,#7c6cf0);border-color:transparent;color:#fff;font-weight:700}
.eg-ib.dan{color:var(--lumiverse-danger,#e66)}
.eg-ib:disabled{opacity:.5;cursor:default}
.eg-drop{border:2px dashed var(--lumiverse-border,#333a47);border-radius:14px;padding:18px;text-align:center;color:var(--lumiverse-text-muted,#9aa3ae);font-size:13px;cursor:pointer;margin-bottom:12px}
.eg-drop.on{border-color:var(--lumiverse-primary,#7c6cf0);color:var(--lumiverse-text,#e7e9ee)}
.eg-list{display:flex;flex-direction:column;gap:10px}
.eg-item{display:flex;gap:12px;padding:10px;border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;background:var(--lumiverse-fill-subtle,rgba(255,255,255,.03))}
.eg-item img{width:84px;height:84px;object-fit:cover;border-radius:10px;flex:none;cursor:zoom-in;background:#0003}
.eg-f{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.eg-f label{font-size:11px;color:var(--lumiverse-text-muted,#9aa3ae);font-weight:700}
.eg-f input{width:100%;box-sizing:border-box;background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47);border-radius:8px;padding:7px 9px;font:inherit;font-size:13px}
.eg-ref{display:flex;align-items:center;gap:4px}
.eg-ref span{font:12px ui-monospace,monospace;color:var(--lumiverse-text-muted,#9aa3ae);flex:none}
.eg-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:2px}
.eg-badge{display:inline-block;font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:6px;background:var(--lumiverse-primary,#7c6cf0);color:#fff;margin-left:6px}
.eg-hint{font-size:11.5px;color:var(--lumiverse-text-muted,#9aa3ae);line-height:1.5;margin:4px 2px 10px}
.eg-scene{display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;margin-bottom:10px;cursor:pointer;background:color-mix(in srgb,var(--lumiverse-primary,#7c6cf0) 8%,transparent)}
.eg-scene input{margin-top:3px;width:18px;height:18px;flex:none;accent-color:var(--lumiverse-primary,#7c6cf0)}
.eg-empty{padding:24px 0;text-align:center;color:var(--lumiverse-text-muted,#9aa3ae);font-size:13px}
`;
async function api(path, init = {}) {
  const res = await fetch(API + path, { credentials: "include", ...init, headers: { Accept: "application/json", ...init.headers || {} } });
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok)
    throw new Error(body && body.error || "HTTP " + res.status);
  return body;
}
function openGalleryManager(o) {
  const { doc, host, character: c } = o;
  const el = (t, cls, txt) => {
    const e = doc.createElement(t);
    if (cls)
      e.className = cls;
    if (txt != null)
      e.textContent = txt;
    return e;
  };
  let items = [];
  let changed = false;
  let avatarId = c.image_id || null;
  async function load() {
    host.innerHTML = '<div class="eg-empty"><span class="bcm-sp"></span>갤러리 불러오는 중…</div>';
    try {
      items = await api("/characters/" + c.id + "/gallery");
      if (!Array.isArray(items))
        items = [];
    } catch (e) {
      items = [];
      o.toast("갤러리를 못 불러왔어요: " + (e.message || e));
    }
    render();
  }
  async function upload(files) {
    if (!files.length)
      return;
    const fd = new FormData;
    for (const f of files)
      fd.append("images", new Blob([f.bytes], { type: f.mimeType || "image/png" }), f.name || "image.png");
    o.toast("⏫ " + files.length + "장 올리는 중…");
    try {
      const r = await api("/characters/" + c.id + "/gallery/bulk", { method: "POST", body: fd });
      const skipped = r && r.skipped && r.skipped.length || 0;
      changed = true;
      o.toast("✅ " + files.length + "장 추가했어요" + (skipped ? " (" + skipped + "장은 너무 커서 건너뜀)" : ""));
    } catch (e) {
      o.toast("추가 실패: " + (e.message || e));
    }
    await load();
  }
  function render() {
    host.innerHTML = "";
    const top = el("div", "eg-top");
    const back = el("button", "eg-ib", "← 프로필");
    back.addEventListener("click", () => o.onBack(changed));
    top.append(back, el("b", "", "\uD83D\uDDBC " + c.name + " 갤러리 · " + items.length + "장"));
    host.append(top);
    const drop = el("div", "eg-drop");
    drop.innerHTML = '<div style="font-size:22px">＋</div><div><b>이미지 추가</b> — 눌러서 고르기 (여러 장 가능)</div>';
    drop.addEventListener("click", async () => {
      const f = await o.pickFiles();
      await upload(f);
    });
    drop.addEventListener("dragover", (e) => {
      e.preventDefault();
      drop.classList.add("on");
    });
    drop.addEventListener("dragleave", () => drop.classList.remove("on"));
    drop.addEventListener("drop", async (e) => {
      e.preventDefault();
      drop.classList.remove("on");
      const list = Array.from(e.dataTransfer && e.dataTransfer.files || []).filter((f) => /^image\//.test(f.type));
      const files = await Promise.all(list.map(async (f) => ({ name: f.name, mimeType: f.type, bytes: new Uint8Array(await f.arrayBuffer()) })));
      await upload(files);
    });
    host.append(drop);
    const sc = el("label", "eg-scene");
    const cb = el("input");
    cb.type = "checkbox";
    cb.checked = !!(c.extensions && c.extensions.jsx_runner_lv && c.extensions.jsx_runner_lv.sceneImages);
    const txt = el("div");
    txt.innerHTML = '<b>상황에 맞게 이미지 자동 표시</b><div class="eg-hint" style="margin:3px 0 0">켜면 <b>설명이 적힌 이미지</b>를 AI에게 알려줘서, 장면이 맞을 때 대화 속에 그 사진이 나와요(한 답에 최대 1장). 설명이 곧 이름이라 한글로 써도 돼요. JSX 러너 확장이 있어야 보여요.</div>';
    cb.addEventListener("change", async () => {
      cb.disabled = true;
      const ok = await o.setScene(cb.checked);
      cb.disabled = false;
      if (!ok) {
        cb.checked = !cb.checked;
        return;
      }
      c.extensions = { ...c.extensions || {}, jsx_runner_lv: { ...(c.extensions || {}).jsx_runner_lv || {}, sceneImages: cb.checked } };
      changed = true;
      o.toast(cb.checked ? "\uD83D\uDDBC 상황 이미지를 켰어요" : "상황 이미지를 껐어요");
    });
    sc.append(cb, txt);
    host.append(sc);
    host.append(el("div", "eg-hint", "설명은 이미지에 붙는 메모(상황 이미지의 이름), 호출 이름은 메시지·설정에서 gallery://이름 으로 부를 때 쓰는 이름이에요. 순서 바꾸기는 루미버스에 기능이 없어서 아직 못 해요 — 새로 올린 이미지는 뒤에 붙어요."));
    if (!items.length) {
      host.append(el("div", "eg-empty", "아직 갤러리 이미지가 없어요."));
      return;
    }
    const list = el("div", "eg-list");
    for (const it of items)
      list.append(row(it));
    host.append(list);
  }
  function row(it) {
    const box = el("div", "eg-item");
    const img = el("img");
    img.loading = "lazy";
    img.alt = "";
    img.src = API + "/images/" + it.image_id + "?size=sm";
    img.addEventListener("click", () => o.lightbox(API + "/images/" + it.image_id));
    const f = el("div", "eg-f");
    const capL = el("label", "", "설명");
    if (avatarId && avatarId === it.image_id)
      capL.append(el("span", "eg-badge", "프사"));
    const cap = el("input");
    cap.type = "text";
    cap.value = it.caption || "";
    cap.placeholder = "예: 웃는 얼굴, 전투 장면";
    const refL = el("label", "", "호출 이름");
    const refRow = el("div", "eg-ref");
    const curRef = String(it.reference || "").replace(/^gallery:\/\//, "");
    const ref = el("input");
    ref.type = "text";
    ref.value = curRef;
    ref.placeholder = "예: smile";
    refRow.append(el("span", "", "gallery://"), ref);
    const btns = el("div", "eg-row");
    const save = el("button", "eg-ib pri", "저장");
    const av = el("button", "eg-ib", "프사로 쓰기");
    const del = el("button", "eg-ib dan", "삭제");
    save.addEventListener("click", async () => {
      save.disabled = true;
      try {
        if (cap.value !== (it.caption || "")) {
          await api("/characters/" + c.id + "/gallery/" + it.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caption: cap.value }) });
          it.caption = cap.value;
        }
        const nref = ref.value.trim().replace(/^gallery:\/\//, "");
        if (nref && nref !== curRef) {
          const r = await api("/characters/" + c.id + "/gallery/" + it.id + "/reference", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nref }) });
          if (r && r.reference)
            it.reference = r.reference;
        }
        changed = true;
        o.toast("✅ 저장했어요");
      } catch (e) {
        o.toast("저장 실패: " + (e.message || e));
      }
      save.disabled = false;
    });
    av.addEventListener("click", async () => {
      av.disabled = true;
      const ok = await o.setAvatar(it.image_id);
      av.disabled = false;
      if (ok) {
        changed = true;
        o.toast("✅ 프로필 이미지로 바꿨어요");
        load();
      }
    });
    del.addEventListener("click", async () => {
      const v = doc.defaultView || window;
      if (v.confirm && !v.confirm(`이 이미지를 갤러리에서 삭제할까요?
다른 곳에서 안 쓰는 이미지면 파일도 지워져요.`))
        return;
      del.disabled = true;
      try {
        await api("/characters/" + c.id + "/gallery/" + it.id, { method: "DELETE" });
        changed = true;
        o.toast("\uD83D\uDDD1 삭제했어요");
        await load();
      } catch (e) {
        del.disabled = false;
        o.toast("삭제 실패: " + (e.message || e));
      }
    });
    btns.append(save, av, del);
    f.append(capL, cap, refL, refRow, btns);
    box.append(img, f);
    return box;
  }
  load();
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
.bcm textarea.bcm-concept{resize:none;overflow:hidden;min-height:46px;line-height:1.55;display:block}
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
  const TOAST_FIX = `
[role="alert"][class*="toast"] [class*="title"],
[role="alert"][class*="toast"] [class*="message"],
[role="alert"][class*="toast"] [class*="actionBtn"]{color:#f5f3ff !important}
[role="alert"][class*="toast"] [class*="message"]{opacity:.9}
[role="alert"][class*="toast"] [class*="closeBtn"]{color:rgba(255,255,255,.75) !important;background:rgba(255,255,255,.12) !important}
[role="alert"][class*="toast"] [class*="actionBtn"]:hover{background:rgba(255,255,255,.14) !important}
`;
  style.textContent = CSS2 + MEM_CSS + COMP_CSS + GAL_CSS + TOAST_FIX;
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
  const segMem = el("button", "", "\uD83E\uDDE0 기억");
  const segComp = el("button", "", "\uD83E\uDDE9 UI");
  seg.append(segStudio, segImport, segCreate, segMem, segComp);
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
  const crIn = el("textarea", "bcm-concept");
  crIn.rows = 1;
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
  const mem = createMemoryPanel(doc, (t, x) => send(t, x), (m) => showToast(m));
  mem.el.style.display = "none";
  root.insertBefore(mem.el, toast);
  const comp = createComponentPanel(doc, (t, x) => send(t, x || {}), (m) => showToast(m), () => editingId || profId);
  comp.el.style.display = "none";
  root.insertBefore(comp.el, toast);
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
    autosize(crIn);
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
    segMem.className = m === "memory" ? "on" : "";
    segComp.className = m === "comp" ? "on" : "";
    const editor = m !== "studio" && m !== "memory" && m !== "comp";
    studioWrap.style.display = m === "studio" ? "" : "none";
    mem.el.style.display = m === "memory" ? "" : "none";
    comp.el.style.display = m === "comp" ? "" : "none";
    if (m === "comp")
      comp.open();
    if (m === "memory")
      mem.open();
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
    const galManage = () => {
      const h = profHost();
      openGalleryManager({
        doc,
        host: h,
        character: c,
        pickFiles: async () => {
          try {
            const files = await ctx.uploads.pickFile({ accept: ["image/*", ".png", ".jpg", ".jpeg", ".webp", ".gif"], multiple: true, maxSizeBytes: 50 * 1024 * 1024 });
            return (files || []).map((f) => ({ name: f.name, mimeType: f.mimeType, bytes: f.bytes }));
          } catch (e) {
            showToast("이미지 선택 실패: " + (e && e.message ? e.message : e));
            return [];
          }
        },
        setAvatar: async (imageId) => {
          const r = await send("set_avatar_from_image", { id: c.id, imageId });
          if (r.type !== "avatar_set") {
            showToast(r.message || "프사 바꾸기 실패");
            return false;
          }
          c.image_id = r.image_id;
          listStale = true;
          return true;
        },
        setScene: async (on) => {
          const r = await send("scene_toggle", { id: c.id, on });
          if (r.type !== "scene_state") {
            showToast(r.message || "설정 실패");
            return false;
          }
          return true;
        },
        lightbox,
        toast: showToast,
        onBack: (changed) => {
          if (changed) {
            listStale = true;
            openProfile(c.id);
          } else
            renderProfile();
        }
      });
      try {
        h.scrollIntoView({ block: "start" });
      } catch {}
    };
    if (!gal.length) {
      const g = el("div", "tp-gal");
      if (!wide)
        g.append(el("h3", "tp-h", "갤러리"));
      const add = el("button", "tp-link", "＋ 갤러리 이미지 추가");
      add.addEventListener("click", galManage);
      g.append(add);
      (wide ? media : info).append(g);
    }
    if (gal.length) {
      const g = el("div", "tp-gal");
      const head = el("div", "tp-galhead");
      head.append(el("span", "tp-galcnt", (wide ? "갤러리 " : "") + gal.length + "장"));
      const all = el("button", "tp-link", "");
      all.innerHTML = "전체보기 " + SVG.chev;
      all.addEventListener("click", () => galleryAll(gal));
      const mg = el("button", "tp-link", "\uD83D\uDDBC 관리");
      mg.addEventListener("click", galManage);
      head.append(mg, all);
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
  segMem.addEventListener("click", () => setMode("memory"));
  segComp.addEventListener("click", () => setMode("comp"));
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
  crIn.addEventListener("input", () => autosize(crIn));
  crIn.addEventListener("paste", () => setTimeout(() => autosize(crIn), 0));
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
      comp.destroy();
    } catch {}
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
