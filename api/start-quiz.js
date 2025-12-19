export default async function handler(req, res) {
  // --- CORS HEADERS ---
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // --- Handle preflight ---
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  // --- Only allow POST ---
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { locale = "en", answers = {} } = req.body || {};
  const safeLocale = normalizeLocale(locale);
  const prompt = buildPrompt(safeLocale, answers);

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4 }
        })
      }
    );

    const raw = await geminiRes.json();
    const text = raw?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

    let result;
    try {
      result = JSON.parse(text);
    } catch {
      result = fallback(safeLocale);
    }

    return res.status(200).json(result);
  } catch (e) {
    return res.status(500).json(fallback(safeLocale));
  }
}

function normalizeLocale(locale) {
  const allowed = ["lt","en","pl","de","fr","lv","et","cs","sk","fi","sv","da","no","es","it","nl","hu","ro"];
  const x = String(locale).toLowerCase().split("-")[0];
  return allowed.includes(x) ? x : "en";
}

function buildPrompt(locale, answers) {
  return `
You are a neutral quiz engine that recommends children's learning products.
Do NOT mention any brand names.

Return JSON ONLY.
Language: ${locale}

Answers (JSON):
${JSON.stringify(answers)}

Return EXACTLY:
{
  "title": "",
  "summary": "",
  "recommended_product": "",
  "reason": "",
  "cta": "",
  "next_step_url": ""
}

Allowed recommended_product values:
START, MAGAZINE, ACADEMY_A, ACADEMY_B, ACADEMY_C

Rules:
- Parent-friendly tone
- summary: 2–4 sentences
- If unsure, recommend START
`.trim();
}

function fallback(locale) {
  if (locale === "lt") {
    return {
      title: "Rekomendacija",
      summary: "Pagal pateiktus atsakymus rekomenduojame pradėti nuo START – tai saugus ir universalus pasirinkimas.",
      recommended_product: "START",
      reason: "Universalus pradinis lygis",
      cta: "Peržiūrėti",
      next_step_url: ""
    };
  }

  return {
    title: "Recommendation",
    summary: "Based on your answers, we recommend starting with START as a safe and universal option.",
    recommended_product: "START",
    reason: "Universal starting level",
    cta: "View",
    next_step_url: ""
  };
}
