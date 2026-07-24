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
    const existingImg = document.getElementById('result-image');
    if (existingImg) existingImg.remove();
    if (data.imageUrl) {
      const img = document.createElement('img');
      img.id = 'result-image';
      img.src = data.imageUrl;
      img.alt = 'Ristrutturazione generata';
      img.style.cssText = 'width:100%;border-radius:10px;margin-bottom:12px;display:block;';
      result.insertBefore(img, result.querySelector('.result-box'));
    }
    result.style.display = 'flex';
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }catch(err){alert('Errore: '+err.message);generateBtn.style.display='flex';}
  finally{stopLoading();loading.style.display='none';generateBtn.style.display='flex';}
});
resetBtn.addEventListener('click',()=>{imageBase64=null;previewImg.src='';previewImg.style.display='none';previewPlaceholder.style.display='flex';previewArea.classList.remove('has-image');styleInput.value='';chips.forEach(c=>c.classList.remove('active'));generateBtn.disabled=true;result.style.display='none';cameraInput.value='';galleryInput.value='';window.scrollTo({top:0,behavior:'smooth'});});
