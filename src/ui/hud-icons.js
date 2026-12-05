// Small line icons remain crisp at any UI scale. Button IDs and handlers are unchanged.
(() => {
    'use strict';
    const shapes = {
        'btn-toggle-inv':'<path d="M7 8V6a5 5 0 0 1 10 0v2M5 10a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v9H5zM8 14h8v5H8zM9 11h.01M15 11h.01"/>',
        'btn-toggle-craft':'<path d="m14 5 2-2 4 4-2 2-2-1-7 9-3-3 9-7zM5 15l4 4-2 2-4-4z"/>',
        'btn-toggle-build':'<path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-6h6v6"/>',
        'btn-toggle-map':'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/>',
        'btn-toggle-quests':'<path d="M6 4h11l2 2v14H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm2 5h7M8 13h7M8 17h4"/>',
        'btn-toggle-companions':'<path d="M7 14c1-2 3-3 5-3s4 1 5 3l1 3c0 2-2 3-4 2l-2-1-2 1c-2 1-4 0-4-2zM6 8c0 2 1 3 2 3s2-1 2-3-1-3-2-3-2 1-2 3zm8 0c0 2 1 3 2 3s2-1 2-3-1-3-2-3-2 1-2 3zM3 12c0 1 1 2 2 2M19 14c1 0 2-1 2-2"/>',
        'btn-toggle-radio':'<path d="M5 9h14v11H5zM7 9l9-5M8 13h5M8 16h5M16 14h.01M16 17h.01"/>',
        'btn-toggle-boat':'<path d="M3 16h18l-3 4H7zM12 3v13M12 4l6 9h-6M10 7 6 14h4"/>',
        'btn-toggle-lore':'<path d="M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1m0-13c3-2 6-2 9-1v13c-3-1-6-1-9 1zm0 0v13"/>',
        'btn-toggle-perks':'<path d="m12 2 2.4 6.2L21 9l-5 4.4 1.5 6.6-5.5-3.4L6.5 20 8 13.4 3 9l6.6-.8z"/>',
        'btn-toggle-reputation':'<path d="M12 3v17M5 7h14M7 7l-4 7h8zM17 7l-4 7h8zM7 20h10"/>',
        'btn-toggle-stats':'<path d="M4 20h16M6 17v-5h3v5M11 17V7h3v10M16 17V4h3v13"/>',
        'btn-toggle-coop':'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/>'
    };
    const statShapes = [
        '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>',
        '<path d="M15 4a5 5 0 0 0-5 5c0 2-1 3-3 4l-2 1 2 2-2 2 2 2 2-2 2 2 1-2c1-2 2-3 4-3a5 5 0 0 0-1-11z"/>',
        '<path d="M12 3s-6 7-6 11a6 6 0 1 0 12 0c0-4-6-11-6-11z"/>',
        '<path d="m13 2-8 11h6l-1 9 9-12h-6z"/>',
        '<path d="M12 6a4 4 0 0 0-7 3 3 3 0 0 0 0 5 4 4 0 0 0 7 3 4 4 0 0 0 7-3 3 3 0 0 0 0-5 4 4 0 0 0-7-3zm0 0v11M8 9l2 1M14 13l2-1"/>'
    ];
    function svg(inner) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`; }
    function apply() {
        document.querySelectorAll('.side-btn').forEach(button => {
            if (!shapes[button.id]) return;
            button.innerHTML = svg(shapes[button.id]);
            button.setAttribute('aria-label', button.title);
            button.type = 'button';
        });
        document.querySelectorAll('#hud-top .stat-icon').forEach((node, index) => {
            if (statShapes[index]) node.innerHTML = svg(statShapes[index]);
        });
    }
    if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', apply);
    else apply();
})();
