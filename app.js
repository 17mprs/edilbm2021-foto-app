const cameraInput=document.getElementById('camera-input');
const galleryInput=document.getElementById('gallery-input');
const previewImg=document.getElementById('preview-img');
const previewPlaceholder=document.getElementById('preview-placeholder');
const previewArea=document.getElementById('preview-area');
const styleInput=document.getElementById('style-input');
const generateBtn=document.getElementById('generate-btn');
const loading=document.getElementById('loading');
const loadingText=document.getElementById('loading-text');
const result=document.getElementById('result');
const resultText=document.getElementById('result-text');
const resetBtn=document.getElementById('reset-btn');
const chips=document.querySelectorAll('.chip');
let imageBase64=null;
function handleImage(file){if(!file)return;const reader=new FileReader();reader.onload=(e)=>{imageBase64=e.target.result.split(',')[1];previewImg.src=e.target.result;previewImg.style.display='block';previewPlaceholder.style.display='none';previewArea.classList.add('has-image');generateBtn.disabled=false;result.style.display='none';};reader.readAsDataURL(file);}
cameraInput.addEventListener('change',(e)=>handleImage(e.target.files[0]));
galleryInput.addEventListener('change',(e)=>handleImage(e.target.files[0]));
chips.forEach(chip=>{chip.addEventListener('click',()=>{const style=chip.dataset.style;if(chip.classList.contains('active')){chip.classList.remove('active');styleInput.value='';}else{chips.forEach(c=>c.classList.remove('active'));chip.classList.add('active');styleInput.value=style;}});});
const loadingMessages=['Analizzo l\'ambiente…','Immagino la ristrutturazione…','Studio materiali e finiture…','Elaboro la proposta…'];
let loadingInterval;
function startLoading(){let i=0;loadingText.textContent=loadingMessages[0];loadingInterval=setInterval(()=>{i=(i+1)%loadingMessages.length;loadingText.textContent=loadingMessages[i];},2000);}
function stopLoading(){clearInterval(loadingInterval);}
generateBtn.addEventListener('click',async()=>{
  if(!imageBase64)return;
  const stylePrompt=styleInput.value.trim();
  generateBtn.style.display='none';loading.style.display='flex';result.style.display='none';startLoading();
  try{
    const response=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({imageBase64,stylePrompt})});
    if(!response.ok){const err=await response.json().catch(()=>({}));throw new Error(err.error||'Errore '+response.status);}
    const data=await response.json();
    resultText.textContent = data.description;

    // Rimuovi slider precedente se esiste
    const existingSlider = document.getElementById('before-after-slider');
    if (existingSlider) existingSlider.remove();

    if (data.imageUrl && imageBase64) {
      // Crea slider Prima/Dopo
      const sliderWrapper = document.createElement('div');
      sliderWrapper.id = 'before-after-slider';
      sliderWrapper.style.cssText = 'position:relative;width:100%;aspect-ratio:4/3;border-radius:12px;overflow:hidden;margin-bottom:16px;user-select:none;touch-action:none;';

      // Labels PRIMA / DOPO
      const labelPrima = document.createElement('div');
      labelPrima.textContent = 'PRIMA';
      labelPrima.style.cssText = 'position:absolute;top:12px;left:12px;background:rgba(0,0,0,0.6);color:white;font-size:11px;font-weight:700;letter-spacing:1.5px;padding:4px 10px;border-radius:20px;z-index:10;';

      const labelDopo = document.createElement('div');
      labelDopo.textContent = 'DOPO';
      labelDopo.style.cssText = 'position:absolute;top:12px;right:12px;background:rgba(1,56,32,0.85);color:white;font-size:11px;font-weight:700;letter-spacing:1.5px;padding:4px 10px;border-radius:20px;z-index:10;';

      // Immagine DOPO (sotto, full width)
      const imgDopo = document.createElement('img');
      imgDopo.src = data.imageUrl;
      imgDopo.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;';

      // Immagine PRIMA (sopra, clippata)
      const imgPrima = document.createElement('img');
      imgPrima.src = 'data:image/jpeg;base64,' + imageBase64;
      imgPrima.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;clip-path:inset(0 50% 0 0);transition:clip-path 0.05s;';

      // Linea divisore
      const divider = document.createElement('div');
      divider.style.cssText = 'position:absolute;top:0;left:50%;transform:translateX(-50%);width:3px;height:100%;background:white;z-index:8;box-shadow:0 0 8px rgba(0,0,0,0.4);';

      // Handle cursore
      const handle = document.createElement('div');
      handle.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:44px;height:44px;background:white;border-radius:50%;z-index:9;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 12px rgba(0,0,0,0.3);cursor:ew-resize;font-size:18px;';
      handle.textContent = '↔';

      sliderWrapper.appendChild(imgDopo);
      sliderWrapper.appendChild(imgPrima);
      sliderWrapper.appendChild(divider);
      sliderWrapper.appendChild(handle);
      sliderWrapper.appendChild(labelPrima);
      sliderWrapper.appendChild(labelDopo);

      // Logica drag
      let dragging = false;
      function setPosition(x) {
        const rect = sliderWrapper.getBoundingClientRect();
        let pct = Math.max(0, Math.min(100, ((x - rect.left) / rect.width) * 100));
        imgPrima.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
        divider.style.left = pct + '%';
        handle.style.left = pct + '%';
      }

      sliderWrapper.addEventListener('mousedown', (e) => { dragging = true; setPosition(e.clientX); });
      window.addEventListener('mousemove', (e) => { if (dragging) setPosition(e.clientX); });
      window.addEventListener('mouseup', () => { dragging = false; });

      sliderWrapper.addEventListener('touchstart', (e) => { dragging = true; setPosition(e.touches[0].clientX); }, {passive:true});
      window.addEventListener('touchmove', (e) => { if (dragging) setPosition(e.touches[0].clientX); }, {passive:true});
      window.addEventListener('touchend', () => { dragging = false; });

      result.insertBefore(sliderWrapper, result.querySelector('.result-box'));
    }

    result.style.display = 'flex';
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }catch(err){alert('Errore: '+err.message);generateBtn.style.display='flex';}
  finally{stopLoading();loading.style.display='none';generateBtn.style.display='flex';}
});
resetBtn.addEventListener('click',()=>{imageBase64=null;previewImg.src='';previewImg.style.display='none';previewPlaceholder.style.display='flex';previewArea.classList.remove('has-image');styleInput.value='';chips.forEach(c=>c.classList.remove('active'));generateBtn.disabled=true;result.style.display='none';cameraInput.value='';galleryInput.value='';window.scrollTo({top:0,behavior:'smooth'});});
