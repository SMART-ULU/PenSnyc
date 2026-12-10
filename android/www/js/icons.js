// PenSync — Fənlərə görə ikon kitabxanası (orijinal SVG, müəllif hüququ təmiz).
// Hər ikon: { id, name, vb:[W,H], p:[ {d, f?, s?, w?, c?} ] }
//   d = SVG path data (həm Web <Path2D>, həm Windows Geometry.Parse ilə oxunur)
//   f = fill rəngi (hex) | yoxdursa doldurulmur
//   s = stroke rəngi (hex) | yoxdursa cizilmir
//   w = stroke qalınlığı (vb vahidində) | default 3
//   c = true olarsa fiqurun öz rəngi (s.color) istifadə olunur (fill/stroke yerinə)
// Windows (Icons.cs) bu faylın EYNİ məlumatını saxlayır — ikisini birlikdə yeniləyin.
'use strict';

const ICON_LIB = {
  kimya: [
    { id: 'menzurka', name: 'Menzurka', vb: [100, 100],
      liquid: { d: 'M30 24 L30 78 Q30 86 40 86 L60 86 Q70 86 70 78 L70 24 Z', top: 24, bottom: 86, level: 0.55, color: '#4FC3F7' }, p: [
      { d: 'M28 20 L28 78 Q28 88 40 88 L60 88 Q72 88 72 78 L72 20', s: '#37474F', w: 4 },
      { d: 'M24 20 L76 20', s: '#37474F', w: 5 },
      { d: 'M62 30 L70 30 M62 42 L70 42 M62 55 L70 55', s: '#90A4AE', w: 2 } ] },
    { id: 'kolba', name: 'Konus kolba', vb: [100, 100],
      liquid: { d: 'M43 40 L24 82 Q22 88 30 88 L70 88 Q78 88 76 82 L57 40 Z', top: 42, bottom: 88, level: 0.5, color: '#CE93D8' }, p: [
      { d: 'M42 16 L42 40 L22 82 Q20 90 30 90 L70 90 Q80 90 78 82 L58 40 L58 16', s: '#37474F', w: 4 },
      { d: 'M38 16 L62 16', s: '#37474F', w: 5 } ] },
    { id: 'sinaq', name: 'Sınaq şüşəsi', vb: [100, 100],
      liquid: { d: 'M42 16 L42 76 Q42 86 50 86 Q58 86 58 76 L58 16 Z', top: 16, bottom: 86, level: 0.55, color: '#81C784' }, p: [
      { d: 'M40 12 L40 76 Q40 90 50 90 Q60 90 60 76 L60 12', s: '#37474F', w: 4 },
      { d: 'M36 12 L64 12', s: '#37474F', w: 5 } ] },
    { id: 'yumru-kolba', name: 'Yumru kolba', vb: [100, 100],
      liquid: { d: 'M50 68 m-26 0 a26 26 0 1 0 52 0 a26 26 0 1 0 -52 0 Z', top: 44, bottom: 92, level: 0.5, color: '#FFB74D' }, p: [
      { d: 'M44 14 L44 44 M56 14 L56 44', s: '#37474F', w: 4 },
      { d: 'M50 44 m-28 24 a28 28 0 1 0 56 0 a28 28 0 1 0 -56 0', s: '#37474F', w: 4 },
      { d: 'M40 14 L60 14', s: '#37474F', w: 5 } ] },
    { id: 'qif', name: 'Qıf', vb: [100, 100], p: [
      { d: 'M18 20 L82 20 L56 56 L56 86 L44 86 L44 56 Z', f: '#B3E5FC', s: '#37474F', w: 4 } ] },
    { id: 'bunsen', name: 'Bunsen qızdırıcısı', vb: [100, 100], p: [
      { d: 'M38 90 L62 90 L58 50 L42 50 Z', f: '#90A4AE', s: '#37474F', w: 3 },
      { d: 'M46 50 L54 50 L54 30 L46 30 Z', s: '#37474F', w: 3 },
      { d: 'M50 8 Q40 24 50 32 Q60 24 50 8 Z', f: '#FF7043' },
      { d: 'M50 16 Q44 26 50 30 Q56 26 50 16 Z', f: '#FFEE58' } ] },
    { id: 'silindr', name: 'Ölçü silindri', vb: [100, 100],
      liquid: { d: 'M42 14 L42 84 Q42 87 50 87 Q58 87 58 84 L58 14 Z', top: 14, bottom: 87, level: 0.6, color: '#4DD0E1' }, p: [
      { d: 'M40 10 L40 84 Q40 90 50 90 Q60 90 60 84 L60 10', s: '#37474F', w: 4 },
      { d: 'M34 90 L66 90', s: '#37474F', w: 5 },
      { d: 'M52 24 L60 24 M52 36 L60 36 M52 50 L60 50 M52 64 L60 64', s: '#90A4AE', w: 2 } ] },
    { id: 'mol-h2o', name: 'Su molekulu H₂O', vb: [100, 100], p: [
      { d: 'M50 58 L26 40 M50 58 L74 40', s: '#B0BEC5', w: 7 },
      { d: 'M50 58 m-16 0 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0', f: '#EF5350' },
      { d: 'M26 40 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', f: '#ECEFF1', s: '#90A4AE', w: 2 },
      { d: 'M74 40 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', f: '#ECEFF1', s: '#90A4AE', w: 2 } ] },
    { id: 'mol-co2', name: 'CO₂ molekulu', vb: [100, 100], p: [
      { d: 'M22 50 L50 50 L78 50', s: '#B0BEC5', w: 7 },
      { d: 'M50 50 m-15 0 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0', f: '#455A64' },
      { d: 'M22 50 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', f: '#EF5350' },
      { d: 'M78 50 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0', f: '#EF5350' } ] },
    { id: 'probirka-dayaq', name: 'Sınaq şüşələri dayağı', vb: [100, 100], p: [
      { d: 'M20 40 L36 40 L36 78 Q36 86 28 86 Q20 86 20 78 Z', f: '#4FC3F7', s: '#37474F', w: 3 },
      { d: 'M64 40 L80 40 L80 78 Q80 86 72 86 Q64 86 64 78 Z', f: '#CE93D8', s: '#37474F', w: 3 },
      { d: 'M42 40 L58 40 L58 78 Q58 86 50 86 Q42 86 42 78 Z', f: '#81C784', s: '#37474F', w: 3 },
      { d: 'M14 40 L86 40', s: '#8D6E63', w: 6 } ] },
  ],

  fizika: [
    { id: 'maqnit', name: 'Maqnit', vb: [100, 100], p: [
      { d: 'M26 18 L44 18 L44 60 Q44 68 50 68 Q56 68 56 60 L56 18 L74 18 L74 60 Q74 86 50 86 Q26 86 26 60 Z', f: '#90A4AE', s: '#37474F', w: 3 },
      { d: 'M26 18 L44 18 L44 34 L26 34 Z', f: '#EF5350' },
      { d: 'M56 18 L74 18 L74 34 L56 34 Z', f: '#42A5F5' } ] },
    { id: 'yay', name: 'Yay (spring)', vb: [100, 100], p: [
      { d: 'M12 50 L22 50 M22 34 L34 66 L46 34 L58 66 L70 34 L78 50 M78 50 L88 50', s: '#546E7A', w: 5 } ] },
    { id: 'blok', name: 'Pulley (blok)', vb: [100, 100], p: [
      { d: 'M50 34 m-18 0 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0', f: '#CFD8DC', s: '#37474F', w: 3 },
      { d: 'M50 34 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', f: '#37474F' },
      { d: 'M36 44 L36 78 M64 44 L64 78', s: '#8D6E63', w: 3 },
      { d: 'M32 78 L68 78 L63 92 L37 92 Z', f: '#FF8A65', s: '#37474F', w: 2 } ] },
    { id: 'mayatnik', name: 'Mayatник', vb: [100, 100], p: [
      { d: 'M26 16 L74 16', s: '#37474F', w: 5 },
      { d: 'M50 16 L68 72', s: '#546E7A', w: 2 },
      { d: 'M68 78 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0', f: '#42A5F5', s: '#37474F', w: 2 } ] },
    { id: 'termometr', name: 'Termometr', vb: [100, 100], p: [
      { d: 'M44 16 Q44 10 50 10 Q56 10 56 16 L56 68 Q62 72 62 80 Q62 92 50 92 Q38 92 38 80 Q38 72 44 68 Z', f: '#FFFFFF', s: '#37474F', w: 3 },
      { d: 'M50 80 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0', f: '#EF5350' },
      { d: 'M47 44 L53 44 L53 78 L47 78 Z', f: '#EF5350' } ] },
    { id: 'lampa', name: 'Lampa', vb: [100, 100], p: [
      { d: 'M50 12 m-24 0 a24 24 0 1 0 48 0 a24 24 0 1 0 -48 0', f: '#FFF59D', s: '#FBC02D', w: 3 },
      { d: 'M42 34 L50 46 L58 34', s: '#FB8C00', w: 3 },
      { d: 'M40 62 L60 62 L58 74 L42 74 Z', f: '#B0BEC5', s: '#37474F', w: 2 },
      { d: 'M42 80 L58 80 M44 86 L56 86', s: '#78909C', w: 3 } ] },
    { id: 'batareya', name: 'Batareya', vb: [100, 100], p: [
      { d: 'M20 34 L72 34 L72 66 L20 66 Z', f: '#66BB6A', s: '#37474F', w: 3 },
      { d: 'M72 42 L80 42 L80 58 L72 58 Z', f: '#37474F' },
      { d: 'M34 44 L34 56 M28 50 L40 50 M58 50 L68 50', s: '#FFFFFF', w: 4 } ] },
    { id: 'vektor', name: 'Qüvvə vektoru', vb: [100, 100], p: [
      { d: 'M16 68 L78 40', s: '#1E88E5', w: 5 },
      { d: 'M78 40 L64 40 M78 40 L70 52', s: '#1E88E5', w: 5 },
      { d: 'M14 68 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', f: '#1E88E5' } ] },
    { id: 'terezi', name: 'Tərəzi', vb: [100, 100], p: [
      { d: 'M50 14 L50 30 M16 30 L84 30', s: '#37474F', w: 4 },
      { d: 'M16 30 L8 48 L24 48 Z', f: '#B0BEC5', s: '#37474F', w: 2 },
      { d: 'M84 30 L76 48 L92 48 Z', f: '#B0BEC5', s: '#37474F', w: 2 },
      { d: 'M44 78 L56 78 L56 86 L44 86 Z M38 86 L62 86', f: '#8D6E63', s: '#37474F', w: 2 },
      { d: 'M50 30 L50 78', s: '#8D6E63', w: 3 } ] },
  ],

  biologiya: [
    { id: 'urek', name: 'Ürək', vb: [100, 100], p: [
      { d: 'M50 84 C18 60 18 30 38 28 C47 27 50 37 50 42 C50 37 53 27 62 28 C82 30 82 60 50 84 Z', f: '#EF5350', s: '#C62828', w: 3 } ] },
    { id: 'yarpaq', name: 'Yarpaq', vb: [100, 100], p: [
      { d: 'M50 10 Q84 34 50 90 Q16 34 50 10 Z', f: '#66BB6A', s: '#2E7D32', w: 3 },
      { d: 'M50 20 L50 84 M50 40 L34 32 M50 40 L66 32 M50 58 L32 50 M50 58 L68 50', s: '#2E7D32', w: 2 } ] },
    { id: 'huceyre', name: 'Hüceyrə', vb: [100, 100], p: [
      { d: 'M50 50 m-40 0 a40 30 0 1 0 80 0 a40 30 0 1 0 -80 0', f: '#C8E6C9', s: '#388E3C', w: 3 },
      { d: 'M50 50 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0', f: '#AB47BC', s: '#6A1B9A', w: 2 },
      { d: 'M28 44 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M72 56 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', f: '#81C784' } ] },
    { id: 'dnt', name: 'DNT', vb: [100, 100], p: [
      { d: 'M38 12 C58 26 58 38 38 50 C18 62 18 74 38 88', s: '#1E88E5', w: 4 },
      { d: 'M62 12 C42 26 42 38 62 50 C82 62 82 74 62 88', s: '#EF5350', w: 4 },
      { d: 'M42 22 L58 22 M48 34 L52 34 M42 50 L58 50 M48 66 L52 66 M42 78 L58 78', s: '#90A4AE', w: 3 } ] },
    { id: 'mikroskop', name: 'Mikroskop', vb: [100, 100], p: [
      { d: 'M30 90 L74 90 L70 82 L34 82 Z', f: '#546E7A', s: '#37474F', w: 2 },
      { d: 'M50 82 L50 54 Q50 40 64 36', s: '#37474F', w: 5 },
      { d: 'M60 20 L74 24 L68 46 L54 42 Z', f: '#90A4AE', s: '#37474F', w: 2 },
      { d: 'M36 66 L64 66', s: '#37474F', w: 4 },
      { d: 'M46 70 L54 70 L54 78 L46 78 Z', f: '#4FC3F7', s: '#37474F', w: 2 } ] },
    { id: 'agac', name: 'Ağac', vb: [100, 100], p: [
      { d: 'M44 58 L44 88 L56 88 L56 58 Z', f: '#8D6E63', s: '#5D4037', w: 2 },
      { d: 'M50 44 m-26 0 a26 26 0 1 0 52 0 a26 26 0 1 0 -52 0', f: '#66BB6A', s: '#2E7D32', w: 3 } ] },
  ],

  riyaziyyat: [
    { id: 'xetkes', name: 'Xətkeş', vb: [100, 100], p: [
      { d: 'M12 40 L88 40 L88 60 L12 60 Z', f: '#FFD54F', s: '#F9A825', w: 3 },
      { d: 'M22 40 L22 50 M32 40 L32 48 M42 40 L42 50 M52 40 L52 48 M62 40 L62 50 M72 40 L72 48 M82 40 L82 50', s: '#6D4C41', w: 2 } ] },
    { id: 'pergar', name: 'Pərgar', vb: [100, 100], p: [
      { d: 'M50 16 L30 86 M50 16 L70 86', s: '#455A64', w: 6 },
      { d: 'M50 16 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0', f: '#FFC107', s: '#455A64', w: 2 },
      { d: 'M30 86 L26 92 M70 86 L62 86', s: '#455A64', w: 4 },
      { d: 'M34 72 Q50 82 66 72', s: '#90A4AE', w: 2 } ] },
    { id: 'qoniya', name: 'Qoniya (xətkeş)', vb: [100, 100], p: [
      { d: 'M18 82 L82 82 L18 26 Z', f: '#B3E5FC', s: '#0277BD', w: 3 },
      { d: 'M26 74 L34 74 L34 66', s: '#0277BD', w: 2 } ] },
    { id: 'kalkulyator', name: 'Kalkulyator', vb: [100, 100], p: [
      { d: 'M28 12 L72 12 L72 88 L28 88 Z', f: '#455A64', s: '#263238', w: 3 },
      { d: 'M34 18 L66 18 L66 32 L34 32 Z', f: '#AED581' },
      { d: 'M38 44 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M50 44 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M62 44 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M38 58 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M50 58 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M62 58 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M38 72 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M50 72 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M62 72 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0', f: '#CFD8DC' } ] },
  ],

  cografiya: [
    { id: 'qlobus', name: 'Qlobus', vb: [100, 100], p: [
      { d: 'M50 42 m-30 0 a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0', f: '#4FC3F7', s: '#0277BD', w: 3 },
      { d: 'M20 42 L80 42 M50 12 L50 72 M28 24 Q50 34 72 24 M28 60 Q50 50 72 60', s: '#0277BD', w: 2 },
      { d: 'M50 72 L50 86 M36 90 L64 90', s: '#5D4037', w: 4 } ] },
    { id: 'kompas', name: 'Kompas', vb: [100, 100], p: [
      { d: 'M50 50 m-34 0 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0', f: '#ECEFF1', s: '#37474F', w: 3 },
      { d: 'M50 24 L58 50 L50 44 Z', f: '#EF5350' },
      { d: 'M50 76 L42 50 L50 56 Z', f: '#90A4AE' },
      { d: 'M50 50 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', f: '#37474F' } ] },
    { id: 'dag', name: 'Dağ', vb: [100, 100], p: [
      { d: 'M8 84 L36 32 L52 60 L66 34 L92 84 Z', f: '#78909C', s: '#455A64', w: 3 },
      { d: 'M28 46 L36 32 L44 46 L38 42 L34 46 Z M60 46 L66 34 L72 46 L67 42 L63 46 Z', f: '#FFFFFF' } ] },
    { id: 'vulkan', name: 'Vulkan', vb: [100, 100], p: [
      { d: 'M22 84 L40 44 L60 44 L78 84 Z', f: '#6D4C41', s: '#4E342E', w: 3 },
      { d: 'M40 44 L60 44 L56 54 L44 54 Z', f: '#FF7043' },
      { d: 'M48 44 L44 24 M56 44 L60 26 M50 42 L50 18', s: '#FF5722', w: 4 } ] },
    { id: 'xerite-pin', name: 'Xəritə nişanı', vb: [100, 100], p: [
      { d: 'M50 12 Q72 12 72 36 Q72 56 50 88 Q28 56 28 36 Q28 12 50 12 Z', f: '#EF5350', s: '#C62828', w: 3 },
      { d: 'M50 36 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0', f: '#FFFFFF' } ] },
  ],

  tarix: [
    { id: 'sutun', name: 'Sütun', vb: [100, 100], p: [
      { d: 'M28 16 L72 16 L72 26 L28 26 Z', f: '#ECEFF1', s: '#90A4AE', w: 3 },
      { d: 'M34 26 L66 26 L64 80 L36 80 Z', f: '#F5F5F5', s: '#90A4AE', w: 3 },
      { d: 'M44 28 L44 78 M50 28 L50 78 M56 28 L56 78', s: '#CFD8DC', w: 2 },
      { d: 'M26 80 L74 80 L74 90 L26 90 Z', f: '#ECEFF1', s: '#90A4AE', w: 3 } ] },
    { id: 'amfora', name: 'Amfora', vb: [100, 100], p: [
      { d: 'M42 20 L58 20 L56 34 Q74 46 68 66 Q62 86 50 88 Q38 86 32 66 Q26 46 44 34 Z', f: '#D7935B', s: '#8D5524', w: 3 },
      { d: 'M44 28 Q30 30 34 46 M56 28 Q70 30 66 46', s: '#8D5524', w: 3 },
      { d: 'M40 20 L60 20', s: '#8D5524', w: 5 } ] },
    { id: 'tac', name: 'Tac', vb: [100, 100], p: [
      { d: 'M22 76 L28 36 L40 56 L50 28 L60 56 L72 36 L78 76 Z', f: '#FFD54F', s: '#F9A825', w: 3 },
      { d: 'M20 76 L80 76 L80 86 L20 86 Z', f: '#FFC107', s: '#F9A825', w: 3 },
      { d: 'M50 44 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', f: '#EF5350' },
      { d: 'M30 52 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M70 52 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0', f: '#42A5F5' } ] },
    { id: 'qala', name: 'Qala', vb: [100, 100], p: [
      { d: 'M22 42 L22 34 L32 34 L32 42 L42 42 L42 34 L58 34 L58 42 L68 42 L68 34 L78 34 L78 42 L78 86 L22 86 Z', f: '#BCAAA4', s: '#6D4C41', w: 3 },
      { d: 'M44 60 L56 60 L56 86 L44 86 Z', f: '#5D4037' },
      { d: 'M32 52 L38 52 M62 52 L68 52', s: '#6D4C41', w: 4 } ] },
    { id: 'tumar', name: 'Tumar (scroll)', vb: [100, 100], p: [
      { d: 'M30 28 L70 28 L70 72 L30 72 Z', f: '#FFF3E0', s: '#C9A66B', w: 3 },
      { d: 'M24 28 m0 0 a6 10 0 1 0 0.1 0 Z M76 72 m0 0 a6 10 0 1 0 0.1 0 Z', f: '#E0C085', s: '#C9A66B', w: 2 },
      { d: 'M38 42 L62 42 M38 50 L62 50 M38 58 L54 58', s: '#A1887F', w: 2 } ] },
    { id: 'qum-saati', name: 'Qum saatı', vb: [100, 100], p: [
      { d: 'M26 16 L74 16 L74 20 L26 20 Z M26 84 L74 84 L74 88 L26 88 Z', f: '#8D6E63', s: '#5D4037', w: 2 },
      { d: 'M32 20 L68 20 L52 50 L68 80 L32 80 L48 50 Z', f: '#B3E5FC', s: '#37474F', w: 3 },
      { d: 'M40 26 L60 26 L52 44 L48 44 Z', f: '#FFCA28' },
      { d: 'M46 62 L54 62 L62 76 L38 76 Z', f: '#FFCA28' } ] },
  ],
};

