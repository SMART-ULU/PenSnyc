/* Paneldəki rəngli ikonlar. Kontur rəngi paneldən gəlir (currentColor), doldurmalar rənglidir. */
var ICONS2 = (function () {
  const S = (b) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
  const pen = (type, col) => {
    col = col || '#1b1d22';
    switch (type) {
      case 'marker': return S(`<path d="M8 24l2.5-7L21 6.5l4.5 4.5L15 21.5z" fill="${col}"/><path d="M8 24l2.5-7 4.5 4.5z" fill="#f8fafc"/><path d="M5 28h12" stroke="${col}" stroke-width="3.5"/>`);
      case 'brush': return S(`<path d="M17 15l9-9a2 2 0 013 3l-9 9z" fill="#c08457"/><path d="M15 17l3 3" stroke-width="2.5"/><path d="M14 18c-3 0-5 2-5 5 0 1.5-1.2 3-3 3 3 2 9 2 11-2 1-2 .5-4-3-6z" fill="${col}"/>`);
      case 'pencil': return S(`<path d="M7 25l2-6L22 6l4 4L13 23z" fill="#facc15"/><path d="M7 25l2-6 4 4z" fill="#f5deb3"/><path d="M7 25l.8-2.4 1.6 1.6z" fill="${col}"/><path d="M20 8l4 4" /><path d="M22 6l4 4" stroke="#f472b6" stroke-width="3"/>`);
      case 'callig': return S(`<path d="M10 22l4-12 4 4-8 8z" fill="${col}"/><path d="M14 10l7-6 7 7-6 7" fill="#94a3b8"/><path d="M10 22l-4 5" stroke="${col}" stroke-width="2.5"/><circle cx="16" cy="16" r="1.4" fill="#fff" stroke="none"/>`);
      case 'hl': return S(`<path d="M11 19l10-12 5 5-12 10z" fill="#fde047"/><path d="M11 19l3 3-3 2h-4z" fill="${col}"/><path d="M5 28h22" stroke="${col}" stroke-width="5" opacity=".45"/>`);
      default: return S(`<path d="M6 26l1.6-6.2L21 6.4a2.3 2.3 0 013.3 0l1.3 1.3a2.3 2.3 0 010 3.3L12.2 24.4z" fill="#60a5fa"/><path d="M6 26l1.6-6.2 4.6 4.6z" fill="#fde68a"/><path d="M6 26l.7-2.7 2 2z" fill="${col}" stroke="${col}"/><path d="M18.5 9l4.5 4.5"/>`);
    }
  };
  const I = {
    select: S('<path d="M8 5l17 9.5-7.5 2L13.8 24z" fill="#3b82f6"/><path d="M17.5 16.5l5 6.5" stroke-width="2.6"/>'),
    hand: S('<path d="M11 15V7.5a1.8 1.8 0 013.6 0V14m0-8.5a1.8 1.8 0 013.6 0V14m0-6a1.8 1.8 0 013.6 0V18c0 5-3 9-8 9-4 0-6-2-7.5-5.5l-2-4.5a1.8 1.8 0 013.2-1.6L11 18" fill="#fdba74"/>'),
    magic: S('<path d="M5 27L18 14" stroke-width="3.4"/><path d="M5 27L18 14" stroke="#7c3aed" stroke-width="1.6"/><path d="M22 3l1.6 4.4L28 9l-4.4 1.6L22 15l-1.6-4.4L16 9l4.4-1.6z" fill="#facc15"/><circle cx="10" cy="8" r="1.3" fill="#f472b6" stroke="none"/><circle cx="26" cy="21" r="1.3" fill="#38bdf8" stroke="none"/><circle cx="15" cy="5" r="1" fill="#a78bfa" stroke="none"/>'),
    eraser: S('<path d="M5 20l11-12a2 2 0 012.8 0l6.2 6.2a2 2 0 010 2.8L16 26H10z" fill="#f9a8d4"/><path d="M5 20l5 6h6l3.5-3.7-8.6-8.6z" fill="#f8fafc"/><path d="M13 26h14"/>'),
    shapes: S('<rect x="4" y="15" width="12" height="12" rx="1.5" fill="#60a5fa"/><circle cx="22" cy="10" r="6" fill="#fb923c"/><path d="M17.5 27L22.5 18l5 9z" fill="#4ade80"/>'),
    text: S('<rect x="4" y="4" width="24" height="24" rx="5" fill="#ede9fe"/><path d="M10 10h12M16 10v13M13 23h6" stroke="#6d28d9" stroke-width="2.6"/>'),
    paint: S('<path d="M6 15L15 6l9 9-9 9z" fill="#e0f2fe"/><path d="M6 15h18L15 24z" fill="#38bdf8"/><path d="M26 19s3 3.6 3 5.6a3 3 0 01-6 0c0-2 3-5.6 3-5.6z" fill="#ef4444"/>'),
    scissors: S('<circle cx="9" cy="9" r="4" fill="#fecaca" stroke="#dc2626"/><circle cx="9" cy="23" r="4" fill="#fecaca" stroke="#dc2626"/><path d="M12.2 11.2L27 24M12.2 20.8L27 8" stroke-width="2.2"/>'),
    laser: S('<circle cx="16" cy="16" r="9" fill="#fee2e2" stroke="none"/><circle cx="16" cy="16" r="4.5" fill="#ef4444" stroke="#b91c1c"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l2.5 2.5M22.5 22.5L25 25M7 25l2.5-2.5M22.5 9.5L25 7" stroke="#ef4444"/>'),
    auto: S('<path d="M4 22c3-8 6 2 9-5" stroke="#94a3b8" stroke-width="2.2" stroke-dasharray="0.1 3.2"/><path d="M14 17l3 0" stroke="#94a3b8"/><circle cx="22" cy="18" r="6" fill="#ccfbf1" stroke="#0d9488" stroke-width="2.2"/><path d="M24 3l1 2.6 2.6 1-2.6 1L24 10l-1-2.4-2.6-1 2.6-1z" fill="#facc15"/>'),
    undo: S('<path d="M12 21l-6-6 6-6" stroke-width="2.4"/><path d="M6 15h13a6.5 6.5 0 010 13h-3" stroke-width="2.4"/>'),
    redo: S('<path d="M20 21l6-6-6-6" stroke-width="2.4"/><path d="M26 15H13a6.5 6.5 0 000 13h3" stroke-width="2.4"/>'),
    transp: S('<rect x="4" y="5" width="24" height="17" rx="2.5" fill="#dbeafe" stroke-dasharray="3 2.4"/><path d="M8 18l5-6 3.5 4 3-2.5L24 18z" fill="#60a5fa" stroke="none"/><circle cx="21" cy="10" r="2" fill="#facc15" stroke="none"/><path d="M11 27h10M16 22v5"/>'),
    lib: S('<rect x="4" y="6" width="6" height="21" rx="1" fill="#f87171"/><rect x="10" y="4" width="6" height="23" rx="1" fill="#60a5fa"/><path d="M17 8.5l5-1.3 4.6 18.3-5 1.3z" fill="#4ade80"/><path d="M5.5 10h3M11.5 8h3"/>'),
    bg: S('<rect x="4" y="4" width="24" height="24" rx="4" fill="var(--bgc,#ffffff)"/><path d="M4 12h24M4 20h24M12 4v24M20 4v24" stroke="#93c5fd"/>'),
    open: S('<path d="M4 9a2 2 0 012-2h6l2.5 3H26a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2z" fill="#fcd34d"/><path d="M16 22v-8M12.5 17.5L16 14l3.5 3.5" stroke-width="2.2"/>'),
    bank: S('<rect x="6" y="5" width="20" height="23" rx="2.5" fill="#dcfce7"/><rect x="11" y="3" width="10" height="5" rx="1.5" fill="#86efac"/><path d="M10 14l2 2 3.5-3.5M10 21l2 2 3.5-3.5" stroke="#16a34a" stroke-width="2"/><path d="M18 15h4M18 22h4"/>'),
    rec: S('<rect x="3" y="9" width="18" height="14" rx="3" fill="#e0e7ff"/><path d="M21 14l7-4v12l-7-4z" fill="#a5b4fc"/><circle cx="12" cy="16" r="3.6" fill="#ef4444" stroke="none"/>'),
    archive: S('<path d="M4 10a2 2 0 012-2h6l2.4 2.6H26a2 2 0 012 2V25a2 2 0 01-2 2H6a2 2 0 01-2-2z" fill="#fde68a"/><rect x="8" y="4" width="16" height="9" rx="1.5" fill="#fff"/><path d="M11 7.5h10M11 10h6" stroke="#60a5fa"/><path d="M4 14h24" stroke="#d97706"/>'),
    quit: S('<circle cx="16" cy="16" r="12" fill="#fecaca" stroke="#ef4444"/><path d="M11.5 11.5l9 9M20.5 11.5l-9 9" stroke="#dc2626" stroke-width="2.6"/>'),
    sheet: S('<rect x="3" y="6" width="11" height="16" rx="1.5" fill="#dbeafe"/><path d="M5.5 10h6M5.5 13h6M5.5 16h4" stroke="#3b82f6"/><rect x="16" y="6" width="13" height="18" rx="1.5" fill="#fff"/><path d="M22.5 11.5v7M19 15h7" stroke="#16a34a" stroke-width="2.2"/>'),
    timer: S('<circle cx="16" cy="18" r="10" fill="#fff7ed"/><path d="M16 18V12.5M16 18l4 2.5" stroke="#ea580c" stroke-width="2.4"/><path d="M13 4h6M16 4v4M25 8l2 2"/>'),
    send: S('<path d="M28 4L3 14l9 4 4 9z" fill="#93c5fd"/><path d="M28 4L12 18" /><path d="M12 18l4 9 2.5-6.5" fill="#3b82f6"/>'),
    menu: S('<circle cx="8" cy="16" r="2.2" fill="currentColor"/><circle cx="16" cy="16" r="2.2" fill="currentColor"/><circle cx="24" cy="16" r="2.2" fill="currentColor"/>'),
    trash: S('<path d="M7 9h18l-1.6 17a2 2 0 01-2 1.8H10.6a2 2 0 01-2-1.8z" fill="#fecaca"/><path d="M5 9h22" stroke-width="2.2"/><path d="M12.5 9V6a1.5 1.5 0 011.5-1.5h4A1.5 1.5 0 0119.5 6v3" fill="#f87171"/><path d="M13 14v9M19 14v9" stroke="#dc2626" stroke-width="2"/>'),
    edit: S('<rect x="7" y="14" width="18" height="13" rx="2.5" fill="#fde68a"/><path d="M11 14V10a5 5 0 0110 0v4" stroke-width="2.2"/><circle cx="16" cy="20.5" r="2" fill="currentColor"/>'),
    editOpen: S('<rect x="7" y="14" width="18" height="13" rx="2.5" fill="#bbf7d0"/><path d="M11 14V10a5 5 0 019.6-2" stroke-width="2.2"/><path d="M13 20.5l2.2 2.2 4-4.2" stroke="#16a34a" stroke-width="2.2"/>'),
    dock: S('<rect x="5" y="5" width="22" height="22" rx="3" fill="#e0e7ff"/><rect x="5" y="5" width="22" height="6" rx="2" fill="#6366f1" stroke="none"/><path d="M16 14v9M12.5 19.5L16 23l3.5-3.5" stroke="#4338ca" stroke-width="2"/>'),
    mini: S('<circle cx="16" cy="16" r="11" fill="#ff5a1f" stroke="none"/><path d="M10 20c3-7 6-10 8-5s4 2 6-6" stroke="#fff" stroke-width="2.4"/>'),
    fold: S('<path d="M19 9l-7 7 7 7" stroke-width="2.6"/>'),
    unfold: S('<path d="M13 9l7 7-7 7" stroke-width="2.6"/>')
  };
  return { I, pen };
})();
