/*!
 * 엔키폼 — 🖼 갤러리 관리 (내 캐릭터 프로필)
 * 루미버스 REST(/api/v1/characters/:id/gallery)를 같은 세션으로 호출해서
 * 이미지 추가·설명(캡션)·호출 이름(gallery://이름)·삭제·프사 지정을 한 화면에서 한다.
 * 순서 변경은 루미버스에 기능이 없어서 지원하지 않는다(새 이미지는 뒤에 붙음).
 */
const API = '/api/v1';

export const GAL_CSS = `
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

type Opts = {
  doc: Document;
  host: HTMLElement;
  character: any;
  pickFiles: () => Promise<{ name: string; mimeType: string; bytes: Uint8Array }[]>;
  setAvatar: (imageId: string) => Promise<boolean>;
  setScene: (on: boolean) => Promise<boolean>;
  lightbox: (src: string) => void;
  toast: (m: string) => void;
  onBack: (changed: boolean) => void;
};

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(API + path, { credentials: 'include', ...init, headers: { Accept: 'application/json', ...(init.headers || {}) } });
  let body: any = null;
  try { body = await res.json(); } catch { body = null; }
  if (!res.ok) throw new Error((body && body.error) || ('HTTP ' + res.status));
  return body;
}

export function openGalleryManager(o: Opts) {
  const { doc, host, character: c } = o;
  const el = (t: string, cls?: string, txt?: string) => { const e = doc.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e as HTMLElement; };
  let items: any[] = [];
  let changed = false;
  let avatarId: string | null = c.image_id || null;

  async function load() {
    host.innerHTML = '<div class="eg-empty"><span class="bcm-sp"></span>갤러리 불러오는 중…</div>';
    try { items = await api('/characters/' + c.id + '/gallery'); if (!Array.isArray(items)) items = []; }
    catch (e: any) { items = []; o.toast('갤러리를 못 불러왔어요: ' + (e.message || e)); }
    render();
  }

  async function upload(files: { name: string; mimeType: string; bytes: Uint8Array }[]) {
    if (!files.length) return;
    const fd = new FormData();
    for (const f of files) fd.append('images', new Blob([f.bytes], { type: f.mimeType || 'image/png' }), f.name || 'image.png');
    o.toast('⏫ ' + files.length + '장 올리는 중…');
    try {
      const r = await api('/characters/' + c.id + '/gallery/bulk', { method: 'POST', body: fd });
      const skipped = (r && r.skipped && r.skipped.length) || 0;
      changed = true;
      o.toast('✅ ' + files.length + '장 추가했어요' + (skipped ? ' (' + skipped + '장은 너무 커서 건너뜀)' : ''));
    } catch (e: any) { o.toast('추가 실패: ' + (e.message || e)); }
    await load();
  }

  function render() {
    host.innerHTML = '';
    const top = el('div', 'eg-top');
    const back = el('button', 'eg-ib', '← 프로필') as HTMLButtonElement;
    back.addEventListener('click', () => o.onBack(changed));
    top.append(back, el('b', '', '🖼 ' + c.name + ' 갤러리 · ' + items.length + '장'));
    host.append(top);

    const drop = el('div', 'eg-drop');
    drop.innerHTML = '<div style="font-size:22px">＋</div><div><b>이미지 추가</b> — 눌러서 고르기 (여러 장 가능)</div>';
    drop.addEventListener('click', async () => { const f = await o.pickFiles(); await upload(f); });
    // PC: drag & drop
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('on'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('on'));
    drop.addEventListener('drop', async (e: any) => {
      e.preventDefault(); drop.classList.remove('on');
      const list: any[] = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter((f: any) => /^image\//.test(f.type));
      const files = await Promise.all(list.map(async (f: any) => ({ name: f.name, mimeType: f.type, bytes: new Uint8Array(await f.arrayBuffer()) })));
      await upload(files);
    });
    host.append(drop);
    // 상황 이미지 스위치 (실행은 JSX 러너)
    const sc = el('label', 'eg-scene');
    const cb = el('input') as HTMLInputElement; cb.type = 'checkbox';
    cb.checked = !!(c.extensions && c.extensions.jsx_runner_lv && c.extensions.jsx_runner_lv.sceneImages);
    const txt = el('div');
    txt.innerHTML = '<b>상황에 맞게 이미지 자동 표시</b><div class="eg-hint" style="margin:3px 0 0">켜면 <b>설명이 적힌 이미지</b>를 AI에게 알려줘서, 장면이 맞을 때 대화 속에 그 사진이 나와요(한 답에 최대 1장). 설명이 곧 이름이라 한글로 써도 돼요. JSX 러너 확장이 있어야 보여요.</div>';
    cb.addEventListener('change', async () => {
      cb.disabled = true;
      const ok = await o.setScene(cb.checked);
      cb.disabled = false;
      if (!ok) { cb.checked = !cb.checked; return; }
      c.extensions = { ...(c.extensions || {}), jsx_runner_lv: { ...((c.extensions || {}).jsx_runner_lv || {}), sceneImages: cb.checked } };
      changed = true; o.toast(cb.checked ? '🖼 상황 이미지를 켰어요' : '상황 이미지를 껐어요');
    });
    sc.append(cb, txt);
    host.append(sc);
    host.append(el('div', 'eg-hint', '설명은 이미지에 붙는 메모(상황 이미지의 이름), 호출 이름은 메시지·설정에서 gallery://이름 으로 부를 때 쓰는 이름이에요. 순서 바꾸기는 루미버스에 기능이 없어서 아직 못 해요 — 새로 올린 이미지는 뒤에 붙어요.'));

    if (!items.length) { host.append(el('div', 'eg-empty', '아직 갤러리 이미지가 없어요.')); return; }
    const list = el('div', 'eg-list');
    for (const it of items) list.append(row(it));
    host.append(list);
  }

  function row(it: any) {
    const box = el('div', 'eg-item');
    const img = el('img') as HTMLImageElement; img.loading = 'lazy'; img.alt = ''; img.src = API + '/images/' + it.image_id + '?size=sm';
    img.addEventListener('click', () => o.lightbox(API + '/images/' + it.image_id));
    const f = el('div', 'eg-f');
    const capL = el('label', '', '설명'); if (avatarId && avatarId === it.image_id) capL.append(el('span', 'eg-badge', '프사'));
    const cap = el('input') as HTMLInputElement; cap.type = 'text'; cap.value = it.caption || ''; cap.placeholder = '예: 웃는 얼굴, 전투 장면';
    const refL = el('label', '', '호출 이름');
    const refRow = el('div', 'eg-ref');
    const curRef = String(it.reference || '').replace(/^gallery:\/\//, '');
    const ref = el('input') as HTMLInputElement; ref.type = 'text'; ref.value = curRef; ref.placeholder = '예: smile';
    refRow.append(el('span', '', 'gallery://'), ref);
    const btns = el('div', 'eg-row');
    const save = el('button', 'eg-ib pri', '저장') as HTMLButtonElement;
    const av = el('button', 'eg-ib', '프사로 쓰기') as HTMLButtonElement;
    const del = el('button', 'eg-ib dan', '삭제') as HTMLButtonElement;
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        if (cap.value !== (it.caption || '')) {
          await api('/characters/' + c.id + '/gallery/' + it.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caption: cap.value }) });
          it.caption = cap.value;
        }
        const nref = ref.value.trim().replace(/^gallery:\/\//, '');
        if (nref && nref !== curRef) {
          const r = await api('/characters/' + c.id + '/gallery/' + it.id + '/reference', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nref }) });
          if (r && r.reference) it.reference = r.reference;
        }
        changed = true; o.toast('✅ 저장했어요');
      } catch (e: any) { o.toast('저장 실패: ' + (e.message || e)); }
      save.disabled = false;
    });
    av.addEventListener('click', async () => {
      av.disabled = true;
      const ok = await o.setAvatar(it.image_id);
      av.disabled = false;
      if (ok) { changed = true; o.toast('✅ 프로필 이미지로 바꿨어요'); load(); }
    });
    del.addEventListener('click', async () => {
      const v = doc.defaultView || window;
      if (v.confirm && !v.confirm('이 이미지를 갤러리에서 삭제할까요?\n다른 곳에서 안 쓰는 이미지면 파일도 지워져요.')) return;
      del.disabled = true;
      try { await api('/characters/' + c.id + '/gallery/' + it.id, { method: 'DELETE' }); changed = true; o.toast('🗑 삭제했어요'); await load(); }
      catch (e: any) { del.disabled = false; o.toast('삭제 실패: ' + (e.message || e)); }
    });
    btns.append(save, av, del);
    f.append(capL, cap, refL, refRow, btns);
    box.append(img, f);
    return box;
  }

  load();
}
