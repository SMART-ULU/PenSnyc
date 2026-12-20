/* Fənn kitabxanası: sxemlər, kartlar, fiqurlar. Hər bölməyə yeni element əlavə etmək asandır. */
var LIB = (function () {
  const F = 'font-family="Arial, Helvetica, sans-serif"';
  const svg = (w, h, body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}" ${F}>${bg === false ? '' : `<rect width="${w}" height="${h}" rx="14" fill="${bg || '#fff'}"/>`}${body}</svg>`;
  const t = (x, y, s, o) => `<text x="${x}" y="${y}" font-size="${(o && o.size) || 14}" ${o && o.anchor ? `text-anchor="${o.anchor}"` : ''} font-weight="${(o && o.w) || 600}" fill="${(o && o.c) || '#1b1d22'}">${U.esc(s)}</text>`;
  const ln = (x1, y1, x2, y2, c, w, dash) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c || '#1b1d22'}" stroke-width="${w || 1.5}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
  // izahlı xətt (göstərici)
  const lab = (x1, y1, x2, y2, s, anchor) => ln(x1, y1, x2, y2, '#555', 1) + `<circle cx="${x1}" cy="${y1}" r="2.5" fill="#555"/>` + t(x2 + (anchor === 'end' ? -4 : 4), y2 + 5, s, { anchor: anchor || 'start', size: 13 });
  const title = (w, s) => t(w / 2, 30, s, { anchor: 'middle', size: 20, w: 800 });

  /* mətn kartı: başlıq və sətirlər */
  function card(head, lines, color) {
    const lh = 36, h = 70 + lines.length * lh + 12; const len = x => String(x).length; const w = Math.max(560, 40 + len(head) * 13, ...lines.map(l => Array.isArray(l) ? 270 + len(l[1]) * 11.5 : 40 + len(l) * 11.5));
    let b = `<rect x="0" y="0" width="${w}" height="56" rx="14" fill="${color || '#ff5a1f'}"/><rect x="0" y="40" width="${w}" height="16" fill="${color || '#ff5a1f'}"/>` + t(20, 37, head, { size: 22, w: 800, c: '#fff' });
    lines.forEach((l, i) => {
      const y = 92 + i * lh;
      if (Array.isArray(l)) b += t(20, y, l[0], { size: 17, w: 700, c: '#646a75' }) + t(250, y, l[1], { size: 21, w: 700 });
      else b += t(20, y, l, { size: 21, w: 700 });
      if (i < lines.length - 1) b += ln(16, y + 12, w - 16, y + 12, '#e5e7eb', 1);
    });
    return svg(w, h, b);
  }

  const S = {}; // id -> svg mətni
  const ITEMS = {}; // bölmə -> element siyahısı
  const add = (sec, group, id, name, spec, svgText) => { (ITEMS[sec] = ITEMS[sec] || []).push({ id, name, group, spec: spec || { type: 'icon', key: id } }); if (svgText) S[id] = svgText; };

  /* ================= RİYAZİYYAT ================= */
  const P = (pts, extra) => Object.assign({ type: 'poly', pts }, extra || {});
  const reg = n => Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; return [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)]; });
  add('math', '2D fiqurlar', 'tri', 'Üçbucaq', P([[0.1, 1], [1, 1], [0.35, 0]]));
  add('math', '2D fiqurlar', 'tri-r', 'Düzbucaqlı üçbucaq', P([[0, 0], [0, 1], [1, 1]]));
  add('math', '2D fiqurlar', 'tri-i', 'Bərabəryanlı üçbucaq', P([[0.5, 0], [1, 1], [0, 1]]));
  add('math', '2D fiqurlar', 'tri-e', 'Bərabərtərəfli üçbucaq', P([[0.5, 0], [1, 0.866], [0, 0.866]], { aspect: 0.866 }));
  add('math', '2D fiqurlar', 'sq', 'Kvadrat', P([[0, 0], [1, 0], [1, 1], [0, 1]]));
  add('math', '2D fiqurlar', 'rect', 'Düzbucaqlı', P([[0, 0], [1, 0], [1, 0.6], [0, 0.6]], { aspect: 0.6 }));
  add('math', '2D fiqurlar', 'par', 'Paraleloqram', P([[0.28, 0], [1, 0], [0.72, 0.6], [0, 0.6]], { aspect: 0.6 }));
  add('math', '2D fiqurlar', 'rhomb', 'Romb', P([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]));
  add('math', '2D fiqurlar', 'trap', 'Trapesiya', P([[0.25, 0], [0.75, 0], [1, 0.6], [0, 0.6]], { aspect: 0.6 }));
  add('math', '2D fiqurlar', 'trap-r', 'Düzbucaqlı trapesiya', P([[0, 0], [0.6, 0], [1, 0.6], [0, 0.6]], { aspect: 0.6 }));
  add('math', '2D fiqurlar', 'pent', 'Düzgün beşbucaqlı', P(reg(5)));
  add('math', '2D fiqurlar', 'hex', 'Düzgün altıbucaqlı', P(reg(6)));
  add('math', '2D fiqurlar', 'circ', 'Çevrə və dairə', { type: 'ellipse', circle: true, radius: true });
  add('math', '2D fiqurlar', 'ell', 'Ellips', { type: 'ellipse', aspect: 0.6 });
  add('math', '2D fiqurlar', 'angle', 'Bucaq', P([[1, 0.1], [0, 1], [1, 1]], { open: true, showAngles: true }));
  for (const k in SOLIDS.KINDS) add('math', '3D fiqurlar', 's-' + k, SOLIDS.KINDS[k].name, { type: 'solid', kind: k });
  add('math', 'Qrafik və ox', 'graph', 'Funksiya qrafiki', { type: 'graph', exprs: [{ f: 'x^2', c: '#2563eb' }] });
  add('math', 'Qrafik və ox', 'coord', 'Koordinat müstəvisi', { type: 'graph', exprs: [] });
  add('math', 'Qrafik və ox', 'numline', 'Ədəd oxu', null, (() => { let b = ln(30, 60, 670, 60, '#1b1d22', 2.5) + '<path d="M670 60l-12-6v12z" fill="#1b1d22"/>'; for (let i = -6; i <= 6; i++) { const x = 350 + i * 50; b += ln(x, 52, x, 68, '#1b1d22', 2) + t(x, 92, i, { anchor: 'middle', size: 16 }); } return svg(700, 110, b); })());
  add('math', 'Alətlər', 'ruler', 'Xətkeş', null, (() => { let b = '<rect x="2" y="2" width="696" height="76" rx="6" fill="#fff8d6" stroke="#b08a00" stroke-width="2"/>'; for (let i = 0; i <= 200; i++) { const x = 18 + i * 3.32; const h = i % 10 === 0 ? 26 : i % 5 === 0 ? 18 : 10; b += ln(x, 2, x, 2 + h, '#333', 1); if (i % 10 === 0) b += t(x, 46, i / 10, { anchor: 'middle', size: 13 }); } b += t(680, 70, 'sm', { anchor: 'end', size: 12 }); return svg(700, 80, b, false); })());
  add('math', 'Alətlər', 'protr', 'Transportir', null, (() => { let b = '<path d="M20 330 A310 310 0 0 1 640 330 Z" fill="#e8f3ff" fill-opacity=".85" stroke="#2563eb" stroke-width="2"/>'; for (let d = 0; d <= 180; d++) { const a = Math.PI * d / 180, r1 = 310, r2 = d % 10 === 0 ? 280 : d % 5 === 0 ? 290 : 298; const c = Math.cos(a), s = Math.sin(a); b += ln(330 - r1 * c, 330 - r1 * s, 330 - r2 * c, 330 - r2 * s, '#1e3a8a', d % 10 === 0 ? 1.5 : 0.8); if (d % 10 === 0) { b += t(330 - 262 * c, 330 - 262 * s + 5, d, { anchor: 'middle', size: 13, c: '#1e3a8a' }); b += t(330 - 232 * c, 330 - 232 * s + 5, 180 - d, { anchor: 'middle', size: 11, c: '#e11d48' }); } } b += ln(20, 330, 640, 330, '#2563eb', 2) + '<circle cx="330" cy="330" r="5" fill="#e11d48"/>' + ln(330, 330, 330, 120, '#2563eb', 1, '4 4'); return svg(660, 345, b, false); })());

  /* düsturlar */
  const MF = [
    ['Pifaqor teoremi', ['c² = a² + b²', ['a, b', 'katetlər'], ['c', 'hipotenuz']]],
    ['Kvadrat tənlik', ['ax² + bx + c = 0', 'D = b² − 4ac', 'x₁,₂ = (−b ± √D) / 2a', 'Viyet: x₁ + x₂ = −b/a,  x₁·x₂ = c/a']],
    ['Sahə düsturları', [['Kvadrat', 'S = a²'], ['Düzbucaqlı', 'S = a·b'], ['Üçbucaq', 'S = ½·a·h'], ['Paraleloqram', 'S = a·h'], ['Trapesiya', 'S = (a + b)/2 · h'], ['Romb', 'S = ½·d₁·d₂'], ['Dairə', 'S = πr²'], ['Çevrə uzunluğu', 'C = 2πr']]],
    ['Həcm düsturları', [['Kub', 'V = a³'], ['Paralelepiped', 'V = a·b·c'], ['Prizma', 'V = S·h'], ['Piramida', 'V = ⅓·S·h'], ['Silindr', 'V = πr²h'], ['Konus', 'V = ⅓·πr²h'], ['Kürə', 'V = 4/3·πr³'], ['Kürə səthi', 'S = 4πr²']]],
    ['Qısa vurma düsturları', ['(a + b)² = a² + 2ab + b²', '(a − b)² = a² − 2ab + b²', 'a² − b² = (a − b)(a + b)', '(a + b)³ = a³ + 3a²b + 3ab² + b³', 'a³ + b³ = (a + b)(a² − ab + b²)', 'a³ − b³ = (a − b)(a² + ab + b²)']],
    ['Triqonometriya', ['sin²α + cos²α = 1', 'tg α = sin α / cos α', 'tg α · ctg α = 1', 'sin 2α = 2 sin α · cos α', 'cos 2α = cos²α − sin²α', '1 + tg²α = 1 / cos²α']],
    ['Sinuslar və kosinuslar teoremi', ['a / sin A = b / sin B = c / sin C = 2R', 'a² = b² + c² − 2bc · cos A']],
    ['Silsilələr', [['Ədədi: n-ci hədd', 'aₙ = a₁ + (n − 1)d'], ['Ədədi: cəm', 'Sₙ = (a₁ + aₙ)/2 · n'], ['Həndəsi: n-ci hədd', 'bₙ = b₁ · qⁿ⁻¹'], ['Həndəsi: cəm', 'Sₙ = b₁(qⁿ − 1)/(q − 1)']]],
    ['Qüvvət və loqarifm', ['aᵐ · aⁿ = aᵐ⁺ⁿ', 'aᵐ : aⁿ = aᵐ⁻ⁿ', '(aᵐ)ⁿ = aᵐⁿ', 'logₐ(xy) = logₐx + logₐy', 'logₐ(x/y) = logₐx − logₐy', 'logₐxⁿ = n · logₐx']]
  ];
  MF.forEach((f, i) => add('math', 'Düsturlar', 'mf' + i, f[0], null, card(f[0], f[1], '#2563eb')));

  /* ================= FİZİKA ================= */
  add('phys', 'Hərəkətli modellər', 'sim-wave', 'Eninə dalğa', { type: 'sim', kind: 'wave' });
  add('phys', 'Hərəkətli modellər', 'sim-sound', 'Səs dalğası (uzununa)', { type: 'sim', kind: 'sound' });
  add('phys', 'Hərəkətli modellər', 'sim-pend', 'Riyazi rəqqas', { type: 'sim', kind: 'pendulum' });
  add('phys', 'Hərəkətli modellər', 'sim-spring', 'Yay rəqqası', { type: 'sim', kind: 'spring' });
  add('phys', 'Hərəkətli modellər', 'sim-motion', 'Təcilli hərəkət və v(t) qrafiki', { type: 'sim', kind: 'motion' });
  add('phys', 'Hərəkətli modellər', 'sim-fall', 'Sərbəst düşmə', { type: 'sim', kind: 'fall' });
  add('phys', 'Hərəkətli modellər', 'sim-lab', 'Maye olan qab (rəng, səviyyə)', { type: 'sim', kind: 'lab', vessel: 'beaker', liquid: '#3b82f6', level: 0.5 });
  add('phys', 'Sxemlər', 'magnet', 'Maqnit sahəsinin xətləri', null, (() => {
    let b = title(600, 'Düz maqnitin sahə xətləri');
    for (let k = 1; k <= 5; k++) { const ry = k * 32; b += `<path d="M190 200 C ${190 - k * 30} ${200 - ry}, ${410 + k * 30} ${200 - ry}, 410 200" fill="none" stroke="#2563eb" stroke-width="1.6"/><path d="M190 200 C ${190 - k * 30} ${200 + ry}, ${410 + k * 30} ${200 + ry}, 410 200" fill="none" stroke="#2563eb" stroke-width="1.6"/>`; b += `<path d="M${300} ${200 - ry * 0.75}l-8 -5v10z" fill="#2563eb" transform="rotate(180 300 ${200 - ry * 0.75})"/><path d="M${300} ${200 + ry * 0.75}l-8 -5v10z" fill="#2563eb" transform="rotate(180 300 ${200 + ry * 0.75})"/>`; }
    b += '<rect x="190" y="180" width="110" height="40" fill="#e11d48"/><rect x="300" y="180" width="110" height="40" fill="#2563eb"/>' + t(245, 207, 'N', { anchor: 'middle', size: 22, w: 800, c: '#fff' }) + t(355, 207, 'S', { anchor: 'middle', size: 22, w: 800, c: '#fff' });
    return svg(600, 400, b);
  })());
  add('phys', 'Sxemlər', 'lens', 'Toplayıcı linza (şüaların yolu)', null, (() => {
    let b = title(640, 'Toplayıcı linza') + ln(20, 200, 620, 200, '#555', 1.2, '6 4') + '<ellipse cx="320" cy="200" rx="18" ry="130" fill="#bfe3ff" stroke="#2563eb" stroke-width="2"/>';
    b += '<circle cx="200" cy="200" r="4" fill="#111"/><circle cx="440" cy="200" r="4" fill="#111"/>' + t(200, 225, 'F', { anchor: 'middle', size: 16, w: 800 }) + t(440, 225, 'F', { anchor: 'middle', size: 16, w: 800 });
    b += ln(110, 200, 110, 130, '#16a34a', 4) + '<path d="M110 120l-8 14h16z" fill="#16a34a"/>';
    b += '<path d="M110 130 L320 130 L560 290" fill="none" stroke="#e11d48" stroke-width="2"/><path d="M110 130 L560 286" fill="none" stroke="#f59e0b" stroke-width="2"/>';
    b += ln(530, 200, 530, 272, '#16a34a', 4) + t(110, 110, 'Cisim', { anchor: 'middle', size: 13 }) + t(530, 300, 'Xəyal', { anchor: 'middle', size: 13 });
    return svg(640, 340, b);
  })());
  add('phys', 'Sxemlər', 'refr', 'İşığın sınması', null, (() => {
    let b = title(500, 'İşığın sınması') + '<rect x="20" y="200" width="460" height="170" fill="#cfe8ff"/>' + ln(20, 200, 480, 200, '#2563eb', 2) + ln(250, 50, 250, 370, '#555', 1.2, '6 4');
    b += '<path d="M120 70 L250 200" stroke="#e11d48" stroke-width="3"/><path d="M250 200 L320 360" stroke="#e11d48" stroke-width="3"/><path d="M185 135l-12 -2 6 -10z" fill="#e11d48"/>';
    b += t(40, 190, 'Hava', { size: 14 }) + t(40, 360, 'Su', { size: 14 }) + t(215, 140, 'α', { size: 20, w: 800 }) + t(265, 270, 'β', { size: 20, w: 800 }) + t(300, 100, 'n₁ sin α = n₂ sin β', { size: 16, w: 700 });
    return svg(500, 380, b);
  })());
  add('phys', 'Sxemlər', 'incl', 'Maili müstəvi və qüvvələr', null, (() => {
    let b = title(560, 'Maili müstəvidə qüvvələr') + '<path d="M40 330 L520 330 L520 110 Z" fill="#f3e3c3" stroke="#8b5a2b" stroke-width="2"/>';
    b += '<g transform="rotate(-24.6 330 225)"><rect x="290" y="178" width="80" height="50" fill="#94a3b8" stroke="#1b1d22" stroke-width="2"/></g>';
    b += '<line x1="330" y1="205" x2="330" y2="320" stroke="#e11d48" stroke-width="3"/><path d="M330 326l-7 -12h14z" fill="#e11d48"/>' + t(338, 300, 'mg', { size: 16, w: 800, c: '#e11d48' });
    b += '<line x1="330" y1="205" x2="290" y2="118" stroke="#2563eb" stroke-width="3"/><path d="M287 112l1 14 11-6z" fill="#2563eb"/>' + t(262, 125, 'N', { size: 16, w: 800, c: '#2563eb' });
    b += '<line x1="330" y1="205" x2="425" y2="161" stroke="#16a34a" stroke-width="3"/><path d="M432 158l-14 -1 5 12z" fill="#16a34a"/>' + t(432, 150, 'F sür.', { size: 15, w: 800, c: '#16a34a' }) + t(120, 320, 'α', { size: 18, w: 800 });
    return svg(560, 360, b);
  })());
  add('phys', 'Sxemlər', 'circ-sym', 'Elektrik dövrəsinin şərti işarələri', null, (() => {
    let b = title(560, 'Elektrik dövrəsinin işarələri'); const it = [['Cərəyan mənbəyi', '<line x1="0" y1="20" x2="30" y2="20" stroke="#111" stroke-width="2"/><line x1="30" y1="2" x2="30" y2="38" stroke="#111" stroke-width="2"/><line x1="40" y1="10" x2="40" y2="30" stroke="#111" stroke-width="4"/><line x1="40" y1="20" x2="70" y2="20" stroke="#111" stroke-width="2"/>'], ['Lampa', '<line x1="0" y1="20" x2="20" y2="20" stroke="#111" stroke-width="2"/><circle cx="35" cy="20" r="15" fill="none" stroke="#111" stroke-width="2"/><path d="M24 9l22 22M46 9L24 31" stroke="#111" stroke-width="2"/><line x1="50" y1="20" x2="70" y2="20" stroke="#111" stroke-width="2"/>'], ['Rezistor', '<line x1="0" y1="20" x2="15" y2="20" stroke="#111" stroke-width="2"/><rect x="15" y="12" width="40" height="16" fill="none" stroke="#111" stroke-width="2"/><line x1="55" y1="20" x2="70" y2="20" stroke="#111" stroke-width="2"/>'], ['Açar', '<line x1="0" y1="20" x2="20" y2="20" stroke="#111" stroke-width="2"/><line x1="20" y1="20" x2="50" y2="6" stroke="#111" stroke-width="2"/><line x1="50" y1="20" x2="70" y2="20" stroke="#111" stroke-width="2"/><circle cx="20" cy="20" r="3" fill="#111"/>'], ['Ampermetr', '<line x1="0" y1="20" x2="20" y2="20" stroke="#111" stroke-width="2"/><circle cx="35" cy="20" r="15" fill="none" stroke="#111" stroke-width="2"/><text x="35" y="26" text-anchor="middle" font-size="16" font-weight="800">A</text><line x1="50" y1="20" x2="70" y2="20" stroke="#111" stroke-width="2"/>'], ['Voltmetr', '<line x1="0" y1="20" x2="20" y2="20" stroke="#111" stroke-width="2"/><circle cx="35" cy="20" r="15" fill="none" stroke="#111" stroke-width="2"/><text x="35" y="26" text-anchor="middle" font-size="16" font-weight="800">V</text><line x1="50" y1="20" x2="70" y2="20" stroke="#111" stroke-width="2"/>']];
    it.forEach((q, i) => { const x = 30 + (i % 2) * 270, y = 60 + Math.floor(i / 2) * 80; b += `<g transform="translate(${x},${y})">${q[1]}</g>` + t(x + 90, y + 26, q[0], { size: 15 }); });
    return svg(560, 300, b);
  })());
  const PF = [
    ['Mexanika', ['v = s / t', 'a = (v − v₀) / t', 's = v₀t + at²/2', 'v² − v₀² = 2as', 'F = m·a', 'P = m·g', 'p = m·v']],
    ['İş, güc, enerji', ['A = F·s·cos α', 'N = A / t', 'Eₖ = mv² / 2', 'Eₚ = mgh', 'Eₚ = kx² / 2']],
    ['Maye və qazlar', ['ρ = m / V', 'p = F / S', 'p = ρgh', 'F_A = ρ_maye · g · V_cisim', 'pV = νRT']],
    ['Elektrik', ['I = q / t', 'I = U / R  (Om qanunu)', 'R = ρl / S', 'A = U·I·t', 'P = U·I', 'Q = I²Rt']],
    ['Rəqslər və dalğalar', ['T = 1 / ν', 'T = 2π√(l/g)', 'T = 2π√(m/k)', 'λ = v·T = v / ν']]
  ];
  PF.forEach((f, i) => add('phys', 'Düsturlar', 'pf' + i, f[0], null, card(f[0], f[1], '#0d9488')));

  /* ================= KİMYA ================= */
  add('chem', 'Cədvəl və atom', 'ptable', 'Mendeleyev cədvəli', { type: 'ptable' });
  add('chem', 'Cədvəl və atom', 'sim-atom', 'Atomun quruluşu (hərəkətli)', { type: 'sim', kind: 'atom', z: 11 });
  add('chem', 'Laboratoriya (hərəkətli)', 'lab-flask', 'Konusvari kolba', { type: 'sim', kind: 'lab', vessel: 'flask', liquid: '#22c55e', level: 0.45 });
  add('chem', 'Laboratoriya (hərəkətli)', 'lab-round', 'Dairəvi kolba', { type: 'sim', kind: 'lab', vessel: 'round', liquid: '#a855f7', level: 0.5 });
  add('chem', 'Laboratoriya (hərəkətli)', 'lab-tube', 'Sınaq şüşəsi', { type: 'sim', kind: 'lab', vessel: 'tube', liquid: '#f97316', level: 0.4 });
  add('chem', 'Laboratoriya (hərəkətli)', 'lab-beaker', 'Kimyəvi stəkan', { type: 'sim', kind: 'lab', vessel: 'beaker', liquid: '#3b82f6', level: 0.5 });
  add('chem', 'Laboratoriya (hərəkətli)', 'lab-cyl', 'Ölçü silindri', { type: 'sim', kind: 'lab', vessel: 'cylinder', liquid: '#06b6d4', level: 0.6 });
  const mol = (atoms, bonds, name, f) => { let b = title(360, name); bonds.forEach(([a, c]) => b += ln(atoms[a][0], atoms[a][1], atoms[c][0], atoms[c][1], '#555', 8)); atoms.forEach(([x, y, r, col, s]) => b += `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="#0003" stroke-width="2"/>` + t(x, y + 6, s, { anchor: 'middle', size: 16, w: 800, c: col === '#ffffff' ? '#111' : '#fff' })); b += t(180, 250, f, { anchor: 'middle', size: 18, w: 800, c: '#646a75' }); return svg(360, 270, b); };
  add('chem', 'Molekul modelləri', 'm-h2o', 'Su (H₂O)', null, mol([[180, 120, 36, '#e11d48', 'O'], [110, 175, 24, '#ffffff', 'H'], [250, 175, 24, '#ffffff', 'H']], [[0, 1], [0, 2]], 'Su molekulu', 'H₂O'));
  add('chem', 'Molekul modelləri', 'm-co2', 'Karbon qazı (CO₂)', null, mol([[180, 130, 32, '#374151', 'C'], [85, 130, 34, '#e11d48', 'O'], [275, 130, 34, '#e11d48', 'O']], [[0, 1], [0, 2]], 'Karbon qazı', 'CO₂'));
  add('chem', 'Molekul modelləri', 'm-ch4', 'Metan (CH₄)', null, mol([[180, 135, 32, '#374151', 'C'], [180, 62, 22, '#ffffff', 'H'], [110, 175, 22, '#ffffff', 'H'], [250, 175, 22, '#ffffff', 'H'], [180, 205, 22, '#ffffff', 'H']], [[0, 1], [0, 2], [0, 3], [0, 4]], 'Metan', 'CH₄'));
  add('chem', 'Molekul modelləri', 'm-nh3', 'Ammonyak (NH₃)', null, mol([[180, 125, 32, '#2563eb', 'N'], [110, 180, 22, '#ffffff', 'H'], [250, 180, 22, '#ffffff', 'H'], [180, 200, 22, '#ffffff', 'H']], [[0, 1], [0, 2], [0, 3]], 'Ammonyak', 'NH₃'));
  add('chem', 'Avadanlıq', 'burner', 'Spirt lampası', null, svg(200, 240, '<path d="M100 40 C80 80 80 100 100 110 C120 100 120 80 100 40Z" fill="#f59e0b"/><path d="M100 70 C92 90 94 100 100 104 C106 100 108 90 100 70Z" fill="#fde68a"/><rect x="94" y="108" width="12" height="30" fill="#78716c"/><rect x="88" y="132" width="24" height="14" rx="3" fill="#a8a29e"/><path d="M40 230 C40 160 70 145 100 145 C130 145 160 160 160 230Z" fill="#dbeafe" stroke="#64748b" stroke-width="3"/><path d="M48 230 C48 200 60 190 100 190 C140 190 152 200 152 230Z" fill="#93c5fd" opacity=".7"/>' + t(100, 24, 'Spirt lampası', { anchor: 'middle', size: 14 }), false));
  add('chem', 'Avadanlıq', 'stand', 'Ştativ', null, svg(220, 300, '<rect x="20" y="270" width="180" height="18" rx="4" fill="#475569"/><rect x="60" y="20" width="10" height="252" fill="#64748b"/><rect x="66" y="110" width="110" height="8" fill="#64748b"/><circle cx="185" cy="114" r="18" fill="none" stroke="#64748b" stroke-width="6"/><rect x="56" y="104" width="18" height="20" rx="3" fill="#334155"/>', false));
  add('chem', 'Avadanlıq', 'funnel', 'Huni', null, svg(200, 240, '<path d="M30 30 H170 L110 130 V220 H90 V130 Z" fill="#e0f2fe" stroke="#64748b" stroke-width="3" stroke-linejoin="round"/>', false));
  const CF = [
    ['Əsas kimyəvi düsturlar', [['Maddə miqdarı', 'n = m / M'], ['Qazın həcmi (n.ş.)', 'V = n · 22,4 l/mol'], ['Hissəcik sayı', 'N = n · Nₐ'], ['Avoqadro ədədi', 'Nₐ = 6,02 · 10²³ mol⁻¹'], ['Kütlə payı', 'ω = m(maddə) / m(məhlul) · 100%'], ['Molyar qatılıq', 'C = n / V'], ['Nisbi sıxlıq', 'D = M₁ / M₂']]]
  ];
  CF.forEach((f, i) => add('chem', 'Düsturlar', 'cf' + i, f[0], null, card(f[0], f[1], '#7c3aed')));

  /* ================= BİOLOGİYA ================= */
  add('bio', 'Hüceyrə', 'cell-a', 'Heyvan hüceyrəsi', null, (() => {
    let b = title(620, 'Heyvan hüceyrəsi') + '<path d="M160 90 C260 40 420 50 480 110 C560 180 540 300 450 340 C340 390 190 370 140 300 C90 230 90 130 160 90Z" fill="#fde2e4" stroke="#e11d48" stroke-width="3"/>';
    b += '<circle cx="300" cy="210" r="58" fill="#c4b5fd" stroke="#6d28d9" stroke-width="3"/><circle cx="310" cy="200" r="18" fill="#6d28d9"/>';
    b += '<ellipse cx="420" cy="170" rx="34" ry="16" fill="#fca5a5" stroke="#b91c1c" stroke-width="2" transform="rotate(25 420 170)"/><path d="M394 162 q8 10 16 0 q8 10 16 0 q8 10 16 0" fill="none" stroke="#b91c1c" stroke-width="2" transform="rotate(25 420 170)"/>';
    b += '<ellipse cx="200" cy="270" rx="30" ry="14" fill="#fca5a5" stroke="#b91c1c" stroke-width="2"/><path d="M380 260 q20 -10 40 0 q20 10 40 0 M385 280 q20 -10 40 0 q20 10 40 0 M390 300 q20 -10 40 0" fill="none" stroke="#0d9488" stroke-width="3"/>';
    b += '<circle cx="210" cy="150" r="8" fill="#f59e0b"/><circle cx="240" cy="320" r="7" fill="#f59e0b"/><circle cx="360" cy="320" r="5" fill="#64748b"/><circle cx="380" cy="120" r="5" fill="#64748b"/><circle cx="170" cy="200" r="5" fill="#64748b"/>';
    b += lab(310, 200, 560, 60, 'Nüvəcik') + lab(350, 230, 560, 100, 'Nüvə') + lab(440, 178, 590, 150, 'Mitoxondri') + lab(470, 280, 590, 300, 'Endoplazmatik şəbəkə', 'end') + lab(210, 150, 30, 80, 'Lizosom', 'start') + lab(200, 270, 30, 330, 'Mitoxondri') + lab(140, 300, 30, 380, 'Hüceyrə membranı') + lab(360, 320, 400, 395, 'Ribosomlar') + lab(250, 120, 220, 60, 'Sitoplazma');
    return svg(620, 410, b);
  })());
  add('bio', 'Hüceyrə', 'cell-p', 'Bitki hüceyrəsi', null, (() => {
    let b = title(620, 'Bitki hüceyrəsi') + '<rect x="130" y="60" width="360" height="300" rx="16" fill="#bbf7d0" stroke="#15803d" stroke-width="8"/><rect x="142" y="72" width="336" height="276" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>';
    b += '<rect x="250" y="110" width="200" height="200" rx="40" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><circle cx="195" cy="150" r="34" fill="#c4b5fd" stroke="#6d28d9" stroke-width="3"/><circle cx="200" cy="145" r="10" fill="#6d28d9"/>';
    [[180, 250], [210, 300], [190, 330], [460, 330]].forEach(([x, y]) => b += `<ellipse cx="${x}" cy="${y}" rx="20" ry="11" fill="#22c55e" stroke="#166534" stroke-width="2"/>`);
    b += lab(140, 360, 40, 395, 'Hüceyrə divarı') + lab(146, 90, 40, 50, 'Hüceyrə membranı') + lab(350, 200, 580, 200, 'Vakuol', 'end') + lab(195, 150, 40, 140, 'Nüvə') + lab(210, 300, 40, 280, 'Xloroplast') + lab(150, 200, 40, 210, 'Sitoplazma');
    return svg(620, 410, b);
  })());
  add('bio', 'İnsan orqanizmi', 'eye', 'Gözün quruluşu', null, (() => {
    let b = title(620, 'Gözün quruluşu') + '<circle cx="320" cy="210" r="140" fill="#fff" stroke="#94a3b8" stroke-width="10"/><circle cx="320" cy="210" r="126" fill="#fef9c3" stroke="#e11d48" stroke-width="5"/>';
    b += '<path d="M180 150 A150 150 0 0 0 180 270" fill="#bae6fd" stroke="#0284c7" stroke-width="3"/><rect x="186" y="160" width="10" height="34" fill="#16a34a"/><rect x="186" y="226" width="10" height="34" fill="#16a34a"/><ellipse cx="222" cy="210" rx="20" ry="44" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>';
    b += '<path d="M440 210 L560 200 L560 222 Z" fill="#fbbf24"/><circle cx="446" cy="210" r="9" fill="#f59e0b"/>';
    b += lab(172, 210, 40, 210, 'Buynuz qişa') + lab(190, 175, 40, 140, 'Rəngli qişa') + lab(222, 230, 40, 290, 'Büllur') + lab(300, 150, 300, 60, 'Şüşəvari cisim', 'middle') + lab(420, 120, 560, 80, 'Tor qişa', 'end') + lab(446, 210, 560, 260, 'Görmə siniri', 'end') + lab(250, 330, 60, 380, 'Damarlı qişa') + lab(360, 342, 470, 385, 'Ağlı qişa');
    return svg(620, 410, b);
  })());
  add('bio', 'İnsan orqanizmi', 'heart', 'Ürəyin quruluşu', null, (() => {
    let b = title(560, 'Ürəyin quruluşu (sxem)');
    b += '<path d="M280 380 C160 300 90 230 100 150 C110 80 200 60 280 120 C360 60 450 80 460 150 C470 230 400 300 280 380Z" fill="#fecaca" stroke="#b91c1c" stroke-width="3"/>';
    b += '<rect x="140" y="120" width="120" height="70" rx="20" fill="#93c5fd" stroke="#1d4ed8" stroke-width="2"/><rect x="300" y="120" width="120" height="70" rx="20" fill="#fca5a5" stroke="#b91c1c" stroke-width="2"/><path d="M150 200 h110 v100 C200 290 160 250 150 200Z" fill="#60a5fa" stroke="#1d4ed8" stroke-width="2"/><path d="M300 200 h110 C400 260 360 300 300 320Z" fill="#f87171" stroke="#b91c1c" stroke-width="2"/>';
    b += t(200, 160, 'Sağ qulaqcıq', { anchor: 'middle', size: 12, w: 800 }) + t(360, 160, 'Sol qulaqcıq', { anchor: 'middle', size: 12, w: 800 }) + t(210, 250, 'Sağ mədəcik', { anchor: 'middle', size: 12, w: 800 }) + t(350, 250, 'Sol mədəcik', { anchor: 'middle', size: 12, w: 800 });
    b += '<path d="M330 120 C330 70 380 50 420 70" fill="none" stroke="#dc2626" stroke-width="16"/>' + t(430, 64, 'Aorta', { size: 13 }) + '<path d="M220 120 C220 80 190 60 150 60" fill="none" stroke="#2563eb" stroke-width="14"/>' + t(70, 58, 'Yuxarı boş vena', { size: 12 });
    b += t(280, 400, 'Göy: venoz qan, qırmızı: arterial qan', { anchor: 'middle', size: 12, c: '#646a75' });
    return svg(560, 410, b);
  })());
  add('bio', 'İnsan orqanizmi', 'circul', 'Qan dövranı dairələri', null, (() => {
    let b = title(560, 'Qan dövranının böyük və kiçik dairəsi');
    b += '<rect x="230" y="190" width="100" height="80" rx="16" fill="#fecaca" stroke="#b91c1c" stroke-width="3"/>' + t(280, 236, 'Ürək', { anchor: 'middle', size: 15, w: 800 });
    b += '<ellipse cx="280" cy="90" rx="110" ry="36" fill="#fbcfe8" stroke="#db2777" stroke-width="2"/>' + t(280, 96, 'Ağciyərlər', { anchor: 'middle', size: 14, w: 800 });
    b += '<ellipse cx="280" cy="380" rx="170" ry="30" fill="#fde68a" stroke="#b45309" stroke-width="2"/>' + t(280, 386, 'Bədən orqanları', { anchor: 'middle', size: 14, w: 800 });
    b += '<path d="M250 190 C200 150 190 120 200 110" fill="none" stroke="#2563eb" stroke-width="6"/><path d="M360 110 C370 130 350 170 310 190" fill="none" stroke="#dc2626" stroke-width="6"/>';
    b += '<path d="M330 260 C470 280 470 340 420 360" fill="none" stroke="#dc2626" stroke-width="6"/><path d="M140 360 C90 330 100 280 230 250" fill="none" stroke="#2563eb" stroke-width="6"/>';
    b += t(120, 150, 'Kiçik dairə', { size: 14, w: 800, c: '#db2777' }) + t(450, 300, 'Böyük dairə', { size: 14, w: 800, c: '#b45309' });
    return svg(560, 430, b);
  })());
  add('bio', 'İnsan orqanizmi', 'skel', 'İnsan skeleti (sadə)', null, (() => {
    const c = '#57534e'; let b = title(420, 'İnsan skeleti');
    b += `<ellipse cx="210" cy="80" rx="34" ry="40" fill="#f5f5f4" stroke="${c}" stroke-width="3"/><circle cx="198" cy="76" r="7" fill="${c}"/><circle cx="222" cy="76" r="7" fill="${c}"/>`;
    for (let i = 0; i < 12; i++) b += `<rect x="204" y="${124 + i * 15}" width="12" height="11" rx="3" fill="#e7e5e4" stroke="${c}" stroke-width="1.5"/>`;
    for (let i = 0; i < 6; i++) b += `<path d="M210 ${150 + i * 16} C ${160 - i * 2} ${142 + i * 16}, ${150} ${170 + i * 16}, ${168} ${182 + i * 16} M210 ${150 + i * 16} C ${260 + i * 2} ${142 + i * 16}, ${270} ${170 + i * 16}, ${252} ${182 + i * 16}" fill="none" stroke="${c}" stroke-width="3"/>`;
    b += `<path d="M150 135 L270 135" stroke="${c}" stroke-width="5"/><path d="M150 140 L120 250 L105 350" fill="none" stroke="${c}" stroke-width="6"/><path d="M270 140 L300 250 L315 350" fill="none" stroke="${c}" stroke-width="6"/>`;
    b += `<path d="M165 300 C170 330 250 330 255 300 L240 340 L180 340Z" fill="#e7e5e4" stroke="${c}" stroke-width="3"/><path d="M185 340 L175 470 L170 580" fill="none" stroke="${c}" stroke-width="7"/><path d="M235 340 L245 470 L250 580" fill="none" stroke="${c}" stroke-width="7"/>`;
    b += lab(244, 80, 320, 60, 'Kəllə') + lab(216, 200, 320, 200, 'Onurğa sütunu') + lab(168, 182, 30, 180, 'Qabırğalar') + lab(150, 135, 30, 130, 'Körpücük') + lab(120, 250, 30, 260, 'Bazu sümüyü') + lab(250, 330, 320, 320, 'Çanaq') + lab(178, 420, 30, 420, 'Bud sümüyü') + lab(248, 520, 320, 520, 'Baldır sümüyü');
    return svg(420, 600, b);
  })());
  add('bio', 'İnsan orqanizmi', 'digest', 'Həzm sistemi', null, (() => {
    let b = title(460, 'Həzm sistemi');
    b += '<path d="M230 60 L230 170" stroke="#f97316" stroke-width="12"/><path d="M230 170 C300 160 330 210 300 250 C270 280 220 260 230 230" fill="#fdba74" stroke="#c2410c" stroke-width="3"/>';
    b += '<path d="M140 200 C150 160 220 170 230 200 C210 240 150 250 140 200Z" fill="#a16207" stroke="#713f12" stroke-width="2"/>';
    b += '<path d="M150 300 H320 V420 H150 Z" fill="none" stroke="#ea580c" stroke-width="18" stroke-linejoin="round"/><path d="M180 320 q20 20 40 0 q20 20 40 0 q20 20 40 0 M180 360 q20 20 40 0 q20 20 40 0 q20 20 40 0 M180 395 q20 15 40 0 q20 15 40 0 q20 15 40 0" fill="none" stroke="#fb923c" stroke-width="8"/>';
    b += lab(230, 100, 330, 90, 'Qida borusu') + lab(290, 220, 360, 200, 'Mədə') + lab(160, 205, 30, 160, 'Qaraciyər') + lab(320, 360, 360, 360, 'Yoğun bağırsaq') + lab(230, 340, 30, 470, 'Nazik bağırsaq');
    return svg(460, 480, b);
  })());
  add('bio', 'İnsan orqanizmi', 'lungs', 'Tənəffüs sistemi', null, (() => {
    let b = title(460, 'Tənəffüs sistemi');
    b += '<path d="M230 60 V170" stroke="#64748b" stroke-width="14"/><path d="M230 170 L180 210 M230 170 L280 210" stroke="#64748b" stroke-width="10"/>';
    b += '<path d="M180 190 C110 200 90 300 110 380 C140 400 200 390 205 360 L205 210Z" fill="#fbcfe8" stroke="#db2777" stroke-width="3"/><path d="M280 190 C350 200 370 300 350 380 C320 400 260 390 255 360 L255 210Z" fill="#fbcfe8" stroke="#db2777" stroke-width="3"/>';
    b += '<path d="M180 210 l-30 40 M180 210 l-10 60 M280 210 l30 40 M280 210 l10 60" stroke="#be185d" stroke-width="3"/><path d="M90 410 Q230 360 370 410" fill="none" stroke="#b45309" stroke-width="5"/>';
    b += lab(230, 100, 330, 90, 'Nəfəs borusu (traxeya)') + lab(255, 185, 340, 160, 'Bronxlar') + lab(120, 300, 20, 300, 'Ağciyər') + lab(230, 395, 300, 440, 'Diafraqma');
    return svg(460, 460, b);
  })());
  add('bio', 'İnsan orqanizmi', 'ear', 'Qulağın quruluşu', null, (() => {
    let b = title(560, 'Qulağın quruluşu') + '<path d="M60 120 C30 160 40 260 90 280 C110 260 100 220 120 210 L230 210 L230 190 L120 190 C110 160 100 130 60 120Z" fill="#fed7aa" stroke="#9a3412" stroke-width="3"/>';
    b += '<line x1="232" y1="170" x2="232" y2="232" stroke="#334155" stroke-width="5"/><path d="M240 200 l20 -12 l18 14 l16 -8" fill="none" stroke="#57534e" stroke-width="6"/>';
    b += '<path d="M330 160 a40 40 0 1 1 0 80 a28 28 0 1 1 0 -56 a16 16 0 1 1 0 32" fill="none" stroke="#7c3aed" stroke-width="7"/><path d="M300 150 c-10 -40 30 -60 40 -30 c20 -40 50 -10 30 20" fill="none" stroke="#0d9488" stroke-width="6"/><path d="M380 200 L500 190" stroke="#f59e0b" stroke-width="6"/>';
    b += lab(60, 160, 30, 330, 'Qulaq seyvanı') + lab(170, 200, 140, 330, 'Xarici eşitmə keçidi') + lab(232, 172, 200, 90, 'Təbil pərdəsi') + lab(266, 194, 290, 330, 'Eşitmə sümükcükləri') + lab(340, 130, 360, 70, 'Yarımdairəvi kanallar') + lab(350, 220, 420, 290, 'İlbiz') + lab(460, 193, 470, 150, 'Eşitmə siniri');
    return svg(560, 350, b);
  })());
  add('bio', 'İnsan orqanizmi', 'neuron', 'Neyron', null, (() => {
    let b = title(620, 'Neyronun quruluşu') + '<circle cx="140" cy="180" r="42" fill="#fde68a" stroke="#b45309" stroke-width="3"/><circle cx="140" cy="180" r="14" fill="#b45309"/>';
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.55 + i * 0.13); b += `<path d="M${140 + 40 * Math.cos(a)} ${180 + 40 * Math.sin(a)} l${70 * Math.cos(a)} ${70 * Math.sin(a)} l${18 * Math.cos(a + 0.5)} ${18 * Math.sin(a + 0.5)}" stroke="#b45309" stroke-width="4" fill="none"/>`; }
    b += '<path d="M182 180 H520" stroke="#b45309" stroke-width="8"/>'; for (let i = 0; i < 5; i++) b += `<rect x="${215 + i * 62}" y="168" width="46" height="24" rx="12" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="2"/>`;
    b += '<path d="M520 180 l40 -30 M520 180 l45 0 M520 180 l40 30" stroke="#b45309" stroke-width="4"/>' + lab(140, 180, 60, 300, 'Nüvə') + lab(120, 140, 40, 60, 'Dendritlər') + lab(350, 180, 350, 260, 'Akson', 'middle') + lab(245, 168, 230, 100, 'Miyelin qişa') + lab(560, 150, 560, 90, 'Sinir ucları', 'end');
    return svg(620, 320, b);
  })());
  add('bio', 'Bitkilər', 'flower', 'Çiçəyin quruluşu', null, (() => {
    let b = title(520, 'Çiçəyin quruluşu') + '<path d="M260 420 V250" stroke="#16a34a" stroke-width="8"/><path d="M260 340 C210 320 190 350 170 330 C200 300 240 320 260 330" fill="#4ade80" stroke="#15803d" stroke-width="2"/>';
    b += '<path d="M260 250 C170 230 150 140 200 130 C230 130 250 190 260 250Z" fill="#f9a8d4" stroke="#be185d" stroke-width="2"/><path d="M260 250 C350 230 370 140 320 130 C290 130 270 190 260 250Z" fill="#f9a8d4" stroke="#be185d" stroke-width="2"/>';
    b += '<path d="M240 250 C230 210 250 180 260 140 C270 180 290 210 280 250Z" fill="#86efac" stroke="#15803d" stroke-width="2"/><path d="M260 245 V150" stroke="#65a30d" stroke-width="5"/><circle cx="260" cy="146" r="7" fill="#65a30d"/>';
    b += '<path d="M245 245 L225 170 M275 245 L295 170" stroke="#ca8a04" stroke-width="3"/><ellipse cx="224" cy="166" rx="6" ry="10" fill="#facc15"/><ellipse cx="296" cy="166" rx="6" ry="10" fill="#facc15"/><path d="M230 252 C240 270 280 270 290 252Z" fill="#22c55e"/>';
    b += lab(330, 160, 450, 120, 'Ləçək') + lab(296, 162, 450, 170, 'Tozluq') + lab(287, 200, 450, 215, 'Erkəkcik saplağı') + lab(260, 150, 260, 60, 'Dişicik ağzı', 'middle') + lab(260, 230, 60, 230, 'Dişicik', 'start') + lab(260, 262, 60, 290, 'Çiçək yatağı') + lab(200, 330, 60, 360, 'Yarpaq') + lab(260, 400, 330, 410, 'Gövdə');
    return svg(520, 430, b);
  })());
  add('bio', 'Bitkilər', 'photo', 'Fotosintez', null, (() => {
    let b = title(600, 'Fotosintez') + '<circle cx="80" cy="80" r="36" fill="#fde047"/>' + ln(110, 100, 230, 170, '#f59e0b', 4) + ln(100, 116, 210, 200, '#f59e0b', 4);
    b += '<path d="M220 230 C260 140 420 120 470 190 C420 270 270 290 220 230Z" fill="#4ade80" stroke="#15803d" stroke-width="3"/><path d="M220 230 L470 190" stroke="#15803d" stroke-width="2"/>';
    b += t(80, 140, 'Günəş işığı', { anchor: 'middle', size: 13 }) + t(520, 140, 'O₂', { size: 22, w: 800, c: '#0284c7' }) + '<path d="M470 170 L512 140" stroke="#0284c7" stroke-width="3"/>';
    b += t(160, 310, 'CO₂', { size: 22, w: 800, c: '#475569' }) + '<path d="M200 300 L250 255" stroke="#475569" stroke-width="3"/>' + t(330, 340, 'H₂O', { size: 22, w: 800, c: '#2563eb' }) + '<path d="M340 320 L340 270" stroke="#2563eb" stroke-width="3"/>';
    b += t(300, 390, '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', { anchor: 'middle', size: 20, w: 800 });
    return svg(600, 410, b);
  })());
  add('bio', 'Genetika', 'dna', 'DNT spiralı', null, (() => {
    let b = title(300, 'DNT'); const cols = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b'];
    for (let i = 0; i < 26; i++) { const y = 50 + i * 16, a = i * 0.5, x1 = 150 + 70 * Math.sin(a), x2 = 150 - 70 * Math.sin(a); b += ln(x1, y, x2, y, cols[i % 4], 4); b += `<circle cx="${x1}" cy="${y}" r="5" fill="#334155"/><circle cx="${x2}" cy="${y}" r="5" fill="#64748b"/>`; }
    b += t(150, 480, 'A–T,  G–C', { anchor: 'middle', size: 16, w: 800 });
    return svg(300, 495, b);
  })());

  /* ================= COĞRAFİYA ================= */
  add('geo', 'Xəritələr', 'globe', 'Qlobus (fırlanan)', { type: 'sim', kind: 'globe' });
  add('geo', 'Xəritələr', 'map-world', 'Dünya xəritəsi', { type: 'map', kind: 'world' });
  add('geo', 'Xəritələr', 'map-east', 'Şərq yarımkürəsi', { type: 'map', kind: 'east' });
  add('geo', 'Xəritələr', 'map-west', 'Qərb yarımkürəsi', { type: 'map', kind: 'west' });
  add('geo', 'Xəritələr', 'map-az', 'Azərbaycan xəritəsi', { type: 'map', kind: 'az' });
  add('geo', 'Sxemlər', 'grat', 'Meridianlar və paralellər', null, (() => {
    let b = title(520, 'Dərəcə toru') + '<circle cx="260" cy="250" r="190" fill="#dbeafe" stroke="#1e3a8a" stroke-width="3"/>';
    for (let i = -3; i <= 3; i++) { const y = 250 + i * 54, r = Math.sqrt(190 * 190 - (i * 54) ** 2); b += `<ellipse cx="260" cy="${y}" rx="${r}" ry="${r * 0.12}" fill="none" stroke="${i === 0 ? '#e11d48' : '#2563eb'}" stroke-width="${i === 0 ? 3 : 1.4}"/>`; }
    for (let i = 1; i <= 5; i++) { const rx = 190 * Math.cos(Math.PI * i / 12); b += `<ellipse cx="260" cy="250" rx="${rx}" ry="190" fill="none" stroke="${i === 6 ? '#16a34a' : '#64748b'}" stroke-width="1.2"/>`; }
    b += ln(260, 60, 260, 440, '#16a34a', 3) + t(270, 250 - 8, 'Ekvator (0°)', { size: 14, w: 800, c: '#e11d48' }) + t(268, 80, 'Baş meridian (0°)', { size: 13, w: 800, c: '#16a34a' }) + t(260, 52, 'Şimal qütbü', { anchor: 'middle', size: 13 }) + t(260, 462, 'Cənub qütbü', { anchor: 'middle', size: 13 }) + t(460, 200, 'Paralellər', { size: 13, c: '#2563eb' }) + t(400, 420, 'Meridianlar', { size: 13, c: '#64748b' });
    return svg(520, 480, b);
  })());
  add('geo', 'Sxemlər', 'contour', 'Təpə və horizontallar', null, (() => {
    let b = title(640, 'Horizontallar: təpə və onun profili'); const cx = 210, cy = 200;
    for (let i = 5; i >= 1; i--) { const r = i * 28; b += `<path d="M${cx - r} ${cy} C ${cx - r} ${cy - r * 0.9}, ${cx + r * 1.2} ${cy - r}, ${cx + r * 1.1} ${cy} S ${cx - r * 0.7} ${cy + r * 1.1}, ${cx - r} ${cy}Z" fill="${['#fef3c7', '#fde68a', '#fcd34d', '#d6a058', '#b45309'][5 - i]}" stroke="#92400e" stroke-width="1.5"/>`; b += t(cx + r * 1.1 + 2, cy + 4, (6 - i) * 100, { size: 11, c: '#92400e' }); }
    b += `<path d="M${cx - 8} ${cy - 10} l8 -14 l8 14z" fill="#111"/>` + t(cx + 12, cy - 12, '520 m', { size: 12, w: 800 }) + ln(40, 340, 380, 340, '#e11d48', 2, '6 4') + t(30, 336, 'A', { size: 16, w: 800 }) + t(386, 336, 'B', { size: 16, w: 800 });
    b += '<path d="M400 330 L420 330 C450 330 470 230 520 170 C550 140 560 150 580 230 C590 280 600 330 620 330" fill="#d6a058" stroke="#92400e" stroke-width="2"/>' + ln(400, 330, 630, 330, '#111', 1.5) + t(510, 360, 'Profil (A–B kəsiyi)', { anchor: 'middle', size: 13 });
    return svg(640, 380, b);
  })());
  add('geo', 'Sxemlər', 'depr', 'Çökəklik', null, (() => {
    let b = title(420, 'Çökəklik (berqştrixlərlə)'); const cx = 210, cy = 200;
    for (let i = 4; i >= 1; i--) { const r = i * 34; b += `<ellipse cx="${cx}" cy="${cy}" rx="${r * 1.2}" ry="${r * 0.8}" fill="${['#e0f2fe', '#fef9c3', '#fde68a', '#fcd34d'][i - 1]}" stroke="#92400e" stroke-width="1.5"/>`; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = cx + r * 1.2 * Math.cos(a), y = cy + r * 0.8 * Math.sin(a); b += ln(x, y, x - 9 * Math.cos(a), y - 9 * Math.sin(a), '#92400e', 1.5); } }
    b += t(cx, cy + 5, '−20 m', { anchor: 'middle', size: 13, w: 800 }) + t(cx, 380, 'Berqştrixlər yamacın enişini göstərir', { anchor: 'middle', size: 13, c: '#646a75' });
    return svg(420, 400, b);
  })());
  add('geo', 'Sxemlər', 'volcano', 'Vulkanın quruluşu', null, (() => {
    let b = title(560, 'Vulkanın quruluşu') + '<path d="M40 380 L230 120 L330 120 L520 380Z" fill="#a8a29e" stroke="#57534e" stroke-width="3"/><path d="M262 380 V140 h36 V380" fill="#ef4444"/><ellipse cx="280" cy="390" rx="120" ry="24" fill="#dc2626"/><path d="M262 120 C240 80 230 60 260 40 C280 20 320 30 330 60 C350 70 340 100 298 120Z" fill="#9ca3af" opacity=".8"/><path d="M330 120 C360 180 380 230 400 300" stroke="#f97316" stroke-width="10" fill="none"/>';
    b += lab(280, 390, 450, 430, 'Maqma ocağı', 'end') + lab(280, 250, 440, 230, 'Kanal (boğaz)') + lab(280, 125, 440, 110, 'Krater') + lab(395, 290, 470, 320, 'Lava') + lab(260, 60, 80, 60, 'Vulkan külü və qazlar');
    return svg(560, 440, b);
  })());
  add('geo', 'Sxemlər', 'river', 'Çay və onun hissələri', null, (() => {
    let b = title(600, 'Çay sistemi') + '<path d="M60 70 C120 90 160 140 220 160 C300 190 330 240 420 270 C480 290 520 320 560 360" fill="none" stroke="#2563eb" stroke-width="10" stroke-linecap="round"/><path d="M200 60 C210 100 220 130 230 160 M380 160 C380 200 395 240 420 270 M120 260 C190 260 270 240 320 230" fill="none" stroke="#60a5fa" stroke-width="5"/><path d="M520 360 L600 360 L600 400 L480 400Z" fill="#93c5fd"/>';
    b += '<path d="M40 60 l14 -26 l14 26z" fill="#a8a29e"/>' + t(70, 60, 'Mənbə', { size: 14, w: 800 }) + t(500, 390, 'Mənsəb', { size: 14, w: 800 }) + t(150, 250, 'Qol', { size: 13 }) + t(390, 150, 'Qol', { size: 13 }) + t(300, 300, 'Əsas çay', { size: 14, w: 800, c: '#1d4ed8' }) + '<path d="M100 120 C200 40 400 90 470 200 C530 300 440 390 300 380 C150 360 60 250 100 120Z" fill="none" stroke="#16a34a" stroke-width="2" stroke-dasharray="7 6"/>' + t(470, 120, 'Su hövzəsinin sərhədi', { size: 12, c: '#16a34a' });
    return svg(600, 410, b);
  })());
  add('geo', 'Sxemlər', 'earth-in', 'Yerin daxili quruluşu', null, (() => {
    let b = title(520, 'Yerin daxili quruluşu') + '<path d="M260 250 L260 50 A200 200 0 1 1 60 250 Z" fill="#60a5fa"/><path d="M260 250 L60 250 A200 200 0 0 1 260 50Z" fill="#a16207"/><path d="M260 250 L260 62 A188 188 0 0 0 72 250Z" fill="#f97316"/><path d="M260 250 L260 140 A110 110 0 0 0 150 250Z" fill="#fbbf24"/><path d="M260 250 L260 200 A50 50 0 0 0 210 250Z" fill="#fde047"/>';
    b += lab(130, 120, 30, 70, 'Yer qabığı') + lab(150, 190, 30, 160, 'Mantiya') + lab(200, 220, 30, 300, 'Xarici nüvə') + lab(240, 238, 30, 360, 'Daxili nüvə');
    return svg(520, 470, b);
  })());
  add('geo', 'Sxemlər', 'compass', 'Üfüqün tərəfləri', null, (() => {
    let b = title(400, 'Üfüqün tərəfləri') + '<circle cx="200" cy="220" r="140" fill="#f8fafc" stroke="#334155" stroke-width="3"/>';
    [['Ş', 0], ['ŞŞ', 45], ['Ş', 90], ['CŞ', 135], ['C', 180], ['CQ', 225], ['Q', 270], ['ŞQ', 315]].forEach(([s, d], i) => { const a = (d - 90) * Math.PI / 180, L = i % 2 ? 90 : 130; b += `<path d="M200 220 L${200 + L * Math.cos(a)} ${220 + L * Math.sin(a)}" stroke="${i === 0 ? '#e11d48' : '#334155'}" stroke-width="${i % 2 ? 2 : 4}"/>`; });
    b += t(200, 70, 'Şimal', { anchor: 'middle', size: 15, w: 800, c: '#e11d48' }) + t(200, 382, 'Cənub', { anchor: 'middle', size: 15, w: 800 }) + t(350, 226, 'Şərq', { size: 15, w: 800 }) + t(50, 226, 'Qərb', { anchor: 'end', size: 15, w: 800 });
    b += t(300, 125, 'Şimal-şərq', { size: 11 }) + t(300, 330, 'Cənub-şərq', { size: 11 }) + t(100, 330, 'Cənub-qərb', { anchor: 'end', size: 11 }) + t(100, 125, 'Şimal-qərb', { anchor: 'end', size: 11 });
    return svg(400, 400, b);
  })());

  /* ================= AZƏRBAYCAN DİLİ ================= */
  const UL = [['subj', 'Mübtəda'], ['pred', 'Xəbər'], ['obj', 'Tamamlıq'], ['attr', 'Təyin'], ['adv', 'Zərflik']];
  UL.forEach(([k, n]) => add('az', 'Cümlə üzvlərinin altını çəkən qələm', 'ul-' + k, n, { type: 'tool', tool: 'uline', kind: k }));
  add('az', 'Sxemlər', 'members', 'Cümlə üzvlərinin işarələri', null, (() => {
    let b = title(520, 'Cümlə üzvlərinin işarələri'); const y0 = 70;
    const marks = [
      ['Mübtəda', ln(240, 0, 480, 0, '#1b1d22', 3)],
      ['Xəbər', ln(240, -4, 480, -4, '#1b1d22', 3) + ln(240, 4, 480, 4, '#1b1d22', 3)],
      ['Tamamlıq', ln(240, 0, 480, 0, '#1b1d22', 3, '10 8')],
      ['Təyin', '<path d="M240 0 q10 -10 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" fill="none" stroke="#1b1d22" stroke-width="3"/>'],
      ['Zərflik', ln(240, 0, 480, 0, '#1b1d22', 3, '16 6 3 6')]
    ];
    marks.forEach(([n, m], i) => { const y = y0 + i * 52; b += t(30, y + 6, n, { size: 20, w: 800 }) + `<g transform="translate(0,${y})">${m}</g>`; });
    return svg(520, 330, b);
  })());
  add('az', 'Sxemlər', 'complex', 'Mürəkkəb cümlə sxemləri', null, card('Mürəkkəb cümlə sxemləri', [['Tabesiz', '[   ], [   ] və [   ].'], ['Tabesiz', '[   ]; [   ].'], ['Tabeli (budaq sonda)', '[   ], (   ).'], ['Tabeli (budaq əvvəldə)', '(   ), [   ].'], ['"ki" bağlayıcısı ilə', '[   ] ki, (   ).'], ['İşarələr', '[ ] baş cümlə,  ( ) budaq cümlə']], '#e11d48'));
  add('az', 'Sxemlər', 'direct', 'Vasitəsiz nitq sxemləri', null, card('Vasitəsiz nitq sxemləri', ['A: «S».', 'A: «S!»     A: «S?»', '«S», – a.', '«S, – a, – S».', '«S! – a. – S».', ['İşarələr', 'A – müəllif sözləri, S – vasitəsiz nitq']], '#e11d48'));
  add('az', 'Sxemlər', 'pos', 'Nitq hissələri', null, card('Nitq hissələri', [['Əsas', 'isim, sifət, say, əvəzlik, fel, zərf'], ['Köməkçi', 'qoşma, bağlayıcı, ədat, modal sözlər'], ['Xüsusi', 'nida']], '#e11d48'));
  add('az', 'Sxemlər', 'vowels', 'Saitlər', null, card('Saitlərin təsnifi (9 sait)', [['Qalın', 'a, ı, o, u'], ['İncə', 'e, ə, i, ö, ü'], ['Dodaqlanan', 'o, u, ö, ü'], ['Dodaqlanmayan', 'a, ı, e, ə, i'], ['Açıq', 'a, o, e, ə, ö'], ['Qapalı', 'ı, u, i, ü']], '#e11d48'));
  add('az', 'Sxemlər', 'punct', 'Durğu işarələri', null, card('Durğu işarələri', [['.', 'nöqtə'], [',', 'vergül'], [';', 'nöqtəli vergül'], [':', 'iki nöqtə'], ['?', 'sual işarəsi'], ['!', 'nida işarəsi'], ['–', 'tire'], ['« »', 'dırnaq'], ['…', 'üç nöqtə'], ['( )', 'mötərizə']], '#e11d48'));

  /* ================= ƏDƏBİYYAT ================= */
  const W = [
    ['Nizami Gəncəvi', '1141–1209', '«Xəmsə»: «Sirlər xəzinəsi», «Xosrov və Şirin», «Leyli və Məcnun», «Yeddi gözəl», «İsgəndərnamə»'],
    ['İmadəddin Nəsimi', '1369–1417', 'Azərbaycan, fars və ərəb dillərində divanlar'],
    ['Şah İsmayıl Xətai', '1487–1524', 'Divan, «Dəhnamə» poeması'],
    ['Məhəmməd Füzuli', '1494–1556', '«Leyli və Məcnun», «Şikayətnamə», qəzəllər'],
    ['Molla Pənah Vaqif', '1717–1797', 'Qoşmalar, gəraylılar, müxəmməslər'],
    ['Mirzə Fətəli Axundzadə', '1812–1878', 'Komediyalar, «Aldanmış kəvakib»'],
    ['Xurşidbanu Natəvan', '1832–1897', 'Qəzəllər, «Gül dəftəri»'],
    ['Mirzə Ələkbər Sabir', '1862–1911', '«Hophopnamə»'],
    ['Cəlil Məmmədquluzadə', '1869–1932', '«Poçt qutusu», «Ölülər», «Molla Nəsrəddin» jurnalı'],
    ['Hüseyn Cavid', '1882–1941', '«Şeyx Sənan», «İblis», «Səyavuş»'],
    ['Səməd Vurğun', '1906–1956', '«Vaqif», «Azərbaycan», «Muğan»'],
    ['Mikayıl Müşfiq', '1908–1938', '«Oxu, tar», «Küləklər»']
  ];
  W.forEach((w, i) => add('lit', 'Sənətkarlar', 'w' + i, w[0], { type: 'person', name: w[0], years: w[1], works: w[2] }));
  add('lit', 'Nəzəriyyə', 'tropes', 'Bədii təsvir vasitələri', null, card('Bədii təsvir vasitələri', [['Təşbeh', 'bənzətmə: «gül kimi üz»'], ['Metafora', 'məcazi köçürmə'], ['Epitet', 'bədii təyin: «qızıl payız»'], ['Mübaliğə', 'şişirtmə'], ['Litota', 'kiçiltmə'], ['Təcəssüm', 'cansıza canlı xassəsi'], ['Təzad', 'əks anlayışların qarşılaşması']], '#7c3aed'));
  add('lit', 'Nəzəriyyə', 'genres', 'Ədəbi növlər və janrlar', null, card('Ədəbi növlər', [['Epik növ', 'hekayə, povest, roman, nağıl, dastan'], ['Lirik növ', 'qoşma, gəraylı, qəzəl, rübai, bayatı'], ['Dramatik növ', 'faciə, komediya, dram']], '#7c3aed'));
  add('lit', 'Nəzəriyyə', 'meter', 'Şeir vəzni', null, card('Şeir vəzni', [['Heca vəzni', 'misralarda hecaların sayı bərabərdir'], ['Əruz vəzni', 'uzun və qısa hecaların növbələnməsi'], ['Sərbəst şeir', 'vəzn və qafiyə sərbəstdir']], '#7c3aed'));

  /* ================= RƏSM, MEMARLIQ, DİZAYN ================= */
  add('art', 'Tor və fon', 'bg-iso', 'İzometrik tor (fon)', { type: 'bg', bg: 'iso' });
  add('art', 'Tor və fon', 'bg-mm', 'Millimetrik kağız (fon)', { type: 'bg', bg: 'mm' });
  add('art', 'Tor və fon', 'bg-callig', 'Hüsnü-xət xətləri (fon)', { type: 'bg', bg: 'callig' });
  add('art', 'Tor və fon', 'bg-music', 'Not xətləri (fon)', { type: 'bg', bg: 'music' });
  add('art', 'Alətlər', 'dimtool', 'Ölçü xətti', { type: 'tool', tool: 'shape', kind: 'dim' });
  add('art', 'Alətlər', 'ruler2', 'Xətkeş', { type: 'icon', key: 'ruler' });
  add('art', 'Alətlər', 'protr2', 'Transportir', { type: 'icon', key: 'protr' });
  add('art', 'Kompozisiya', 'persp1', 'Bir nöqtəli perspektiv', null, (() => { let b = ln(0, 200, 700, 200, '#e11d48', 2) + '<circle cx="350" cy="200" r="6" fill="#e11d48"/>'; for (let i = 0; i <= 20; i++) { const a = Math.PI * 2 * i / 20; b += ln(350, 200, 350 + 600 * Math.cos(a), 200 + 600 * Math.sin(a), '#94a3b8', 1); } b += '<path d="M270 260 L430 260 L430 360 L270 360Z" fill="#fde68a" fill-opacity=".6" stroke="#1b1d22" stroke-width="2"/><path d="M270 260 L330 220 L370 220 L430 260 M430 360 L370 233" fill="none" stroke="#1b1d22" stroke-width="2"/>' + t(360, 190, 'Üfüq xətti və qaçma nöqtəsi', { size: 13, c: '#e11d48' }); return svg(700, 420, b); })());
  add('art', 'Kompozisiya', 'persp2', 'İki nöqtəli perspektiv', null, (() => { let b = ln(0, 160, 800, 160, '#e11d48', 2) + '<circle cx="40" cy="160" r="6" fill="#e11d48"/><circle cx="760" cy="160" r="6" fill="#e11d48"/>'; for (let i = -6; i <= 8; i++) { b += ln(40, 160, 800, 160 + i * 45, '#cbd5e1', 1) + ln(760, 160, 0, 160 + i * 45, '#cbd5e1', 1); } b += '<path d="M400 100 L400 330 L230 250 L230 120Z M400 100 L560 125 L560 255 L400 330" fill="#bfdbfe" fill-opacity=".6" stroke="#1b1d22" stroke-width="2.5"/>'; return svg(800, 400, b); })());
  add('art', 'Kompozisiya', 'golden', 'Qızıl nisbət', null, (() => {
    const phi = 1.618; let x = 20, y = 20, w = 600, h = w / phi, b = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#1b1d22" stroke-width="2"/>`, path = `M${x} ${y + h}`;
    for (let i = 0; i < 10; i++) {
      const d = i % 4; let s;
      if (d === 0) { s = h; b += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="none" stroke="#94a3b8"/>`; path += ` A${s} ${s} 0 0 1 ${x + s} ${y}`; x += s; w -= s; }
      else if (d === 1) { s = w; b += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="none" stroke="#94a3b8"/>`; path += ` A${s} ${s} 0 0 1 ${x + s} ${y + s}`; y += s; h -= s; }
      else if (d === 2) { s = h; b += `<rect x="${x + w - s}" y="${y}" width="${s}" height="${s}" fill="none" stroke="#94a3b8"/>`; path += ` A${s} ${s} 0 0 1 ${x + w - s} ${y + s}`; w -= s; }
      else { s = w; b += `<rect x="${x}" y="${y + h - s}" width="${s}" height="${s}" fill="none" stroke="#94a3b8"/>`; path += ` A${s} ${s} 0 0 1 ${x} ${y + h - s}`; h -= s; }
    }
    b += `<path d="${path}" fill="none" stroke="#ff5a1f" stroke-width="3"/>` + t(330, 400, 'φ ≈ 1,618', { anchor: 'middle', size: 18, w: 800 });
    return svg(640, 410, b);
  })());
  add('art', 'Rəng və ton', 'wheel', 'Rəng çarxı', null, (() => { let b = title(420, 'Rəng çarxı'); const cols = ['#ff0000', '#ff7f00', '#ffbf00', '#ffff00', '#9acd32', '#00a651', '#00a99d', '#0072bc', '#2e3192', '#662d91', '#92278f', '#c2185b']; cols.forEach((c, i) => { const a1 = (i * 30 - 105) * Math.PI / 180, a2 = ((i + 1) * 30 - 105) * Math.PI / 180, R = 170, r = 70, cx = 210, cy = 225; b += `<path d="M${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)} L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)} A${R} ${R} 0 0 1 ${cx + R * Math.cos(a2)} ${cy + R * Math.sin(a2)} L${cx + r * Math.cos(a2)} ${cy + r * Math.sin(a2)} A${r} ${r} 0 0 0 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}Z" fill="${c}" stroke="#fff" stroke-width="2"/>`; }); b += t(210, 220, 'Əsas: qırmızı,', { anchor: 'middle', size: 11 }) + t(210, 236, 'sarı, göy', { anchor: 'middle', size: 11 }); return svg(420, 410, b); })());
  add('art', 'Rəng və ton', 'tones', 'Ton şkalası', null, (() => { let b = title(640, 'Ton şkalası (açıqdan tünd)'); for (let i = 0; i < 10; i++) { const v = Math.round(255 - i * 25.5); b += `<rect x="${20 + i * 60}" y="60" width="60" height="80" fill="rgb(${v},${v},${v})" stroke="#999"/>` + t(50 + i * 60, 160, i + 1, { anchor: 'middle', size: 13 }); } return svg(640, 180, b); })());
  add('art', 'Rəng və ton', 'light', 'İşıq və kölgə (kürə)', null, svg(420, 360, '<defs><radialGradient id="g" cx="35%" cy="32%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#bbb"/><stop offset=".85" stop-color="#444"/><stop offset="1" stop-color="#777"/></radialGradient></defs><ellipse cx="230" cy="300" rx="150" ry="28" fill="#0004"/><circle cx="200" cy="190" r="130" fill="url(#g)"/>' + t(60, 60, 'İşıq', { size: 13 }) + t(110, 110, 'Parıltı', { size: 12 }) + t(260, 240, 'Öz kölgəsi', { size: 12, c: '#fff' }) + t(320, 320, 'Düşən kölgə', { size: 12 }) + t(300, 160, 'Yarımton', { size: 12 }) + t(305, 290, 'Refleks', { size: 12 })));
  add('art', 'İnsan fiquru', 'figure', 'İnsan bədəninin nisbətləri', null, (() => { let b = title(360, 'Bədən nisbətləri (8 baş)'); for (let i = 0; i <= 8; i++) b += ln(30, 50 + i * 65, 330, 50 + i * 65, '#cbd5e1', 1) + t(20, 55 + i * 65, i, { anchor: 'end', size: 11, c: '#646a75' }); b += '<ellipse cx="180" cy="82" rx="24" ry="32" fill="none" stroke="#1b1d22" stroke-width="2.5"/><path d="M180 114 V330 M130 140 H230 M130 140 L105 300 M230 140 L255 300 M150 330 H210 M155 330 L150 570 M205 330 L210 570 M140 210 H220" fill="none" stroke="#1b1d22" stroke-width="2.5"/>'; return svg(360, 590, b); })());
  add('art', 'Memarlıq', 'arch-sym', 'Plan üçün şərti işarələr', null, (() => { let b = title(600, 'Memarlıq planında şərti işarələr'); b += '<rect x="30" y="70" width="160" height="16" fill="#1b1d22"/>' + t(110, 110, 'Divar', { anchor: 'middle', size: 13 }); b += '<rect x="230" y="70" width="40" height="16" fill="#1b1d22"/><rect x="330" y="70" width="40" height="16" fill="#1b1d22"/><path d="M270 78 h60 M270 74 h60 M270 82 h60" stroke="#1b1d22"/>' + t(300, 110, 'Pəncərə', { anchor: 'middle', size: 13 }); b += '<rect x="420" y="70" width="40" height="16" fill="#1b1d22"/><rect x="530" y="70" width="40" height="16" fill="#1b1d22"/><path d="M460 86 L460 156 M460 86 A70 70 0 0 1 530 156" fill="none" stroke="#1b1d22" stroke-width="2"/>' + t(495, 180, 'Qapı', { anchor: 'middle', size: 13 }); for (let i = 0; i < 8; i++) b += `<rect x="${40 + i * 18}" y="220" width="18" height="90" fill="none" stroke="#1b1d22"/>`; b += '<path d="M50 265 H180" stroke="#e11d48" stroke-width="2"/><path d="M180 265 l-10 -6 v12z" fill="#e11d48"/>' + t(110, 335, 'Pilləkən', { anchor: 'middle', size: 13 }); b += ln(250, 260, 560, 260, '#1b1d22', 1.5) + ln(250, 248, 250, 272, '#1b1d22', 1.5) + ln(560, 248, 560, 272, '#1b1d22', 1.5) + ln(244, 266, 256, 254, '#1b1d22', 2) + ln(554, 266, 566, 254, '#1b1d22', 2) + t(405, 250, '4500', { anchor: 'middle', size: 14, w: 800 }) + t(405, 300, 'Ölçü xətti (mm)', { anchor: 'middle', size: 13 }); return svg(600, 350, b); })());

  const SECTIONS = [
    ['math', 'Riyaziyyat'], ['phys', 'Fizika'], ['chem', 'Kimya'], ['bio', 'Biologiya'], ['geo', 'Coğrafiya'],
    ['az', 'Azərbaycan dili'], ['lit', 'Ədəbiyyat'], ['art', 'Rəsm, memarlıq, dizayn'], ['mine', 'Mənim materiallarım']
  ];
  return { S, ITEMS, SECTIONS, UL: Object.fromEntries(UL) };
})();
