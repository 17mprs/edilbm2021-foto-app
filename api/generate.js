export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });
  const { imageBase64, stylePrompt } = req.body;
  if (!imageBase64) return res.status(400).json({ error: 'Immagine mancante' });

  // LIMITI DI SICUREZZA
  const LIMIT_DAILY = 50;
  const LIMIT_MONTHLY = 300;

  // Contatori semplici in memoria (resettano ad ogni deploy - per produzione usare KV)
  if (!global._counts) global._counts = { day: 0, dayStr: '', month: 0, monthStr: '' };
  const now = new Date();
  const dayStr = now.toISOString().slice(0,10);
  const monthStr = now.toISOString().slice(0,7);
  if (global._counts.dayStr !== dayStr) { global._counts.day = 0; global._counts.dayStr = dayStr; }
  if (global._counts.monthStr !== monthStr) { global._counts.month = 0; global._counts.monthStr = monthStr; }
  if (global._counts.day >= LIMIT_DAILY) return res.status(429).json({ error: 'Limite giornaliero raggiunto. Riprova domani.' });
  if (global._counts.month >= LIMIT_MONTHLY) return res.status(429).json({ error: 'Limite mensile raggiunto.' });
  global._counts.day++;
  global._counts.month++;

  const systemPrompt = `Sei un architetto d'interni esperto con 25 anni di esperienza in ristrutturazioni residenziali a Roma. Rispondi sempre in italiano, tono professionale ma accessibile.`;
  const userPrompt = stylePrompt
    ? `Analizza questo ambiente e proponi una ristrutturazione in stile: "${stylePrompt}". Descrivi: pavimentazione, pareti, soffitto/illuminazione, arredi principali, interventi strutturali, stima costo indicativa.`
    : `Analizza questo ambiente e proponi la ristrutturazione più adatta. Descrivi: pavimentazione, pareti, soffitto/illuminazione, arredi principali, interventi strutturali, stima costo indicativa.`;

  try {
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 800,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: [
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}`, detail: 'low' } },
            { type: 'text', text: userPrompt }
          ]}
        ]
      })
    });
    if (!openaiRes.ok) { const e = await openaiRes.json().catch(()=>{}); return res.status(500).json({ error: 'Errore OpenAI: ' + (e?.error?.message || openaiRes.status) }); }
    const data = await openaiRes.json();
    return res.status(200).json({ description: data.choices?.[0]?.message?.content || 'Nessuna risposta.' });
  } catch(err) {
    return res.status(500).json({ error: 'Errore server' });
  }
}
