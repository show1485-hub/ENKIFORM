/*!
 * 엔키폼 채팅 보정
 * 모델이 <span style="color"> 같은 인라인 스타일을 쓰면 루미버스는 그 답변을
 * Shadow DOM(격리 상자) 안에 그려서 테마 CSS가 닿지 않는다.
 * 여기서 열린 shadowRoot에 직접 스타일을 넣어 문단 간격을 넓히고,
 * 따옴표로 시작하는 색상 대사만 골라 제 줄로 떼어 준다.
 * 상태창·폰 UI 같은 커스텀 HTML(not-prose, 기본 스타일 제거된 상자)은 건드리지 않는다.
 */

const STYLE_ATTR = 'data-enkiform-chatfix';
const DLG_ATTR = 'data-enki-dlg';
const KEY = 'enkiform.chatfix';

// 상태창·카드 같은 UI(not-prose, 표, 목록, flex/grid 상자) 안쪽은 건드리지 않음
const UI = '.not-prose, .not-island-prose, table, ul, ol, li, button, details, summary, [style*="display:flex"], [style*="display: flex"], [style*="grid"]';
const CSS = `
  p:not(:is(${UI}) p) { margin: 0 0 1.1em !important; line-height: inherit; }
  p:not(:is(${UI}) p):last-child { margin-bottom: 0 !important; }
  em:not(:is(${UI}) em) { font-style: normal !important; color: var(--lumiverse-prose-italic, inherit); }
  [${DLG_ATTR}] { display: block !important; margin: 0.45em 0 !important; }
  p > [${DLG_ATTR}]:first-child { margin-top: 0 !important; }
`;

const COLOR_CSS = `
  span[style*="color"]:not(:is(${UI}) span), font[color]:not(:is(${UI}) font) { color: var(--enki-dialogue-color) !important; }
  span[style*="color"]:not(:is(${UI}) span) *, font[color]:not(:is(${UI}) font) * { color: inherit !important; }
`;

const QUOTE_START = /^[\s\u200b]*["“「『‘'«]/;

export function isChatFixOn(): boolean {
  try { return localStorage.getItem(KEY) !== '0'; } catch { return true; }
}
export function setChatFixOn(on: boolean) {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
}

export function startChatFix(doc: Document): { refresh: () => void; stop: () => void } {
  const watched = new WeakSet<ShadowRoot>();
  const observers: MutationObserver[] = [];
  let scheduled = false;
  let stopped = false;

  // 상자 안에 일반 글(문단)이 하나라도 있으면 대상. 상태창만 있는 상자는 제외
  const isProseIsland = (sr: ShadowRoot) => {
    for (const p of Array.from(sr.querySelectorAll('p'))) {
      if (!p.closest(UI) && (p.textContent || '').trim().length > 0) return true;
    }
    for (const el of Array.from(sr.querySelectorAll('span[style*="color"], font[color]'))) {
      if (!el.closest(UI) && QUOTE_START.test(el.textContent || '')) return true;
    }
    return false;
  };

  const patchRoot = (sr: ShadowRoot) => {
    if (stopped) return;
    const on = isChatFixOn() && isProseIsland(sr);
    let st = sr.querySelector(`style[${STYLE_ATTR}]`) as HTMLStyleElement | null;
    if (!on) {
      if (st) st.remove();
      sr.querySelectorAll(`[${DLG_ATTR}]`).forEach((n) => n.removeAttribute(DLG_ATTR));
      return;
    }
    // 테마가 대사 색(--enki-dialogue-color)을 정해 두면 모델이 넣은 색 대신 그 색으로 맞춤
    const host = sr.host as HTMLElement;
    const dlgColor = host ? getComputedStyle(host).getPropertyValue('--enki-dialogue-color').trim() : '';
    const css = CSS + (dlgColor ? COLOR_CSS : '');
    if (!st) { st = doc.createElement('style'); st.setAttribute(STYLE_ATTR, ''); sr.appendChild(st); }
    if (st.textContent !== css) st.textContent = css;
    sr.querySelectorAll<HTMLElement>('span[style*="color"], font[color]').forEach((el) => {
      if (el.hasAttribute(DLG_ATTR)) return;
      // 표·목록·버튼 같은 UI 안은 제외, 문단/블록 바로 아래의 대사만
      if (el.closest(UI)) return;
      const parent = el.parentElement;
      if (parent && parent.tagName === 'SPAN') return;
      const txt = el.textContent || '';
      if (txt.length < 2 || !QUOTE_START.test(txt)) return;
      el.setAttribute(DLG_ATTR, '');
    });
  };

  const watchRoot = (sr: ShadowRoot) => {
    if (watched.has(sr)) return;
    watched.add(sr);
    const mo = new MutationObserver(() => {
      // 우리 스타일이 지워졌거나 내용이 바뀌면 다시 적용 (스트리밍 중 갱신 대응)
      queueMicrotask(() => patchRoot(sr));
    });
    mo.observe(sr, { childList: true, subtree: true, characterData: false });
    observers.push(mo);
  };

  const scan = () => {
    scheduled = false;
    if (stopped) return;
    doc.querySelectorAll('[data-lumiverse-html-island]').forEach((host) => {
      const sr = (host as HTMLElement).shadowRoot;
      if (!sr) return;
      watchRoot(sr);
      patchRoot(sr);
    });
  };
  const schedule = () => {
    if (scheduled || stopped) return;
    scheduled = true;
    requestAnimationFrame(() => setTimeout(scan, 0));
  };

  const docObserver = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.addedNodes.length) { schedule(); return; }
    }
  });
  docObserver.observe(doc.body, { childList: true, subtree: true });
  // shadowRoot는 요소가 붙은 직후 만들어지므로 한 번 더 늦게 훑기
  const iv = setInterval(scan, 2500);
  schedule();

  return {
    refresh: () => { doc.querySelectorAll('[data-lumiverse-html-island]').forEach((h) => { const sr = (h as HTMLElement).shadowRoot; if (sr) patchRoot(sr); }); },
    stop: () => {
      stopped = true;
      docObserver.disconnect(); clearInterval(iv);
      observers.forEach((o) => o.disconnect());
      doc.querySelectorAll('[data-lumiverse-html-island]').forEach((h) => {
        const sr = (h as HTMLElement).shadowRoot; if (!sr) return;
        sr.querySelector(`style[${STYLE_ATTR}]`)?.remove();
        sr.querySelectorAll(`[${DLG_ATTR}]`).forEach((n) => n.removeAttribute(DLG_ATTR));
      });
    },
  };
}
