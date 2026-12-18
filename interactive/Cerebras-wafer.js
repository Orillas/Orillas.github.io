const el = id => document.getElementById(id);
const stage = el('stage');
const mesh = el('mesh').getContext('2d');
const flow = el('traffic').getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const W = 7, H = 12, N = 84; // 12 × 7 dies, in units of one illustrative core pitch
const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
const dieName = (x,y) => 'ABCDEFG'[Math.floor(y/H)] + (1+Math.floor(x/W));
const siteName = (x,y) => dieName(x,y)+' · P'+(1+x%W+W*(y%H));
const camera = {x:N/2,y:N/2,z:1};
let size, pitch, palette, faults = new Set(), sx=38, sy=41;
let bypass=false, paused=reduced.matches, path, phase=0, frame=0, dirty=true;
const screenX = x => size/2+(x-camera.x)*pitch;
const screenY = y => size/2+(y-camera.y)*pitch;
const fit = () => view(N/2,N/2,1);
function view(x,y,z){
    camera.z=clamp(z,1,96);
    pitch=size*camera.z/(N+4);
    const margin=Math.min(N/2,(N/2)/camera.z);
    camera.x=clamp(x,margin,N-margin);
    camera.y=clamp(y,margin,N-margin);
    el('zoom').textContent=camera.z.toFixed(1)+'× · '+(camera.z<4?'Wafer':camera.z<25?'Die '+dieName(camera.x,camera.y):'Center '+siteName(Math.floor(camera.x),Math.floor(camera.y)));
    el('minus').disabled=camera.z===1;
    el('plus').disabled=camera.z===96;
    invalidate();
}
function zoomAt(x,y,factor){
    const z=clamp(camera.z*factor,1,96);
    const delta=(1-camera.z/z)/pitch;
    view(camera.x+(x-size/2)*delta,camera.y+(y-size/2)*delta,z);
}
function theme(){
    const dark=document.documentElement.dataset.theme==='dark';
    palette=dark?{
        die:'#39281f',border:'#d69968',core:'#65442f',text:'#ffecd9',bg:'#211813',
        fault:'#ff7886',spare:'#ffc760',route:'#54efd3',dim:'#927e6e'
    }:{
        die:'#fff0dc',border:'#9b5527',core:'#e6bf96',text:'#412b1e',bg:'#fffdf9',
        fault:'#bd203b',spare:'#ba6500',route:'#007969',dim:'#ac927c'
    };
    palette.focus=getComputedStyle(stage).getPropertyValue('--brand').trim();
    for(const [id,key] of Object.entries({bad:'fault',spare:'spare',link:'route',seam:'border'}))
        el(id).style.setProperty('--mark',palette[key]);
    invalidate();
}
function resize(){
    size=stage.getBoundingClientRect().width;
    const pixels=Math.round(size*devicePixelRatio);
    for(const ctx of [mesh,flow]){
        ctx.canvas.width=ctx.canvas.height=pixels;
        ctx.setTransform(pixels/size,0,0,pixels/size,0,0);
    }
    view(camera.x,camera.y,camera.z);
}
// A spare is local to one row of a die. The same fault map drives every zoom level.
function trace(){
    const y=sy+.5;
    const points=[[0,y]],spares=[];
    let stop=null,used=false;
    for(let x=0;x<N;x++){
        if(x%W===0)used=false;
        if(!faults.has(sy*N+x))continue;
        if(!bypass||used){
            stop=x;
            points.push([x+.16,y]);
            break;
        }
        used=true;
        spares.push(x);
        points.push([x+.04,y],[x+.19,y+.40],[x+.81,y+.40],[x+.96,y]);
    }
    if(stop===null)points.push([N,y]);
    return {points,spares,stop};
}
function update(){
    path=trace();
    phase=0;
    const {stop,spares}=path;
    const bad=faults.has(sy*N+sx);
    el('address').textContent='Die '+siteName(sx,sy)+' · Row '+(sy+1);
    el('status').textContent=stop===null?(spares.length?'Route restored':'Path clear'):'Flow interrupted';
    el('details').textContent=stop!==null?
        (bypass?'The local spare is in use. A second fault stops traffic at ':'Traffic stops at ')+siteName(stop,sy)+'.':
        (spares.length?spares.length+' spare'+(spares.length>1?'s':'')+' in use. ':'')+'Packets cross all 12 dies on this row.';
    el('before').setAttribute('aria-pressed',!bypass);
    el('after').setAttribute('aria-pressed',bypass);
    el('toggle').textContent=bad?'Remove fault':'Add fault';
    el('count').textContent=faults.size+(faults.size===1?' fault':' faults')+' on the wafer';
    el('next').disabled=el('clear').disabled=!faults.size;
    invalidate();
}
function randomize(){
    faults.clear();
    while(faults.size<Number(el('amount').value))faults.add(Math.floor(Math.random()*N*N));
    // Pick an unobstructed first fault near the center, without biasing the defect map.
    const rows=new Map();
    for(const key of faults){
        const row=Math.floor(key/N);
        rows.set(row,Math.min(key,rows.get(row)??Infinity));
    }
    const distance=k=>Math.hypot(k%N-N/2,Math.floor(k/N)-N/2);
    const first=[...rows.values()].sort((a,b)=>distance(a)-distance(b))[0];
    sx=first%N;sy=Math.floor(first/N);
    bypass=false;
    fit();
    update();
}
function invalidate(){
    dirty=true;
    if(!frame)frame=requestAnimationFrame(draw);
}
function box(ctx,x,y,w,h,fill,stroke,width=1){
    if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.strokeRect(x,y,w,h)}
}
function text(ctx,x,y,value,color,font){
    ctx.fillStyle=color;
    ctx.font='600 '+font+'px ui-monospace, monospace';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(value,x,y);
}
function dot(ctx,x,y,r,color){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function drawMesh(){
    const p=palette,s=pitch;
    mesh.clearRect(0,0,size,size);
    const half=size/(2*s);
    const left=Math.max(0,Math.floor(camera.x-half)),right=Math.min(N,Math.ceil(camera.x+half));
    const top=Math.max(0,Math.floor(camera.y-half)),bottom=Math.min(N,Math.ceil(camera.y+half));
    // Cull offscreen cells. At wafer scale, draw a memory texture instead of individual labels.
    for(let j=Math.floor(top/H)*H;j<bottom;j+=H){
        for(let i=Math.floor(left/W)*W;i<right;i+=W){
            const x=screenX(i),y=screenY(j);
            box(mesh,x,y,W*s,H*s,p.die,p.border,clamp(s*.06,1,5));
            if(s<13){
                for(let v=0;v<H;v++)for(let u=0;u<W;u++)
                    box(mesh,x+(u+.12)*s,y+(v+.12)*s,s*.76,s*.76,p.core);
            }
        }
    }
    if(s>=13){
        for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
            const x=screenX(i+.5),y=screenY(j+.5);
            // Leave a narrow street between sites for spare connections.
            box(mesh,x-s*.50,y-1,s,2,p.dim);
            box(mesh,x-1,y-s*.50,2,s,p.dim);
            box(mesh,x-s*.39,y-s*.34,s*.78,s*.68,p.bg,p.dim);
            if(s<90){
                box(mesh,x-s*.32,y-s*.26,s*.64,s*.16,p.core);
                if(s>39)text(mesh,x,y+s*.17,'P'+(1+i%W+W*(j%H)),p.text,clamp(s*.18,9,14));
            }else{
                const font=clamp(s*.073,9,18);
                box(mesh,x-s*.35,y-s*.30,s*.70,s*.19,p.core);
                text(mesh,x,y-s*.20,'48 KB SRAM',p.text,font);
                text(mesh,x,y-s*.05,'Router',p.text,font);
                text(mesh,x,y+s*.14,'Compute',p.text,font);
                text(mesh,x,y+s*.26,siteName(i,j),p.focus,font);
            }
        }
    }
    if(camera.z===1 && size>=375){
        for(let i=0;i<12;i++)text(mesh,screenX((i+.5)*W),s,i+1,p.text,9);
        for(let i=0;i<7;i++)text(mesh,s,screenY((i+.5)*H),'ABCDEFG'[i],p.text,9);
    }
    const x=screenX(sx+.5),y=screenY(sy+.5),r=Math.max(6,s*.43);
    box(mesh,x-r,y-r,r*2,r*2,null,p.focus,2);
    for(const index of faults){
        const i=index%N,j=Math.floor(index/N);
        if(i<left||i>=right||j<top||j>=bottom)continue;
        const x=screenX(i+.5),y=screenY(j+.5);
        if(s>=45)box(mesh,x-s*.38,y-s*.33,s*.76,s*.66,p.bg,p.fault);
        dot(mesh,x,y,clamp(s*.19,3,16),p.fault);
        if(s>=38)text(mesh,x,y,'×',p.bg,clamp(s*.28,12,23));
        if(s>110)text(mesh,x,y+s*.22,'Offline',p.fault,clamp(s*.08,10,17));
    }
}
function drawTraffic(){
    const {points,spares,stop}=path,p=palette;
    flow.clearRect(0,0,size,size);
    const y=screenY(sy+.5);
    if(y>size+10||y+pitch*.5<-10)return;
    const width=clamp(pitch*.10,3.5,8);
    flow.lineJoin='round';
    // The dashed remainder is the requested path, never a live packet stream.
    if(stop!==null){
        flow.strokeStyle=p.dim;flow.lineWidth=2;
        flow.setLineDash([4,5]);flow.beginPath();
        flow.moveTo(screenX(stop+1),y);flow.lineTo(screenX(N),y);flow.stroke();
        flow.setLineDash([]);
    }
    flow.beginPath();
    for(const [x,v] of points)flow.lineTo(screenX(x),screenY(v));
    flow.strokeStyle=p.route;flow.lineWidth=width;flow.stroke();
    flow.setLineDash([width,width+21]);flow.lineDashOffset=-phase*(width*2+21);
    flow.strokeStyle=p.bg;flow.lineWidth=width*.55;flow.stroke();
    flow.setLineDash([]);
    for(const x of spares){
        const a=screenX(x+.5),b=y+Math.max(.4*pitch,8);
        // At wafer scale, separate the two markers so the fault remains visible.
        if(.4*pitch<8){
            flow.strokeStyle=p.spare;flow.lineWidth=1.5;
            flow.beginPath();flow.moveTo(a,y);flow.lineTo(a,b);flow.stroke();
            dot(flow,a,y,3,p.fault);
        }
        const r=clamp(pitch*.09,3.5,14);
        dot(flow,a,b,r,p.spare);
        if(r>=7)text(flow,a,b,'S',p.bg,r*1.45);
    }
    if(stop!==null)dot(flow,screenX(stop+.16),y,width*.6,p.fault);
    else dot(flow,screenX(N),y,4,p.route);
}
let lastTime=0;
function draw(time){
    frame=0;
    if(dirty){drawMesh();dirty=false}
    if(!paused)phase=(phase+Math.min(60,time-lastTime)/540)%1;
    lastTime=time;
    drawTraffic();
    if(!paused&&visible)frame=requestAnimationFrame(draw);
}
let visible=true;
new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)invalidate();
}).observe(stage);
function pause(value){
    paused=value;
    el('pause').textContent=paused?'Play flow':'Pause flow';
    invalidate();
}
el('pause').onclick=()=>pause(!paused);
reduced.onchange=()=>pause(reduced.matches);
el('before').onclick=()=>{bypass=false;update()};
el('after').onclick=()=>{bypass=true;update()};
el('clear').onclick=()=>{faults.clear();update()};
el('random').onclick=randomize;
el('toggle').onclick=()=>{
    const key=sy*N+sx;
    if(faults.has(key))faults.delete(key);else faults.add(key);
    update();
};
const focusCore=()=>view(sx+.5,sy+.5,62);
const focusDie=()=>view((Math.floor(sx/W)+.5)*W,(Math.floor(sy/H)+.5)*H,6.5);
el('wafer').onclick=fit;
el('die').onclick=focusDie;
el('core').onclick=focusCore;
el('next').onclick=()=>{
    const keys=[...faults].sort((a,b)=>a-b);
    const key=keys.find(i=>i>sy*N+sx)??keys[0];
    sx=key%N;sy=Math.floor(key/N);
    view(sx+.5,sy+.5,Math.max(6.5,camera.z));
    update();
};
el('minus').onclick=()=>zoomAt(size/2,size/2,.625);
el('plus').onclick=()=>zoomAt(size/2,size/2,1.6);
function local(event){
    const rect=stage.getBoundingClientRect();
    return {x:event.clientX-rect.left,y:event.clientY-rect.top};
}
function select(point){
    const x=camera.x+(point.x-size/2)/pitch;
    const y=camera.y+(point.y-size/2)/pitch;
    if(x<0||x>=N||y<0||y>=N)return;
    sx=Math.floor(x);sy=Math.floor(y);
    update();
}
stage.addEventListener('wheel',event=>{
    if(!event.deltaY)return;
    // Let a page scroll past the map once the zoom limit is reached.
    if((event.deltaY>0&&camera.z===1)||(event.deltaY<0&&camera.z===96))return;
    event.preventDefault();
    const pt=local(event);
    const units=event.deltaMode===1?16:event.deltaMode===2?size:1;
    zoomAt(pt.x,pt.y,Math.exp(-clamp(event.deltaY*units,-140,140)*.0035));
},{passive:false});
const pointers=new Map();
let start,moved;
function gesture(){
    const [a,b]=pointers.values();
    if(!b)return {...a,distance:0};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
}
stage.onpointerdown=e=>{
    if(e.button!==0)return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,local(e));
    moved=pointers.size>1;
    start=gesture();
};
stage.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const previous=gesture();
    pointers.set(e.pointerId,local(e));
    const next=gesture();
    if(!moved&&Math.hypot(next.x-start.x,next.y-start.y)<4)return;
    const from=moved?previous:start;
    moved=true;
    view(camera.x-(next.x-from.x)/pitch,camera.y-(next.y-from.y)/pitch,camera.z);
    if(from.distance&&next.distance)zoomAt(next.x,next.y,next.distance/from.distance);
};
stage.onpointerup=e=>{
    if(!pointers.delete(e.pointerId))return;
    if(!moved)select(local(e));
};
stage.onlostpointercapture=stage.onpointercancel=e=>pointers.delete(e.pointerId);
stage.ondblclick=()=>camera.z<4?focusDie():focusCore();
stage.onkeydown=e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta){
        sx=clamp(sx+delta[0],0,N-1);sy=clamp(sy+delta[1],0,N-1);
        view(sx+.5,sy+.5,camera.z);update();
    }else if(e.key==='Enter')focusCore();
    else if(e.key==='Escape')fit();
    else if(e.key==='+'||e.key==='=')el('plus').click();
    else if(e.key==='-')el('minus').click();
    else return;
    e.preventDefault();
};
new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
new ResizeObserver(resize).observe(stage);
theme();
resize();
pause(paused);
randomize();
