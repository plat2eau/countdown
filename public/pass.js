const root=document.querySelector('#customer-pass');
const token=new URLSearchParams(location.search).get('token');
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function eventDate(value){const match=String(value??'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(!match)return '';const [,year,month,day]=match;return new Date(Number(year),Number(month)-1,Number(day)).toLocaleDateString('en-GB',{day:'2-digit',month:'short'}).toUpperCase()}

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
        <div class="guest-label">GUEST NAME</div>
        <div class="pass-guest">${esc(pass.guest_name)}</div>
        <div class="qr-placeholder"><img src="${esc(qrCode)}" alt="Entry QR code for booking ${esc(pass.ticket_code)}"></div>
        <div class="pass-event">${eventDate(pass.event_date)} &nbsp;·&nbsp; ${esc(venue)}</div>
      </section>
    </div>
    <p class="pass-scan-note">Scan QR code at entry</p>
    <section class="dj-prompt">
      <small>LIVE NOW · ROUND 03</small>
      <h2>Take over the deck</h2>
      <p>Bid to pick the next track &nbsp;→</p>
    </section>
    <section class="pass-entitlements">
      <h2>Your entitlements</h2>
      <p class="helper">${claimed} of ${items.length} claimed · ${esc(pass.category_name||'Pass')}</p>
      ${items.map(item=>`<div class="pass-item"><div><b>${esc(item.name)}</b><small>${item.quantity===1?'One per guest':`${item.quantity} per guest`}</small></div><span class="pass-claim ${item.claimed?'claimed':'available'}">${item.claimed?'CLAIMED':'AVAILABLE'}</span></div>`).join('')||'<p class="helper">No inclusions configured for this pass.</p>'}
      <p class="pass-instructions">Show your ticket to staff to redeem.</p>
    </section>`;
  window.initLiquidChrome?.();
}

load().catch(()=>{root.innerHTML='<section class="pass-error"><h1>Pass unavailable</h1><p>Could not load this pass right now.</p></section>'});
