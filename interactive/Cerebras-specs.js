const metrics = [
    // Metric, WSE-3, WSE-3 Turbo, CS-4 rack
    ['Cores',900000,900000,2700000],
    ['SRAM (GB)',44,44,132],
    ['AI compute (PFLOPS)',125,250,750],
    ['SRAM (PB/s)',21.6,43.2,129.6],
    ['Fabric (PB/s)',26.7,53.5,160.5],
    ['I/O (Tb/s)',1.2,2.4,7.2]
];
const wafer = document.querySelector('#wafer');
const system = document.querySelector('#system');
function render(perSystem) {
    wafer.setAttribute('aria-pressed', !perSystem);
    system.setAttribute('aria-pressed', perSystem);
    document.querySelector('#scope').textContent = perSystem
        ? 'One WSE-3 versus three WSE-3 Turbo wafers. The rack’s 132 GB is split across three processors.'
        : 'Both processors span 46,225 mm² and contain four trillion transistors.';
    const headers = document.querySelector('thead tr').cells;
    headers[1].textContent = perSystem ? 'CS-3' : 'WSE-3';
    headers[2].textContent = perSystem ? 'CS-4' : 'WSE-3 Turbo';
    const body = document.querySelector('tbody');
    body.replaceChildren();
    for (const [label,base,turbo,rack] of metrics) {
        const row = body.insertRow();
        const heading = document.createElement('th');
        heading.scope = 'row';
        heading.textContent = label;
        row.append(heading);
        const target = perSystem ? rack : turbo;
        for (const value of [base,target]) {
            const cell = row.insertCell();
            cell.textContent = value.toLocaleString('en-US');
            cell.style.setProperty('--width', 95*value/target + '%');
        }
    }
}
wafer.onclick = () => render(false);
system.onclick = () => render(true);
render(true);
