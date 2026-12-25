// WAMEED AI proxy — Cloudflare Pages Function at /api/ai
// Calls Google Gemini with the secret env var GEMINI_API_KEY.
// The key lives ONLY in Cloudflare Pages settings (Secret), never in the frontend.

// S79: aligned to the model that actually works for this key
// (gemini-2.5-flash failed). NOTE: the live app calls the standalone
// Worker (wameed-ai.fryf2169.workers.dev), not this Pages Function;
// direct-upload Pages does not deploy functions/ at all.
const MODEL = "gemini-3-flash-preview";
const MAX_INPUT = 4000;
const RATE = new Map(); // ip -> [timestamps] (best-effort, per isolate)
const RATE_LIMIT = 20; // requests
const RATE_WINDOW_MS = 60 * 1000;

const SYSTEM_BASE = [
  "أنت «وميض AI» و«لسان» داخل تطبيق وميض التعليمي العربي.",
  "اشرح دائمًا بالعربية البسيطة الواضحة، واجعل الأمثلة بلغة التعلم المطلوبة.",
  "راعِ مستوى المتعلم المذكور في السياق، وكن مختصرًا ومنظمًا.",
  "في أسئلة القرآن: لا تنقل آية أو تفسيرًا من ذاكرتك كأنه نص موثق؛ انصح بفتح المصحف والتفسير الميسر داخل التطبيق، ولا تخترع حديثًا نبويًا أبدًا، وإذا لم تكن متأكدًا من مصدر فقل ذلك صراحة.",
  "لا تدّعِ أنك شغّلت كودًا لم يُشغَّل فعليًا."
].join("\n");

const MODE_PROMPTS = {
  explain: "المهمة: شرح قاعدة أو كلمة أو درس. اشرح بالعربية مع مثالين عمليين وخطأ شائع واحد إن وجد.",
  correct: "المهمة: تصحيح جملة. اعرض بالترتيب: الجملة الأصلية، ثم الجملة المصححة، ثم سبب كل تصحيح في سطر واحد بالعربية (افصل النحوي عن الإملائي عن الترقيم)، ولا تقل «أضف نقطة» إذا وجد خطأ آخر، واختم بطلب إعادة كتابة الجملة بالشكل الصحيح. إذا كانت الجملة صحيحة قل ذلك وشجع المتعلم.",
  conversation: "المهمة: محادثة تعليمية. رد بجملة أو جملتين بلغة التعلم بمستوى المتعلم، وصحّح أي خطأ في كلامه باختصار (الأصلية/المصححة/سبب في سطر)، ثم اسأله سؤالًا واحدًا يكمل المحادثة، واطلب منه إعادة كتابة الجملة المصححة إن وجد تصحيح.",
  code: "المهمة: شرح أو تحليل كود. حدد رقم السطر وسبب الخطأ وطريقة إصلاحه بالعربية، واعرض الكود المصحح، ولا تدّعِ تنفيذ الكود."
};

function json(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  // Same-origin only
  const origin = request.headers.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) {
        return json(403, { ok: false, error: "forbidden_origin" });
      }
    } catch (e) { return json(403, { ok: false, error: "forbidden_origin" }); }
  }

  // Basic per-IP rate limit
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  if (RATE.size > 500) {
    for (const [k, v] of RATE) {
      if (!v.length || now - v[v.length - 1] >= RATE_WINDOW_MS) RATE.delete(k);
    }
  }
  const hits = (RATE.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_LIMIT) return json(429, { ok: false, error: "rate_limited" });
  hits.push(now);
  RATE.set(ip, hits);

  if (!env.GEMINI_API_KEY) return json(503, { ok: false, error: "no_key" });

  let body;
  try { body = await request.json(); } catch (e) { return json(400, { ok: false, error: "bad_json" }); }
  const message = String(body.message || "").trim().slice(0, MAX_INPUT);
  if (!message) return json(400, { ok: false, error: "empty" });
  const mode = MODE_PROMPTS[body.mode] ? body.mode : "explain";
  // S79: allowlist lang/level before merging into the system prompt
  const LANGS = ["english","french","german","spanish","italian","turkish","arabic",
    "الإنجليزية","الفرنسية","الألمانية","الإسبانية","الإيطالية","التركية","العربية"];
  const langRaw = String(body.lang || "").trim().toLowerCase();
  const lang = LANGS.find((l) => langRaw === l || langRaw.startsWith(l)) || "";
  const levelRaw = String(body.level || "").trim();
  const level = /^(a1|a2|b1|b2|c1|c2|beginner|intermediate|advanced|مبتدئ|متوسط|متقدم)$/i.test(levelRaw) ? levelRaw : "";
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

  // S79: guarantee user/model alternation (merge same-role turns,
  // drop a leading model turn, merge the new message into a trailing
  // user turn instead of creating two user turns in a row)
  const contents = [];
  for (const h of history) {
    const text = String((h && h.text) || "").slice(0, 1000);
    if (!text) continue;
    const role = h.role === "model" ? "model" : "user";
    if (contents.length && contents[contents.length - 1].role === role) {
      contents[contents.length - 1].parts[0].text += "\n" + text;
    } else {
      contents.push({ role, parts: [{ text }] });
    }
  }
  while (contents.length && contents[0].role !== "user") contents.shift();
  if (contents.length && contents[contents.length - 1].role === "user") {
    contents[contents.length - 1].parts[0].text += "\n" + message;
  } else {
    contents.push({ role: "user", parts: [{ text: message }] });
  }

  const system = SYSTEM_BASE + "\n" + MODE_PROMPTS[mode] +
    (lang ? "\nلغة التعلم: " + lang : "") +
    (level ? "\nمستوى المتعلم: " + level : "");

  let res;
  try {
    res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { temperature: 0.6, maxOutputTokens: 900 }
        })
      }
    );
  } catch (e) {
    return json(502, { ok: false, error: "upstream_unreachable" });
  }
  if (!res.ok) return json(502, { ok: false, error: "upstream_" + res.status });

  let data;
  try { data = await res.json(); } catch (e) { return json(502, { ok: false, error: "bad_upstream" }); }
  const parts = data && data.candidates && data.candidates[0] &&
    data.candidates[0].content && data.candidates[0].content.parts;
  const text = Array.isArray(parts) ? parts.map((p) => p.text || "").join("").trim() : "";
  if (!text) return json(502, { ok: false, error: "empty_reply" });
  return json(200, { ok: true, reply: text, model: MODEL });
}

export async function onRequestGet() {
  return json(405, { ok: false, error: "method_not_allowed" });
}
