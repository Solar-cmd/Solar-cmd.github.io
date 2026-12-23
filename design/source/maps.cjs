// draws the printed legends, the circuit board and the screen as flat maps for the model, in the page's own fonts
const {chromium}=require('playwright-core'),os=require('os');
const KX=c=>32+c*83.4,KY=r=>208+r*104,NX=i=>292+i*78,LET='qwertyuiasdfghjk',N=['Shape','Tone','Length','Echo'];
const cells=[...Array(16)].map((_,i)=>[KX(i%8),KY(i>>3)]);
const wrap=(bg,b)=>`<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500&family=Geist+Mono:wght@400&display=block"></head><body style="margin:0;background:${bg}"><svg width="720" height="440" viewBox="0 0 720 440" style="display:block">${b}</svg></body></html>`;
const print=wrap('#000',`<g fill="#fff" stroke="none">${cells.map(([x,y],i)=>`<text x="${x+11}" y="${y+76}" font-family="Geist Mono" font-size="13">${LET[i]}</text>`).join('')}
${N.map((n,i)=>`<text x="${NX(i)+28}" y="160" text-anchor="middle" font-family="Geist" font-size="13">${n}</text>`+[...Array(11)].map((_,k)=>{const a=(-135+k*27-90)*Math.PI/180,x=NX(i)+28,y=100;return `<path d="M${x+Math.cos(a)*35} ${y+Math.sin(a)*35}L${x+Math.cos(a)*40} ${y+Math.sin(a)*40}" stroke="#fff" stroke-width="1.3"/>`}).join('')).join('')}
<path d="M${cells[15][0]+27} ${cells[15][1]+27}l18 11-18 11z"/></g>`);
// board: 45 degree traces, pads, silkscreen. red = copper under the mask, green = bare gold, blue = white ink
let tr='',pad='',ink='',via='';
cells.forEach(([x,y],i)=>{const cx=x+36,cy=y+44,c=i%8,r=i>>3,bus=(r?300:190)-c*3.2+4,ex=404+c*6;
 pad+=`<circle cx="${cx}" cy="${cy}" r="21"/>`;ink+=`<circle cx="${cx}" cy="${cy}" r="26" fill="none" stroke="#00f" stroke-width="1"/><text x="${cx+24}" y="${cy-24}" font-size="8" fill="#00f" font-family="Geist Mono">S${i+1}</text>`;
 const d=Math.sign(ex-cx)*8;tr+=`M${cx} ${cy-21}V${bus+8}l${d} -8H${ex-d}l${d} -8V${r?210:160}`;if(r)tr+=`M${ex} 210V168`;via+=`<circle cx="${ex}" cy="${r?bus-8:bus-8}" r="2.6"/>`});
for(let k=0;k<9;k++)tr+=`M494 ${72+k*8}h${10+k*3}l8 8h${40-k*2}l8 ${k%2?8:-8}h${60-k*3}`;
for(let k=0;k<7;k++)tr+=`M400 ${76+k*9}h-${12+k*4}l-8 8h-${60+k*8}`;
for(let k=0;k<5;k++)tr+=`M20 ${190+k*4}h${90+k*30}l6 -6h200`;
const pcb=wrap('#000',`<path d="${tr}" fill="none" stroke="#f00" stroke-width="1.7" stroke-linejoin="round"/>
<g fill="#0f0">${pad}${via}${[[24,24],[696,24],[24,416],[696,416]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="10"/>`).join('')}</g>
<g stroke="#000" stroke-width="3" fill="none">${cells.map(([x,y])=>{const cx=x+36,cy=y+44;return `<path d="M${cx-24} ${cy-9}h40M${cx-16} ${cy}h40M${cx-24} ${cy+9}h40"/>`}).join('')}</g>
<g fill="#00f" font-family="Geist Mono" font-size="9">${ink}<text x="40" y="190">nib-16 rev c</text><text x="404" y="60">U1</text><text x="520" y="60">U2</text><rect x="400" y="64" width="92" height="92" fill="none" stroke="#00f"/></g>`);
const screen=wrap('#000',(()=>{let s='<text x="30" y="52" fill="#f4efe0" font-family="Geist Mono" font-size="13" transform="translate(16 4)">Ready</text>';for(let i=0;i<51;i++){const v=[Math.sin((i/51)*2%1*6.283)][0]*.55;s+=`<rect x="${46+i*4}" y="${112-Math.round(v*10)*4}" width="3" height="3" fill="#f4efe0"/>`}return s})());
const batt=wrap('#f05a1a',`<g fill="#2a0f03" font-family="Geist Mono"><text x="60" y="190" font-size="44">3.7 V</text><text x="60" y="250" font-size="30">2400 mAh lithium polymer</text><path d="M60 290h600" stroke="#2a0f03" stroke-width="2"/></g>`);
(async()=>{const b=await chromium.launch({executablePath:os.homedir()+'/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell'});const p=await(await b.newContext({viewport:{width:720,height:440},deviceScaleFactor:5})).newPage();
for(const [n,h] of Object.entries({print,pcb,screen,batt})){await p.setContent(h,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:n+'.png'})}await b.close()})()