// Düz indeks + fən siyahısı
const ICON_SUBJECTS = [
  { key: 'kimya', label: 'Kimya' },
  { key: 'fizika', label: 'Fizika' },
  { key: 'biologiya', label: 'Biologiya' },
  { key: 'riyaziyyat', label: 'Riyaziyyat' },
  { key: 'cografiya', label: 'Coğrafiya' },
  { key: 'tarix', label: 'Tarix' },
];
const ICON_BY_ID = {};
for (const sub of ICON_SUBJECTS) for (const ic of (ICON_LIB[sub.key] || [])) ICON_BY_ID[ic.id] = ic;

// Bir qabın maye səviyyəsi (0..1). Fiqur öz dəyərini (s.liqLevel) saxlamırsa bu götürülür.
function iconLiquidLevel(s, ic) {
  if (s.liqLevel != null) return Math.max(0, Math.min(1, s.liqLevel));
  return (ic.liquid && ic.liquid.level != null) ? ic.liquid.level : 0.5;
}

// Bir ikonu verilmiş ölçüdə (W×H) çəkir. s = fiqur (s.color, s.liqLevel, s.liqColor).
function drawIcon(ctx, s, W, H) {
  const iconId = s.icon, color = s.color;
  const ic = ICON_BY_ID[iconId];
  ctx.save();
  if (!ic) { ctx.strokeStyle = color || '#999'; ctx.strokeRect(2, 2, W - 4, H - 4); ctx.restore(); return; }
  const sx = W / ic.vb[0], sy = H / ic.vb[1], sAvg = (sx + sy) / 2;
  ctx.scale(sx, sy);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Dinamik maye — konturlardan əvvəl, səviyyə xəttinə qədər kəsilmiş halda
  if (ic.liquid) {
    const lvl = iconLiquidLevel(s, ic), lq = ic.liquid;
    if (lvl > 0.001) {
      const clipY = lq.bottom - lvl * (lq.bottom - lq.top);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, clipY, ic.vb[0], ic.vb[1] - clipY); ctx.clip();
      ctx.fillStyle = s.liqColor || lq.color; ctx.fill(new Path2D(lq.d));
      ctx.restore();
    }
  }
  for (const pa of ic.p) {
    const path = new Path2D(pa.d);
    if (pa.f) { ctx.fillStyle = pa.c ? color : pa.f; ctx.fill(path); }
    if (pa.s || (pa.c && !pa.f)) { ctx.strokeStyle = pa.c ? color : pa.s; ctx.lineWidth = (pa.w || 3) / sAvg; ctx.stroke(path); }
  }
  ctx.restore();
}

if (typeof module !== 'undefined') module.exports = { ICON_LIB, ICON_SUBJECTS, ICON_BY_ID, drawIcon };
