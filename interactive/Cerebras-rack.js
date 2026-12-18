const views = {
    power: ['From the front power supplies to the wafer',
        'Up to 30 air-cooled supply modules per backpack convert incoming AC to 54.5 V DC. At the wafer, the final conversion stage sits about 0.5 mm from the silicon. The short path avoids routing high current through a circuit board.'],
    water: ['Supply → cold plate → return',
        'Each backpack measures water flow and temperatures at the inlet and outlet, then adjusts flow to the cold plates. Dry quick-disconnects let a technician remove one backpack without draining the rack.'],
    io: ['2.4 Tb/s per wafer × 3 = 7.2 Tb/s',
        'Programmable I/O connects the wafer edge to external links. Protected fiber conduits keep cables clear of the service path. The rack total adds three interfaces together. A single wafer still has a 2.4 Tb/s interface.']
};
const diagram = document.getElementById('diagram');
const cut = document.getElementById('cut');
const directions = document.querySelectorAll('button[data-view]');
const paths = document.querySelectorAll('button[data-path]');
function render(){
    const {view,path} = diagram.dataset;
    const side = view === 'side';
    const inside = diagram.classList.contains('cut');
    cut.setAttribute('aria-pressed',inside);
    directions.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
    paths.forEach(b=>b.setAttribute('aria-pressed',b.dataset.path===path));
    const sideText = inside
        ? 'Each thin orange strip shows one vertical wafer edge between the power module and cold plate.'
        : 'The power rack is on the left. Three removable backpacks attach to the right, one above another.';
    const rearText = inside
        ? 'Each copper square is a separate WSE-3 Turbo. The cold plates are hidden to expose the wafer faces.'
        : 'The rear covers and cooling hardware hide the wafers. Select Cutaway to reveal them.';
    const caption = (side ? sideText : rearText) + (!side && path==='power'
        ? ' A dot in a ring marks power coming toward you from the front.' : '');
    document.getElementById('drawingTitle').textContent = caption;
    document.getElementById('caption').textContent = caption;
    const [title,description] = views[path];
    document.getElementById('headline').textContent = title;
    document.getElementById('description').textContent = description;
}
directions.forEach(b=>b.onclick=()=>{diagram.dataset.view=b.dataset.view;render()});
paths.forEach(b=>b.onclick=()=>{diagram.dataset.path=b.dataset.path;render()});
cut.onclick=()=>{diagram.classList.toggle('cut');render()};
render();
