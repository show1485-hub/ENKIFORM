/*!
 * 엔키폼 — 🧩 컴포넌트 탭
 * 봇카드 안(extensions.jsx_runner_lv.components)에 JSX 컴포넌트를 만들고·넣고·빼는 관리 화면.
 * 실행(채팅 속 렌더·명령어 지시)은 JSX 러너 확장이 맡는다.
 */
import { COMMON, BUILTIN_BODIES, BUILTIN_SAMPLES } from './jsx-templates.js';

type Send = (type: string, extra?: any) => Promise<any>;

export const COMP_CSS = `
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

const NAMES: Record<string, string> = { kakao: '카톡 대화방', kakaopeek: '훔쳐보기 카톡', boggle: 'Boggle 검색', bogglelog: '슬쩍검색 기록' };
const TAG_RE = /^[a-z][a-z0-9_-]{0,30}$/;

// Same sandbox as JSX 러너: React + Babel from CDN, RAW/D/helpers prepended.
function srcdoc(tag: string, sample: string, code: string, id: string): string {
  const full = 'var RAW=' + JSON.stringify(sample || '') + ';\n' + COMMON + '\n' + code;
  const safe = JSON.stringify(full).replace(/</g, '\\u003c');
  return '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent;color-scheme:dark;color:#e8e6f0;font:14px/1.5 system-ui,sans-serif}#s{padding:6px 8px;font:11px/1.4 ui-monospace,monospace;color:#9aa;white-space:pre-wrap}</style></head><body><div id="root"></div><div id="s">⏳ 미리보기 준비 중…</div><script>'
    + 'var S=document.getElementById("s");window.__JSX__=' + safe + ';'
    + 'function ping(){var r=document.getElementById("root"),h=r?Math.ceil(r.getBoundingClientRect().height):0,s=document.getElementById("s");if(s)h+=Math.ceil(s.getBoundingClientRect().height);parent.postMessage({__ecPrev:' + JSON.stringify(id) + ',h:(h||40)+2},"*")}'
    + 'function load(u){return new Promise(function(r,j){var e=document.createElement("script");e.src=u;e.onload=r;e.onerror=function(){j(new Error("load fail "+u))};document.head.appendChild(e)})}'
    + '(async function(){try{await load("https://cdn.jsdelivr.net/npm/react@18/umd/react.production.min.js");await load("https://cdn.jsdelivr.net/npm/react-dom@18/umd/react-dom.production.min.js");await load("https://cdn.jsdelivr.net/npm/@babel/standalone/babel.min.js");}catch(e){S.textContent="⚠️ CDN 로드 실패: "+(e&&e.message||e);ping();return;}'
    + 'try{var out=Babel.transform(window.__JSX__,{presets:[["react",{runtime:"classic"}]]}).code;'
    + 'var run=new Function("React","ReactDOM","root",out+"\\n;if(typeof App!==\\"undefined\\"){ReactDOM.createRoot(root).render(React.createElement(App));var b=document.getElementById(\\"s\\");if(b)b.remove();}else{document.getElementById(\\"s\\").textContent=\\"⚠️ function App(){...} 이 없어요\\";}");'
    + 'run(React,ReactDOM,document.getElementById("root"));try{new ResizeObserver(ping).observe(document.getElementById("root"))}catch(e){}}catch(e){S.textContent="⚠️ 렌더 오류: "+(e&&e.message||e);}ping();setTimeout(ping,300);setTimeout(ping,1200);})();'
    + '<\/script></body></html>';
}

export function createComponentPanel(doc: Document, send: Send, toast: (m: string) => void, currentCharId: () => string | null) {
  const el = (t: string, cls?: string, txt?: string) => { const e = doc.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e as HTMLElement; };
  const view = doc.defaultView || window;
  const wrap = el('div', 'ec');

  let chars: any[] = [];
  let charId = '';
  let charName = '';
  let comps: any[] = [];
  let editing: number | null = null; // index, or -1 for an unsaved draft
  let draft: any = null;
  let busyMsg = '';
  let prevSeq = 0;
  const frames: Record<string, HTMLIFrameElement> = {};

  const onMsg = (e: MessageEvent) => {
    const d: any = e.data;
    if (!d || !d.__ecPrev) return;
    const f = frames[d.__ecPrev];
    if (f && d.h) f.style.height = Math.min(d.h, 4000) + 'px';
  };
  view.addEventListener('message', onMsg);

  async function loadChars() {
    const r = await send('list', {});
    chars = r && r.type === 'list' ? (r.items || []).slice().sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'ko')) : [];
  }
  async function loadComps(id: string) {
    charId = id; comps = []; editing = null; draft = null;
    if (!id) { render(); return; }
    busyMsg = '불러오는 중…'; render();
    const r = await send('comp_load', { id });
    busyMsg = '';
    if (r.type === 'comp_state') { charName = r.name; comps = r.components || []; }
    else toast(r.message || '불러오기 실패');
    render();
  }
  async function save(list: any[], msg: string) {
    busyMsg = '저장 중…'; render();
    const r = await send('comp_save', { id: charId, components: list });
    busyMsg = '';
    if (r.type === 'comp_state') { comps = r.components || []; editing = null; draft = null; toast(msg); }
    else toast(r.message || '저장 실패');
    render();
  }
  async function aiGen(request: string, current: any, btn: HTMLButtonElement) {
    if (!request.trim()) { toast('어떤 UI가 필요한지 적어 주세요.'); return null; }
    btn.disabled = true; const o = btn.textContent; btn.innerHTML = '<span class="bcm-sp"></span>만드는 중…';
    const r = await send('comp_gen', { id: charId, request, current });
    btn.disabled = false; btn.textContent = o;
    if (r.type !== 'comp_gen') { toast(r.message || '생성 실패'); return null; }
    return r.component;
  }

  function preview(box: HTMLElement, c: any) {
    box.innerHTML = '';
    const id = 'p' + (++prevSeq);
    const f = doc.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts');
    f.setAttribute('scrolling', 'no');
    for (const k in frames) delete frames[k];
    frames[id] = f;
    f.srcdoc = srcdoc(c.tag, c.sample, c.code, id);
    box.append(f);
  }

  // ---- 목록 화면 ----
  function renderList() {
    const top = el('div', 'bcm-card');
    top.append(el('div', 'bcm-lbl', '봇카드 선택'));
    const row = el('div', 'bcm-row');
    const sel = el('select') as HTMLSelectElement;
    sel.append(new Option('— 캐릭터를 고르세요 —', ''));
    for (const c of chars) sel.append(new Option(c.name, c.id, false, c.id === charId));
    sel.addEventListener('change', () => loadComps(sel.value));
    const re = el('button', 'ec-ib', '↻') as HTMLButtonElement; re.title = '새로고침';
    re.addEventListener('click', async () => { await loadChars(); await loadComps(charId); });
    row.append(sel, re);
    top.append(row, el('div', 'bcm-hint', '여기서 넣은 컴포넌트는 그 봇카드 안에 저장돼서 카드와 함께 다녀요. 채팅에서 그리고 명령어를 처리하는 건 JSX 러너 확장이 해요.'));
    wrap.append(top);
    if (!charId) return;
    if (busyMsg) { wrap.append(el('div', 'ec-empty', busyMsg)); return; }

    const listCard = el('div', 'bcm-card');
    listCard.append(el('div', 'bcm-sect', '🧩 ' + charName + '의 컴포넌트'));
    if (!comps.length) listCard.append(el('div', 'ec-empty', '아직 없어요. 아래에서 AI로 만들거나 기본 템플릿을 가져오세요.'));
    comps.forEach((c, i) => {
      const it = el('div', 'bcm-card ec-item' + (c.enabled === false ? ' ec-off' : ''));
      it.style.margin = '10px 0 0';
      const t = el('div', 't');
      t.append(el('b', '', c.name || c.tag));
      const sw = el('label', 'ec-sw');
      const cb = el('input') as HTMLInputElement; cb.type = 'checkbox'; cb.checked = c.enabled !== false;
      cb.addEventListener('change', () => save(comps.map((x, j) => (j === i ? { ...x, enabled: cb.checked } : x)), cb.checked ? '봇카드에 넣었어요.' : '봇카드에서 뺐어요 (설정은 남아 있어요).'));
      sw.append(cb, doc.createTextNode(cb.checked ? '사용 중' : '제외됨'));
      t.append(sw);
      const meta = el('div', 'ec-meta');
      meta.innerHTML = '블록 <span class="ec-tag">```' + esc(c.tag) + '</span>' + (c.command ? ' · 명령어 <span class="ec-tag">' + esc(c.command) + '</span>' : '') + ((BUILTIN_BODIES as any)[c.tag] ? ' · 기본 디자인 대체' : '');
      const btns = el('div', 'bcm-row');
      const eb = el('button', 'ec-ib', '편집') as HTMLButtonElement; eb.addEventListener('click', () => { editing = i; draft = { ...c }; render(); });
      const db = el('button', 'ec-ib', '삭제') as HTMLButtonElement; db.style.color = 'var(--lumiverse-danger,#e66)';
      db.addEventListener('click', () => { if (view.confirm && !view.confirm('"' + (c.name || c.tag) + '" 을(를) 봇카드에서 완전히 지울까요?')) return; save(comps.filter((_, j) => j !== i), '삭제했어요.'); });
      btns.append(eb, db);
      it.append(t, meta, btns);
      listCard.append(it);
    });
    wrap.append(listCard);

    // AI로 만들기
    const ai = el('div', 'bcm-card');
    ai.append(el('div', 'bcm-sect', '✨ AI로 만들기'));
    ai.append(el('div', 'bcm-secs', '필요한 UI를 말로 적으면 연결된 AI가 데이터 형식·명령어·JSX 코드까지 한 번에 만들어요. 봇카드 설정도 참고해요.'));
    const req = el('textarea') as HTMLTextAreaElement;
    req.placeholder = '예) MMORPG 상태창. 레벨, HP/MP 바, 골드, 장비 슬롯 4칸, 최근 획득 아이템. 명령어는 !상태';
    req.rows = 3;
    const gb = el('button', 'bcm-btn pri', '✨ 자동 생성') as HTMLButtonElement;
    gb.style.marginTop = '8px';
    gb.addEventListener('click', async () => {
      const c = await aiGen(req.value, null, gb);
      if (!c) return;
      draft = { ...c, enabled: true }; editing = -1; render();
      toast('만들었어요! 미리보기 확인 후 저장하세요.');
    });
    ai.append(req, gb);
    wrap.append(ai);

    // 직접 / 기본 템플릿
    const man = el('div', 'bcm-card');
    man.append(el('div', 'bcm-sect', '직접 만들기'));
    const r2 = el('div', 'bcm-row'); r2.style.marginTop = '8px';
    const base = el('select') as HTMLSelectElement;
    for (const k of Object.keys(BUILTIN_BODIES)) base.append(new Option('기본: ' + NAMES[k] + ' (' + k + ')', k));
    const cp = el('button', 'ec-ib', '가져오기') as HTMLButtonElement;
    cp.addEventListener('click', () => {
      const k = base.value;
      draft = { name: NAMES[k] + ' (수정본)', tag: k, command: '', instruction: '', sample: (BUILTIN_SAMPLES as any)[k] || '', code: String((BUILTIN_BODIES as any)[k]).trim() + '\n', enabled: true };
      editing = -1; render();
    });
    r2.append(base, cp);
    const nb = el('button', 'bcm-btn sec', '＋ 빈 컴포넌트') as HTMLButtonElement; nb.style.marginTop = '8px';
    nb.addEventListener('click', () => {
      draft = { name: '', tag: '', command: '', instruction: '', sample: '', enabled: true, code: "function App(){\n  return <div style={{padding:14,borderRadius:12,background:'#17121f',color:'#eee'}}>{RAW}</div>;\n}\n" };
      editing = -1; render();
    });
    man.append(r2, nb, el('div', 'bcm-hint', '기본 명령어(!카톡 · !훔쳐보기 카톡 · !검색 · !슬쩍검색)는 JSX 러너에 항상 켜져 있어요. 같은 블록 이름(kakao 등)으로 저장하면 이 캐릭터에서만 디자인이 바뀌어요.'));
    wrap.append(man);
  }

  // ---- 편집 화면 ----
  function renderEditor() {
    const c = draft || {};
    const head = el('div', 'bcm-row'); head.style.justifyContent = 'space-between'; head.style.marginBottom = '10px';
    const back = el('button', 'ec-ib', '← 목록') as HTMLButtonElement;
    back.addEventListener('click', () => { editing = null; draft = null; render(); });
    head.append(back, el('b', '', editing === -1 ? '새 컴포넌트 · ' + charName : '컴포넌트 편집 · ' + charName));
    wrap.append(head);

    const card = el('div', 'bcm-card');
    const field = (label: string, node: HTMLElement, hint?: string) => {
      card.append(el('div', 'bcm-lbl', label)); if (hint) card.append(el('div', 'bcm-hint', hint)); card.append(node);
      const g = el('div'); g.style.height = '10px'; card.append(g);
    };
    const inp = (v: string, ph: string) => { const i = el('input') as HTMLInputElement; i.type = 'text'; i.value = v || ''; i.placeholder = ph; return i; };
    const ta = (v: string, cls: string, ph = '') => { const t = el('textarea', cls) as HTMLTextAreaElement; t.value = v || ''; t.placeholder = ph; t.spellcheck = false; return t; };
    const fName = inp(c.name, '예: AMO 상태창');
    const fTag = inp(c.tag, '예: status');
    const fCmd = inp(c.command, '예: !상태 (없어도 돼요)');
    const fIns = ta(c.instruction, 'ec-ins', 'Show the status. Lines: #name <name> / hp|<now>|<max> …');
    const fSample = ta(c.sample, 'ec-sample');
    const fCode = ta(c.code, 'ec-code');
    field('이름', fName);
    field('블록 이름', fTag, '모델이 ```이 이름 으로 출력하면 이 컴포넌트로 그려져요. 영문 소문자·숫자·-·_');
    field('명령어', fCmd, '채팅에 이 명령어를 보내면 JSX 러너가 아래 형식 지시를 그 턴에 붙여요. {arg} = 명령어 뒤에 쓴 말');
    field('형식 지시 (모델에게 전달)', fIns);
    field('샘플 데이터 (미리보기용)', fSample);
    field('JSX 코드', fCode, 'function App() 필수 · RAW(블록 내용) · D(파싱 결과) · Phone · Scroll · Avatar · Bubbles · Room 사용 가능');
    wrap.append(card);

    const read = () => ({ ...(draft || {}), name: fName.value.trim(), tag: fTag.value.trim().toLowerCase(), command: fCmd.value.trim(), instruction: fIns.value, sample: fSample.value, code: fCode.value });

    const fix = el('div', 'bcm-card');
    fix.append(el('div', 'bcm-sect', '✨ AI로 고치기'));
    const fixReq = el('textarea') as HTMLTextAreaElement; fixReq.rows = 2; fixReq.placeholder = '예) 배경을 어두운 보라색으로, HP 바에 애니메이션 추가';
    const fixBtn = el('button', 'bcm-btn sec', '✨ 이대로 고쳐 줘') as HTMLButtonElement; fixBtn.style.marginTop = '8px';
    fixBtn.addEventListener('click', async () => {
      const cur = read();
      const r = await aiGen(fixReq.value, cur, fixBtn);
      if (!r) return;
      draft = { ...cur, ...r, tag: cur.tag || r.tag, command: cur.command || r.command, id: cur.id };
      render(); toast('고쳤어요. 미리보기로 확인하세요.');
    });
    fix.append(fixReq, fixBtn);
    wrap.append(fix);

    const box = el('div', 'ec-prev');
    const bar = el('div', 'bcm-btn2');
    const pv = el('button', 'bcm-btn sec', '👀 미리보기') as HTMLButtonElement;
    const sv = el('button', 'bcm-btn pri', '💾 봇카드에 저장') as HTMLButtonElement;
    pv.addEventListener('click', () => { draft = read(); preview(box, draft); });
    sv.addEventListener('click', () => {
      const f = read();
      if (!TAG_RE.test(f.tag) || ['jsx', 'tsx', 'react'].includes(f.tag)) { toast('블록 이름은 영문 소문자로 시작하고 소문자·숫자·-·_ 만 쓸 수 있어요 (jsx·tsx·react 제외).'); return; }
      if (f.command && !f.command.startsWith('!')) { toast('명령어는 ! 로 시작해야 해요.'); return; }
      if (!/function\s+App\s*\(/.test(f.code)) { toast('JSX 코드에 function App() 이 있어야 해요.'); return; }
      const list = comps.slice();
      if (list.some((x, j) => x.tag === f.tag && j !== editing)) { toast('블록 이름 "' + f.tag + '" 은 이미 다른 컴포넌트가 쓰고 있어요.'); return; }
      if (editing !== null && editing >= 0) list[editing] = f; else list.push(f);
      save(list, '✅ 봇카드에 저장했어요!');
    });
    bar.append(pv, sv);
    wrap.append(bar, box);
    if (editing === -1 && draft && draft.code) preview(box, draft);
  }

  function esc(t: any) { return String(t == null ? '' : t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[ch]); }

  function render() {
    wrap.innerHTML = '';
    if (editing !== null && charId) renderEditor(); else renderList();
  }

  let opened = false;
  async function open() {
    const want = currentCharId();
    if (!opened || !chars.length) { await loadChars(); opened = true; }
    if (want && want !== charId) await loadComps(want);
    else render();
  }

  return { el: wrap, open, destroy: () => view.removeEventListener('message', onMsg) };
}
