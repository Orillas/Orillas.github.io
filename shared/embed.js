// Loaded with defer in the article and its standalone figures.
(() => {
    const root = document.documentElement;
    // Local files have opaque message origins even when location.origin is file://.
    const expectedOrigin = location.protocol === 'file:' ? 'null' : location.origin;
    const origin = location.protocol === 'file:' ? '*' : location.origin;
    const frames = [...document.querySelectorAll('iframe[data-figure]')];

    if (frames.length) {
        function sendTheme(frame) {
            frame.contentWindow.postMessage({type: 'figure-theme', theme: root.dataset.theme}, origin);
        }
        frames.forEach(frame => frame.addEventListener('load', () => sendTheme(frame)));
        new MutationObserver(() => frames.forEach(sendTheme)).observe(root, {
            attributes: true, attributeFilter: ['data-theme']
        });
        window.addEventListener('message', event => {
            const data = event.data;
            if (event.origin !== expectedOrigin || data?.type !== 'figure-height') return;
            const frame = frames.find(item => item.contentWindow === event.source);
            if (frame && Number.isFinite(data.height) && data.height > 0) {
                frame.style.height = Math.ceil(data.height) + 'px';
            }
        });
    } else if (parent !== window) {
        window.addEventListener('message', event => {
            if (event.source !== parent || event.origin !== expectedOrigin ||
                event.data?.type !== 'figure-theme') return;
            const {theme} = event.data;
            if (theme === 'dark' || theme === 'light') {
                root.dataset.theme = theme;
                root.style.colorScheme = theme;
            }
        });
        // Measure intrinsic content, not the viewport, so collapsed tables shrink too.
        new ResizeObserver(() => {
            const height = document.body.getBoundingClientRect().height;
            parent.postMessage({type: 'figure-height', height}, origin);
        }).observe(document.body);
    }
})();
