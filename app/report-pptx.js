// Export the actual report layout: native editable text/rectangles, local raster images.
(function(){
  'use strict';
  var PX=96;
  function rgb(s){var m=String(s).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);return !m || m[4]==='0'?null:m.slice(1,4).map(n=>Number(n).toString(16).padStart(2,'0')).join('');}
  function rect(el,base){var r=el.getBoundingClientRect();return {x:(r.left-base.left)/PX,y:(r.top-base.top)/PX,w:r.width/PX,h:r.height/PX};}
  function textLines(node){
    var lines=[],line=null,range=document.createRange(),s=node.textContent;
    for(var i=0;i<s.length;i++){
      range.setStart(node,i);range.setEnd(node,i+1);var box=range.getBoundingClientRect();
      if(!box.width || !box.height)continue;
      if(!line || Math.abs(line.y-box.y)>2 || box.x<line.x-1){line={x:box.x,y:box.y,right:box.right,h:box.height,text:s[i]};lines.push(line);}else{line.text+=s[i];line.right=Math.max(line.right,box.right);}
    }
    return lines.filter(l=>l.text.trim());
  }
  async function imageData(img){
    if(!img.complete)await img.decode();if(!img.naturalWidth)throw Error('照片尚未載入，請重新選取照片。');
    var c=document.createElement('canvas'),ctx=c.getContext('2d');
    if(img.classList.contains('agent-portrait')){c.width=c.height=512;ctx.beginPath();ctx.arc(256,256,256,0,Math.PI*2);ctx.clip();var side=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,512,512);}
    else{c.width=img.naturalWidth;c.height=img.naturalHeight;ctx.drawImage(img,0,0);}return c.toDataURL('image/png');
  }
  async function mapData(el){
    var c=document.createElement('canvas'),r=el.getBoundingClientRect();c.width=Math.round(r.width);c.height=Math.round(r.height);var ctx=c.getContext('2d');ctx.fillStyle='#e8ede6';ctx.fillRect(0,0,c.width,c.height);
    for(var tile of el.querySelectorAll('.map-tile')){
      if(!tile.naturalWidth)continue;
      var img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.src=tile.src;
      try{await img.decode();ctx.drawImage(img,parseFloat(tile.style.left),parseFloat(tile.style.top),256,256);}catch(e){throw Error('底圖不允許匯出或載入失敗。請關閉線上底圖後重試；點位與清單仍會保留。');}
    }
    var svg=el.querySelector('svg');if(svg){var copy=svg.cloneNode(true);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',c.width);copy.setAttribute('height',c.height);var url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));try{var overlay=new Image();overlay.src=url;await overlay.decode();ctx.drawImage(overlay,0,0,c.width,c.height);}finally{URL.revokeObjectURL(url);}}
    return c.toDataURL('image/png');
  }
  async function build(deck){
    await document.fonts.ready;
    var holder=document.createElement('div');holder.className='pptx-export';holder.style.cssText='position:fixed;left:-20000px;top:0;width:1536px;pointer-events:none;';
    var clone=deck.cloneNode(true);clone.removeAttribute('id');clone.querySelectorAll('.frame').forEach(f=>{f.style.width='1536px';f.style.height='864px';});clone.querySelectorAll('.page').forEach(p=>p.style.transform='none');holder.appendChild(clone);document.body.appendChild(holder);
    try{
      await Promise.all(Array.from(clone.querySelectorAll('img')).map(i=>i.decode().catch(()=>{})));
      var pres=new PptxGenJS();pres.defineLayout({name:'REPORT',width:16,height:9});pres.layout='REPORT';pres.author='實價行情簿';pres.subject='瀏覽器本機產生';pres.title='行情分析書';pres.company='';pres.lang='zh-TW';
      for(var page of clone.querySelectorAll('.page')){
        var slide=pres.addSlide(),base=page.getBoundingClientRect();slide.background={color:rgb(getComputedStyle(page).backgroundColor)||'FCFCFA'};
        async function walk(el){
          var style=getComputedStyle(el),box=rect(el,base);if(style.display==='none'||style.visibility==='hidden'||!box.w||!box.h)return;
          if(el.tagName==='svg' || el.closest('svg'))return;
          var fill=rgb(style.backgroundColor);
          if(fill)slide.addShape(pres.ShapeType.rect,{...box,fill:{color:fill},line:{color:fill,transparency:100}});
          for(var edge of ['Top','Bottom','Left','Right']){var width=parseFloat(style['border'+edge+'Width']),color=rgb(style['border'+edge+'Color']);if(width>0&&color&&style['border'+edge+'Style']!=='none'){var horizontal=edge==='Top'||edge==='Bottom';slide.addShape(pres.ShapeType.line,{x:box.x+(edge==='Right'?box.w:0),y:box.y+(edge==='Bottom'?box.h:0),w:horizontal?box.w:0,h:horizontal?0:box.h,line:{color:color,width:width*.75}});}}
          var isMap=el.classList.contains('report-map')&&el.querySelector('svg');
          if(isMap)slide.addImage({data:await mapData(el),...box,altText:'本頁地圖，位置與底圖來源依頁面標示'});
          if(el.tagName==='IMG'){
            if(el.classList.contains('map-tile'))return;
            var data=await imageData(el),ratio=Math.min(box.w/el.naturalWidth,box.h/el.naturalHeight),w=el.classList.contains('agent-portrait')?box.w:el.naturalWidth*ratio,h=el.classList.contains('agent-portrait')?box.h:el.naturalHeight*ratio;slide.addImage({data:data,x:box.x+(box.w-w)/2,y:box.y+(box.h-h)/2,w:w,h:h,altText:el.alt||'使用者圖片'});return;
          }
          for(var child of el.childNodes){
            if(child.nodeType===1)await walk(child);
            else if(child.nodeType===3){
              for(var line of textLines(child)){
                var size=parseFloat(style.fontSize)*.75;
                slide.addText(line.text,{x:(line.x-base.left)/PX,y:(line.y-base.top)/PX,w:(line.right-line.x+4)/PX,h:line.h/PX,margin:0,breakLine:false,fontFace:style.fontFamily.split(',')[0].replace(/["']/g,''),fontSize:size,color:rgb(style.color)||'1D2122',bold:Number(style.fontWeight)>=600,italic:style.fontStyle==='italic',valign:'mid',paraSpaceAfterPt:0,charSpacing:parseFloat(style.letterSpacing)*.75||0,transparency:0});
              }
            }
          }
        }
        await walk(page);
      }
      return pres;
    }finally{holder.remove();}
  }
  window.ReportPptx={build:build};
})();
