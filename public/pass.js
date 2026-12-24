const root=document.querySelector('#customer-pass');
const token=new URLSearchParams(location.search).get('token');
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function eventDate(value){const match=String(value??'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(!match)return '';const [,year,month,day]=match;return new Date(Number(year),Number(month)-1,Number(day)).toLocaleDateString('en-GB',{day:'2-digit',month:'short'}).toUpperCase()}

async function downloadPassPdf(pass,items,qrCode){
  await document.fonts?.ready;
  const canvas=document.createElement('canvas');
  canvas.width=1240;canvas.height=1754;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('PDF canvas is unavailable');
  const margin=82,width=canvas.width-margin*2;
  const roundRect=(x,y,w,h,r,fill,stroke)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}};
  const wrapped=(value,maxWidth,maxLines,font)=>{
    ctx.font=font;const words=String(value??'').split(/\s+/);const lines=[];let line='';
    for(const word of words){const next=line?`${line} ${word}`:word;if(ctx.measureText(next).width>maxWidth&&line){lines.push(line);line=word}else line=next}
    if(line)lines.push(line);
    if(lines.length>maxLines){lines.length=maxLines;let last=lines[maxLines-1];while(last&&ctx.measureText(`${last}…`).width>maxWidth)last=last.slice(0,-1);lines[maxLines-1]=`${last}…`}
    return lines;
  };

  ctx.fillStyle='#171922';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#caff00';ctx.font='700 30px Inter,system-ui,sans-serif';ctx.fillText("CHEEKOO'S BACKYARD / PASS",margin,112);
  ctx.fillStyle='#f7f8fc';ctx.font='800 88px Inter,system-ui,sans-serif';ctx.fillText('THE',margin,240);
  ctx.fillStyle='#caff00';ctx.font='800 76px Inter,system-ui,sans-serif';ctx.fillText('COUNTDOWN',margin,326);
  const ticketY=370,ticketH=640;
  roundRect(margin,ticketY,width,ticketH,32,'#101827');
  const cardX=margin+10,cardY=ticketY+10,cardW=width-20,cardH=ticketH-20;
  roundRect(cardX,cardY,cardW,cardH,26,'#252936','#596073');
  const accent=ctx.createLinearGradient(cardX,0,cardX+cardW,0);accent.addColorStop(0,'#252936');accent.addColorStop(.35,'#caff00');accent.addColorStop(.68,'#003dff');accent.addColorStop(1,'#252936');
  ctx.fillStyle=accent;ctx.fillRect(cardX+28,cardY+24,cardW-56,7);
  ctx.fillStyle='#c7cddc';ctx.font='750 31px Inter,system-ui,sans-serif';ctx.fillText('ADMIT ONE  /  NYE 2026',cardX+42,cardY+94);
  const guestLines=wrapped(pass.guest_name,cardW-84,2,'750 43px Inter,system-ui,sans-serif');
  ctx.fillStyle='#f7f8fc';ctx.font='750 43px Inter,system-ui,sans-serif';guestLines.forEach((line,index)=>ctx.fillText(line,cardX+42,cardY+158+index*52));
  const qrImage=new Image();qrImage.src=qrCode;await qrImage.decode();
  const qrSize=306,qrX=(canvas.width-qrSize)/2,qrY=cardY+205+Math.max(0,guestLines.length-1)*42;
  roundRect(qrX-18,qrY-18,qrSize+36,qrSize+36,16,'#fff');ctx.drawImage(qrImage,qrX,qrY,qrSize,qrSize);
  ctx.fillStyle='#caff00';ctx.font='700 27px Inter,system-ui,sans-serif';
  const venue=String(pass.venue||'').split(',')[0].toUpperCase();
  ctx.textAlign='center';ctx.fillText(`${eventDate(pass.event_date)}  ·  ${venue}`,canvas.width/2,cardY+cardH-42,cardW-60);ctx.textAlign='left';
  ctx.fillStyle='#c7cddc';ctx.font='500 23px Inter,system-ui,sans-serif';ctx.fillText('Scan QR code at entry',margin+4,ticketY+ticketH+38);

  const sectionY=ticketY+ticketH+82,sectionH=canvas.height-sectionY-margin;
  roundRect(margin,sectionY,width,sectionH,24,'#252936');
  ctx.fillStyle='#f7f8fc';ctx.font='750 34px Inter,system-ui,sans-serif';ctx.fillText('Your entitlements',margin+30,sectionY+56);
  ctx.fillStyle='#aeb6c8';ctx.font='500 21px Inter,system-ui,sans-serif';ctx.fillText(`${items.filter(item=>item.claimed).length} of ${items.length} claimed  ·  ${pass.category_name||'Pass'}`,margin+30,sectionY+91,width-60);
  const rowStart=sectionY+120,rowArea=Math.max(96,sectionH-176),rowHeight=Math.min(68,rowArea/Math.max(items.length,1));
  if(!items.length){ctx.fillStyle='#c7cddc';ctx.font='500 23px Inter,system-ui,sans-serif';ctx.fillText('No inclusions configured for this pass.',margin+30,rowStart+36)}
  items.forEach((item,index)=>{
    const y=rowStart+index*rowHeight;ctx.strokeStyle='#393e4d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(margin+30,y);ctx.lineTo(margin+width-30,y);ctx.stroke();
    const fontSize=Math.max(16,Math.min(23,rowHeight*.34));ctx.fillStyle='#f7f8fc';ctx.font=`700 ${fontSize}px Inter,system-ui,sans-serif`;
    ctx.fillText(String(item.name||'Entitlement'),margin+30,y+rowHeight*.46,width-350);
    ctx.fillStyle='#aeb6c8';ctx.font=`500 ${Math.max(14,fontSize*.72)}px Inter,system-ui,sans-serif`;
    ctx.fillText(item.quantity===1?'One per guest':`${item.quantity} per guest`,margin+30,y+rowHeight*.76,width-350);
    const status=item.claimed?'CLAIMED':'AVAILABLE';ctx.textAlign='right';ctx.fillStyle=item.claimed?'#aeb6c8':'#caff00';ctx.font=`750 ${Math.max(15,fontSize*.72)}px Inter,system-ui,sans-serif`;
    ctx.fillText(status,margin+width-30,y+rowHeight*.59,220);ctx.textAlign='left';
  });
  ctx.fillStyle='#aeb6c8';ctx.font='500 19px Inter,system-ui,sans-serif';ctx.fillText('Show your ticket to staff to redeem.',margin+30,sectionY+sectionH-24,width-60);

  const {jsPDF}=window.jspdf||{};if(!jsPDF)throw new Error('PDF generator did not load');
  const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
  pdf.addImage(canvas.toDataURL('image/jpeg',.96),'JPEG',0,0,210,297);
  const safeCode=String(pass.ticket_code||'pass').replace(/[^a-z0-9_-]/gi,'-');
  pdf.save(`countdown-pass-${safeCode}.pdf`);
}

