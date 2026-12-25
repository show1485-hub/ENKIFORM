/*!
 * 봇카드 제작 도우미 — frontend
 * 드로어 탭 + 입력바 액션으로 여는 봇카드 편집 패널.
 * 이식(붙여넣기/이미지 → 자동 분류) · 제작(연결된 AI로 필드 생성) → 루미버스 캐릭터 저장.
 */

import { quickParse } from './parse';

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

const FIELDS: Array<{ k: string; label: string; ta: boolean; ai: boolean; ph?: string; icon?: string; hint?: string; adv?: boolean }> = [
  { k: 'name', label: '이름', ta: false, ai: false, ph: '캐릭터 이름' },
  { k: 'tags', label: '태그', ta: false, ai: false, ph: '태그 입력 후 Enter' },
  { k: 'description', label: '캐릭터 설명', icon: '📝', hint: '외형 · 배경 · 프로필 등 캐릭터의 기본 정보', ta: true, ai: true, ph: '나이, 외모, 직업, 과거사…' },
  { k: 'personality', label: '성격 · 말투', icon: '💭', hint: '성격, 말버릇, 행동 습관', ta: true, ai: true, ph: '츤데레, 반말, 욕을 자주 함…' },
  { k: 'scenario', label: '세계관 · 상황', icon: '🌍', hint: '배경 세계와 {{user}}와의 관계, 시작 상황', ta: true, ai: true, ph: '현대 서울, 수인 보호 관리소…' },
  { k: 'first_mes', label: '첫 메시지', icon: '💬', hint: '대화가 시작될 때 캐릭터가 보내는 첫 메시지', ta: true, ai: true, ph: '*서술* "대사" 형식으로 적어도 돼요' },
  { k: 'mes_example', label: '예시 대화', icon: '🗨️', hint: '말투를 보여주는 예시 ({{user}}: / {{char}}:)', ta: true, ai: true, ph: '{{user}}: 안녕\n{{char}}: "꺼져."' },
  { k: 'alternate_greetings', label: '대체 첫 메시지', icon: '🔁', hint: '인사말 사이를 --- 한 줄로 구분 (여러 줄 인사말 OK)', ta: true, ai: false, adv: true },
  { k: 'creator_notes', label: '제작자 노트', icon: '📌', hint: '이용자에게 보여줄 안내 · 주의사항', ta: true, ai: false, adv: true },
];

