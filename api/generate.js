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
        max_tokens: 400,
        messages: [
          { role: 'system', content: 'Sei un architetto d interni esperto. Rispondi in italiano.' },
          { role: 'user', content: [
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}`, detail: 'low' } },
            { type: 'text', text: stylePrompt
              ? `Descrivi brevemente questa stanza (tipo ambiente, finestre, porte, materiali attuali). Poi in 2 righe descrivi la ristrutturazione proposta in stile "${stylePrompt}" con nuovo arredo.`
              : `Descrivi brevemente questa stanza (tipo ambiente, finestre, porte, materiali attuali). Poi in 2 righe descrivi la ristrutturazione più adatta con nuovo arredo.`
            }
          ]}
        ]
      })
    });

    if (!visionRes.ok) throw new Error('Errore analisi immagine');
    const visionData = await visionRes.json();
    const description = (visionData.choices?.[0]?.message?.content || '')
      .replace(/#{1,6}\s*/g, '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1').trim();

    // STEP 2: gpt-image-1 image editing - passa la foto originale
    const styleLabel = stylePrompt || 'modern contemporary';
    const editPrompt = `Renovate this exact room keeping the same geometry, camera angle, windows and doors positions. Apply a complete ${styleLabel} style renovation: new flooring, painted or treated walls, ceiling work, and add appropriate new furniture and decor. Keep all structural elements in the same position. Photorealistic result, natural light, high quality, no people.`;

    // Converti base64 in Blob per FormData
    const imageBuffer = Buffer.from(imageBase64, 'base64');
    const { FormData, Blob } = await import('node:buffer').catch(() => ({ FormData: global.FormData, Blob: global.Blob }));

    const formData = new FormData();
    formData.append('model', 'gpt-image-1');
    formData.append('prompt', editPrompt);
    formData.append('n', '1');
    formData.append('size', '1024x1024');

    const imageBlob = new Blob([imageBuffer], { type: 'image/jpeg' });
    formData.append('image', imageBlob, 'room.jpg');

    const editRes = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
      body: formData
    });

    if (!editRes.ok) {
      const e = await editRes.json().catch(()=>({}));
      console.error('IMAGE EDIT ERROR:', JSON.stringify(e));
      throw new Error('Edit: ' + (e?.error?.message || editRes.status));
    }

    const editData = await editRes.json();
    const b64 = editData.data?.[0]?.b64_json;
    const imageUrl = b64 ? `data:image/png;base64,${b64}` : null;

    return res.status(200).json({ description, imageUrl });

  } catch(err) {
    global._counts.day = Math.max(0, global._counts.day - 1);
    global._counts.month = Math.max(0, global._counts.month - 1);
    console.error('Server error:', err.message);
    return res.status(500).json({ error: err.message || 'Errore server' });
  } finally {
    global._counts.running = false;
  }
}
