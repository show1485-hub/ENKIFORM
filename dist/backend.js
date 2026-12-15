// @bun
// src/backend.ts
/*!
 * 봇카드 제작 도우미 — backend
 * 프런트엔드에서 온 요청을 받아 (1) 붙여넣은 플랫폼 설정 텍스트를 봇카드 필드로 파싱,
 * (2) 연결된 모델로 필드 초안 생성, (3) 루미버스 캐릭터로 생성 + 아바타 설정.
 * 모든 LLM 호출은 사용자의 활성 연결/프리셋을 쓰는 spindle.generate.quiet 사용.
 */
function stripFence(s) {
  const t = String(s || "").trim();
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return m ? m[1].trim() : t;
}
function extractJson(s) {
  const t = stripFence(s);
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a >= 0 && b > a) {
    try {
      return JSON.parse(t.slice(a, b + 1));
    } catch {}
  }
  try {
    return JSON.parse(t);
  } catch {}
  return null;
}
function b64ToBytes(b64) {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0;i < bin.length; i++)
    u[i] = bin.charCodeAt(i);
  return u;
}
var CARD_KEYS = ["name", "description", "personality", "scenario", "first_mes", "mes_example", "tags", "alternate_greetings", "creator_notes"];
function normalizeCard(raw) {
  const c = {};
  if (!raw || typeof raw !== "object")
    return c;
  for (const k of CARD_KEYS) {
    const v = raw[k];
    if (v == null)
      continue;
    if (k === "tags" || k === "alternate_greetings") {
      c[k] = Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : String(v).split(",").map((x) => x.trim()).filter(Boolean);
    } else {
      c[k] = String(v);
    }
  }
  return c;
}
var SCHEMA = `{
  "name": "\uCE90\uB9AD\uD130 \uC774\uB984(\uD544\uC218)",
  "description": "\uCE90\uB9AD\uD130 \uC124\uBA85/\uC678\uD615/\uBC30\uACBD",
  "personality": "\uC131\uACA9 \uC694\uC57D",
  "scenario": "\uC0C1\uD669/\uC138\uACC4\uAD00 \uC124\uC815",
  "first_mes": "\uCCAB \uBA54\uC2DC\uC9C0(\uC778\uC0AC\uB9D0)",
  "mes_example": "\uC608\uC2DC \uB300\uD654(\uBC1C\uD654 \uD1A4)",
  "tags": ["\uD0DC\uADF8", "\uBC30\uC5F4"],
  "alternate_greetings": ["\uB300\uCCB4 \uCCAB \uBA54\uC2DC\uC9C0"]
}`;
async function gen(system, user, image) {
  const content = image && image.b64 ? [{ type: "text", text: user }, { type: "image", data: image.b64, mime_type: image.mime || "image/png" }] : user;
  const res = await spindle.generate.quiet({
    messages: [{ role: "system", content: system }, { role: "user", content }],
    parameters: { temperature: 0.85, max_tokens: 1800 }
  });
  return res && res.content ? String(res.content) : "";
}
function permMsg(err) {
  const m = String(err && err.message || err || "");
  if (m.indexOf("PERMISSION_DENIED") >= 0) {
    if (m.indexOf("generation") >= 0)
      return "generation(\uC0DD\uC131) \uAD8C\uD55C\uC774 \uD544\uC694\uD574\uC694. \uD655\uC7A5 \uC124\uC815\uC5D0\uC11C \uD5C8\uC6A9\uD574 \uC8FC\uC138\uC694.";
    if (m.indexOf("characters") >= 0)
      return "characters(\uCE90\uB9AD\uD130) \uAD8C\uD55C\uC774 \uD544\uC694\uD574\uC694. \uD655\uC7A5 \uC124\uC815\uC5D0\uC11C \uD5C8\uC6A9\uD574 \uC8FC\uC138\uC694.";
    return "\uAD8C\uD55C\uC774 \uD544\uC694\uD574\uC694. \uD655\uC7A5 \uC124\uC815\uC5D0\uC11C \uD5C8\uC6A9\uD574 \uC8FC\uC138\uC694.";
  }
  return m || "\uC54C \uC218 \uC5C6\uB294 \uC624\uB958";
}
function start(_api) {
  const off = spindle.onFrontendMessage(async (payload, userId, fsid) => {
    const reply = (p) => {
      try {
        spindle.sendToFrontend({ ...p, reqId: payload && payload.reqId }, userId, fsid ? { frontendSessionId: fsid } : undefined);
      } catch {
        try {
          spindle.sendToFrontend({ ...p, reqId: payload && payload.reqId });
        } catch {}
      }
    };
    if (!payload || typeof payload !== "object")
      return;
    try {
      switch (payload.type) {
        case "parse": {
          const sys = "\uB108\uB294 AI \uCE90\uB9AD\uD130 \uCC57\uBD07 \uCE74\uB4DC \uD3B8\uC9D1 \uB3C4\uC6B0\uBBF8\uC57C. \uB2E4\uB978 \uD50C\uB7AB\uD3FC\uC5D0\uC11C \uBCF5\uC0AC\uD55C \uCE90\uB9AD\uD130 \uC124\uC815 \uD14D\uC2A4\uD2B8(\uADF8\uB9AC\uACE0 \uCC38\uACE0 \uC774\uBBF8\uC9C0\uAC00 \uC788\uC73C\uBA74 \uADF8 \uC678\uD615)\uB97C \uC77D\uACE0, \uB8E8\uBBF8\uBC84\uC2A4 \uBD07\uCE74\uB4DC \uD544\uB4DC\uB85C \uC815\uB9AC\uD574. " + "\uC6D0\uBB38\uC758 \uC124\uC815\uC744 \uCD5C\uB300\uD55C \uBCF4\uC874\uD558\uB418 \uAC01 \uD544\uB4DC\uC5D0 \uB9DE\uAC8C \uC7AC\uBC30\uCE58\uD558\uACE0, \uBE44\uC5B4 \uC788\uC73C\uBA74 \uC790\uC5F0\uC2A4\uB7FD\uAC8C \uCC44\uC6CC. \uD55C\uAD6D\uC5B4\uB85C \uC791\uC131\uD574. " + `\uBC18\uB4DC\uC2DC \uC544\uB798 JSON \uC2A4\uD0A4\uB9C8 \uD615\uD0DC\uB85C "JSON\uB9CC" \uCD9C\uB825\uD574(\uCF54\uB4DC\uD39C\uC2A4/\uC124\uBA85 \uAE08\uC9C0):
` + SCHEMA;
          const out = await gen(sys, `\uB2E4\uC74C \uC124\uC815\uC744 \uBD07\uCE74\uB4DC\uB85C \uC815\uB9AC\uD574 \uC918:

` + String(payload.text || "(\uD14D\uC2A4\uD2B8 \uC5C6\uC74C, \uC774\uBBF8\uC9C0 \uCC38\uACE0)"), payload.image);
          const card = normalizeCard(extractJson(out));
          if (!card || Object.keys(card).length === 0) {
            reply({ type: "error", message: "\uD30C\uC2F1 \uACB0\uACFC\uB97C \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694. \uD14D\uC2A4\uD2B8\uB97C \uC870\uAE08 \uB354 \uAD6C\uCCB4\uC801\uC73C\uB85C \uB123\uACE0 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
            break;
          }
          reply({ type: "parsed", card });
          break;
        }
        case "draft": {
          const sys = `\uB108\uB294 AI \uCE90\uB9AD\uD130 \uCC57\uBD07 \uCE74\uB4DC \uC791\uAC00\uC57C. \uC8FC\uC5B4\uC9C4 \uCEE8\uC149(\uADF8\uB9AC\uACE0 \uC774\uBBF8\uC9C0\uAC00 \uC788\uC73C\uBA74 \uC678\uD615)\uC73C\uB85C \uB9E4\uB825\uC801\uC778 \uBD07\uCE74\uB4DC\uB97C \uCC3D\uC791\uD574. \uD55C\uAD6D\uC5B4\uB85C \uC791\uC131\uD558\uACE0, \uBC18\uB4DC\uC2DC \uC544\uB798 JSON \uC2A4\uD0A4\uB9C8\uB300\uB85C "JSON\uB9CC" \uCD9C\uB825\uD574:
` + SCHEMA;
          const out = await gen(sys, "\uCEE8\uC149: " + String(payload.concept || "\uC790\uC720\uB86D\uAC8C"), payload.image);
          const card = normalizeCard(extractJson(out));
          if (!card || Object.keys(card).length === 0) {
            reply({ type: "error", message: "\uCD08\uC548 \uC0DD\uC131 \uACB0\uACFC\uB97C \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
            break;
          }
          reply({ type: "parsed", card });
          break;
        }
        case "field": {
          const field = String(payload.field || "");
          const labels = { description: "\uC124\uBA85/\uC678\uD615/\uBC30\uACBD", personality: "\uC131\uACA9 \uC694\uC57D", scenario: "\uC0C1\uD669\xB7\uC138\uACC4\uAD00 \uC124\uC815", first_mes: "\uCCAB \uBA54\uC2DC\uC9C0(\uC778\uC0AC\uB9D0, \uCE90\uB9AD\uD130 1\uC778\uCE6D)", mes_example: "\uC608\uC2DC \uB300\uD654(\uCE90\uB9AD\uD130\uC758 \uB9D0\uD22C\uAC00 \uB4DC\uB7EC\uB098\uAC8C)" };
          if (!labels[field]) {
            reply({ type: "error", message: "\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 \uD544\uB4DC\uC608\uC694." });
            break;
          }
          const card = payload.card || {};
          const ctxLines = CARD_KEYS.filter((k) => card[k] && k !== field).map((k) => "- " + k + ": " + (Array.isArray(card[k]) ? card[k].join(", ") : String(card[k]))).join(`
`);
          const sys = '\uB108\uB294 AI \uCE90\uB9AD\uD130 \uCC57\uBD07 \uCE74\uB4DC \uC791\uAC00\uC57C. \uC544\uB798 \uCE90\uB9AD\uD130 \uC815\uBCF4\uB97C \uBC14\uD0D5\uC73C\uB85C "' + labels[field] + '" \uD56D\uBAA9\uB9CC \uD55C\uAD6D\uC5B4\uB85C \uC791\uC131\uD574. ' + "\uB2E4\uB978 \uC124\uBA85\uC774\uB098 \uB808\uC774\uBE14 \uC5C6\uC774 \uADF8 \uD56D\uBAA9\uC758 \uBCF8\uBB38 \uD14D\uC2A4\uD2B8\uB9CC \uCD9C\uB825\uD574.";
          const out = await gen(sys, (ctxLines ? `\uD604\uC7AC \uCE74\uB4DC:
` + ctxLines + `

` : "") + "\uC704 \uCE90\uB9AD\uD130\uC758 \u300C" + labels[field] + "\u300D\uB97C \uC368 \uC918.", field === "description" ? payload.image : null);
          const value = stripFence(out).trim();
          if (!value) {
            reply({ type: "error", message: "\uC0DD\uC131 \uACB0\uACFC\uAC00 \uBE44\uC5C8\uC5B4\uC694. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
            break;
          }
          reply({ type: "field", field, value });
          break;
        }
        case "create": {
          const card = normalizeCard(payload.card);
          if (!card.name || !card.name.trim()) {
            reply({ type: "error", message: "\uC774\uB984\uC740 \uD544\uC218\uC608\uC694." });
            break;
          }
          const input = { name: card.name.trim() };
          for (const k of ["description", "personality", "scenario", "first_mes", "mes_example", "creator_notes"])
            if (card[k])
              input[k] = card[k];
          if (card.tags)
            input.tags = card.tags;
          if (card.alternate_greetings)
            input.alternate_greetings = card.alternate_greetings;
          input.creator = "\uBD07\uCE74\uB4DC \uC81C\uC791 \uB3C4\uC6B0\uBBF8";
          const c = await spindle.characters.create(input);
          if (payload.image && payload.image.b64) {
            try {
              await spindle.characters.setAvatar(c.id, { data: b64ToBytes(payload.image.b64), filename: payload.image.filename || "avatar.png", mime_type: payload.image.mime || "image/png" });
            } catch (e) {
              spindle.log && spindle.log.warn && spindle.log.warn("\uC544\uBC14\uD0C0 \uC124\uC815 \uC2E4\uD328: " + (e && e.message));
            }
          }
          reply({ type: "created", id: c.id, name: c.name });
          break;
        }
        default:
          break;
      }
    } catch (err) {
      reply({ type: "error", message: permMsg(err) });
    }
  });
  return () => {
    try {
      off && off();
    } catch {}
  };
}
if (typeof spindle !== "undefined")
  start(spindle);
export {
  start
};
