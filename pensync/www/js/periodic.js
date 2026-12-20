/* Mendeleyev cədvəli (uzun forma) */
var PT = (function () {
  const sym = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
  const name = 'Hidrogen,Helium,Litium,Berillium,Bor,Karbon,Azot,Oksigen,Flüor,Neon,Natrium,Maqnezium,Alüminium,Silisium,Fosfor,Kükürd,Xlor,Arqon,Kalium,Kalsium,Skandium,Titan,Vanadium,Xrom,Manqan,Dəmir,Kobalt,Nikel,Mis,Sink,Qallium,Germanium,Arsen,Selen,Brom,Kripton,Rubidium,Stronsium,İttrium,Sirkonium,Niobium,Molibden,Texnesium,Rutenium,Rodium,Palladium,Gümüş,Kadmium,İndium,Qalay,Sürmə,Tellur,Yod,Ksenon,Sezium,Barium,Lantan,Serium,Prazeodim,Neodim,Prometium,Samarium,Avropium,Qadolinium,Terbium,Disprozium,Holmium,Erbium,Tulium,İtterbium,Lütesium,Hafnium,Tantal,Volfram,Renium,Osmium,İridium,Platin,Qızıl,Civə,Tallium,Qurğuşun,Bismut,Polonium,Astat,Radon,Fransium,Radium,Aktinium,Torium,Protaktinium,Uran,Neptunium,Plutonium,Amerisium,Kürium,Berklium,Kalifornium,Eynşteynium,Fermium,Mendelevium,Nobelium,Lourensium,Rezerfordium,Dubnium,Siborqium,Borium,Hassium,Meytnerium,Darmştadtium,Rentgenium,Kopernisium,Nihonium,Flerovium,Moskovium,Livermorium,Tennessin,Oqanesson'.split(',');
  const mass = '1.008 4.003 6.94 9.012 10.81 12.011 14.007 15.999 18.998 20.180 22.990 24.305 26.982 28.085 30.974 32.06 35.45 39.948 39.098 40.078 44.956 47.867 50.942 51.996 54.938 55.845 58.933 58.693 63.546 65.38 69.723 72.630 74.922 78.971 79.904 83.798 85.468 87.62 88.906 91.224 92.906 95.95 [98] 101.07 102.91 106.42 107.87 112.41 114.82 118.71 121.76 127.60 126.90 131.29 132.91 137.33 138.91 140.12 140.91 144.24 [145] 150.36 151.96 157.25 158.93 162.50 164.93 167.26 168.93 173.05 174.97 178.49 180.95 183.84 186.21 190.23 192.22 195.08 196.97 200.59 204.38 207.2 208.98 [209] [210] [222] [223] [226] [227] 232.04 231.04 238.03 [237] [244] [243] [247] [247] [251] [252] [257] [258] [259] [266] [267] [268] [269] [270] [269] [278] [281] [282] [285] [286] [289] [290] [293] [294] [294]'.split(' ');
  const CAT = {
    alk: { n: 'Qələvi metallar', c: '#ffb3a7', z: [3, 11, 19, 37, 55, 87] },
    ear: { n: 'Qələvi-torpaq metalları', c: '#ffd59e', z: [4, 12, 20, 38, 56, 88] },
    met: { n: 'Digər metallar', c: '#c9d6e8', z: [13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116] },
    sem: { n: 'Yarımmetallar', c: '#cfe8c9', z: [5, 14, 32, 33, 51, 52] },
    non: { n: 'Qeyri-metallar', c: '#b7f0c4', z: [1, 6, 7, 8, 15, 16, 34] },
    hal: { n: 'Halogenlər', c: '#fff3a3', z: [9, 17, 35, 53, 85, 117] },
    nob: { n: 'Nəcib qazlar', c: '#d8c8ff', z: [2, 10, 18, 36, 54, 86, 118] },
    lan: { n: 'Lantanoidlər', c: '#ffc8e6', z: range(57, 71) },
    act: { n: 'Aktinoidlər', c: '#f5c3c3', z: range(89, 103) },
    tra: { n: 'Keçid metalları', c: '#ffe0c2', z: range(21, 30).concat(range(39, 48), range(72, 80), range(104, 112)) }
  };
  function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }
  const catOf = z => { for (const k in CAT) if (CAT[k].z.includes(z)) return k; return 'met'; };
  const P = [[1, 2], [3, 10], [11, 18], [19, 36], [37, 54], [55, 86], [87, 118]];
  function pos(z) {
    if (z >= 57 && z <= 71) return [z - 57 + 3, 8.4];
    if (z >= 89 && z <= 103) return [z - 89 + 3, 9.4];
    for (let p = 0; p < 7; p++) {
      const [s, e] = P[p]; if (z < s || z > e) continue; const i = z - s;
      if (p === 0) return [z === 1 ? 1 : 18, 1];
      if (p < 3) return [i < 2 ? i + 1 : i + 11, p + 1];
      if (p < 5) return [i + 1, p + 1];
      return [i < 2 ? i + 1 : i - 13, p + 1];
    }
  }
  const EL = sym.map((s, i) => { const z = i + 1, [g, p] = pos(z); return { z, s, n: name[i], m: mass[i], cat: catOf(z), g, p }; });
  const CW = 100, CH = 112, PAD = 20, TOP = 70;
  const W = PAD * 2 + 18 * CW, H = TOP + 10.4 * CH + 130;
  let canvas = null;
  function render() {
    if (canvas) return canvas;
    canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#1b1d22'; c.font = '800 40px Manrope, sans-serif'; c.textAlign = 'center'; c.fillText('Kimyəvi elementlərin dövri sistemi', W / 2, 48);
    c.font = '700 18px Manrope'; c.fillStyle = '#646a75';
    for (let g = 1; g <= 18; g++) c.fillText(g, PAD + (g - 0.5) * CW, TOP + 2);
    for (let p = 1; p <= 7; p++) { c.textAlign = 'right'; c.fillText(p, PAD - 4, TOP + (p - 0.5) * CH + 12); }
    c.textAlign = 'center';
    for (const e of EL) {
      const x = PAD + (e.g - 1) * CW, y = TOP + 8 + (e.p - 1) * CH;
      c.fillStyle = CAT[e.cat].c; c.fillRect(x + 2, y + 2, CW - 4, CH - 4);
      c.strokeStyle = '#00000030'; c.strokeRect(x + 2, y + 2, CW - 4, CH - 4);
      c.fillStyle = '#1b1d22'; c.textAlign = 'left'; c.font = '700 17px Manrope'; c.fillText(e.z, x + 8, y + 22);
      c.textAlign = 'center'; c.font = '800 38px Manrope'; c.fillText(e.s, x + CW / 2, y + 62);
      c.font = '600 14px Manrope'; c.fillText(e.n, x + CW / 2, y + 84, CW - 8);
      c.font = '500 13px Manrope'; c.fillStyle = '#444'; c.fillText(e.m, x + CW / 2, y + 102);
    }
    // f-blok işarələri
    c.font = '700 16px Manrope'; c.fillStyle = '#7a3b62'; c.textAlign = 'center';
    c.fillText('57–71', PAD + 2.5 * CW, TOP + 8 + 5.5 * CH + 4); c.fillText('89–103', PAD + 2.5 * CW, TOP + 8 + 6.5 * CH + 4);
    // legend
    let lx = PAD, ly = H - 70; c.font = '600 18px Manrope'; c.textAlign = 'left';
    for (const k in CAT) { const w = c.measureText(CAT[k].n).width + 50; if (lx + w > W - PAD) { lx = PAD; ly += 34; } c.fillStyle = CAT[k].c; c.fillRect(lx, ly - 16, 26, 22); c.strokeStyle = '#0003'; c.strokeRect(lx, ly - 16, 26, 22); c.fillStyle = '#1b1d22'; c.fillText(CAT[k].n, lx + 34, ly + 1); lx += w; }
    return canvas;
  }
  function at(o, x, y) { // obyekt koordinatında element
    const sx = (x - o.x) / o.w * W, sy = (y - o.y) / o.h * H;
    for (const e of EL) { const ex = PAD + (e.g - 1) * CW, ey = TOP + 8 + (e.p - 1) * CH; if (sx >= ex && sx < ex + CW && sy >= ey && sy < ey + CH) return e; }
    return null;
  }
  return { EL, CAT, render, at, W, H, reset: () => { canvas = null; } };
})();
