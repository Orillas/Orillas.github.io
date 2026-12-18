// Shared motion preferences and horizontal SVG bar animation.
const figureMotion = (() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    // Damped spring with unit mass, stiffness 170 and damping 22.
    const frames = Array.from({ length: 61 }, (_, i) => {
        const t = i / 60;
        const scale = i === 60 ? 1 :
            1 - Math.exp(-11 * t) * (Math.cos(7 * t) + 11 / 7 * Math.sin(7 * t));
        return { transform: 'scaleX(' + scale + ')' };
    });

    function growBar(bar, delay = 0) {
        bar.getAnimations().forEach(animation => animation.cancel());
        bar.style.transform = '';
        bar.style.transformOrigin = (bar.getAttribute('x') || 0) + 'px 0';
        if (!reduced.matches) {
            bar.animate(frames, { duration: 1000, delay, fill: 'backwards' });
        }
    }
    return { reduced, growBar };
})();