export function setup(ctx: Ctx) {
  const doc = document;
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.appendChild(style);

  const card: any = {};
  let image: { b64: string; mime: string; filename: string } | null = null;
  let mode: 'studio' | 'import' | 'create' | 'edit' = 'studio';
  let editingId: string | null = null;
  let avatarUrl: string | null = null;
  let reqSeq = 0;
  const pending: Record<string, (p: any) => void> = {};
  const inputs: Record<string, HTMLInputElement | HTMLTextAreaElement> = {};
  const counters: Record<string, HTMLElement> = {};
  const userEdited = new Set<string>();

  const el = (t: string, cls?: string, txt?: string) => { const e = doc.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e as HTMLElement; };

  function bytesToB64(bytes: Uint8Array): string {
    let bin = ''; const ch = 0x8000;
    for (let i = 0; i < bytes.length; i += ch) bin += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes.subarray(i, i + ch)) as any);
    return btoa(bin);
  }

  // ---- root UI ----
  const root = el('div', 'bcm');

  const seg = el('div', 'bcm-seg');
  const segStudio = el('button', 'on', '🗂️ 내 캐릭터') as HTMLButtonElement;
  const segImport = el('button', '', '이식') as HTMLButtonElement;
  const segCreate = el('button', '', '제작') as HTMLButtonElement;
  seg.append(segStudio, segImport, segCreate);

  // 모드별 상단 영역
  const top = el('div', 'bcm-top');

  // 이식 UI
  const impWrap = el('div', 'bcm-card');
  impWrap.append(elLabel('캐릭터 프롬프트 붙여넣기'));
  const impHint = el('div', 'bcm-hint', '붙여넣는 즉시 "이름:", "## 성격", "[외형]", "**첫 메시지**" 같은 머리말을 읽어서 아래 칸에 자동으로 나눠 담아요 (봇카드 JSON도 인식). 머리말 없는 줄글이면 🤖 AI 정리를 눌러 주세요.');
  const impTa = el('textarea', 'bcm-big') as HTMLTextAreaElement; impTa.placeholder = '예)\n이름: 제르델\n## 외형\n…\n## 성격\n…\n## 첫 메시지\n…';
  const impBtns = el('div', 'bcm-btn2');
  const quickBtn = el('button', 'bcm-btn pri', '⚡ 바로 채우기') as HTMLButtonElement;
  const impBtn = el('button', 'bcm-btn sec', '🤖 AI 정리') as HTMLButtonElement;
  impBtns.append(quickBtn, impBtn);
  const impChip = el('div', 'bcm-chip');
  const gap = el('div'); gap.style.height = '8px';
  impWrap.append(impHint, impTa, gap, impBtns, impChip);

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

  // ---- 플랫폼 제작 틀 ----
  const fieldsCard = el('div');

  // 프로필 카드: 이미지 + 이름 + 태그
  const prof = el('div', 'bcm-card bcm-prof');
  const av = el('div', 'bcm-av'); av.setAttribute('role', 'button');
  const avPh = el('div', 'bcm-avph'); avPh.innerHTML = '<div style="font-size:24px;line-height:1">＋</div><div>프로필<br>이미지</div>';
  const thumb = el('img') as HTMLImageElement; thumb.alt = ''; thumb.style.display = 'none';
  const imgClear = el('button', 'bcm-avx', '×') as HTMLButtonElement; imgClear.title = '이미지 제거';
  av.append(avPh, thumb, imgClear);
  const pmain = el('div', 'bcm-pmain');
  const chipBox = el('div', 'bcm-chips');
  const chipIn = el('input') as HTMLInputElement; chipIn.type = 'text'; chipIn.placeholder = '태그 입력 후 Enter';
  const flashTarget: Record<string, HTMLElement> = { tags: chipBox };
  const preview = el('div', 'bcm-prev');
  const pvAv = el('div', 'pa'); const pvBody = el('div', 'pb');
  const pvName = el('div', 'pn'); const pvText = el('div', 'pt');
  pvBody.append(pvName, pvText); preview.append(pvAv, pvBody);
  const adv = el('details', 'bcm-adv') as HTMLDetailsElement;
  const advSum = el('summary', '', '고급 — 대체 첫 메시지 · 제작자 노트');
  const advBody = el('div'); advBody.style.marginTop = '10px';
  adv.append(advSum, advBody);
  adv.addEventListener('toggle', () => requestAnimationFrame(refreshAll));

  for (const f of FIELDS) {
    const inp = (f.ta ? el('textarea') : el('input')) as HTMLInputElement | HTMLTextAreaElement;
    if (!f.ta) (inp as HTMLInputElement).type = 'text';
    if (f.ph) inp.placeholder = f.ph.replace(/\\n/g, '\n');
    inp.addEventListener('input', () => { card[f.k] = (inp as any).value; userEdited.add(f.k); refresh(f.k); });
    inputs[f.k] = inp;
    const cnt = el('span', 'bcm-cnt', ''); counters[f.k] = cnt;

    if (f.k === 'name') {
      inp.classList.add('bcm-name');
      const l = el('div', 'bcm-lbl'); const t = el('span', '', '이름 *'); t.append(cnt); l.append(t);
      pmain.append(l, inp);
      continue;
    }
    if (f.k === 'tags') {
      (inp as HTMLInputElement).type = 'hidden';
      const l = el('div', 'bcm-lbl'); l.style.marginTop = '10px'; l.append(el('span', '', '태그'));
      chipBox.append(chipIn);
      pmain.append(l, chipBox, inp);
      continue;
    }

    const sec = el('div', 'bcm-card bcm-sec');
    const head = el('div', 'bcm-sech');
    const title = el('span', 'bcm-sect', (f.icon ? f.icon + ' ' : '') + f.label); title.append(cnt);
    const right = el('span', 'bcm-row');
    const copy = el('button', 'bcm-copy', '복사') as HTMLButtonElement;
    copy.addEventListener('click', () => copyText(String((inputs[f.k] as any).value || ''), copy));
    if (f.ai) { const ai = el('button', 'bcm-ai', '✨ AI') as HTMLButtonElement; ai.addEventListener('click', () => genField(f.k, ai)); right.append(ai); }
    right.append(copy);
    head.append(title, right);
    sec.append(head);
    if (f.hint) sec.append(el('div', 'bcm-secs', f.hint));
    if (f.k === 'first_mes' || f.k === 'description') inp.classList.add('bcm-big');
    sec.append(inp);
    if (f.k === 'first_mes') sec.append(preview);
    (f.adv ? advBody : fieldsCard).append(sec);
  }
  prof.append(av, pmain);
  fieldsCard.prepend(prof);
  fieldsCard.append(adv);

  // 저장 바
  const saveBar = el('div', 'bcm-savebar');
  const saveBtn = el('button', 'bcm-btn pri', '루미버스 캐릭터로 저장') as HTMLButtonElement;
  const jsonBtn = el('button', 'bcm-btn sec', 'JSON 복사') as HTMLButtonElement; jsonBtn.style.marginTop = '8px'; jsonBtn.style.width = '100%';
  const status = el('div', 'bcm-status');
  saveBar.append(saveBtn, jsonBtn, status);

  // ---- 캐릭터 스튜디오: 화면 뼈대 ----
  const API = '/api/v1';
  let listItems: any[] = []; let listLoaded = false; let listStale = false;
  let profId: string | null = null; let profData: any = null;
  const studioWrap = el('div');
  const listView = el('div');
  const lhead = el('div', 'bcm-lhead');
  const search = el('input') as HTMLInputElement; search.type = 'search'; search.placeholder = '🔍 이름·태그 검색';
  const sortSel = el('select', 'bcm-sel') as HTMLSelectElement;
  sortSel.innerHTML = '<option value="upd">최근 수정</option><option value="new">최근 생성</option><option value="name">이름순</option>';
  const reloadBtn = el('button', 'bcm-copy bcm-reload', '↻') as HTMLButtonElement; reloadBtn.title = '새로고침';
  lhead.append(search, sortSel, reloadBtn);
  const lcount = el('div', 'bcm-hint', '');
  const grid = el('div', 'bcm-grid');
  listView.append(lhead, lcount, grid);
  const profView = el('div'); profView.style.display = 'none';
  studioWrap.append(listView, profView);
  const editBar = el('div', 'bcm-editbar'); editBar.style.display = 'none';
  const editBack = el('button', 'bcm-copy', '← 프로필로') as HTMLButtonElement;
  const editTitle = el('span', 'bcm-edittitle', '');
  editBar.append(editBack, editTitle);
  const toast = el('div', 'bcm-toast');
  let lightboxEl: HTMLElement | null = null;

  root.append(seg, studioWrap, top, editBar, fieldsCard, saveBar, toast);

  function elLabel(t: string) { const d = el('div', 'bcm-lbl'); d.append(el('span', '', t)); return d; }

  // ---- 상태/유틸 ----
  // ---- 자동 높이 조절 ----
  function scrollParent(n: HTMLElement | null): HTMLElement | null {
    for (let p = n && n.parentElement; p; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
    }
    return null;
  }
  function autosize(ta: HTMLElement) {
    if (!ta || ta.tagName !== 'TEXTAREA') return;
    if (!ta.offsetParent) return; // 숨겨진 상태면 다음에(보일 때) 다시 계산
    const sp = scrollParent(ta); const keep = sp ? sp.scrollTop : 0;
    ta.style.height = 'auto';
    ta.style.height = (ta.scrollHeight + 2) + 'px';
    if (sp) sp.scrollTop = keep;
  }
  function refresh(k: string) {
    const inp = inputs[k]; if (!inp) return;
    autosize(inp);
    const n = [...String((inp as any).value || '')].length;
    if (counters[k]) counters[k].textContent = n ? n.toLocaleString() + '자' : '';
    if (k === 'tags') renderChips();
    if (k === 'first_mes' || k === 'name') renderPreview();
  }
  function tagList(): string[] { return String((inputs.tags as any).value || '').split(/[,，、]+/).map((x) => x.trim()).filter(Boolean); }
  function setTags(list: string[]) { (inputs.tags as any).value = list.join(', '); card.tags = (inputs.tags as any).value; userEdited.add('tags'); renderChips(); }
  function renderChips() {
    chipBox.querySelectorAll('.bcm-chiptag').forEach((n) => n.remove());
    for (const t of tagList()) {
      const c = el('span', 'bcm-chiptag', '#' + t);
      const x = el('button', '', '×') as HTMLButtonElement; x.title = '삭제';
      x.addEventListener('click', (e) => { e.stopPropagation(); setTags(tagList().filter((y) => y !== t)); });
      c.append(x); chipBox.insertBefore(c, chipIn);
    }
  }
  function fmtMsg(raw: string, name: string): string {
    const t = esc(String(raw || '').replace(/\{\{char\}\}/gi, name).replace(/\{\{user\}\}/gi, '나'));
    return t.replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/(["“][^"”\n]*["”])/g, '<span class="dq">$1</span>').replace(/\n/g, '<br>');
  }
  function splitGreetings(v: string): string[] { return v.split(/\n\s*-{3,}\s*\n/).map((x) => x.trim()).filter(Boolean); }
  function esc(t: string) { return t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' } as any)[c]); }
  function renderPreview() {
    const name = String((inputs.name as any).value || '').trim() || '캐릭터';
    pvName.textContent = name;
    pvAv.innerHTML = image ? '<img src="data:' + image.mime + ';base64,' + image.b64 + '" alt="">' : avatarUrl ? '<img src="' + avatarUrl + '" alt="">' : esc(name.slice(0, 1));
    let t = String((inputs.first_mes as any).value || '');
    if (!t.trim()) { preview.style.display = 'none'; return; }
    preview.style.display = '';
    pvText.innerHTML = fmtMsg(t, name);
  }
  function refreshAll() { for (const f of FIELDS) refresh(f.k); autosize(impTa); }

  function valueOf(k: string, v: any) { return Array.isArray(v) ? v.join(k === 'alternate_greetings' ? '\n\n---\n\n' : ', ') : (v || ''); }
  function syncInputs() { for (const f of FIELDS) (inputs[f.k] as any).value = valueOf(f.k, card[f.k]); refreshAll(); }

  // 채워지는 칸이 순서대로 반짝 — "자자잔!"
  const LABEL: Record<string, string> = { name: '이름', description: '설명', personality: '성격', scenario: '시나리오', first_mes: '첫 메시지', mes_example: '예시 대화', tags: '태그', alternate_greetings: '대체 첫 메시지', creator_notes: '제작자 노트' };
  let fillTimers: any[] = [];
  function fillCard(src: any, opts: { skipEdited: boolean }): string[] {
    fillTimers.forEach(clearTimeout); fillTimers = [];
    const keys = FIELDS.map((f) => f.k).filter((k) => src[k] != null && String(valueOf(k, src[k])).trim() && !(opts.skipEdited && userEdited.has(k)));
    keys.forEach((k, i) => {
      card[k] = src[k];
      fillTimers.push(setTimeout(() => {
        const inp = inputs[k];
        (inp as any).value = valueOf(k, src[k]);
        refresh(k);
        const ft = flashTarget[k] || inp;
        ft.classList.remove('bcm-flash'); void (ft as any).offsetWidth; ft.classList.add('bcm-flash');
        userEdited.delete(k);
      }, i * 110));
    });
    return keys;
  }
  function showChip(msg: string, warn = false) { impChip.className = 'bcm-chip' + (warn ? ' warn' : ''); impChip.textContent = msg; impChip.style.display = msg ? 'block' : 'none'; }

  function runQuick(manual: boolean) {
    const text = impTa.value;
    if (!text.trim()) { showChip(''); if (manual) setStatus('붙여넣을 프롬프트를 먼저 넣어 주세요.', 'err'); return; }
    const r = quickParse(text);
    if (!Object.keys(r.card).length) {
      showChip('🤔 머리말(이름:, ## 성격 등)을 못 찾았어요. 줄글이면 🤖 AI 정리를 눌러 주세요.', true);
      return;
    }
    const filled = fillCard(r.card, { skipEdited: !manual });
    const kind = r.source === 'json' ? '봇카드 JSON을' : r.source === 'xml' ? 'XML 태그를' : '머리말을';
    if (filled.length) {
      showChip('✨ ' + kind + ' 읽어서 ' + filled.length + '칸 채웠어요: ' + filled.map((k) => LABEL[k] || k).join(' · ') + (r.card.name ? '' : '\n(이름은 직접 적어 주세요)'));
      setStatus('');
      if (manual) setTimeout(() => { try { fieldsCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch {} }, 150);
    } else {
      showChip('직접 고친 칸은 그대로 뒀어요. 덮어쓰려면 ⚡ 바로 채우기를 누르세요.', true);
    }
  }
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
    if (c.alternate_greetings) c.alternate_greetings = splitGreetings(String(c.alternate_greetings));
    return c;
  }

  // ---- 액션 ----
  async function doImport() {
    const text = impTa.value.trim();
    if (!text && !image) { setStatus('붙여넣을 설정 텍스트나 이미지를 먼저 넣어 주세요.', 'err'); return; }
    busy(true, impBtn, '정리 중…'); setStatus('AI가 설정을 분류하고 있어요…');
    const r = await send('parse', { text, image });
    busy(false, impBtn, '🤖 AI 정리');
    if (r.type === 'parsed') { const ks = fillCard(r.card, { skipEdited: false }); showChip('🤖 AI가 ' + ks.length + '칸 정리했어요: ' + ks.map((k) => LABEL[k] || k).join(' · ')); setStatus('칸을 채웠어요. 검토 후 저장하세요.', 'ok'); }
    else setStatus(r.message || '분석 실패', 'err');
  }
  async function doDraft() {
    const concept = crIn.value.trim();
    if (!concept && !image) { setStatus('컨셉을 적거나 이미지를 넣어 주세요.', 'err'); return; }
    busy(true, crBtn, '생성 중…'); setStatus('AI가 카드 초안을 만들고 있어요…');
    const r = await send('draft', { concept, image });
    busy(false, crBtn, '✨ 전체 초안 AI 생성');
    if (r.type === 'parsed') { fillCard(r.card, { skipEdited: false }); setStatus('초안을 만들었어요. 다듬어 보세요.', 'ok'); }
    else setStatus(r.message || '생성 실패', 'err');
  }
  async function genField(field: string, btn: HTMLButtonElement) {
    busy(true, btn, ''); btn.innerHTML = '<span class="bcm-sp"></span>'; setStatus('「' + field + '」 생성 중…');
    const r = await send('field', { field, card: cardForSend(), image });
    busy(false, btn); btn.textContent = '✨ AI';
    if (r.type === 'field') { fillCard({ [r.field]: r.value }, { skipEdited: false }); setStatus('항목을 생성했어요.', 'ok'); }
    else setStatus(r.message || '생성 실패', 'err');
  }
  function saveLabel() { return editingId ? '변경사항 저장' : '루미버스 캐릭터로 저장'; }
  async function doCreate() {
    const c = cardForSend();
    if (!c.name || !c.name.trim()) { setStatus('이름은 필수예요.', 'err'); return; }
    if (editingId) {
      busy(true, saveBtn, '저장 중…'); setStatus('변경사항을 저장하는 중…');
      const r = await send('update', { id: editingId, card: c, image });
      busy(false, saveBtn, saveLabel());
      if (r.type === 'updated') { const id = editingId; leaveEdit(); resetForm(); listStale = true; await openProfile(id!); showToast('✅ "' + r.name + '" 저장했어요!'); }
      else setStatus(r.message || '저장 실패', 'err');
      return;
    }
    busy(true, saveBtn, '저장 중…'); setStatus('루미버스에 캐릭터를 만드는 중…');
    const r = await send('create', { card: c, image });
    busy(false, saveBtn, saveLabel());
    if (r.type === 'created') { listStale = true; resetForm(); await openProfile(r.id); showToast('✅ "' + r.name + '" 만들었어요!'); }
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
      av.classList.add('has', 'new'); renderPreview();
      setStatus('프로필 이미지를 넣었어요 (아바타 + AI 외형 참고).', 'ok');
    } catch (e: any) { setStatus('이미지 첨부 실패: ' + (e && e.message ? e.message : e), 'err'); }
  }
  function clearImage() {
    image = null; av.classList.remove('new');
    if (avatarUrl) { thumb.src = avatarUrl; thumb.style.display = 'block'; av.classList.add('has'); }
    else { thumb.removeAttribute('src'); thumb.style.display = 'none'; av.classList.remove('has'); }
    renderPreview();
  }

  function setMode(m: 'studio' | 'import' | 'create' | 'edit') {
    if (editingId && m !== 'edit') { leaveEdit(); resetForm(); }
    mode = m;
    segStudio.className = m === 'studio' || m === 'edit' ? 'on' : '';
    segImport.className = m === 'import' ? 'on' : '';
    segCreate.className = m === 'create' ? 'on' : '';
    const editor = m !== 'studio';
    studioWrap.style.display = editor ? 'none' : '';
    top.style.display = m === 'import' || m === 'create' ? '' : 'none';
    impWrap.style.display = m === 'import' ? '' : 'none';
    crWrap.style.display = m === 'create' ? '' : 'none';
    editBar.style.display = m === 'edit' ? '' : 'none';
    fieldsCard.style.display = editor ? '' : 'none';
    saveBar.style.display = editor ? '' : 'none';
    saveBtn.textContent = saveLabel();
    if (m === 'studio' && profId === null && (listStale || !listLoaded)) loadList();
    requestAnimationFrame(refreshAll);
  }

  // ---- 캐릭터 스튜디오: 동작 ----
  function imgUrl(c: any, size?: 'sm' | 'lg'): string {
    const q: string[] = []; if (size) q.push('size=' + size); if (c.updated_at) q.push('v=' + c.updated_at);
    const qs = q.length ? '?' + q.join('&') : '';
    return c.image_id ? API + '/images/' + c.image_id + qs : API + '/characters/' + c.id + '/avatar' + qs;
  }
  function ago(sec: number): string {
    if (!sec) return '';
    const d = Date.now() / 1000 - sec;
    if (d < 60) return '방금'; if (d < 3600) return Math.floor(d / 60) + '분 전';
    if (d < 86400) return Math.floor(d / 3600) + '시간 전'; if (d < 86400 * 30) return Math.floor(d / 86400) + '일 전';
    const t = new Date(sec * 1000); return t.getFullYear() + '.' + (t.getMonth() + 1) + '.' + t.getDate();
  }
  function picture(src: string, name: string, cls: string): HTMLElement {
    const w = el('div', cls);
    w.append(el('div', 'bcm-ph', (name || '?').slice(0, 1)));
    const im = el('img') as HTMLImageElement; im.loading = 'lazy'; im.alt = ''; im.src = src;
    im.addEventListener('error', () => im.remove());
    w.append(im);
    return w;
  }
  let toastT: any = null;
  function showToast(msg: string) { toast.textContent = msg; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2600); }
  function go(path: string) {
    try { history.pushState({}, '', path); window.dispatchEvent(new PopStateEvent('popstate', { state: {} })); }
    catch { location.href = path; }
  }
  function lightbox(src: string) {
    closeLightbox();
    const lb = el('div', 'bcm-lb');
    const im = el('img') as HTMLImageElement; im.src = src; im.alt = '';
    lb.append(im); lb.addEventListener('click', closeLightbox);
    doc.body.appendChild(lb); lightboxEl = lb;
  }
  function closeLightbox() { try { lightboxEl && lightboxEl.remove(); } catch {} lightboxEl = null; }

  // 목록
  async function loadList() {
    grid.innerHTML = ''; lcount.className = 'bcm-hint'; lcount.innerHTML = '<span class="bcm-sp"></span>캐릭터를 불러오는 중…';
    const r = await send('list', {});
    if (r.type !== 'list') { lcount.className = 'bcm-hint err'; lcount.textContent = (r.message || '불러오기 실패') + ' (↻ 로 다시 시도)'; return; }
    listItems = r.items || []; listLoaded = true; listStale = false;
    renderGrid();
  }
  function renderGrid() {
    const q = search.value.trim().toLowerCase();
    const items = listItems.filter((c) => !q || String(c.name).toLowerCase().includes(q) || (c.tags || []).some((t: string) => String(t).toLowerCase().includes(q)));
    const so = sortSel.value;
    items.sort((a, b) => so === 'name' ? String(a.name).localeCompare(String(b.name), 'ko') : so === 'new' ? b.created_at - a.created_at : b.updated_at - a.updated_at);
    lcount.className = 'bcm-hint';
    lcount.textContent = q ? '검색 결과 ' + items.length + '명 / 전체 ' + listItems.length + '명' : '캐릭터 ' + listItems.length + '명';
    grid.innerHTML = '';
    if (!q) {
      const nc = el('button', 'bcm-cc bcm-new');
      nc.innerHTML = '<div class="bcm-newin"><div style="font-size:30px;line-height:1">＋</div><div>새 캐릭터</div></div>';
      nc.addEventListener('click', () => { resetForm(); setMode('create'); });
      grid.append(nc);
    }
    for (const c of items) {
      const cc = el('button', 'bcm-cc');
      const pic = picture(imgUrl(c, 'sm'), c.name, 'bcm-ccimg');
      pic.append(el('div', 'bcm-ccname', c.name));
      const meta = el('div', 'bcm-ccmeta');
      if ((c.tags || []).length) { const tg = el('div', 'bcm-cctags'); for (const t of c.tags.slice(0, 2)) tg.append(el('span', '', '#' + t)); meta.append(tg); }
      meta.append(el('div', 'bcm-ccblurb', c.blurb || ' '));
      cc.append(pic, meta);
      cc.addEventListener('click', () => openProfile(c.id));
      grid.append(cc);
    }
    if (!items.length && q) grid.append(el('div', 'bcm-hint', '검색 결과가 없어요.'));
  }
  function showList() {
    profId = null; profData = null; closeLightbox();
    profView.style.display = 'none'; listView.style.display = '';
    if (listStale || !listLoaded) loadList();
  }

  // 프로필
  let gIdx = 0;
  async function openProfile(id: string) {
    profId = id; gIdx = 0;
    setMode('studio');
    listView.style.display = 'none'; profView.style.display = '';
    profView.innerHTML = '<div class="bcm-hint" style="padding:36px 0;text-align:center"><span class="bcm-sp"></span>불러오는 중…</div>';
    try { root.scrollIntoView({ block: 'start' }); } catch {}
    const r = await send('get', { id });
    if (profId !== id) return;
    if (r.type !== 'character') {
      profView.innerHTML = '';
      const back = el('button', 'bcm-copy', '← 목록') as HTMLButtonElement; back.addEventListener('click', showList);
      profView.append(back, el('div', 'bcm-status err', r.message || '불러오기 실패'));
      return;
    }
    profData = r; renderProfile();
  }
  function renderProfile() {
    const c = profData.character; const chats: any[] = profData.chats || []; const gal: any[] = profData.gallery || [];
    const greets: string[] = [String(c.first_mes || ''), ...((c.alternate_greetings || []).map(String))];
    if (gIdx >= greets.length) gIdx = 0;
    profView.innerHTML = '';

    const bar = el('div', 'bcm-pbar');
    const back = el('button', 'bcm-copy', '← 목록') as HTMLButtonElement; back.addEventListener('click', showList);
    bar.append(back); profView.append(bar);

    const hero = picture(imgUrl(c, 'lg'), c.name, 'bcm-hero');
    const ov = el('div', 'bcm-heroov');
    ov.append(el('div', 'bcm-heroname', c.name));
    if (c.creator) ov.append(el('div', 'bcm-herosub', 'by ' + c.creator));
    hero.append(ov);
    hero.addEventListener('click', () => lightbox(imgUrl(c)));
    profView.append(hero);

    if ((c.tags || []).length) { const tg = el('div', 'bcm-ptags'); for (const t of c.tags) tg.append(el('span', 'bcm-chiptag', '#' + t)); profView.append(tg); }
    profView.append(el('div', 'bcm-pmeta', '💬 채팅 ' + (profData.chatTotal || 0) + '개' + (c.updated_at ? ' · ✏️ ' + ago(c.updated_at) + ' 수정' : '')));

    const acts = el('div', 'bcm-pacts');
    const neu = el('button', 'bcm-btn ' + (chats.length ? 'sec' : 'pri'), '') as HTMLButtonElement;
    const setNeuLabel = () => { neu.textContent = greets.length > 1 ? '＋ 새 대화 (인사말 ' + (gIdx + 1) + ')' : '＋ 새 대화'; };
    setNeuLabel();
    if (chats.length) {
      const cont = el('button', 'bcm-btn pri', '💬 이어서 대화') as HTMLButtonElement;
      cont.addEventListener('click', () => go('/chat/' + chats[0].id));
      acts.append(cont);
    }
    neu.addEventListener('click', () => newChat(c.id, gIdx, neu));
    const ed = el('button', 'bcm-btn sec', '✏️ 수정') as HTMLButtonElement; ed.addEventListener('click', startEdit);
    acts.append(neu, ed); profView.append(acts);

    const section = (icon: string, title: string, body: string) => {
      if (!body || !body.trim()) return;
      const s = el('div', 'bcm-card bcm-psec');
      s.append(el('div', 'bcm-sect', icon + ' ' + title));
      const b = el('div', 'bcm-ptext clamp'); b.textContent = body.trim();
      const more = el('button', 'bcm-more', '더보기') as HTMLButtonElement;
      more.addEventListener('click', () => { b.classList.toggle('clamp'); more.textContent = b.classList.contains('clamp') ? '더보기' : '접기'; });
      s.append(b, more); profView.append(s);
      requestAnimationFrame(() => { if (b.scrollHeight <= b.clientHeight + 4) more.remove(); });
    };
    section('📣', '소개', c.creator_notes);
    section('📝', '캐릭터 설명', c.description);
    section('💭', '성격 · 말투', c.personality);
    section('🌍', '세계관 · 상황', c.scenario);

    if (greets.some((g) => g.trim())) {
      const s = el('div', 'bcm-card bcm-psec');
      const h = el('div', 'bcm-sech'); h.append(el('span', 'bcm-sect', '💬 첫 메시지'));
      const bub = el('div', 'bcm-prev bcm-prev0');
      const pa = el('div', 'pa'); const im = el('img') as HTMLImageElement; im.src = imgUrl(c, 'sm'); im.alt = ''; im.addEventListener('error', () => { pa.textContent = String(c.name).slice(0, 1); });
      pa.append(im);
      const pb = el('div', 'pb'); const pn = el('div', 'pn', c.name); const pt = el('div', 'pt');
      pb.append(pn, pt); bub.append(pa, pb);
      const draw = () => { const g = greets[gIdx] || ''; pt.innerHTML = g.trim() ? fmtMsg(g, c.name) : '<span style="opacity:.6">(이 인사말은 비어 있어요)</span>'; };
      if (greets.length > 1) {
        const sw = el('span', 'bcm-row bcm-gsw');
        const prev = el('button', 'bcm-copy', '◀') as HTMLButtonElement; const nxt = el('button', 'bcm-copy', '▶') as HTMLButtonElement;
        const lab = el('span', 'bcm-cnt', '');
        const upd = () => { lab.textContent = (gIdx + 1) + ' / ' + greets.length; draw(); setNeuLabel(); };
        prev.addEventListener('click', () => { gIdx = (gIdx - 1 + greets.length) % greets.length; upd(); });
        nxt.addEventListener('click', () => { gIdx = (gIdx + 1) % greets.length; upd(); });
        sw.append(prev, lab, nxt); h.append(sw); upd();
      } else draw();
      s.append(h, bub); profView.append(s);
    }

    if (gal.length) {
      const s = el('div', 'bcm-card bcm-psec');
      s.append(el('div', 'bcm-sect', '🖼️ 갤러리 (' + gal.length + ')'));
      const strip = el('div', 'bcm-gal');
      for (const g of gal) {
        const t = el('img') as HTMLImageElement; t.loading = 'lazy'; t.alt = g.caption || ''; t.src = API + '/images/' + g.image_id + '?size=sm';
        t.addEventListener('click', () => lightbox(API + '/images/' + g.image_id));
        t.addEventListener('error', () => t.remove());
        strip.append(t);
      }
      s.append(strip); profView.append(s);
    }

    if (chats.length) {
      const s = el('div', 'bcm-card bcm-psec');
      s.append(el('div', 'bcm-sect', '🕘 최근 대화'));
      for (const ch of chats) {
        const row = el('button', 'bcm-chatrow');
        row.append(el('span', 'nm', ch.name || '(이름 없는 대화)'), el('span', 'tm', ago(ch.updated_at)));
        row.addEventListener('click', () => go('/chat/' + ch.id));
        s.append(row);
      }
      profView.append(s);
    }

    const del = el('button', 'bcm-danger', '🗑️ 캐릭터 삭제') as HTMLButtonElement;
    let armT: any = null;
    del.addEventListener('click', async () => {
      if (!del.classList.contains('armed')) {
        del.classList.add('armed'); del.textContent = '정말 삭제할까요? 한 번 더 누르면 삭제돼요';
        armT = setTimeout(() => { del.classList.remove('armed'); del.textContent = '🗑️ 캐릭터 삭제'; }, 4000);
        return;
      }
      clearTimeout(armT); del.disabled = true; del.innerHTML = '<span class="bcm-sp"></span>삭제 중…';
      const r = await send('delete', { id: c.id });
      if (r.type === 'deleted') { listStale = true; showList(); showToast('"' + c.name + '" 삭제했어요.'); }
      else { del.disabled = false; del.textContent = '🗑️ 캐릭터 삭제'; showToast(r.message || '삭제 실패'); }
    });
    profView.append(del);
  }

  async function newChat(id: string, gi: number, btn: HTMLButtonElement) {
    const label = btn.textContent || '';
    btn.disabled = true; btn.innerHTML = '<span class="bcm-sp"></span>대화방 만드는 중…';
    try {
      const res = await fetch(API + '/chats', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ character_id: id, greeting_index: gi }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const chat: any = await res.json();
      const cid = chat && (chat.id || (chat.data && chat.data.id));
      if (!cid) throw new Error('no id');
      listStale = true;
      go('/chat/' + cid);
    } catch {
      showToast('새 대화를 바로 못 만들어서 루미버스 캐릭터 화면으로 이동해요.');
      go('/characters/' + id);
    } finally { btn.disabled = false; btn.textContent = label; }
  }

  // 수정
  function startEdit() {
    if (!profData) return;
    const c = profData.character;
    resetForm();
    editingId = c.id;
    avatarUrl = imgUrl(c, 'lg');
    thumb.src = avatarUrl; thumb.style.display = 'block'; av.classList.add('has');
    editTitle.textContent = '✏️ ' + c.name + ' 수정 중';
    setMode('edit');
    const src: any = {};
    for (const k of ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example', 'creator_notes']) src[k] = c[k] || '';
    src.tags = (c.tags || []).join(', ');
    src.alternate_greetings = (c.alternate_greetings || []).join('\n\n---\n\n');
    for (const f of FIELDS) { (inputs[f.k] as any).value = src[f.k] || ''; card[f.k] = src[f.k] || ''; }
    userEdited.clear();
    adv.open = !!((c.alternate_greetings || []).length || c.creator_notes);
    requestAnimationFrame(() => { refreshAll(); renderPreview(); });
    try { root.scrollIntoView({ block: 'start' }); } catch {}
  }
  function leaveEdit() { editingId = null; avatarUrl = null; }
  function resetForm() {
    fillTimers.forEach(clearTimeout); fillTimers = [];
    for (const f of FIELDS) { (inputs[f.k] as any).value = ''; delete card[f.k]; }
    userEdited.clear();
    image = null; avatarUrl = null;
    thumb.removeAttribute('src'); thumb.style.display = 'none'; av.classList.remove('has', 'new');
    impTa.value = ''; crIn.value = ''; showChip(''); setStatus('');
    refreshAll(); renderPreview();
  }
  editBack.addEventListener('click', () => { const id = editingId; leaveEdit(); resetForm(); if (id) openProfile(id); else setMode('studio'); });
  search.addEventListener('input', renderGrid);
  sortSel.addEventListener('change', renderGrid);
  reloadBtn.addEventListener('click', loadList);

  // ---- 이벤트 ----
  segStudio.addEventListener('click', () => { if (mode === 'studio' && profId) showList(); setMode('studio'); });
  segImport.addEventListener('click', () => setMode('import'));
  segCreate.addEventListener('click', () => setMode('create'));
  impBtn.addEventListener('click', doImport);
  quickBtn.addEventListener('click', () => runQuick(true));
  // 붙여넣으면 즉시, 타이핑하면 잠깐 멈췄을 때 자동 분배
  let qt: any = null;
  impTa.addEventListener('paste', () => { setTimeout(() => { autosize(impTa); runQuick(false); }, 0); });
  impTa.addEventListener('input', () => { autosize(impTa); clearTimeout(qt); qt = setTimeout(() => runQuick(false), 900); });
  // 드로어가 열리거나 폭이 바뀌면 높이 재계산
  let ro: any = null;
  try { ro = new ResizeObserver(() => requestAnimationFrame(refreshAll)); ro.observe(root); } catch {}
  crBtn.addEventListener('click', doDraft);
  av.addEventListener('click', (e) => { if (e.target === imgClear) return; pickImage(); });
  imgClear.addEventListener('click', (e) => { e.stopPropagation(); clearImage(); setStatus('이미지를 뺐어요.'); });
  // 태그 칩 입력
  const addTagsFrom = (raw: string) => {
    const cur = tagList(); let added = false;
    for (const t of raw.split(/[,，、#\n]+/).map((x) => x.trim()).filter(Boolean)) if (!cur.includes(t)) { cur.push(t); added = true; }
    if (added) setTags(cur);
  };
  chipIn.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTagsFrom(chipIn.value); chipIn.value = ''; }
    else if (e.key === 'Backspace' && !chipIn.value) { const cur = tagList(); cur.pop(); setTags(cur); }
  });
  chipIn.addEventListener('blur', () => { if (chipIn.value.trim()) { addTagsFrom(chipIn.value); chipIn.value = ''; } });
  chipIn.addEventListener('paste', () => setTimeout(() => { if (/[,，、#\n]/.test(chipIn.value)) { addTagsFrom(chipIn.value); chipIn.value = ''; } }, 0));
  chipBox.addEventListener('click', (e) => { if (e.target === chipBox) chipIn.focus(); });
  saveBtn.addEventListener('click', doCreate);
  jsonBtn.addEventListener('click', () => copyText(JSON.stringify(cardForSend(), null, 2), jsonBtn));

  setMode('studio');

  // ---- 호스트 등록 ----
  const handles: any[] = [];
  let tab: any = null;
  try {
    if (typeof ctx.ui?.registerDrawerTab === 'function') {
      tab = ctx.ui.registerDrawerTab({
        id: 'botcard-maker', title: '봇카드 제작 도우미', shortName: '봇카드', headerTitle: '캐릭터 스튜디오',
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
    closeLightbox(); clearTimeout(toastT);
    try { ro && ro.disconnect(); } catch {}
    fillTimers.forEach(clearTimeout); clearTimeout(qt);
    for (const h of handles.reverse()) { try { h.destroy && h.destroy(); } catch {} }
    try { if (!tab) root.remove(); } catch {}
    try { style.remove(); } catch {}
  };
}
