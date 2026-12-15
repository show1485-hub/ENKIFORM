/*!
 * 봇카드 제작 도우미 — frontend
 * 드로어 탭 + 입력바 액션으로 여는 봇카드 편집 패널.
 * 이식(붙여넣기/이미지 → 자동 분류) · 제작(연결된 AI로 필드 생성) → 루미버스 캐릭터 저장.
 */

type Ctx = any;

const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9" r="2.4"/><path d="M8 16c.8-1.8 2.2-2.6 4-2.6S15.2 14.2 16 16M8 20.5h8"/></svg>';

const CSS = `
.bcm{font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;color:var(--lumiverse-text,#e7e9ee);padding:12px 12px 28px;max-width:560px;margin:0 auto}
.bcm *{box-sizing:border-box}
.bcm-seg{display:flex;background:var(--lumiverse-surface,#1c2029);border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;padding:3px;margin-bottom:14px}
.bcm-seg button{flex:1;border:0;background:transparent;color:var(--lumiverse-text-muted,#9aa3ae);font:inherit;font-weight:700;padding:9px 0;border-radius:9px;cursor:pointer}
.bcm-seg button.on{background:var(--lumiverse-primary,#7c6cf0);color:#fff}
.bcm-card{background:var(--lumiverse-surface,#1c2029);border:1px solid var(--lumiverse-border,#333a47);border-radius:12px;padding:12px;margin-bottom:12px}
.bcm-top{margin-bottom:14px}
.bcm-lbl{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;font-weight:700;color:var(--lumiverse-text-muted,#9aa3ae);margin:0 2px 5px}
.bcm input[type=text],.bcm textarea{width:100%;background:var(--lumiverse-bg,#12151c);color:var(--lumiverse-text,#e7e9ee);border:1px solid var(--lumiverse-border,#333a47);border-radius:9px;padding:9px 11px;font:inherit;font-size:14px;resize:vertical}
.bcm textarea{min-height:60px;line-height:1.5}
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

const FIELDS: Array<{ k: string; label: string; ta: boolean; ai: boolean; ph?: string }> = [
  { k: 'name', label: '이름 *', ta: false, ai: false, ph: '캐릭터 이름' },
  { k: 'description', label: '설명 / 외형 / 배경', ta: true, ai: true },
  { k: 'personality', label: '성격', ta: true, ai: true },
  { k: 'scenario', label: '시나리오 / 세계관', ta: true, ai: true },
  { k: 'first_mes', label: '첫 메시지', ta: true, ai: true },
  { k: 'mes_example', label: '예시 대화', ta: true, ai: true },
  { k: 'tags', label: '태그 (쉼표로 구분)', ta: false, ai: false, ph: '판타지, 모험' },
  { k: 'alternate_greetings', label: '대체 첫 메시지 (줄바꿈 구분)', ta: true, ai: false },
  { k: 'creator_notes', label: '제작자 노트', ta: true, ai: false },
];

export function setup(ctx: Ctx) {
  const doc = document;
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.appendChild(style);

  const card: any = {};
  let image: { b64: string; mime: string; filename: string } | null = null;
  let mode: 'import' | 'create' = 'import';
  let reqSeq = 0;
  const pending: Record<string, (p: any) => void> = {};
  const inputs: Record<string, HTMLInputElement | HTMLTextAreaElement> = {};

  const el = (t: string, cls?: string, txt?: string) => { const e = doc.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e as HTMLElement; };

  function bytesToB64(bytes: Uint8Array): string {
    let bin = ''; const ch = 0x8000;
    for (let i = 0; i < bytes.length; i += ch) bin += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes.subarray(i, i + ch)) as any);
    return btoa(bin);
  }

  // ---- root UI ----
  const root = el('div', 'bcm');

  const seg = el('div', 'bcm-seg');
  const segImport = el('button', 'on', '이식') as HTMLButtonElement;
  const segCreate = el('button', '', '제작') as HTMLButtonElement;
  seg.append(segImport, segCreate);

  // 모드별 상단 영역
  const top = el('div', 'bcm-top');

  // 이식 UI
  const impWrap = el('div', 'bcm-card');
  impWrap.append(elLabel('플랫폼 설정 붙여넣기'));
  const impHint = el('div', 'bcm-hint', '다른 플랫폼에서 복사한 캐릭터 설정을 붙여넣고 "분석"을 누르면 아래 칸을 자동으로 채워요. 이미지를 함께 첨부하면 외형도 참고합니다.');
  const impTa = el('textarea') as HTMLTextAreaElement; impTa.placeholder = '이름, 설정, 말투, 첫 상황 등 설정 텍스트를 붙여넣으세요…'; impTa.style.minHeight = '120px';
  const impBtn = el('button', 'bcm-btn pri', '분석해서 칸 채우기') as HTMLButtonElement;
  impWrap.append(impHint, impTa, el('div', '', '') , impBtn);
  (impWrap.lastChild!.previousSibling as HTMLElement).style.height = '8px';

  // 제작 UI
  const crWrap = el('div', 'bcm-card');
  crWrap.append(elLabel('컨셉 한 줄'));
  const crHint = el('div', 'bcm-hint', '컨셉을 적고 "전체 초안 생성"을 누르면 연결된 AI가 카드 전체를 만들어요. 각 칸의 ✨ 버튼으로 항목별 재생성도 됩니다.');
  const crIn = el('input') as HTMLInputElement; crIn.type = 'text'; crIn.placeholder = '예) 비 오는 날 헌책방을 지키는 다정한 유령 사서';
  const crBtn = el('button', 'bcm-btn pri', '✨ 전체 초안 AI 생성') as HTMLButtonElement;
  crWrap.append(crHint, crIn, el('div'), crBtn);
  (crWrap.lastChild!.previousSibling as HTMLElement).style.height = '8px';
  crWrap.style.display = 'none';

  top.append(impWrap, crWrap);

  // 이미지 첨부 행
  const imgRow = el('div', 'bcm-imgrow');
  const thumb = el('img', 'bcm-thumb') as HTMLImageElement; thumb.alt = ''; thumb.style.display = 'none';
  const imgBtn = el('button', 'bcm-btn sec', '🖼️ 이미지 첨부') as HTMLButtonElement;
  const imgClear = el('button', 'bcm-copy', '제거') as HTMLButtonElement; imgClear.style.display = 'none';
  imgRow.append(thumb, imgBtn, imgClear);

  // 필드 카드
  const fieldsCard = el('div', 'bcm-card');
  for (const f of FIELDS) {
    const block = el('div', 'bcm-field');
    const lbl = el('div', 'bcm-lbl');
    lbl.append(el('span', '', f.label));
    const right = el('span', 'bcm-row');
    const copy = el('button', 'bcm-copy', '복사') as HTMLButtonElement;
    copy.addEventListener('click', () => copyText(String(card[f.k] || ''), copy));
    if (f.ai) {
      const ai = el('button', 'bcm-ai', '✨ AI') as HTMLButtonElement;
      ai.addEventListener('click', () => genField(f.k, ai));
      right.append(ai, copy);
    } else right.append(copy);
    lbl.append(right);
    const inp = (f.ta ? el('textarea') : el('input')) as HTMLInputElement | HTMLTextAreaElement;
    if (!f.ta) (inp as HTMLInputElement).type = 'text';
    if (f.ph) inp.placeholder = f.ph;
    inp.addEventListener('input', () => { card[f.k] = (inp as any).value; });
    inputs[f.k] = inp;
    block.append(lbl, inp);
    fieldsCard.append(block);
  }

  // 저장 바
  const saveBar = el('div', 'bcm-savebar');
  const saveBtn = el('button', 'bcm-btn pri', '루미버스 캐릭터로 저장') as HTMLButtonElement;
  const jsonBtn = el('button', 'bcm-btn sec', 'JSON 복사') as HTMLButtonElement; jsonBtn.style.marginTop = '8px'; jsonBtn.style.width = '100%';
  const status = el('div', 'bcm-status');
  saveBar.append(saveBtn, jsonBtn, status);

  root.append(seg, top, imgRow, fieldsCard, saveBar);

  function elLabel(t: string) { const d = el('div', 'bcm-lbl'); d.append(el('span', '', t)); return d; }

  // ---- 상태/유틸 ----
  function syncInputs() { for (const f of FIELDS) { const v = card[f.k]; (inputs[f.k] as any).value = Array.isArray(v) ? v.join(f.k === 'alternate_greetings' ? '\n' : ', ') : (v || ''); } }
  function setStatus(msg: string, kind?: 'err' | 'ok') { status.className = 'bcm-status' + (kind ? ' ' + kind : ''); status.textContent = msg; }
  function busy(b: boolean, who?: HTMLButtonElement, label?: string) {
    if (who) { who.disabled = b; if (b && label) who.innerHTML = '<span class="bcm-sp"></span>' + label; else if (!b && label) who.textContent = label; }
  }
  function copyText(t: string, btn?: HTMLButtonElement) {
    if (!t) { setStatus('복사할 내용이 없어요.', 'err'); return; }
    try { navigator.clipboard.writeText(t); if (btn) { const o = btn.textContent; btn.textContent = '복사됨'; setTimeout(() => { btn.textContent = o; }, 1200); } }
    catch { setStatus('클립보드 사용 불가 — 길게 눌러 복사하세요.', 'err'); }
  }

  function send(type: string, extra: any): Promise<any> {
    const reqId = type + '_' + (++reqSeq);
    return new Promise((resolve) => {
      pending[reqId] = resolve;
      try { ctx.sendToBackend({ type, reqId, ...extra }); }
      catch (e) { delete pending[reqId]; resolve({ type: 'error', message: '백엔드 전송 실패' }); }
      setTimeout(() => { if (pending[reqId]) { delete pending[reqId]; resolve({ type: 'error', message: '시간 초과예요. 다시 시도해 주세요.' }); } }, 120000);
    });
  }

  const offMsg = ctx.onBackendMessage((p: any) => {
    if (!p || !p.reqId) return;
    const r = pending[p.reqId]; if (!r) return;
    delete pending[p.reqId]; r(p);
  });

  function cardForSend() {
    // textarea의 현재값을 반영
    const c: any = {};
    for (const f of FIELDS) { const v = (inputs[f.k] as any).value; if (v && v.trim()) c[f.k] = v; }
    if (c.alternate_greetings) c.alternate_greetings = String(c.alternate_greetings).split('\n').map((s: string) => s.trim()).filter(Boolean);
    return c;
  }

  // ---- 액션 ----
  async function doImport() {
    const text = impTa.value.trim();
    if (!text && !image) { setStatus('붙여넣을 설정 텍스트나 이미지를 먼저 넣어 주세요.', 'err'); return; }
    busy(true, impBtn, '분석 중…'); setStatus('AI가 설정을 분류하고 있어요…');
    const r = await send('parse', { text, image });
    busy(false, impBtn, '분석해서 칸 채우기');
    if (r.type === 'parsed') { Object.assign(card, r.card); syncInputs(); setStatus('칸을 채웠어요. 검토 후 저장하세요.', 'ok'); }
    else setStatus(r.message || '분석 실패', 'err');
  }
  async function doDraft() {
    const concept = crIn.value.trim();
    if (!concept && !image) { setStatus('컨셉을 적거나 이미지를 넣어 주세요.', 'err'); return; }
    busy(true, crBtn, '생성 중…'); setStatus('AI가 카드 초안을 만들고 있어요…');
    const r = await send('draft', { concept, image });
    busy(false, crBtn, '✨ 전체 초안 AI 생성');
    if (r.type === 'parsed') { Object.assign(card, r.card); syncInputs(); setStatus('초안을 만들었어요. 다듬어 보세요.', 'ok'); }
    else setStatus(r.message || '생성 실패', 'err');
  }
  async function genField(field: string, btn: HTMLButtonElement) {
    busy(true, btn, ''); btn.innerHTML = '<span class="bcm-sp"></span>'; setStatus('「' + field + '」 생성 중…');
    const r = await send('field', { field, card: cardForSend(), image });
    busy(false, btn); btn.textContent = '✨ AI';
    if (r.type === 'field') { card[r.field] = r.value; (inputs[r.field] as any).value = r.value; setStatus('항목을 생성했어요.', 'ok'); }
    else setStatus(r.message || '생성 실패', 'err');
  }
  async function doCreate() {
    const c = cardForSend();
    if (!c.name || !c.name.trim()) { setStatus('이름은 필수예요.', 'err'); return; }
    busy(true, saveBtn, '저장 중…'); setStatus('루미버스에 캐릭터를 만드는 중…');
    const r = await send('create', { card: c, image });
    busy(false, saveBtn, '루미버스 캐릭터로 저장');
    if (r.type === 'created') setStatus('✅ "' + r.name + '" 캐릭터를 만들었어요! 캐릭터 목록에서 확인하세요.', 'ok');
    else setStatus(r.message || '저장 실패', 'err');
  }

  async function pickImage() {
    try {
      const files = await ctx.uploads.pickFile({ accept: ['image/*', '.png', '.jpg', '.jpeg', '.webp'], multiple: false, maxSizeBytes: 8 * 1024 * 1024 });
      if (!files || !files.length) return;
      const f = files[0];
      const b64 = bytesToB64(f.bytes);
      image = { b64, mime: f.mimeType || 'image/png', filename: f.name || 'avatar.png' };
      thumb.src = 'data:' + image.mime + ';base64,' + b64; thumb.style.display = 'block';
      imgClear.style.display = ''; imgBtn.textContent = '🖼️ 이미지 교체';
      setStatus('이미지를 첨부했어요 (아바타 + 외형 참고).', 'ok');
    } catch (e: any) { setStatus('이미지 첨부 실패: ' + (e && e.message ? e.message : e), 'err'); }
  }
  function clearImage() { image = null; thumb.style.display = 'none'; imgClear.style.display = 'none'; imgBtn.textContent = '🖼️ 이미지 첨부'; }

  function setMode(m: 'import' | 'create') {
    mode = m;
    segImport.className = m === 'import' ? 'on' : '';
    segCreate.className = m === 'create' ? 'on' : '';
    impWrap.style.display = m === 'import' ? '' : 'none';
    crWrap.style.display = m === 'create' ? '' : 'none';
  }

  // ---- 이벤트 ----
  segImport.addEventListener('click', () => setMode('import'));
  segCreate.addEventListener('click', () => setMode('create'));
  impBtn.addEventListener('click', doImport);
  crBtn.addEventListener('click', doDraft);
  imgBtn.addEventListener('click', pickImage);
  imgClear.addEventListener('click', clearImage);
  saveBtn.addEventListener('click', doCreate);
  jsonBtn.addEventListener('click', () => copyText(JSON.stringify(cardForSend(), null, 2), jsonBtn));

  // ---- 호스트 등록 ----
  const handles: any[] = [];
  let tab: any = null;
  try {
    if (typeof ctx.ui?.registerDrawerTab === 'function') {
      tab = ctx.ui.registerDrawerTab({
        id: 'botcard-maker', title: '봇카드 제작 도우미', shortName: '봇카드', headerTitle: '봇카드 제작 도우미',
        description: '설정 붙여넣기·이미지로 이식하거나 AI로 봇카드를 만들어 루미버스 캐릭터로 저장',
        keywords: ['봇카드', '캐릭터', '제작', '이식', 'import', 'character', 'card', 'bot'],
        iconSvg: ICON,
      });
      handles.push(tab);
      tab.root.appendChild(root);
    } else {
      // 드로어 탭 미지원 호스트 폴백: body에 숨겨둠(입력바에서 토글)
      root.style.cssText = 'position:fixed;right:12px;bottom:76px;width:min(560px,94vw);max-height:80vh;overflow:auto;z-index:99999;background:var(--lumiverse-bg,#12151c);border:1px solid var(--lumiverse-border,#333a47);border-radius:14px;display:none;box-shadow:0 20px 60px rgba(0,0,0,.5)';
      doc.body.appendChild(root);
    }
  } catch {}

  try {
    if (typeof ctx.ui?.registerInputBarAction === 'function') {
      const action = ctx.ui.registerInputBarAction({ id: 'botcard-maker-open', label: '봇카드 제작', iconSvg: ICON });
      handles.push(action);
      if (typeof action.onClick === 'function') action.onClick(() => {
        try { if (tab && tab.activate) tab.activate(); else root.style.display = root.style.display === 'none' ? 'block' : 'none'; } catch {}
      });
    }
  } catch {}

  return () => {
    try { offMsg && offMsg(); } catch {}
    for (const h of handles.reverse()) { try { h.destroy && h.destroy(); } catch {} }
    try { if (!tab) root.remove(); } catch {}
    try { style.remove(); } catch {}
  };
}
