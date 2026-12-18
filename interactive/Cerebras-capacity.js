const params = document.querySelector('#params');
const bytes = document.querySelector('#bytes');
function update() {
    const gb = params.value * bytes.value;
    const wafers = Math.ceil(gb / 44);
    const racks = Math.ceil(wafers / 3);
    document.querySelector('#size').textContent = params.value + 'B';
    document.querySelector('#result').textContent =
        gb + ' GB ÷ 44 GB per wafer → at least ' + wafers + (wafers === 1 ? ' wafer' : ' wafers');
    const grid = document.querySelector('#grid');
    grid.replaceChildren();
    for (let i = 0; i < racks; i++) {
        const rack = document.createElement('div');
        rack.className = 'rack';
        rack.innerHTML = '<small>CS-4 rack ' + (i+1) + '</small><div class="slots"></div>';
        for (let j = 0; j < 3; j++) {
            const slot = document.createElement('div');
            slot.className = 'slot';
            const fraction = Math.min(1, Math.max(0, gb / 44 - (3*i+j)));
            slot.style.setProperty('--fill', fraction*100 + '%');
            rack.lastElementChild.append(slot);
        }
        grid.append(rack);
    }
    document.querySelector('#systems').textContent = 'Minimum hardware for these weights alone — ' +
        wafers + ' CS-3 system' + (wafers === 1 ? '' : 's') + ' or ' +
        racks + ' CS-4 rack' + (racks === 1 ? '' : 's') + '.';
}
params.oninput = bytes.onchange = update;
update();
