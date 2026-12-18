const steps = [
 ['Place','x₁ = 2','x₂ = 4','Each core holds one weight in local SRAM and receives the matching input value.'],
 ['Multiply','2 × 3 = 6','4 × 5 = 20','Both cores read their own weights and multiply in parallel.'],
 ['Send','2 × 3 = 6','4 × 5 = 20','A sends 6 over the fabric to B. Both weights stay in place.'],
 ['Add','2 × 3 = 6','4 × 5 = 20','B adds the incoming 6 to its own 20. The dot product is 26.']
];
const get = id => document.getElementById(id);
let current = 0;
function show(i) {
    current = i;
    const [,left,right,note] = steps[i];
    get('a').textContent = left;
    get('b').textContent = right;
    get('note').textContent = note;
    get('transfer').setAttribute('visibility', i === 2 ? 'visible' : 'hidden');
    get('sum').textContent = i === 3 ? '6 + 20 = 26' : '';
    get('count').textContent = (i+1) + ' / ' + steps.length;
    get('next').textContent = i === 3 ? 'Reset' : 'Next →';
    buttons.forEach((button,j) => button.setAttribute('aria-pressed',j === i));
}
const buttons = steps.map(([label],i) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => show(i);
    get('steps').append(button);
    return button;
});
get('next').onclick = () => show((current+1) % steps.length);
show(0);
