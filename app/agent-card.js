// Local-only identity. Images are decoded and resized before any storage write.
(function(){
  'use strict';
  var KEY='ps_agent_card_v1',PROMPT='ps_agent_card_prompt_v1',failure='',asked=false;
  var fields=[['name','姓名',30,true],['company','公司名稱（經紀業）',80,true],['shop','店名',60],['mobile','手機',30,true],['title','職稱',30],['license','營業員證號',60],['line','LINE ID',50]];
  function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function normalize(v){
    if(v===null)return null;
    if(!v||typeof v!=='object'||Array.isArray(v))throw Error('名片格式錯誤。');
    var out={};fields.forEach(function(f){var s=v[f[0]]===undefined?'':v[f[0]];if(typeof s!=='string'||s.length>f[2])throw Error(f[1]+'格式錯誤或過長。');out[f[0]]=s.replace(/[\u0000-\u001f\u007f]/g,' ').trim();});
    ['photo','qr'].forEach(function(k){var s=v[k]===undefined?'':v[k];if(typeof s!=='string'||s.length>1100000||(s&&!/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(s)))throw Error('名片圖片格式錯誤。');out[k]=s;});return out;
  }
  function read(){try{var raw=localStorage.getItem(KEY),c=raw?normalize(JSON.parse(raw)):null;failure='';return c;}catch(e){failure='名片無法讀取，請重新填寫或匯入備份。';return null;}}
  function complete(c){return !!c&&['name','company','mobile'].every(k=>typeof c[k]==='string'&&c[k].trim());}
  function changed(){window.dispatchEvent(new Event('agentcardchange'));}
  function save(c){var clean=normalize(c);try{localStorage.setItem(KEY,JSON.stringify(clean));failure='';}catch(e){throw Error('儲存空間不足或無法使用；名片未儲存。');}changed();return clean;}
  function clear(){try{localStorage.removeItem(KEY);failure='';}catch(e){throw Error('儲存空間無法使用；名片未清除。');}changed();}
  function cover(c){return [c.name.trim(),(c.shop||c.company).trim(),c.mobile.trim()].join('｜');}
  async function resize(src,kind){
    var img=new Image();img.src=src;try{await img.decode();}catch(e){throw Error('無法讀取圖片，請改用 JPG、PNG 或 WebP。');}
    if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>40000000)throw Error('圖片過大，請先縮小。');
    var canvas=document.createElement('canvas'),max=kind==='photo'?512:768,ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    var ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    var data=canvas.toDataURL(kind==='photo'?'image/jpeg':'image/png',.85);
    if(data.length>1100000)throw Error('圖片內容過大，請改用較小圖片。');return data;
  }
  async function upload(file,kind){if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('請選擇 JPG、PNG 或 WebP 圖片。');if(file.size>20*1024*1024)throw Error('請選擇 20 MB 以內圖片。');var url=URL.createObjectURL(file);try{return await resize(url,kind);}finally{URL.revokeObjectURL(url);}}
  async function prepare(c){var clean=normalize(c);if(clean)for(var k of ['photo','qr'])if(clean[k])clean[k]=await resize(clean[k],k);return clean;}
  function tabs(active){return '<nav class="my-tabs" aria-label="我的分頁">'+[['card','名片','#my'],['favorites','收藏','#favorites'],['backup','備份','#backup']].map(x=>'<a href="'+x[2]+'"'+(active===x[0]?' aria-current="page"':'')+'>'+x[1]+'</a>').join('')+'</nav>';}
  function mount(host,onSave){
    var card=read()||normalize({}),initialError=failure,busy=0,imageVersion={photo:0,qr:0};
    host.innerHTML='<form class="agent-form"><div class="agent-uploads">'+[['photo','照片'],['qr','LINE QR']].map(x=>'<div><label class="agent-upload"><span>'+x[1]+'</span><img alt="'+x[1]+'預覽"'+(card[x[0]]?' src="'+card[x[0]]+'"':' hidden')+'><input type="file" accept="image/jpeg,image/png,image/webp" data-card-image="'+x[0]+'" aria-label="上傳'+x[1]+'"></label><button type="button" class="agent-remove" data-card-remove="'+x[0]+'"'+(card[x[0]]?'':' hidden')+'>移除'+x[1]+'</button></div>').join('')+'</div><div class="agent-fields">'+fields.map(f=>'<input name="'+f[0]+'" aria-label="'+f[1]+(f[3]?'*':'')+'" placeholder="'+f[1]+(f[3]?'*':f[0]==='shop'?'（加盟請標明加盟店）':'')+'" maxlength="'+f[2]+'"'+(f[3]?' required':'')+(f[0]==='mobile'?' type="tel" autocomplete="tel"':' type="text"')+' value="'+esc(card[f[0]])+'">').join('')+'</div><p class="agent-status" role="status">'+esc(initialError)+'</p><div class="agent-actions"><button type="submit" class="primary">儲存</button><button type="button" data-card-clear>清除名片</button></div></form>';
    var form=host.querySelector('form'),status=host.querySelector('.agent-status'),submit=form.querySelector('[type=submit]');
    function preview(k){var input=form.querySelector('[data-card-image='+k+']'),img=input.previousElementSibling;img.hidden=!card[k];if(card[k])img.src=card[k];else img.removeAttribute('src');form.querySelector('[data-card-remove='+k+']').hidden=!card[k];}
    form.querySelectorAll('[data-card-image]').forEach(input=>{input.onchange=async function(){var file=input.files[0];if(!file)return;var k=input.dataset.cardImage,version=++imageVersion[k];busy++;submit.disabled=true;status.textContent='圖片處理中…';try{var data=await upload(file,k);if(!host.isConnected||version!==imageVersion[k])return;card[k]=data;preview(k);status.textContent='圖片已縮小，儲存後生效。';}catch(e){if(version===imageVersion[k])status.textContent=e.message;}finally{busy--;submit.disabled=busy>0;if(version===imageVersion[k])input.value='';}};});
    form.querySelectorAll('[data-card-remove]').forEach(b=>{b.onclick=function(){if(busy)return;card[b.dataset.cardRemove]='';preview(b.dataset.cardRemove);status.textContent='儲存後生效。';};});
    form.onsubmit=function(e){e.preventDefault();if(busy)return;try{var next={...card};fields.forEach(f=>next[f[0]]=form.elements[f[0]].value);next=normalize(next);if(!complete(next)){status.textContent='請填寫姓名、公司名稱與手機。';return;}card=save(next);status.textContent='已儲存';if(onSave)onSave();}catch(error){status.textContent=error.message;}};
    form.querySelector('[data-card-clear]').onclick=function(){if(busy||!confirm('清除名片與圖片？'))return;try{clear();card=normalize({});fields.forEach(f=>form.elements[f[0]].value='');['photo','qr'].forEach(preview);status.textContent='已清除';}catch(e){status.textContent=e.message;}};
  }
  var help='<p>名片只存此瀏覽器；備份含名片與圖片。姓名、公司名稱、手機填齊才會放入報告。圖片在本機縮小，不上傳。</p><p>廣告與銷售內容須註明經紀業名稱（<a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=D0060066&amp;flno=21" target="_blank" rel="noopener">管理條例第 21 條</a>）。加盟經營者須在廣告、市招及名片明顯處標明加盟店或加盟經營（<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0060068" target="_blank" rel="noopener">施行細則第 22 條</a>）。</p>';
  function draw(){var app=window.PS.$app;['tray','dataTimes','resaleNotice'].forEach(id=>document.getElementById(id).hidden=true);app.innerHTML='<h1>我的</h1>'+tabs('card')+'<div id="agent-card-editor"></div><div class="agent-help" hidden>'+help+'</div>';mount(app.querySelector('#agent-card-editor'));var info=app.querySelector('.agent-help');info.hidden=false;if(window.PageInfo)window.PageInfo.collect(info);}
  async function beforeDownload(){
    if(complete(read()))return true;
    try{if(localStorage.getItem(PROMPT))return true;}catch(e){}
    if(asked)return true;asked=true;try{localStorage.setItem(PROMPT,'1');}catch(e){}
    if(!confirm('加上我的名片？'))return true;
    return new Promise(resolve=>{var dialog=document.createElement('dialog');dialog.className='agent-dialog';dialog.setAttribute('aria-label','我的名片');dialog.innerHTML='<div class="agent-dialog-head"><h2>我的名片</h2><button type="button" data-card-skip>略過</button></div><div class="agent-dialog-editor"></div>';document.body.append(dialog);var settled=false;function finish(){if(settled)return;settled=true;dialog.close();dialog.remove();resolve(true);}mount(dialog.querySelector('.agent-dialog-editor'),finish);dialog.querySelector('[data-card-skip]').onclick=finish;dialog.oncancel=e=>{e.preventDefault();finish();};dialog.showModal();});
  }
  window.AgentCard={key:KEY,normalize:normalize,complete:complete,read:read,save:save,clear:clear,cover:cover,prepare:prepare,error:()=>failure,tabs:tabs,draw:draw,beforeDownload:beforeDownload};
})();
