/*!
 * 봇카드 즉시 파서 (AI 없이)
 * 붙여넣은 캐릭터 프롬프트의 머리말(이름:, ## 성격, [외형], **첫 메시지** 등)을 읽어
 * 봇카드 필드로 나눠 담는다. 봇카드 JSON(chara_card v1/v2)도 그대로 인식.
 */

export type Card = Record<string, string>;

type Key = 'name' | 'description' | 'personality' | 'scenario' | 'first_mes' | 'mes_example' | 'tags' | 'alternate_greetings' | 'creator_notes';

// 머리말 별칭 → 필드. (소문자·공백 제거 후 비교)
const ALIASES: Array<[Key, string[]]> = [
  ['name', ['이름', '캐릭터명', '캐릭터이름', '캐릭명', '봇이름', '성명', 'name', 'charname', 'charactername']],
  ['first_mes', ['첫메시지', '첫메세지', '첫대사', '첫인사', '인사말', '시작메시지', '시작메세지', '첫상황', '도입부', '프롤로그', '오프닝', 'greeting', 'firstmessage', 'firstmes', 'first_mes', 'intro', 'opening']],
  ['alternate_greetings', ['대체첫메시지', '대체인사말', '추가첫메시지', '추가인사말', '다른첫메시지', '대체시작', 'alternategreetings', 'alternate_greetings', 'altgreetings']],
  ['mes_example', ['예시대화', '대화예시', '예시대사', '대사예시', '말투예시', '예시', '샘플대화', 'exampledialogue', 'exampledialog', 'examplemessages', 'mes_example', 'mesexample', 'dialogueexamples', 'examples']],
  ['personality', ['성격', '성격요약', '성향', '특징', '성격및특징', '성격특징', '말투', '말투와성격', '성격과말투', '화법', '습관', '버릇', 'personality', 'traits', 'personalitysummary', 'speech', 'speechstyle']],
  ['scenario', ['시나리오', '세계관', '상황', '상황설정', '배경상황', '세계관설정', '장소', '관계', '유저와의관계', 'user와의관계', '{{user}}와의관계', 'scenario', 'world', 'setting', 'worldsetting', 'lore', 'relationship']],
  ['tags', ['태그', '키워드', '해시태그', 'tags', 'keywords']],
  ['creator_notes', ['제작자노트', '제작노트', '제작자메모', '작가노트', '주의사항', '유의사항', '참고사항', '공지', 'creatornotes', 'creator_notes', 'notes']],
  ['description', ['설명', '캐릭터설명', '소개', '캐릭터소개', '외형', '외모', '외관', '생김새', '배경', '배경설정', '배경스토리', '과거', '전사', '프로필', '기본정보', '기본프로필', '정보', '설정', '캐릭터설정', '신상', '능력', '특기', '좋아하는것', '싫어하는것', '호불호', 'description', 'appearance', 'background', 'backstory', 'profile', 'bio', 'info', 'basicinfo', 'details', 'abilities', 'likes', 'dislikes']],
];

const ALIAS_MAP = new Map<string, Key>();
for (const [k, list] of ALIASES) for (const a of list) if (!ALIAS_MAP.has(a)) ALIAS_MAP.set(a, k);

