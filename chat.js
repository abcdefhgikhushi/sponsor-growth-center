// Vercel serverless function: keeps the Gemini key server-side.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY not set' });
  const { system, messages } = req.body || {};
  if (!system || !Array.isArray(messages) || JSON.stringify(req.body).length > 120000)
    return res.status(400).json({ error: 'bad request' });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.slice(-12).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content).slice(0, 4000) }] })),
    generationConfig: { temperature: 0.2 }
  };
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body)
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: j.error?.message || 'Gemini error' });
    const text = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    res.status(200).json({ text });
  } catch (e) { res.status(502).json({ error: e.message }); }
}
