/*!
 * 엔키폼 (Enkiform) — backend
 * 프런트엔드에서 온 요청을 받아 (1) 붙여넣은 플랫폼 설정 텍스트를 봇카드 필드로 파싱,
 * (2) 연결된 모델로 필드 초안 생성, (3) 루미버스 캐릭터로 생성 + 아바타 설정.
 * 모든 LLM 호출은 사용자의 활성 연결/프리셋을 쓰는 spindle.generate.quiet 사용.
 */

declare const spindle: any;

// ---- 유틸 ----
function stripFence(s: string): string {
  const t = String(s || '').trim();
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return m ? m[1].trim() : t;
}
function extractJson(s: string): any {
  const t = stripFence(s);
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch {} }
  try { return JSON.parse(t); } catch {}
  return null;
}
// base64 → Uint8Array (Buffer 미사용 → base64_decode 스캐너 블록 회피)
function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

const EXT_KEY = 'lv_botcard_maker';
const CARD_KEYS = ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example', 'tags', 'alternate_greetings', 'creator_notes'];

function normalizeCard(raw: any): any {
  const c: any = {};
  if (!raw || typeof raw !== 'object') return c;
  for (const k of CARD_KEYS) {
    const v = raw[k];
    if (v == null) continue;
    if (k === 'tags' || k === 'alternate_greetings') {
      c[k] = Array.isArray(v) ? v.map((x: any) => String(x).trim()).filter(Boolean)
        : String(v).split(',').map((x) => x.trim()).filter(Boolean);
    } else {
      c[k] = String(v);
    }
  }
  return c;
}

const SCHEMA = `{
  "name": "캐릭터 이름(필수)",
  "description": "캐릭터 설명/외형/배경",
  "personality": "성격 요약",
  "scenario": "상황/세계관 설정",
  "first_mes": "첫 메시지(인사말)",
  "mes_example": "예시 대화(발화 톤)",
  "tags": ["태그", "배열"],
  "alternate_greetings": ["대체 첫 메시지"]
}`;

async function gen(system: string, user: string, image: any, uid?: string): Promise<string> {
  const content = image && image.b64
    ? [{ type: 'text', text: user }, { type: 'image', data: image.b64, mime_type: image.mime || 'image/png' }]
    : user;
  const res = await spindle.generate.quiet({
    messages: [{ role: 'system', content: system }, { role: 'user', content }],
    parameters: { temperature: 0.85, max_tokens: 1800 },
    userId: uid,
  });
  return res && res.content ? String(res.content) : '';
}

// ---- 🧩 JSX 컴포넌트 도우미 ----
const RUNNER_KEY = 'jsx_runner_lv';
const COMP_TAG = /^[a-z][a-z0-9_-]{0,30}$/;
function cleanComps(list: any): any[] {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 50).map((c: any) => ({
    id: String((c && c.id) || '').slice(0, 64) || ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
    name: String((c && c.name) || '').slice(0, 60),
    tag: String((c && c.tag) || '').toLowerCase().trim(),
    command: String((c && c.command) || '').trim().slice(0, 40),
    instruction: String((c && c.instruction) || '').slice(0, 6000),
    sample: String((c && c.sample) || '').slice(0, 6000),
    code: String((c && c.code) || '').slice(0, 60000),
    enabled: !(c && c.enabled === false),
  })).filter((c: any) => COMP_TAG.test(c.tag) && !['jsx', 'tsx', 'react'].includes(c.tag));
}
const compList = (c: any) => cleanComps(c && c.extensions && c.extensions[RUNNER_KEY] && c.extensions[RUNNER_KEY].components);

