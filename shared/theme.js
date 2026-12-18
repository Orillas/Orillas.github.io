(() => {
    const root = document.documentElement;
    const system = matchMedia('(prefers-color-scheme: dark)');
    const apply = theme => {
        root.dataset.theme = theme;
        root.style.colorScheme = theme;
    };
    function sync() {
        let saved;
        try { saved = localStorage.getItem('theme'); } catch {}
        apply(saved || (system.matches ? 'dark' : 'light'));
    }
    sync();
    addEventListener('pageshow', sync);
    addEventListener('storage', sync);
    system.addEventListener('change', sync);
    document.addEventListener('DOMContentLoaded', () => {
        const button = document.querySelector('#theme-btn');
        if (!button) return;
        button.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/></g>
            <path class="moon" d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>
        </svg>`;
        button.onclick = () => {
            const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
            apply(theme);
            try { localStorage.setItem('theme', theme); } catch {}
        };
    });
})();
