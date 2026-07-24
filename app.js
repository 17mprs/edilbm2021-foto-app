const cameraInput = document.getElementById('camera-input');
const galleryInput = document.getElementById('gallery-input');
const btnShoot = document.getElementById('btn-shoot');
const screenHome = document.getElementById('screen-home');
const screenResult = document.getElementById('screen-result');
const loading = document.getElementById('loading');
const loadingText = document.getElementById('loading-text');
const resultContent = document.getElementById('result-content');
const resultText = document.getElementById('result-text');
const backBtn = document.getElementById('back-btn');
const chips = document.querySelectorAll('.chip');
const cameraPreview = document.getElementById('camera-preview');
const cameraCanvas = document.getElementById('camera-canvas');

let imageBase64 = null;
let stylePrompt = '';
let stream = null;

function showPreview() {
  document.getElementById('preview-shot').src = 'data:image/jpeg;base64,' + imageBase64;
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  screenHome.style.display = 'none';
  const sp = document.getElementById('screen-preview');
  sp.style.display = 'flex';
  sp.style.flexDirection = 'column';
}
document.getElementById('btn-confirm').addEventListener('click', () => {
  document.getElementById('screen-preview').style.display = 'none';
  elabora();
});
document.getElementById('btn-retake').addEventListener('click', () => {
  imageBase64 = null;
  document.getElementById('screen-preview').style.display = 'none';
  screenHome.style.display = 'flex';
  startCamera();
});

// Avvia fotocamera live
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    cameraPreview.srcObject = stream;
  } catch(e) {
    console.log('Camera non disponibile, uso file input');
  }
}

startCamera();

// Chips stile
chips.forEach(chip => {
  chip.addEventListener('click', () => {
    if (chip.classList.contains('active')) {
      chip.classList.remove('active');
      stylePrompt = '';
    } else {
      chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      stylePrompt = chip.dataset.style;
    }
  });
});

// Scatta foto dalla fotocamera live
btnShoot.addEventListener('click', () => {
  if (stream) {
    const video = cameraPreview;
    cameraCanvas.width = video.videoWidth || 1280;
    cameraCanvas.height = video.videoHeight || 720;
    const ctx = cameraCanvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    imageBase64 = cameraCanvas.toDataURL('image/jpeg', 0.85).split(',')[1];
    showPreview();
  } else {
    cameraInput.click();
  }
});

// Fallback: input file fotocamera
cameraInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    imageBase64 = ev.target.result.split(',')[1];
    showPreview();
  };
  reader.readAsDataURL(file);
});

// Galleria
galleryInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    imageBase64 = ev.target.result.split(',')[1];
    showPreview();
  };
  reader.readAsDataURL(file);
});

// Torna alla home
backBtn.addEventListener('click', () => {
  screenResult.style.display = 'none';
  screenHome.style.display = 'flex';
  resultContent.style.display = 'none';
  loading.style.display = 'none';
  imageBase64 = null;
  const existingSlider = document.getElementById('before-after-slider');
  if (existingSlider) existingSlider.remove();
  startCamera();
});

// Loading messaggi
const loadingMessages = ['Analizzo l\'ambiente…','Elaboro lo stile…','Genero la ristrutturazione…','Quasi pronto…'];
let loadingInterval;
function startLoading() {
  let i = 0;
  loadingText.textContent = loadingMessages[0];
  loadingInterval = setInterval(() => { i = (i+1)%loadingMessages.length; loadingText.textContent = loadingMessages[i]; }, 2200);
}
function stopLoading() { clearInterval(loadingInterval); }

// Elaborazione principale
async function elabora() {
  if (!imageBase64) return;
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }

  screenHome.style.display = 'none';
  screenResult.style.display = 'flex';
  loading.style.display = 'flex';
  resultContent.style.display = 'none';
  startLoading();

  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, stylePrompt })
    });

    if (!response.ok) {
      const err = await response.json().catch(()=>({}));
      throw new Error(err.error || 'Errore ' + response.status);
    }

    const data = await response.json();
    resultText.textContent = data.description;

    const container = document.getElementById('before-after-container');
    container.innerHTML = '';

    if (data.imageUrl) {
      const wrapper = document.createElement('div');
      wrapper.id = 'before-after-slider';
      wrapper.style.cssText = 'position:relative;width:100%;aspect-ratio:4/3;border-radius:16px;overflow:hidden;user-select:none;touch-action:none;';

      const labelP = document.createElement('div');
      labelP.textContent = 'PRIMA';
      labelP.style.cssText = 'position:absolute;top:12px;left:12px;background:rgba(0,0,0,0.55);color:white;font-size:10px;font-weight:700;letter-spacing:1.5px;padding:4px 10px;border-radius:20px;z-index:10;';

      const labelD = document.createElement('div');
      labelD.textContent = 'DOPO';
      labelD.style.cssText = 'position:absolute;top:12px;right:12px;background:rgba(1,56,32,0.85);color:white;font-size:10px;font-weight:700;letter-spacing:1.5px;padding:4px 10px;border-radius:20px;z-index:10;';

      const imgDopo = document.createElement('img');
      imgDopo.src = data.imageUrl;
      imgDopo.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;';

      const imgPrima = document.createElement('img');
      imgPrima.src = 'data:image/jpeg;base64,' + imageBase64;
      imgPrima.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;clip-path:inset(0 50% 0 0);';

      const divider = document.createElement('div');
      divider.style.cssText = 'position:absolute;top:0;left:50%;transform:translateX(-50%);width:3px;height:100%;background:white;z-index:8;box-shadow:0 0 8px rgba(0,0,0,0.4);';

      const handle = document.createElement('div');
      handle.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:44px;height:44px;background:white;border-radius:50%;z-index:9;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 12px rgba(0,0,0,0.3);cursor:ew-resize;font-size:16px;';
      handle.textContent = '↔';

      wrapper.appendChild(imgDopo);
      wrapper.appendChild(imgPrima);
      wrapper.appendChild(divider);
      wrapper.appendChild(handle);
      wrapper.appendChild(labelP);
      wrapper.appendChild(labelD);

      let dragging = false;
      function setPos(x) {
        const r = wrapper.getBoundingClientRect();
        const pct = Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100));
        imgPrima.style.clipPath = `inset(0 ${100-pct}% 0 0)`;
        divider.style.left = pct + '%';
        handle.style.left = pct + '%';
      }
      wrapper.addEventListener('mousedown', e => { dragging=true; setPos(e.clientX); });
      window.addEventListener('mousemove', e => { if(dragging) setPos(e.clientX); });
      window.addEventListener('mouseup', () => { dragging=false; });
      wrapper.addEventListener('touchstart', e => { dragging=true; setPos(e.touches[0].clientX); }, {passive:true});
      window.addEventListener('touchmove', e => { if(dragging) setPos(e.touches[0].clientX); }, {passive:true});
      window.addEventListener('touchend', () => { dragging=false; });

      container.appendChild(wrapper);
    }

    stopLoading();
    loading.style.display = 'none';
    resultContent.style.display = 'flex';
    resultContent.scrollIntoView({ behavior: 'smooth' });

  } catch(err) {
    stopLoading();
    loading.style.display = 'none';
    screenResult.style.display = 'none';
    screenHome.style.display = 'flex';
    startCamera();
    alert('Errore: ' + err.message);
  }
}