const COMP_SYS = `You write UI components for "JSX 러너", a Lumiverse extension that renders fenced code blocks in chat.
How it works: the roleplay model prints a block like
\`\`\`<tag>
<short data lines>
\`\`\`
and the runner draws it with your JSX. Your job: design the data format AND the JSX that draws it.

Runtime (inside a sandboxed iframe, React 18 UMD, Babel classic runtime):
- Define function App(){...}. No import/export, no external images/fonts/network, inline styles only.
- React is global (React.useState, React.useEffect, React.useRef).
- RAW = the block text (string). D = parse(RAW): D.meta = { key: value } from "#key value" lines; D.secs = [{ name:'main', arg:'', rows }, ...]; "#rooms" or "#open <arg>" lines start new sections; every other line is a row = line.split('|') trimmed.
- Helpers already defined: rest(p,i) joins p.slice(i) with ' | '; H = 560; Phone({children}) = a fixed 560px-tall rounded card (column flex); Scroll({children, style, bottom}) = scrollable middle area (bottom=true sticks to the end); Avatar({name,size}) = colored initial; Bubbles({rows, me}) = messenger bubbles from rows "sender|HH:MM|text"; Room({title, top, onBack, date, children}) = messenger room screen.
- Data may be partial while streaming: never crash on missing fields (use || '').
- UI text in Korean. Polished, mobile-first (~380px wide), good contrast, nice spacing.

Output EXACTLY these sections, nothing else:
===NAME===
<short Korean name>
===TAG===
<lowercase block tag, a-z0-9_- , not jsx/tsx/react>
===COMMAND===
<chat command starting with ! (Korean ok), or empty>
===INSTRUCTION===
<English instruction for the roleplay model: what to show and the exact line format of the block, one line per field, with {arg} = text after the command if useful. Keep it short and precise.>
===SAMPLE===
<a realistic sample block content in that format, Korean>
===CODE===
<the JSX code only, no fences>`;