function norm(label: string): string {
  return label.toLowerCase()
    .replace(/[\s·・‧\-_/&()（）]+/g, '')
    .replace(/^(캐릭터의?|char'?s?)/, (m) => (m.startsWith('캐릭터') ? '캐릭터' : ''))
    .replace(/[:：]+$/, '');
}

function lookup(label: string): Key | null {
  const n = norm(label);
  if (!n || n.length > 16) return null;
  if (ALIAS_MAP.has(n)) return ALIAS_MAP.get(n)!;
  // '캐릭터 외형' → '외형' 처럼 접두어 떼고 재시도
  const stripped = n.replace(/^(캐릭터|봇|char|character)/, '');
  if (stripped && ALIAS_MAP.has(stripped)) return ALIAS_MAP.get(stripped)!;
  return null;
}

type Header = { key: Key; label: string; inline: string; bullet: boolean };

// 한 줄이 머리말인지 판별
function parseHeader(line: string): Header | null {
  const s = line.trim();
  if (!s || s.length > 80) return null;
  let m: RegExpMatchArray | null;

  // ## 성격 / ### 외형: …
  if ((m = s.match(/^#{1,6}\s*(.+?)\s*(?:[:：]\s*(.*))?$/))) {
    const k = lookup(stripDeco(m[1])); if (k) return { key: k, label: m[1], inline: (m[2] || '').trim(), bullet: false };
  }
  // [성격] … / 【외형】 / 〔이름〕 / <성격>
  if ((m = s.match(/^[\[【〔「<]\s*([^\]】〕」>]{1,20})\s*[\]】〕」>]\s*[:：]?\s*(.*)$/))) {
    const k = lookup(m[1]); if (k) return { key: k, label: m[1], inline: m[2].trim(), bullet: false };
  }
  // **성격** / **성격:** …
  if ((m = s.match(/^\*\*\s*([^*]{1,20}?)\s*[:：]?\s*\*\*\s*[:：]?\s*(.*)$/))) {
    const k = lookup(m[1]); if (k) return { key: k, label: m[1], inline: m[2].trim(), bullet: false };
  }
  // ▶ 성격: … / - 이름: … / 1. 성격: …
  const bulletRe = /^(?:[-*•▶▷■□◆◇●○★☆※✦✧❖➤→]|\d{1,2}[.)])\s*/;
  const bullet = bulletRe.test(s);
  const body = s.replace(bulletRe, '');
  if ((m = body.match(/^([^:：\n]{1,16}?)\s*[:：]\s*(.*)$/))) {
    const k = lookup(stripDeco(m[1])); if (k) return { key: k, label: m[1], inline: m[2].trim(), bullet };
  }
  // 콜론 없이 머리말만 있는 줄: "성격" / "■ 외형" (짧고 별칭과 정확히 일치할 때만)
  if (body.length <= 12) {
    const k = lookup(stripDeco(body)); if (k) return { key: k, label: body, inline: '', bullet };
  }
  return null;
}

function stripDeco(s: string): string {
  return s.replace(/^[\s*_~`#\[【〔「<]+|[\s*_~`\]】〕」>]+$/g, '').trim();
}

// 봇카드 JSON(chara_card v1/v2, 루미버스/리스 등)
function tryJson(text: string): Card | null {
  const t = text.trim();
  if (!t.startsWith('{')) return null;
  let o: any;
  try { o = JSON.parse(t); } catch { return null; }
  const d = o && typeof o.data === 'object' ? o.data : o;
  if (!d || typeof d !== 'object') return null;
  const out: Card = {};
  const pick = (k: Key, ...cands: string[]) => {
    for (const c of cands) {
      const v = d[c];
      if (v == null || v === '') continue;
      out[k] = Array.isArray(v) ? v.map(String).join(k === 'tags' ? ', ' : '\n\n---\n\n') : String(v);
      return;
    }
  };
  pick('name', 'name', 'char_name');
  pick('description', 'description', 'char_persona');
  pick('personality', 'personality');
  pick('scenario', 'scenario', 'world_scenario');
  pick('first_mes', 'first_mes', 'char_greeting', 'greeting');
  pick('mes_example', 'mes_example', 'example_dialogue');
  pick('tags', 'tags');
  pick('alternate_greetings', 'alternate_greetings');
  pick('creator_notes', 'creator_notes', 'creatorcomment');
  return Object.keys(out).length ? out : null;
}

// XML 태그형: <description>…</description>, <personality>…</personality>
function tryXml(text: string): Card | null {
  const out: Card = {};
  const re = /<([a-zA-Z_가-힣][\w가-힣 ]{0,20})>([\s\S]*?)<\/\1>/g;
  let m: RegExpExecArray | null; let hits = 0;
  while ((m = re.exec(text))) {
    const k = lookup(m[1]);
    if (!k) continue;
    const v = m[2].trim(); if (!v) continue;
    out[k] = out[k] ? out[k] + '\n\n' + v : v; hits++;
  }
  return hits >= 2 ? out : null;
}

export type ParseResult = { card: Card; sections: number; source: 'json' | 'xml' | 'headers' | 'none' };

export function quickParse(text: string): ParseResult {
  const src = String(text || '').replace(/\r\n?/g, '\n');
  if (!src.trim()) return { card: {}, sections: 0, source: 'none' };

  const j = tryJson(src); if (j) return { card: j, sections: Object.keys(j).length, source: 'json' };
  const x = tryXml(src); if (x) return { card: x, sections: Object.keys(x).length, source: 'xml' };

  const buckets: Record<string, string[]> = {};
  const push = (k: Key, line: string) => { (buckets[k] = buckets[k] || []).push(line); };
  let cur: Key | null = null;
  let curLabel = '';
  const preamble: string[] = [];
  let sections = 0;
  let inFence = false;

  for (const raw of src.split('\n')) {
    if (/^\s*```/.test(raw)) { inFence = !inFence; if (cur) push(cur, raw); else preamble.push(raw); continue; }
    const h = inFence ? null : parseHeader(raw);
    if (h) {
      // 목록형 "- 성격: 츤데레" 는 현재 섹션을 유지한 채 그 값만 해당 칸에 추가
      if (h.bullet && h.inline && cur !== h.key && h.key !== 'name') {
        push(h.key, h.inline); sections++;
        continue;
      }
      if (h.key === 'name') {
        if (h.inline && !buckets.name) { buckets.name = [h.inline]; sections++; }
        // 이름 줄은 섹션을 바꾸지 않음(이름 아래 줄들은 기존 흐름 유지)
        if (!h.inline) { cur = 'name'; curLabel = h.label; }
        continue;
      }
      // 같은 칸에 여러 머리말(외형/배경/프로필 → 설명)이 모이면 [소제목]으로 구분
      const existing = !!(buckets[h.key] && buckets[h.key].some((l) => l.trim()));
      if (existing) push(h.key, '');
      if (existing || (h.key === 'description' && !isPlainLabel(h.key, h.label))) push(h.key, '[' + stripDeco(h.label) + ']');
      cur = h.key; curLabel = h.label; sections++;
      if (h.inline) push(cur, h.inline);
      continue;
    }
    if (cur === 'name') {
      // "이름" 머리말 다음 첫 비어있지 않은 줄을 이름으로
      if (raw.trim()) { if (!buckets.name) buckets.name = [raw.trim()]; cur = null; }
      continue;
    }
    if (cur) push(cur, raw); else preamble.push(raw);
  }

  const card: Card = {};
  for (const k of Object.keys(buckets)) {
    const v = trimBlock(buckets[k].join('\n'));
    if (v) card[k] = v;
  }
  if (card.name) card.name = card.name.split('\n')[0].replace(/^["'「『]|["'」』]$/g, '').trim();

  // 머리말 앞의 줄글 → 설명 앞쪽에 붙임
  const pre = trimBlock(preamble.join('\n'));
  if (pre) {
    if (sections === 0) return { card: {}, sections: 0, source: 'none' };
    card.description = card.description ? pre + '\n\n' + card.description : pre;
  }

  // 예시 대화 / 대체 인사말 정리
  if (card.alternate_greetings) card.alternate_greetings = card.alternate_greetings.split(/\n\s*\n|\n(?=\s*(?:\d+[.)]|[-*•])\s)/).map((s) => s.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim()).filter(Boolean).join('\n\n---\n\n');
  if (card.tags) card.tags = splitTags(card.tags).join(', ');

  return { card, sections, source: sections ? 'headers' : 'none' };
}

function splitTags(s: string): string[] {
  let parts: string[];
  if (/[,，、\n]/.test(s)) parts = s.split(/[,，、\n]+/);
  else if (s.includes('#')) parts = s.split('#');
  else parts = s.split(/\s+/);
  return parts.map((t) => t.replace(/^#/, '').trim()).filter(Boolean);
}

function isPlainLabel(k: Key, label: string): boolean {
  const n = norm(stripDeco(label));
  const list = ALIASES.find(([key]) => key === k)?.[1] || [];
  return n === list[0] || n === k || n === '캐릭터' + list[0];
}

function trimBlock(s: string): string {
  return s.replace(/^\s*\n+/, '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
}
