/*!
 * 엔키폼 — 🧠 기억 탭
 * (1) 자동 기억 보기: 루미버스 메모리 코텍스가 쌓은 인물·사물, 관계, 줄거리, 지난 답변 때 떠올린 기억
 * (2) 기억 노트: 내가 적은 사실/정정을 일정 주기로 프롬프트에 보조 삽입 (백엔드 인터셉터)
 */

type Send = (type: string, extra: any) => Promise<any>;

export const MEM_CSS = `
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

const TYPE_KO: Record<string, string> = { character: '인물', location: '장소', item: '물건', faction: '세력', concept: '개념', event: '사건' };
const STATUS_KO: Record<string, string> = { active: '활성', inactive: '퇴장', deceased: '사망', destroyed: '파괴', unknown: '불명' };
const REL_KO: Record<string, string> = {
  ally: '동료', enemy: '적', rival: '라이벌', lover: '연인', romantic: '연인', family: '가족', friend: '친구', mentor: '스승', student: '제자',
  member_of: '소속', owns: '소유', owner: '소유', located_in: '위치', parent: '부모', child: '자식', sibling: '형제', employer: '고용', employee: '고용됨',
  knows: '아는 사이', protects: '보호', serves: '섬김', other: '기타',
};

export function createMemoryPanel(doc: Document, send: Send, toast: (m: string) => void) {
  const el = (t: string, cls?: string, txt?: string) => { const e = doc.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e as HTMLElement; };
  const wrap = el('div', 'em');

  // 채팅 선택
  const chatRow = el('div', 'em-chat');
  const chatSel = el('select') as HTMLSelectElement;
  const reload = el('button', 'em-ib', '↻') as HTMLButtonElement; reload.title = '새로고침';
  chatRow.append(chatSel, reload);
  const stats = el('div', 'em-stats');
  const warn = el('div', 'em-warn'); warn.style.display = 'none';
  const tabs = el('div', 'em-tabs');
  const body = el('div', 'em-body');
  wrap.append(chatRow, stats, warn, tabs, body);

  type Tab = 'notes' | 'ents' | 'rels' | 'arcs' | 'recent';
  const TABS: Array<[Tab, string]> = [['notes', '📌 기억 노트'], ['ents', '🧩 인물·사물'], ['rels', '🔗 관계'], ['arcs', '📖 줄거리'], ['recent', '🔎 최근 참고']];
  let tab: Tab = 'notes';
  const tabBtns: Record<string, HTMLButtonElement> = {};
  for (const [k, label] of TABS) {
    const b = el('button', k === tab ? 'on' : '', label) as HTMLButtonElement;
    b.addEventListener('click', () => { tab = k; for (const kk in tabBtns) tabBtns[kk].className = kk === k ? 'on' : ''; render(); });
    tabBtns[k] = b; tabs.append(b);
  }

  let chats: any[] = [];
  let chatId = '';
  let data: any = null;
  let loading = false;
  const openEnts = new Set<string>();
  let entQuery = '';
  let draftKind: 'note' | 'fix' = 'note';
  let draftText = '';

  function currentChatFromUrl(): string {
    const m = (location.pathname || '').match(/\/chat\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function loadChats() {
    const r = await send('mem_chats', {});
    if (r.type !== 'mem_chats') { body.innerHTML = ''; body.append(el('div', 'em-empty', r.message || '채팅 목록을 불러오지 못했어요.')); return false; }
    chats = r.chats || [];
    return true;
  }
  function fillChatSel() {
    chatSel.innerHTML = '';
    const urlId = currentChatFromUrl();
    if (!chats.length) { const o = el('option', '', '채팅이 아직 없어요') as HTMLOptionElement; o.value = ''; chatSel.append(o); return; }
    for (const c of chats) {
      const o = el('option') as HTMLOptionElement; o.value = c.id;
      o.textContent = (c.id === urlId ? '💬 지금 채팅 · ' : '') + (c.character || '캐릭터') + (c.name ? ' — ' + c.name : '');
      chatSel.append(o);
    }
    chatSel.value = chatId && chats.some((c) => c.id === chatId) ? chatId : chats[0].id;
  }

  async function open() {
    const urlId = currentChatFromUrl();
    if (!chats.length || (urlId && !chats.some((c) => c.id === urlId))) {
      body.innerHTML = ''; body.append(el('div', 'em-empty', '채팅 목록을 불러오는 중…'));
      if (!(await loadChats())) return;
    }
    if (urlId && chats.some((c) => c.id === urlId)) chatId = urlId;
    if (!chatId && chats.length) chatId = chats[0].id;
    fillChatSel();
    if (chatId) await loadMem(); else { body.innerHTML = ''; body.append(el('div', 'em-empty', '대화를 시작하면 여기서 그 채팅의 기억을 볼 수 있어요.')); }
  }

  async function loadMem() {
    if (!chatId || loading) return;
    loading = true;
    body.innerHTML = ''; body.append(el('div', 'em-empty', '기억을 불러오는 중…'));
    const r = await send('mem_load', { chatId });
    loading = false;
    if (r.type !== 'mem') { body.innerHTML = ''; body.append(el('div', 'em-empty', r.message || '불러오지 못했어요.')); return; }
    data = r;
    renderStats();
    render();
  }

  function renderStats() {
    stats.innerHTML = '';
    const add = (label: string, n: any) => { const s = el('span', 'em-stat'); s.append(doc.createTextNode(label + ' ')); const b = el('b', '', String(n)); s.append(b); stats.append(s); };
    add('노트', (data.notes || []).filter((n: any) => n.on).length);
    add('인물·사물', (data.entities || []).length);
    add('관계', (data.relations || []).length);
    add('줄거리', (data.arcs || []).length);
    if (data.chunkCount) add('기억 조각', data.chunkCount);
    const w: string[] = [];
    if (data.noMem) w.push(data.noMem);
    if (data.interceptor === false) w.push('interceptor 권한이 꺼져 있어 기억 노트가 프롬프트에 들어가지 않아요. 확장 설정에서 허용해 주세요.');
    warn.style.display = w.length ? '' : 'none'; warn.textContent = w.join('\n');
  }

  // ---- 노트 ----
  async function saveNotes(notes: any[], settings?: any, msg?: string) {
    const r = await send('mem_notes_save', { chatId, notes, settings: settings || data.settings });
    if (r.type !== 'mem_notes') { toast(r.message || '저장하지 못했어요'); return false; }
    data.notes = r.notes; data.settings = r.settings; data.preview = r.preview;
    renderStats(); if (tab === 'notes') render();
    if (msg) toast(msg);
    return true;
  }
  function noteBlockPreview(): string {
    const ns = (data.notes || []).filter((n: any) => n.on);
    if (!ns.length) return '';
    const fx = ns.filter((n: any) => n.kind === 'fix'), pl = ns.filter((n: any) => n.kind !== 'fix');
    const L = ['[기억 노트 — 이 이야기에서 지금까지 확정된 사실. 자연스럽게 반영하고, 아래 내용과 어긋나게 서술하지 말 것]'];
    if (fx.length) { L.push('■ 바로잡은 사실 (이전 기억보다 우선)'); fx.forEach((n: any) => L.push('- ' + n.text)); }
    if (pl.length) { L.push('■ 기억해 둘 것'); pl.forEach((n: any) => L.push('- ' + n.text)); }
    return L.join('\n');
  }
  function autosize(t: HTMLTextAreaElement) { t.style.height = 'auto'; t.style.height = Math.max(76, t.scrollHeight + 2) + 'px'; }

  function renderNotes() {
    const add = el('div', 'em-box em-add');
    add.append(el('div', 'em-h', '✍️ 새 기억 노트'));
    add.append(el('div', 'em-sub', 'AI가 자꾸 잊거나 틀리게 기억하는 걸 적어 두면, 답변을 만들 때마다 프롬프트에 몰래 넣어 줘요. 「바로잡기」는 자동 기억보다 우선해요.'));
    const ta = el('textarea') as HTMLTextAreaElement;
    ta.placeholder = draftKind === 'fix' ? '예) 제르델은 녹턴의 이름을 이미 알고 있다 (모르는 척 X)' : '예) 녹턴은 수인 보호센터의 보호사, 제르델의 담당이다';
    ta.value = draftText; ta.style.marginTop = '10px';
    ta.addEventListener('input', () => { draftText = ta.value; autosize(ta); });
    const row = el('div', 'em-row');
    const kseg = el('div', 'em-seg2');
    const kNote = el('button', draftKind === 'note' ? 'on' : '', '📌 기억') as HTMLButtonElement;
    const kFix = el('button', draftKind === 'fix' ? 'on' : '', '🛠 바로잡기') as HTMLButtonElement;
    kNote.addEventListener('click', () => { draftKind = 'note'; kNote.className = 'on'; kFix.className = ''; ta.placeholder = '예) 녹턴은 수인 보호센터의 보호사, 제르델의 담당이다'; });
    kFix.addEventListener('click', () => { draftKind = 'fix'; kFix.className = 'on'; kNote.className = ''; ta.placeholder = '예) 제르델은 녹턴의 이름을 이미 알고 있다 (모르는 척 X)'; });
    kseg.append(kNote, kFix);
    const addBtn = el('button', 'bcm-btn pri', '추가') as HTMLButtonElement;
    addBtn.style.width = 'auto'; addBtn.style.marginLeft = 'auto'; addBtn.style.fontSize = '14px'; addBtn.style.padding = '9px 18px';
    addBtn.addEventListener('click', async () => {
      const lines = ta.value.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
      if (!lines.length) { ta.focus(); return; }
      const now = Date.now();
      const notes = (data.notes || []).concat(lines.map((t, i) => ({ id: (now + i).toString(36), text: t, on: true, kind: draftKind, created: now + i })));
      addBtn.disabled = true;
      if (await saveNotes(notes, undefined, '기억 노트를 추가했어요')) { draftText = ''; }
      addBtn.disabled = false;
    });
    row.append(kseg, addBtn);
    add.append(ta, row);
    requestAnimationFrame(() => autosize(ta));

    const list = el('div', 'em-box');
    const hh = el('div', 'em-h', '📚 이 채팅의 기억 노트');
    list.append(hh);
    const notes: any[] = data.notes || [];
    if (!notes.length) list.append(el('div', 'em-empty', '아직 노트가 없어요.\n인물·사물 탭에서 틀린 기억 옆 「바로잡기」를 눌러도 여기로 와요.'));
    const listInner = el('div');
    notes.forEach((n, i) => {
      const row2 = el('div', 'em-note' + (n.on ? '' : ' off'));
      const sw = el('label', 'em-sw'); const cb = el('input') as HTMLInputElement; cb.type = 'checkbox'; cb.checked = !!n.on; sw.append(cb, el('span'));
      cb.addEventListener('change', () => { const ns = notes.slice(); ns[i] = { ...n, on: cb.checked }; saveNotes(ns, undefined, cb.checked ? '노트를 켰어요' : '노트를 껐어요'); });
      const t = el('div', 't');
      t.append(el('span', 'em-kind ' + (n.kind === 'fix' ? 'fix' : 'note'), n.kind === 'fix' ? '바로잡기' : '기억'));
      t.append(doc.createTextNode(n.text));
      const acts = el('div', 'em-acts');
      const ed = el('button', '', '✏️') as HTMLButtonElement; ed.title = '수정';
      const del = el('button', '', '🗑') as HTMLButtonElement; del.title = '삭제';
      ed.addEventListener('click', () => {
        const ta2 = el('textarea') as HTMLTextAreaElement; ta2.value = n.text;
        const ok = el('button', 'bcm-btn pri', '저장') as HTMLButtonElement; ok.style.cssText = 'width:auto;font-size:13px;padding:7px 14px';
        const cancel = el('button', 'bcm-btn sec', '취소') as HTMLButtonElement; cancel.style.cssText = 'font-size:13px;padding:7px 14px';
        const box = el('div'); box.style.flex = '1';
        const r3 = el('div', 'em-row'); r3.style.justifyContent = 'flex-end'; r3.append(cancel, ok);
        box.append(ta2, r3);
        t.replaceWith(box); acts.style.display = 'none';
        requestAnimationFrame(() => { autosize(ta2); ta2.focus(); });
        ta2.addEventListener('input', () => autosize(ta2));
        cancel.addEventListener('click', () => render());
        ok.addEventListener('click', () => { const v = ta2.value.trim(); if (!v) return; const ns = notes.slice(); ns[i] = { ...n, text: v }; saveNotes(ns, undefined, '수정했어요'); });
      });
      del.addEventListener('click', () => {
        if (!confirmInline(del)) return;
        const ns = notes.slice(); ns.splice(i, 1); saveNotes(ns, undefined, '노트를 지웠어요');
      });
      acts.append(ed, del);
      row2.append(sw, t, acts);
      listInner.append(row2);
    });
    list.append(listInner);

    const opt = el('div', 'em-box');
    opt.append(el('div', 'em-h', '⏱ 넣는 주기'));
    opt.append(el('div', 'em-sub', '자주 넣을수록 잘 기억하지만 토큰을 더 써요. 「바로잡기」 노트는 주기와 상관없이 매 턴 들어가요.'));
    const r4 = el('div', 'em-row');
    const sel = el('select') as HTMLSelectElement;
    for (const [v, l] of [[1, '매 턴'], [2, '2턴마다'], [3, '3턴마다'], [5, '5턴마다'], [10, '10턴마다']] as Array<[number, string]>) {
      const o = el('option', '', l) as HTMLOptionElement; o.value = String(v); sel.append(o);
    }
    sel.value = String((data.settings && data.settings.every) || 1);
    sel.addEventListener('change', () => saveNotes(data.notes || [], { every: Number(sel.value) }, '주기를 바꿨어요'));
    r4.append(sel);
    const pv = el('button', 'bcm-btn sec', '👀 들어가는 내용 보기') as HTMLButtonElement; pv.style.cssText = 'font-size:13px;padding:8px 12px';
    const pre = el('div', 'em-pre'); pre.style.display = 'none';
    pv.addEventListener('click', () => { const t = noteBlockPreview(); pre.textContent = t || '(켜진 노트가 없어서 아무것도 안 들어가요)'; pre.style.display = pre.style.display === 'none' ? '' : 'none'; });
    r4.append(pv);
    opt.append(r4, pre);

    body.append(add, list, opt);
  }

  // 두 번 눌러 확인
  function confirmInline(btn: HTMLButtonElement): boolean {
    if (btn.dataset.arm === '1') return true;
    btn.dataset.arm = '1'; const o = btn.textContent; btn.textContent = '❗'; btn.title = '한 번 더 누르면 삭제';
    setTimeout(() => { btn.dataset.arm = ''; btn.textContent = o; }, 2200);
    return false;
  }

  function goFix(text: string) {
    draftKind = 'fix'; draftText = text;
    tab = 'notes'; for (const k in tabBtns) tabBtns[k].className = k === 'notes' ? 'on' : '';
    render();
    setTimeout(() => { const ta = body.querySelector('textarea') as HTMLTextAreaElement | null; if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 30);
  }

  // ---- 인물·사물 ----
  function renderEnts() {
    const box = el('div', 'em-box');
    const ents: any[] = data.entities || [];
    if (!ents.length) {
      box.append(el('div', 'em-empty', data.noMem ? '자동 기억을 볼 수 없어요.' : '아직 쌓인 인물·사물 기억이 없어요.\n루미버스 설정에서 「메모리 코텍스」가 켜져 있으면 대화가 쌓일수록 여기에 생겨요.'));
    } else {
      const q = el('input', 'em-search') as HTMLInputElement; q.type = 'search'; q.placeholder = '이름·사실 검색'; q.value = entQuery;
      box.append(q);
      const list = el('div');
      const draw = () => {
        list.innerHTML = '';
        const qq = entQuery.trim().toLowerCase();
        const shown = ents.filter((e) => !qq || (e.name + ' ' + e.aliases.join(' ') + ' ' + e.description + ' ' + e.facts.join(' ')).toLowerCase().includes(qq));
        if (!shown.length) list.append(el('div', 'em-empty', '검색 결과가 없어요.'));
        for (const e of shown) list.append(entCard(e));
      };
      q.addEventListener('input', () => { entQuery = q.value; draw(); });
      draw();
      box.append(list);
    }
    body.append(box);
    if (!data.noMem) body.append(newEntBox());
  }

  function entCard(e: any): HTMLElement {
    const c = el('div', 'em-ent' + (openEnts.has(e.id) ? ' open' : ''));
    const h = el('div', 'em-ent-h');
    h.append(el('span', 'chev', '›'), el('span', 'n', e.name));
    h.append(el('span', 'em-badge', TYPE_KO[e.type] || e.type || '기타'));
    if (e.status && e.status !== 'active') h.append(el('span', 'em-badge' + (e.status === 'deceased' || e.status === 'destroyed' ? ' dead' : ''), STATUS_KO[e.status] || e.status));
    if (e.mentions) h.append(el('span', 'em-badge', e.mentions + '회'));
    h.addEventListener('click', () => { if (openEnts.has(e.id)) openEnts.delete(e.id); else openEnts.add(e.id); c.classList.toggle('open'); });
    const b = el('div', 'em-ent-b');
    if (e.aliases && e.aliases.length) b.append(el('div', 'em-sub', '다른 이름: ' + e.aliases.join(', ')));
    if (e.description) b.append(el('div', 'em-desc', e.description));
    if (!e.facts.length) b.append(el('div', 'em-sub', '기억된 사실이 아직 없어요.'));
    for (const f of e.facts) {
      const r = el('div', 'em-fact');
      r.append(el('span', 'd', '•'), el('span', 'x', f));
      const fx = el('button', 'em-fix', '바로잡기') as HTMLButtonElement;
      fx.addEventListener('click', () => goFix(e.name + ': 「' + f + '」는 틀림 → '));
      r.append(fx);
      b.append(r);
    }
    const inl = el('div', 'em-inl');
    const inp = el('input') as HTMLInputElement; inp.type = 'text'; inp.placeholder = '이 인물에 사실 추가 (자동 기억에 저장)';
    const ab = el('button', 'bcm-btn sec', '추가') as HTMLButtonElement;
    const doAdd = async () => {
      const v = inp.value.trim(); if (!v) return;
      ab.disabled = true;
      const r = await send('mem_fact_add', { chatId, entityId: e.id, facts: [v] });
      ab.disabled = false;
      if (r.type !== 'mem_ok') { toast(r.message || '추가하지 못했어요'); return; }
      e.facts = e.facts.concat([v]).slice(-20); openEnts.add(e.id); toast('자동 기억에 사실을 넣었어요'); render();
    };
    ab.addEventListener('click', doAdd);
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !(ev as any).isComposing) doAdd(); });
    inl.append(inp, ab);
    b.append(inl);
    const r2 = el('div', 'em-row');
    r2.append(el('span', 'em-sub', '상태'));
    const st = el('select') as HTMLSelectElement;
    for (const k of ['active', 'inactive', 'deceased', 'destroyed', 'unknown']) { const o = el('option', '', STATUS_KO[k]) as HTMLOptionElement; o.value = k; st.append(o); }
    st.value = e.status || 'active';
    st.addEventListener('change', async () => {
      const r = await send('mem_status', { entityId: e.id, status: st.value });
      if (r.type !== 'mem_ok') { toast(r.message || '바꾸지 못했어요'); st.value = e.status; return; }
      e.status = st.value; toast('상태를 바꿨어요'); render();
    });
    r2.append(st);
    const fixAll = el('button', 'em-fix', '이 인물 바로잡기 노트') as HTMLButtonElement; fixAll.style.marginLeft = 'auto';
    fixAll.addEventListener('click', () => goFix(e.name + ': '));
    r2.append(fixAll);
    b.append(r2);
    c.append(h, b);
    return c;
  }

  function newEntBox(): HTMLElement {
    const box = el('div', 'em-box');
    box.append(el('div', 'em-h', '➕ 기억에 직접 추가'));
    box.append(el('div', 'em-sub', 'AI가 아직 못 잡은 인물·장소·물건을 자동 기억에 넣어요. 사실은 한 줄에 하나씩.'));
    const r = el('div', 'em-row');
    const nm = el('input') as HTMLInputElement; nm.type = 'text'; nm.placeholder = '이름'; nm.style.flex = '1'; nm.style.minWidth = '0';
    const tp = el('select') as HTMLSelectElement;
    for (const k of Object.keys(TYPE_KO)) { const o = el('option', '', TYPE_KO[k]) as HTMLOptionElement; o.value = k; tp.append(o); }
    r.append(nm, tp);
    const fa = el('textarea') as HTMLTextAreaElement; fa.placeholder = '사실 (한 줄에 하나)'; fa.style.marginTop = '8px'; fa.style.minHeight = '64px';
    const btn = el('button', 'bcm-btn pri', '자동 기억에 추가') as HTMLButtonElement; btn.style.marginTop = '8px';
    btn.addEventListener('click', async () => {
      if (!nm.value.trim()) { nm.focus(); return; }
      btn.disabled = true;
      const res = await send('mem_entity_add', { chatId, name: nm.value.trim(), etype: tp.value, facts: fa.value });
      btn.disabled = false;
      if (res.type !== 'mem_ok') { toast(res.message || '추가하지 못했어요'); return; }
      toast('자동 기억에 추가했어요'); loadMem();
    });
    box.append(r, fa, btn);
    return box;
  }

  // ---- 관계 ----
  function renderRels() {
    const box = el('div', 'em-box');
    const rels: any[] = data.relations || [];
    if (!rels.length) box.append(el('div', 'em-empty', '아직 기억된 관계가 없어요.'));
    for (const r of rels) {
      const row = el('div', 'em-rel');
      row.append(el('span', 'a', r.source), el('span', 'em-sub', '→'));
      const lab = (REL_KO[r.type] || r.type || '관계') + (r.label ? ' · ' + r.label : '');
      row.append(el('span', 'l' + (r.sentiment > 0.15 ? ' pos' : r.sentiment < -0.15 ? ' neg' : ''), lab));
      row.append(el('span', 'em-sub', '→'), el('span', 'a', r.target));
      const fx = el('button', 'em-fix', '바로잡기') as HTMLButtonElement; fx.style.marginLeft = 'auto';
      fx.addEventListener('click', () => goFix(r.source + ' → ' + r.target + ' 관계: 「' + lab + '」는 틀림 → '));
      row.append(fx);
      box.append(row);
    }
    body.append(box);
  }

  // ---- 줄거리 ----
  function renderArcs() {
    const box = el('div', 'em-box');
    const arcs: any[] = data.arcs || [];
    if (!arcs.length) box.append(el('div', 'em-empty', '아직 정리된 줄거리가 없어요.\n대화가 길어지면 루미버스가 자동으로 장(章)별 요약을 만들어요.'));
    for (const a of arcs) {
      const d = el('div', 'em-arc');
      d.append(el('div', 'tt', (a.tier > 1 ? '📚 ' : '📖 ') + (a.title || '이야기 요약')));
      d.append(el('div', 'ss', a.summary));
      const meta: string[] = [];
      if (a.range && a.range[0] != null) meta.push('메시지 ' + (Number(a.range[0]) + 1) + '~' + (Number(a.range[1]) + 1));
      if (a.tier > 1) meta.push('큰 줄기');
      if (meta.length) d.append(el('div', 'mm', meta.join(' · ')));
      const fx = el('button', 'em-fix', '바로잡기') as HTMLButtonElement; fx.style.marginTop = '6px';
      fx.addEventListener('click', () => goFix('줄거리 정정: '));
      d.append(fx);
      box.append(d);
    }
    body.append(box);
    if (!data.noMem) {
      const run = el('button', 'bcm-btn sec', '🧹 지금 줄거리 정리 돌리기') as HTMLButtonElement; run.style.width = '100%';
      run.addEventListener('click', async () => {
        run.disabled = true;
        const r = await send('mem_consolidate', { chatId });
        run.disabled = false;
        toast(r.type === 'mem_ok' ? '정리를 시작했어요. 잠시 뒤 ↻ 를 눌러 주세요' : (r.message || '실행하지 못했어요'));
      });
      body.append(run);
    }
  }

  // ---- 최근 참고 ----
  function renderRecent() {
    const box = el('div', 'em-box');
    box.append(el('div', 'em-h', '🔎 지난 답변 때 AI가 떠올린 기억'));
    const c = data.cached;
    if (!c || (!c.memories.length && !c.arc)) {
      box.append(el('div', 'em-empty', '최근 기록이 없어요.\n이 채팅에서 답변을 한 번 받은 뒤(5분 안에) 다시 열어 보세요.'));
    } else {
      if (c.arc) { const a = el('div', 'em-desc'); a.textContent = '지금 흐름: ' + c.arc; box.append(a); }
      const top = Math.max(0.0001, ...c.memories.map((m: any) => m.score));
      for (const m of c.memories) {
        const d = el('div', 'em-mem');
        d.append(el('div', '', m.content));
        const meta: string[] = [];
        if (m.range && m.range[0] != null) meta.push('메시지 ' + (Number(m.range[0]) + 1) + '~' + (Number(m.range[1]) + 1));
        if (m.entities && m.entities.length) meta.push(m.entities.slice(0, 4).join(', '));
        if (meta.length) d.append(el('div', 'em-sub', meta.join(' · ')));
        const bar = el('div', 'em-bar'); const i = el('i'); i.style.width = Math.round((m.score / top) * 100) + '%'; bar.append(i); d.append(bar);
        box.append(d);
      }
    }
    body.append(box);
  }

  function render() {
    body.innerHTML = '';
    if (!data) return;
    if (tab === 'notes') renderNotes();
    else if (tab === 'ents') renderEnts();
    else if (tab === 'rels') renderRels();
    else if (tab === 'arcs') renderArcs();
    else renderRecent();
  }

  chatSel.addEventListener('change', () => { chatId = chatSel.value; draftText = ''; openEnts.clear(); entQuery = ''; loadMem(); });
  reload.addEventListener('click', async () => { await loadChats(); fillChatSel(); chatId = chatSel.value || chatId; loadMem(); });

  return { el: wrap, open };
}
