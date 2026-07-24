export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });

  // LIMITI DI SICUREZZA
  if (!global._counts) global._counts = { day: 0, dayStr: '', month: 0, monthStr: '', running: false };
  const now = new Date();
  const dayStr = now.toISOString().slice(0,10);
  const monthStr = now.toISOString().slice(0,7);
  if (global._counts.dayStr !== dayStr) { global._counts.day = 0; global._counts.dayStr = dayStr; }
  if (global._counts.monthStr !== monthStr) { global._counts.month = 0; global._counts.monthStr = monthStr; }
  if (global._counts.running) return res.status(429).json({ error: 'Elaborazione in corso. Riprova tra qualche secondo.' });
  if (global._counts.day >= 5) return res.status(429).json({ error: 'Limite giornaliero raggiunto (5 elaborazioni). Riprova domani.' });
  if (global._counts.month >= 50) return res.status(429).json({ error: 'Limite mensile raggiunto. Riprova il mese prossimo.' });

  global._counts.running = true;
  global._counts.day++;
  global._counts.month++;

  const { imageBase64, stylePrompt } = req.body;
  if (!imageBase64) { global._counts.running = false; return res.status(400).json({ error: 'Immagine mancante' }); }

  try {
    // STEP 1: gpt-4o-mini analizza la stanza
    const visionRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 600,
        messages: [
          { role: 'system', content: 'Sei un architetto d interni esperto. Rispondi in italiano.' },
          { role: 'user', content: [
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}`, detail: 'low' } },
            { type: 'text', text: stylePrompt
              ? `Analizza questa stanza con estrema precisione geometrica e descrivi: punto di vista esatto della fotocamera, posizione e dimensione di finestre e porte, proporzioni della stanza, pavimento/pareti/soffitto attuali, layout arredi esistenti. Poi proponi ristrutturazione completa in stile "${stylePrompt}" con nuovo arredo specifico. Infine scrivi un prompt in inglese iniziando con "DALLE_PROMPT:" che mantenga ESATTAMENTE lo stesso punto di vista e posizione di finestre/porte della foto originale, applichi la ristrutturazione e il nuovo arredo, sia fotorealistico con luce naturale.`
              : `Analizza questa stanza con estrema precisione geometrica e descrivi: punto di vista esatto della fotocamera, posizione e dimensione di finestre e porte, proporzioni della stanza, pavimento/pareti/soffitto attuali, layout arredi esistenti. Poi proponi la ristrutturazione più adatta con nuovo arredo specifico. Infine scrivi un prompt in inglese iniziando con "DALLE_PROMPT:" che mantenga ESATTAMENTE lo stesso punto di vista e posizione di finestre/porte della foto originale, applichi la ristrutturazione e il nuovo arredo, sia fotorealistico con luce naturale.`
            }
          ]}
        ]
      })
    });

    if (!visionRes.ok) throw new Error('Errore analisi immagine');
    const visionData = await visionRes.json();
    const fullText = visionData.choices?.[0]?.message?.content || '';

    // Separa descrizione e prompt DALL-E
    const dalleMarker = fullText.indexOf('DALLE_PROMPT:');
    const rawDescription = dalleMarker > 0 ? fullText.slice(0, dalleMarker).trim() : fullText.trim();
    const description = rawDescription.replace(/#{1,6}\s*/g, '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1').trim();
    const dallePromptRaw = dalleMarker > 0 ? fullText.slice(dalleMarker + 13).trim() : '';
    const styleLabel = stylePrompt || 'modern contemporary';
    const dallePrompt = dallePromptRaw
      ? `${dallePromptRaw}, photorealistic interior render, same camera perspective as original room, natural light, high quality, no people`
      : `Photorealistic interior design render, ${styleLabel} style, same camera angle as original room, renovated walls and floor, new furniture and decor, natural light, high quality, no people`;

    // STEP 2: DALL-E 3 genera immagine
    const dalleRes = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: 'gpt-image-1-mini',
        prompt: dallePrompt,
        n: 1,
        size: '1024x1024',
        quality: 'low'
      })
    });

    if (!dalleRes.ok) {
      const dalleErr = await dalleRes.json().catch(()=>({}));
      console.error('DALLE ERROR:', JSON.stringify(dalleErr));
      throw new Error('DALLE: ' + (dalleErr?.error?.message || dalleErr?.error?.code || dalleRes.status));
    }
    const dalleData = await dalleRes.json();
    const b64 = dalleData.data?.[0]?.b64_json;
    const imageUrl = b64 ? `data:image/png;base64,${b64}` : (dalleData.data?.[0]?.url || null);

    return res.status(200).json({ description, imageUrl });

  } catch(err) {
    global._counts.day = Math.max(0, global._counts.day - 1);
    global._counts.month = Math.max(0, global._counts.month - 1);
    return res.status(500).json({ error: err.message || 'Errore server' });
  } finally {
    global._counts.running = false;
  }
}
