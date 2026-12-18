const get = id => document.getElementById(id);
const grid = get('array');
const wires = grid.querySelector('svg');
const presets = {spread:[7,15,20],cluster:[13,14,20],clear:[]};
let faults = new Set(presets.spread);
let repair = true;
const cells = Array.from({length:30},(_,i)=>{
    const button = document.createElement('button');
    button.onclick = () => {
        if(faults.has(i)) faults.delete(i);
        else faults.add(i);
        draw();
    };
    grid.append(button);
    return button;
});
function connect(a,b,shift) {
    if(a === undefined || b === undefined) return;
    if(b-a===2){
        const bypass = document.createElementNS(wires.namespaceURI,'path');
        const x = 30+60*(a%6), y = 30+60*Math.floor(a/6);
        bypass.setAttribute('d','M'+x+' '+y+' l30 -29 h60 l30 29');
        bypass.setAttribute('fill','none');
        bypass.setAttribute('stroke','var(--gold)');
        wires.append(bypass);
        return;
    }
    const line = document.createElementNS(wires.namespaceURI,'line');
    for(const [i,n] of [[a,1],[b,2]]) {
        line.setAttribute('x'+n,30+60*(i%6));
        line.setAttribute('y'+n,30+60*Math.floor(i/6));
    }
    if(shift) line.classList.add('shift');
    wires.append(line);
}
function draw(){
    wires.replaceChildren();
    let assigned = 0, spares = 0;
    const missing = [];
    let above = [];
    for(let r=0;r<5;r++){
        const row = [];
        for(let c=0;c<6;c++){
            const i = 6*r+c;
            const button = cells[i];
            const col = repair ? row.length : c;
            const bad = faults.has(i);
            let label;
            if(bad){
                button.textContent = '×';
                button.className = 'bad';
                label = 'faulty';
            }else if(col===5){
                button.textContent = 'S';
                button.className = 'spare';
                label = 'spare';
                spares++;
            }else{
                row[col] = i;
                assigned++;
                button.textContent = col+1;
                label = 'logical column '+(col+1);
                button.className = col===c ? 'accent' : 'gold';
                connect(row[col-1],i,col!==c);
                connect(above[col],i,col!==c || above[col]%6!==col);
            }
            button.setAttribute('aria-label','Row '+(r+1)+', site '+(c+1)+', '+label);
            button.setAttribute('aria-pressed',bad);
        }
        if(row.filter(i=>i!==undefined).length<5) missing.push(r+1);
        above = row;
    }
    get('counts').textContent = faults.size+' faults · '+spares+' unused spares';
    get('result').textContent = assigned+' / 25 mapped';
    get('detail').textContent = !missing.length ? 'Every logical position has a working core. Software sees a complete grid.' :
        'Incomplete rows — '+missing.join(', ')+'. '+(repair ? 'A spare in a different row cannot fill a gap here.' : 'Enable rerouting to bring healthy spares into use.');
    get('repair').textContent = 'Rerouting '+(repair?'on':'off');
    get('repair').setAttribute('aria-pressed',repair);
    for(const [id,list] of Object.entries(presets)){
        get(id).setAttribute('aria-pressed',list.length===faults.size && list.every(i=>faults.has(i)));
    }
}
for(const [id,list] of Object.entries(presets)){
    get(id).onclick = () => {faults = new Set(list);draw()};
}
get('repair').onclick = () => {repair = !repair;draw()};
draw();
