const get = id => document.getElementById(id);
let parallel = true;
function draw() {
    const tick = Number(get('tick').value);
    get('slot').textContent = tick + ' / 9';
    const grid = get('timeline');
    grid.replaceChildren();
    const active = [];
    function cell(text, t, type) {
        const el = document.createElement('span');
        el.className = type + (t === tick ? ' now' : t > tick ? ' future' : '');
        el.textContent = text;
        grid.append(el);
    }
    cell('Slot',0,'axis');
    for(let t=1;t<=9;t++) cell(t,t,'axis');
    for(let stage=0;stage<3;stage++) {
        cell('Wafer '+(stage+1),0,'axis');
        for(let t=1;t<=9;t++) {
            const start = t-stage;
            const job = parallel ? ['A1','B1','C1'][start-1] :
                (start>0 && (start-1)%3===0 ? 'A'+((start+2)/3) : '');
            cell(job || '',t,job ? 'job '+job[0].toLowerCase() : '');
            if(t===tick && job) active.push(job+' on wafer '+(stage+1));
        }
    }
    const done = parallel ? Math.max(0,Math.min(3,tick-2)) : Math.floor(tick/3);
    get('total').textContent = parallel ? 'All three outputs by slot 5' : 'All three outputs by slot 9';
    get('summary').textContent = (active.join(', ') || 'All wafers idle') +
        '. Tokens complete after this slot: '+done+' of 3.';
    grid.setAttribute('aria-label',parallel ?
        'A1, B1 and C1 enter on successive slots and finish in slots 3, 4 and 5.' :
        'A1, A2 and A3 run in sequence and finish in slots 3, 6 and 9.');
    get('advance').textContent = tick===9 ? 'Reset' : 'Next →';
}
function mode(value) {
    parallel = value;
    get('single').setAttribute('aria-pressed',!value);
    get('multi').setAttribute('aria-pressed',value);
    draw();
}
get('single').onclick = () => mode(false);
get('multi').onclick = () => mode(true);
get('tick').oninput = draw;
get('advance').onclick = () => {
    get('tick').value = Number(get('tick').value)%9+1;
    draw();
};
mode(true);