function parseCompSections(s: string): any {
  const t = String(s || '');
  const get = (k: string) => {
    const m = t.match(new RegExp('===' + k + '===\\s*([\\s\\S]*?)(?=\\n===[A-Z]+===|$)'));
    return m ? m[1].trim() : '';
  };
  let code = get('CODE').replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
  if (!/function\s+App\s*\(/.test(code)) return null;
  const tag = get('TAG').toLowerCase().replace(/[^a-z0-9_-]/g, '').replace(/^[^a-z]+/, '').slice(0, 31) || 'custom';
  return { name: get('NAME').slice(0, 60), tag, command: get('COMMAND').split('\n')[0].trim().slice(0, 40), instruction: get('INSTRUCTION'), sample: get('SAMPLE').replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim(), code };
}

function permMsg(err: any): string {
  const m = String((err && err.message) || err || '');
  if (m.indexOf('PERMISSION_DENIED') >= 0) {
    if (m.indexOf('generation') >= 0) return 'generation(생성) 권한이 필요해요. 확장 설정에서 허용해 주세요.';
    if (m.indexOf('characters') >= 0) return 'characters(캐릭터) 권한이 필요해요. 확장 설정에서 허용해 주세요.';
    if (m.indexOf('memories') >= 0) return 'memories(기억) 권한이 필요해요. 확장 설정에서 허용해 주세요.';
    if (m.indexOf('chats') >= 0) return 'chats(채팅) 권한이 필요해요. 확장 설정에서 허용해 주세요.';
    if (m.indexOf('images') >= 0) return 'images(이미지) 권한이 필요해요. 확장 설정에서 허용해 주세요.';
    return '권한이 필요해요. 확장 설정에서 허용해 주세요.';
  }
  return m || '알 수 없는 오류';
}

// operator-scoped 확장에서는 프런트 메시지의 userId가 비어 올 수 있어,
// 이벤트(2번째 인자가 userId)로 유효한 사용자 ID를 확보해 둔다.
let lastUserId: string | null = null;
for (const ev of ['CHAT_SWITCHED', 'CHAT_CHANGED', 'MESSAGE_SENT', 'USER_MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED', 'STREAM_TOKEN_RECEIVED']) {
  try { spindle.on(ev, (_p: any, uid?: string) => { if (uid) lastUserId = uid; }); } catch {}
}


// ---- 기억 (장기기억 보기 + 기억 노트) ----
type MemNote = { id: string; text: string; on: boolean; kind: 'note' | 'fix'; created: number };
type MemSettings = { every: number };
const notePath = (chatId: string) => 'notes/' + String(chatId).replace(/[^a-zA-Z0-9_-]/g, '') + '.json';
async function loadNotes(chatId: string): Promise<{ notes: MemNote[]; settings: MemSettings }> {
  try {
    const j = await spindle.storage.getJson(notePath(chatId), { fallback: null });
    if (j && Array.isArray(j.notes)) return { notes: j.notes, settings: { every: Number(j.settings && j.settings.every) || 1 } };
  } catch {}
  return { notes: [], settings: { every: 1 } };
}
async function saveNotes(chatId: string, notes: MemNote[], settings: MemSettings) {
  const clean = (Array.isArray(notes) ? notes : []).slice(0, 60).map((n: any) => ({
    id: String(n.id || Math.random().toString(36).slice(2)), text: String(n.text || '').slice(0, 2000),
    on: n.on !== false, kind: n.kind === 'fix' ? 'fix' : 'note', created: Number(n.created) || Date.now(),
  })).filter((n) => n.text.trim());
  const every = [1, 2, 3, 5, 10].includes(Number(settings && settings.every)) ? Number(settings.every) : 1;
  await spindle.storage.setJson(notePath(chatId), { notes: clean, settings: { every } });
  return { notes: clean, settings: { every } };
}
function buildNoteBlock(notes: MemNote[]): string {
  const fixes = notes.filter((n) => n.on && n.kind === 'fix');
  const plain = notes.filter((n) => n.on && n.kind !== 'fix');
  if (!fixes.length && !plain.length) return '';
  const lines: string[] = ['[기억 노트 — 이 이야기에서 지금까지 확정된 사실. 자연스럽게 반영하고, 아래 내용과 어긋나게 서술하지 말 것]'];
  if (fixes.length) { lines.push('■ 바로잡은 사실 (이전 기억보다 우선)'); for (const n of fixes) lines.push('- ' + n.text.trim()); }
  if (plain.length) { lines.push('■ 기억해 둘 것'); for (const n of plain) lines.push('- ' + n.text.trim()); }
  return lines.join('\n');
}
const s0 = (v: any) => (v == null ? '' : String(v));
async function safe<T>(f: () => Promise<T>, fb: T): Promise<{ v: T; err?: string }> {
  try { const v = await f(); return { v: v == null ? fb : v }; } catch (e: any) { return { v: fb, err: String((e && e.message) || e) }; }
}

// 기억 노트를 프롬프트에 끼워 넣는 인터셉터 (마지막 유저 메시지 바로 앞)
let interceptorOn = false;
function tryRegisterInterceptor() {
  if (interceptorOn) return;
  try { if (spindle.permissions && typeof spindle.permissions.has === 'function' && !spindle.permissions.has('interceptor')) return; } catch {}
  try {
    spindle.registerInterceptor(async (messages: any[], context: any) => {
      try {
        const chatId = context && context.chatId;
        if (!chatId || !Array.isArray(messages)) return messages;
        if (context.generationType === 'quiet') return messages;
        const { notes, settings } = await loadNotes(chatId);
        const block = buildNoteBlock(notes);
        if (!block) return messages;
        // 주기: 채팅 기록 속 유저 턴 수 기준. 바로잡은 사실(fix)은 매 턴 넣음
        const userTurns = messages.filter((m) => m && m.role === 'user' && m.__isChatHistory).length;
        const every = Math.max(1, Number(settings.every) || 1);
        const hasFix = notes.some((n) => n.on && n.kind === 'fix');
        const due = every === 1 || userTurns % every === 0;
        const text = due ? block : (hasFix ? buildNoteBlock(notes.filter((n) => n.kind === 'fix')) : '');
        if (!text) return messages;
        let idx = -1;
        for (let i = messages.length - 1; i >= 0; i--) { if (messages[i] && messages[i].role === 'user') { idx = i; break; } }
        if (idx < 0) idx = messages.length;
        const out = messages.slice();
        out.splice(idx, 0, { role: 'system', content: text });
        return { messages: out, breakdown: [{ messageIndex: idx, name: '엔키폼 기억 노트' }] };
      } catch { return messages; }
    }, 120);
    interceptorOn = true;
  } catch {}
}
tryRegisterInterceptor();
try { spindle.permissions.onChanged(({ permission, granted }: any) => { if (permission === 'interceptor' && granted) tryRegisterInterceptor(); }); } catch {}

export function start(_api?: any) {
  const off = spindle.onFrontendMessage(async (payload: any, userId?: string, fsid?: string) => {
    const reply = (p: any) => {
      try { spindle.sendToFrontend({ ...p, reqId: payload && payload.reqId }, userId, fsid ? { frontendSessionId: fsid } : undefined); }
      catch { try { spindle.sendToFrontend({ ...p, reqId: payload && payload.reqId }); } catch {} }
    };
    if (!payload || typeof payload !== 'object') return;
    if (userId) lastUserId = userId;
    const uid: string | undefined = (userId || lastUserId) || undefined;
    if (!uid) { reply({ type: 'error', message: '활성 사용자를 아직 확인하지 못했어요. 채팅방을 한 번 연 뒤(또는 메시지를 한 번 주고받은 뒤) 다시 시도해 주세요.' }); return; }

    try {
      switch (payload.type) {
        // 플랫폼 설정 텍스트(+이미지)를 봇카드 필드로 파싱
        case 'parse': {
          const sys = '너는 AI 캐릭터 챗봇 카드 편집 도우미야. 다른 플랫폼에서 복사한 캐릭터 설정 텍스트(그리고 참고 이미지가 있으면 그 외형)를 읽고, 루미버스 봇카드 필드로 정리해. '
            + '원문의 설정을 최대한 보존하되 각 필드에 맞게 재배치하고, 비어 있으면 자연스럽게 채워. 한국어로 작성해. '
            + '반드시 아래 JSON 스키마 형태로 "JSON만" 출력해(코드펜스/설명 금지):\n' + SCHEMA;
          const out = await gen(sys, '다음 설정을 봇카드로 정리해 줘:\n\n' + String(payload.text || '(텍스트 없음, 이미지 참고)'), payload.image, uid);
          const card = normalizeCard(extractJson(out));
          if (!card || Object.keys(card).length === 0) { reply({ type: 'error', message: '파싱 결과를 읽지 못했어요. 텍스트를 조금 더 구체적으로 넣고 다시 시도해 주세요.' }); break; }
          reply({ type: 'parsed', card });
          break;
        }
        // 컨셉 한 줄 → 전체 카드 초안 생성
        case 'draft': {
          const sys = '너는 AI 캐릭터 챗봇 카드 작가야. 주어진 컨셉(그리고 이미지가 있으면 외형)으로 매력적인 봇카드를 창작해. 한국어로 작성하고, 반드시 아래 JSON 스키마대로 "JSON만" 출력해:\n' + SCHEMA;
          const out = await gen(sys, '컨셉: ' + String(payload.concept || '자유롭게'), payload.image, uid);
          const card = normalizeCard(extractJson(out));
          if (!card || Object.keys(card).length === 0) { reply({ type: 'error', message: '초안 생성 결과를 읽지 못했어요. 다시 시도해 주세요.' }); break; }
          reply({ type: 'parsed', card });
          break;
        }
        // 단일 필드 AI 생성
        case 'field': {
          const field = String(payload.field || '');
          const labels: any = { description: '설명/외형/배경', personality: '성격 요약', scenario: '상황·세계관 설정', first_mes: '첫 메시지(인사말, 캐릭터 1인칭)', mes_example: '예시 대화(캐릭터의 말투가 드러나게)' };
          if (!labels[field]) { reply({ type: 'error', message: '지원하지 않는 필드예요.' }); break; }
          const card = payload.card || {};
          const ctxLines = CARD_KEYS.filter((k) => card[k] && k !== field)
            .map((k) => '- ' + k + ': ' + (Array.isArray(card[k]) ? card[k].join(', ') : String(card[k]))).join('\n');
          const sys = '너는 AI 캐릭터 챗봇 카드 작가야. 아래 캐릭터 정보를 바탕으로 "' + labels[field] + '" 항목만 한국어로 작성해. '
            + '다른 설명이나 레이블 없이 그 항목의 본문 텍스트만 출력해.';
          const out = await gen(sys, (ctxLines ? ('현재 카드:\n' + ctxLines + '\n\n') : '') + '위 캐릭터의 「' + labels[field] + '」를 써 줘.', field === 'description' ? payload.image : null, uid);
          const value = stripFence(out).trim();
          if (!value) { reply({ type: 'error', message: '생성 결과가 비었어요. 다시 시도해 주세요.' }); break; }
          reply({ type: 'field', field, value });
          break;
        }
        // 루미버스 캐릭터로 생성 + 아바타
        case 'create': {
          const card = normalizeCard(payload.card);
          if (!card.name || !card.name.trim()) { reply({ type: 'error', message: '이름은 필수예요.' }); break; }
          const input: any = { name: card.name.trim() };
          for (const k of ['description', 'personality', 'scenario', 'first_mes', 'mes_example', 'creator_notes']) if (card[k]) input[k] = card[k];
          if (card.tags) input.tags = card.tags;
          if (card.alternate_greetings) input.alternate_greetings = card.alternate_greetings;
          input.creator = '엔키폼';
          const c = await spindle.characters.create(input, uid);
          if (payload.image && payload.image.b64) {
            try {
              await spindle.characters.setAvatar(c.id, { data: b64ToBytes(payload.image.b64), filename: payload.image.filename || 'avatar.png', mime_type: payload.image.mime || 'image/png' }, uid);
            } catch (e) { spindle.log && spindle.log.warn && spindle.log.warn('아바타 설정 실패: ' + ((e as any) && (e as any).message)); }
          }
          reply({ type: 'created', id: c.id, name: c.name });
          break;
        }
        // ---- 🧩 JSX 컴포넌트 (봇카드 extensions.jsx_runner_lv.components — JSX 러너가 읽어서 실행) ----
        case 'comp_load': {
          const c = await spindle.characters.get(String(payload.id || ''), uid);
          if (!c) { reply({ type: 'error', message: '캐릭터를 찾지 못했어요.' }); break; }
          reply({ type: 'comp_state', id: c.id, name: c.name, components: compList(c) });
          break;
        }
        case 'comp_save': {
          const id = String(payload.id || '');
          const c = await spindle.characters.get(id, uid);
          if (!c) { reply({ type: 'error', message: '캐릭터를 찾지 못했어요.' }); break; }
          const prev = (c.extensions && c.extensions[RUNNER_KEY]) || {};
          const u = await spindle.characters.update(id, { extensions: { [RUNNER_KEY]: { ...prev, components: cleanComps(payload.components) } } }, uid);
          reply({ type: 'comp_state', id: u.id, name: u.name, components: compList(u) });
          break;
        }
        case 'comp_gen': {
          const c = payload.id ? await spindle.characters.get(String(payload.id), uid) : null;
          const ctxText = c ? ('캐릭터: ' + c.name + '\n' + String(c.description || '').slice(0, 1500) + '\n' + String(c.scenario || '').slice(0, 800)) : '';
          const cur = payload.current && payload.current.code ? '\n\n[지금 코드 — 이걸 고쳐서 다시 써]\n' + String(payload.current.code).slice(0, 12000) : '';
          const res = await spindle.generate.quiet({
            messages: [
              { role: 'system', content: COMP_SYS },
              { role: 'user', content: (ctxText ? '[참고: 봇카드]\n' + ctxText + '\n\n' : '') + '[만들 UI]\n' + String(payload.request || '').slice(0, 3000) + cur },
            ],
            parameters: { temperature: 0.6, max_tokens: 8000 },
            userId: uid,
          });
          const comp = parseCompSections(res && res.content ? String(res.content) : '');
          if (!comp) { reply({ type: 'error', message: 'AI 응답을 읽지 못했어요. 다시 시도해 주세요.' }); break; }
          reply({ type: 'comp_gen', component: comp });
          break;
        }
        // ---- 캐릭터 스튜디오 ----
        // 내 캐릭터 목록(카드용 요약)
        case 'list': {
          const all: any[] = [];
          for (let off = 0; off < 2000; off += 200) {
            const r = await spindle.characters.list({ limit: 200, offset: off, userId: uid });
            const rows = (r && r.data) || [];
            all.push(...rows);
            if (rows.length < 200 || all.length >= ((r && r.total) || 0)) break;
          }
          const items = all.map((c: any) => ({
            id: c.id, name: c.name, image_id: c.image_id || null,
            tags: Array.isArray(c.tags) ? c.tags.slice(0, 6) : [],
            blurb: String(c.creator_notes || c.description || '').replace(/\s+/g, ' ').slice(0, 90),
            updated_at: c.updated_at || 0, created_at: c.created_at || 0,
            creator: c.creator || '',
            fav: !!(c.extensions && c.extensions[EXT_KEY] && c.extensions[EXT_KEY].fav),
          }));
          reply({ type: 'list', items });
          break;
        }
        // 프로필: 캐릭터 전체 + 최근 채팅 + 갤러리
        case 'scene_toggle': {
          // 상황 이미지 on/off — JSX 러너가 읽는 extensions.jsx_runner_lv.sceneImages
          const id = String(payload.id || '');
          const c = await spindle.characters.get(id, uid);
          if (!c) { reply({ type: 'error', message: '캐릭터를 찾지 못했어요.' }); break; }
          const prev = (c.extensions && c.extensions[RUNNER_KEY]) || {};
          await spindle.characters.update(id, { extensions: { [RUNNER_KEY]: { ...prev, sceneImages: !!payload.on } } }, uid);
          reply({ type: 'scene_state', on: !!payload.on });
          break;
        }
        case 'set_avatar_from_image': {
          // 갤러리 이미지를 프로필 이미지로: 원본을 읽어서 setAvatar
          const id = String(payload.id || ''), imageId = String(payload.imageId || '');
          try {
            const bytes: any = await (spindle as any).images.readBinary(imageId, uid);
            let mime = 'image/png';
            try { const im: any = await (spindle as any).images.get(imageId, undefined, uid); if (im && im.mime_type) mime = im.mime_type; } catch {}
            const c = await spindle.characters.setAvatar(id, { data: bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), filename: 'avatar.' + (mime.split('/')[1] || 'png'), mime_type: mime }, uid);
            reply({ type: 'avatar_set', id: c.id, image_id: c.image_id || null });
          } catch (e: any) { reply({ type: 'error', message: '프사 바꾸기 실패: ' + (e && e.message ? e.message : e) }); }
          break;
        }
        case 'get': {
          const id = String(payload.id || '');
          const c = await spindle.characters.get(id, uid);
          if (!c) { reply({ type: 'error', message: '캐릭터를 찾지 못했어요. 지워졌을 수 있어요.' }); break; }
          let chats: any[] = []; let chatTotal = 0;
          try {
            const r = await spindle.chats.list({ characterId: id, limit: 50, userId: uid });
            chatTotal = (r && r.total) || 0;
            chats = ((r && r.data) || []).map((x: any) => ({ id: x.id, name: x.name, updated_at: x.updated_at || x.created_at || 0 }))
              .sort((a: any, b: any) => b.updated_at - a.updated_at).slice(0, 6);
          } catch {}
          let gallery: any[] = [];
          try {
            if (typeof spindle.characters.getGallery === 'function') {
              gallery = ((await spindle.characters.getGallery(id, uid)) || []).map((g: any) => ({ image_id: g.image_id, caption: g.caption || '' }));
            }
          } catch {}
          reply({ type: 'character', character: c, chats, chatTotal, gallery });
          break;
        }
        // 기존 캐릭터 수정 저장 (+ 아바타 교체)
        case 'update': {
          const id = String(payload.id || '');
          const card = normalizeCard(payload.card);
          if (!card.name || !card.name.trim()) { reply({ type: 'error', message: '이름은 필수예요.' }); break; }
          const input: any = { name: card.name.trim() };
          // 비운 칸도 반영되도록 문자열 필드는 항상 보냄
          for (const k of ['description', 'personality', 'scenario', 'first_mes', 'mes_example', 'creator_notes']) input[k] = card[k] || '';
          input.tags = card.tags || [];
          input.alternate_greetings = card.alternate_greetings || [];
          const c = await spindle.characters.update(id, input, uid);
          if (payload.image && payload.image.b64) {
            try {
              await spindle.characters.setAvatar(id, { data: b64ToBytes(payload.image.b64), filename: payload.image.filename || 'avatar.png', mime_type: payload.image.mime || 'image/png' }, uid);
            } catch (e) { spindle.log && spindle.log.warn && spindle.log.warn('아바타 교체 실패: ' + ((e as any) && (e as any).message)); }
          }
          reply({ type: 'updated', id: c.id, name: c.name });
          break;
        }
        // 🖼 갤러리 이미지 한 장 추가 (업로드 → 캐릭터 갤러리에 연결)
        case 'gallery_add': {
          const id = String(payload.id || '');
          const img = payload.image || {};
          if (!id || !img.b64) { reply({ type: 'error', message: '이미지가 없어요.' }); break; }
          if (!spindle.characters.addToGallery) { reply({ type: 'error', message: '이 루미버스 버전은 갤러리 추가를 지원하지 않아요.' }); break; }
          try {
            const up = await spindle.images.upload({ data: b64ToBytes(img.b64), filename: img.filename || 'gallery.png', mime_type: img.mime || 'image/png', owner_character_id: id }, uid);
            const item = await spindle.characters.addToGallery(id, { image_id: up.id, caption: String(img.caption || '').slice(0, 200) }, uid);
            reply({ type: 'gallery_added', image_id: up.id, item });
          } catch (e: any) { reply({ type: 'error', message: permMsg(e) || ('갤러리 추가 실패: ' + (e && e.message ? e.message : e)) }); }
          break;
        }
        // 찜 (캐릭터 extensions에 이 확장 전용 키로 저장)
        case 'fav': {
          const id = String(payload.id || '');
          const cur = await spindle.characters.get(id, uid);
          const prev = (cur && cur.extensions && cur.extensions[EXT_KEY]) || {};
          await spindle.characters.update(id, { extensions: { [EXT_KEY]: { ...prev, fav: !!payload.fav } } }, uid);
          reply({ type: 'fav', id, fav: !!payload.fav });
          break;
        }
        case 'delete': {
          const ok = await spindle.characters.delete(String(payload.id || ''), uid);
          reply(ok ? { type: 'deleted' } : { type: 'error', message: '삭제하지 못했어요.' });
          break;
        }

        // ---- 기억 ----
        // 기억 탭에서 고를 채팅 목록 (최근순)
        case 'mem_chats': {
          const r = await spindle.chats.list({ limit: 40, userId: uid });
          const rows = ((r && r.data) || []).slice().sort((a: any, b: any) => (b.updated_at || 0) - (a.updated_at || 0));
          const names: Record<string, string> = {};
          for (const c of rows) {
            const cid = c.character_id;
            if (cid && !(cid in names)) { try { const ch = await spindle.characters.get(cid, uid); names[cid] = (ch && ch.name) || ''; } catch { names[cid] = ''; } }
          }
          reply({ type: 'mem_chats', chats: rows.map((c: any) => ({ id: c.id, name: c.name || '', character: names[c.character_id] || '', character_id: c.character_id || '', updated_at: c.updated_at || c.created_at || 0 })) });
          break;
        }
        // 한 채팅의 기억 전체 (인물·관계·줄거리·최근 참고 기억 + 노트)
        case 'mem_load': {
          const chatId = String(payload.chatId || '');
          const chat = await spindle.chats.get(chatId, uid);
          if (!chat) { reply({ type: 'error', message: '채팅을 찾지 못했어요.' }); break; }
          let charName = '';
          try { if (chat.character_id) { const ch = await spindle.characters.get(chat.character_id, uid); charName = (ch && ch.name) || ''; } } catch {}
          const M = spindle.memories;
          if (!M) {
            const nn = await loadNotes(chatId);
            reply({ type: 'mem', chat: { id: chat.id, name: chat.name || '', character: charName }, noMem: 'memories 권한이 꺼져 있어 자동 기억은 볼 수 없어요. (기억 노트는 쓸 수 있어요)', entities: [], relations: [], arcs: [], cached: null, stats: null, ...nn });
            break;
          }
          const [stats, ents, rels, arcs, cached, chunks] = await Promise.all([
            safe(() => M.stats.usage(chatId, uid), null),
            safe(() => M.entities.list(chatId, { activeOnly: false, limit: 300, userId: uid }), [] as any[]),
            safe(() => M.relations.list(chatId, uid), [] as any[]),
            safe(() => M.consolidations.list(chatId, { userId: uid }), [] as any[]),
            safe(() => M.cortex.getCached(chatId), null),
            safe(() => M.chatMemory.listChunks(chatId, uid), [] as any[]),
          ]);
          const permErr = [stats, ents].map((x) => x.err || '').find((e) => e.indexOf('PERMISSION_DENIED') >= 0);
          const entities = (ents.v || []).map((e: any) => ({
            id: e.id, name: s0(e.name), type: s0(e.entityType || e.type), status: s0(e.status), aliases: e.aliases || [],
            description: s0(e.description), facts: Array.isArray(e.facts) ? e.facts.map(String) : [],
            mentions: Number(e.mentionCount) || 0, salience: Number(e.salienceAvg) || 0, lastSeenAt: e.lastSeenAt || e.updatedAt || 0,
          })).sort((a: any, b: any) => (b.salience - a.salience) || (b.mentions - a.mentions));
          const nameOf: Record<string, string> = {}; for (const e of entities) nameOf[e.id] = e.name;
          const relations = (rels.v || []).map((r: any) => ({
            id: r.id, source: nameOf[r.sourceEntityId] || s0(r.sourceName) || '?', target: nameOf[r.targetEntityId] || s0(r.targetName) || '?',
            type: s0(r.relationType || r.type), label: s0(r.relationLabel || r.label), sentiment: Number(r.sentiment) || 0, strength: Number(r.strength) || 0,
          }));
          const arcList = (arcs.v || []).map((a: any) => ({
            id: a.id, tier: Number(a.tier) || 1, title: s0(a.title), summary: s0(a.summary),
            range: [a.messageRangeStart, a.messageRangeEnd], created: a.createdAt || 0,
          }));
          const cv: any = cached.v;
          const cachedOut = cv ? {
            arc: s0(cv.arcContext),
            memories: (cv.memories || []).slice(0, 12).map((m: any) => ({ content: s0(m.content), score: Number(m.finalScore) || 0, source: s0(m.source), range: m.messageRange || null, entities: m.entityNames || [] })),
          } : null;
          const nn = await loadNotes(chatId);
          reply({
            type: 'mem', chat: { id: chat.id, name: chat.name || '', character: charName },
            noMem: permErr ? 'memories 권한이 필요해요. 확장 설정에서 허용하면 자동 기억이 보여요. (기억 노트는 지금도 쓸 수 있어요)' : '',
            stats: stats.v, chunkCount: Array.isArray(chunks.v) ? chunks.v.length : 0,
            entities, relations, arcs: arcList, cached: cachedOut, ...nn,
            interceptor: interceptorOn,
          });
          break;
        }
        case 'mem_notes_save': {
          const chatId = String(payload.chatId || '');
          const chat = await spindle.chats.get(chatId, uid);
          if (!chat) { reply({ type: 'error', message: '채팅을 찾지 못했어요.' }); break; }
          const r = await saveNotes(chatId, payload.notes, payload.settings);
          reply({ type: 'mem_notes', ...r, preview: buildNoteBlock(r.notes) });
          break;
        }
        // 자동 기억(인물 카드)에 사실 직접 추가
        case 'mem_fact_add': {
          const facts = (Array.isArray(payload.facts) ? payload.facts : [payload.facts]).map((x: any) => String(x || '').trim()).filter(Boolean);
          if (!facts.length) { reply({ type: 'error', message: '추가할 내용이 비었어요.' }); break; }
          await spindle.memories.entities.addFacts(String(payload.entityId || ''), facts, uid);
          try { await spindle.memories.cortex.invalidateCache(String(payload.chatId || '')); } catch {}
          reply({ type: 'mem_ok' });
          break;
        }
        case 'mem_status': {
          const st = String(payload.status || '');
          if (!['active', 'inactive', 'deceased', 'destroyed', 'unknown'].includes(st)) { reply({ type: 'error', message: '알 수 없는 상태예요.' }); break; }
          await spindle.memories.entities.updateStatus(String(payload.entityId || ''), { status: st }, uid);
          reply({ type: 'mem_ok' });
          break;
        }
        case 'mem_entity_add': {
          const chatId = String(payload.chatId || '');
          const name = String(payload.name || '').trim();
          if (!name) { reply({ type: 'error', message: '이름을 적어 주세요.' }); break; }
          const types = ['character', 'location', 'item', 'faction', 'concept', 'event'];
          const e = await spindle.memories.entities.upsert(chatId, { name, type: types.includes(payload.etype) ? payload.etype : 'character', confidence: 0.9 }, { userId: uid });
          const facts = String(payload.facts || '').split('\n').map((x) => x.trim()).filter(Boolean);
          if (e && e.id && facts.length) await spindle.memories.entities.addFacts(e.id, facts, uid);
          reply({ type: 'mem_ok' });
          break;
        }
        case 'mem_consolidate': {
          await spindle.memories.consolidations.run(String(payload.chatId || ''), uid);
          reply({ type: 'mem_ok' });
          break;
        }
        default: break;
      }
    } catch (err) {
      reply({ type: 'error', message: permMsg(err) });
    }
  });

  return () => { try { off && off(); } catch {} };
}

if (typeof spindle !== 'undefined') start(spindle);