async function load(){
  if(!token){root.innerHTML='<section class="pass-error"><h1>Pass unavailable</h1><p>This link is missing its pass token.</p></section>';return}
  const response=await fetch(`/api/pass/${encodeURIComponent(token)}`);
  if(!response.ok){root.innerHTML='<section class="pass-error"><h1>Pass unavailable</h1><p>This link is invalid or the pass was cancelled.</p></section>';return}
  const {pass,qrCode}=await response.json();
  const items=pass.entitlement_snapshot||[];
  const claimed=items.filter(item=>item.claimed).length;
  document.title=`${pass.guest_name} · Countdown pass`;
  const venue=String(pass.venue||'').split(',')[0].toUpperCase();
  root.innerHTML=`
    <div class="pass-brand">Cheekoo's Backyard / PASS</div>
    <h1>THE<br><span>COUNTDOWN</span></h1>
    <div class="pass-header-edge art pass-chrome" aria-hidden="true"><canvas></canvas></div>
    <div class="pass-frame art pass-chrome">
      <canvas aria-hidden="true"></canvas>
      <section class="pass-ticket">
        <div class="pass-meta">ADMIT ONE&nbsp; / &nbsp;NYE 2026</div>
        <div class="pass-guest">${esc(pass.guest_name)}</div>
        <div class="qr-placeholder"><img src="${esc(qrCode)}" alt="Entry QR code for booking ${esc(pass.ticket_code)}"></div>
        <div class="pass-event">${eventDate(pass.event_date)} &nbsp;·&nbsp; ${esc(venue)}</div>
      </section>
    </div>
    <p class="pass-scan-note">Scan QR code at entry</p>
    <section class="pass-entitlements">
      <h2>Your entitlements</h2>
      <p class="helper">${claimed} of ${items.length} claimed · ${esc(pass.category_name||'Pass')}</p>
      ${items.map(item=>`<div class="pass-item"><div><b>${esc(item.name)}</b><small>${item.quantity===1?'One per guest':`${item.quantity} per guest`}</small></div><span class="pass-claim ${item.claimed?'claimed':'available'}">${item.claimed?'CLAIMED':'AVAILABLE'}</span></div>`).join('')||'<p class="helper">No inclusions configured for this pass.</p>'}
      <p class="pass-instructions">Show your ticket to staff to redeem.</p>
    </section>
    <button class="pass-download" type="button" aria-label="Download pass as PDF" title="Download pass as PDF">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M4 17v3h16v-3"/></svg>
    </button>`;
  const downloadButton=root.querySelector('.pass-download');
  downloadButton.addEventListener('click',async()=>{
    downloadButton.disabled=true;downloadButton.setAttribute('aria-busy','true');
    try{await downloadPassPdf(pass,items,qrCode)}catch(error){console.error('Could not create the pass PDF',error);downloadButton.title='PDF download failed. Please try again.';downloadButton.setAttribute('aria-label','PDF download failed. Try again')}finally{downloadButton.disabled=false;downloadButton.removeAttribute('aria-busy')}
  });
  window.initLiquidChrome?.();
}

load().catch(()=>{root.innerHTML='<section class="pass-error"><h1>Pass unavailable</h1><p>Could not load this pass right now.</p></section>'});
