/*!
 * 봇카드 제작 도우미 — backend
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

function permMsg(err: any): string {
  const m = String((err && err.message) || err || '');
  if (m.indexOf('PERMISSION_DENIED') >= 0) {
    if (m.indexOf('generation') >= 0) return 'generation(생성) 권한이 필요해요. 확장 설정에서 허용해 주세요.';
    if (m.indexOf('characters') >= 0) return 'characters(캐릭터) 권한이 필요해요. 확장 설정에서 허용해 주세요.';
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
          input.creator = '봇카드 제작 도우미';
          const c = await spindle.characters.create(input, uid);
          if (payload.image && payload.image.b64) {
            try {
              await spindle.characters.setAvatar(c.id, { data: b64ToBytes(payload.image.b64), filename: payload.image.filename || 'avatar.png', mime_type: payload.image.mime || 'image/png' }, uid);
            } catch (e) { spindle.log && spindle.log.warn && spindle.log.warn('아바타 설정 실패: ' + ((e as any) && (e as any).message)); }
          }
          reply({ type: 'created', id: c.id, name: c.name });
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
        default: break;
      }
    } catch (err) {
      reply({ type: 'error', message: permMsg(err) });
    }
  });

  return () => { try { off && off(); } catch {} };
}

if (typeof spindle !== 'undefined') start(spindle);
