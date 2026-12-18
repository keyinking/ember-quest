/* Hand-authored, semantic SVG card illustrations. Each card gets a distinct composition and a hero-aware palette. */
const PALETTES = {
  knight: ['#171d28', '#713c32', '#d28a54', '#f1d6a0'],
  witch: ['#17162c', '#49356f', '#a77bd4', '#e6d6ff'],
  flame: ['#211722', '#78352e', '#d66a3f', '#ffd08a'],
  arcane: ['#17242d', '#315c69', '#69b5b3', '#d5f2e6'],
  soul: ['#211c32', '#574078', '#a17bc1', '#f1d4f0'],
  steel: ['#1c2531', '#43566b', '#8da9bd', '#e2edf5']
};
const MOTIFS = {
  blade: '<path d="M0-67 13-15 7 31 0 52-7 31-13-15Z"/><path d="M-8 8 8 8 19 24 0 34-19 24Z"/><path d="M0 32V57M-18 48H18" fill="none" stroke-width="7"/>',
  hammer: '<path d="M-8-55 8-55 12 38-12 38Z"/><path d="M-48-53H48L40-12H-40Z"/><path d="M-48-53 0-68 48-53" fill="none" stroke-width="5"/>',
  shield: '<path d="M0-66 51-45 43 15Q28 49 0 68-28 49-43 15L-51-45Z"/><path d="M0-43 29-31 24 12 0 42-24 12-29-31Z" fill="none" stroke-width="4"/><path d="M0-28V29M-17 0H17" fill="none" stroke-width="4"/>',
  eye: '<path d="M-66 0Q0-58 66 0 0 58-66 0Z"/><circle r="29"/><circle r="12" fill="#fff2d8" stroke="none"/><path d="M-72-34Q0-79 72-34M-72 34Q0 79 72 34" fill="none" stroke-width="3"/>',
  flame: '<path d="M0 67C-47 40-50 5-17-39-17-9 7-12 5-66 58-17 54 34 0 67Z"/><path d="M0 43C-22 25-14 3 4-18 2 4 30 14 0 43Z" opacity=".8"/>',
  soul: '<circle r="45"/><circle r="29" fill="none" stroke-width="5"/><path d="M0-70C26-47 37-22 0-5-37-22-26-47 0-70ZM0 70C-26 47-37 22 0 5 37 22 26 47 0 70Z" fill="none" stroke-width="4"/>',
  slash: '<path d="M-64 38Q-14-50 62-57 18-14-64 38Z"/><path d="M-48 52 49-43M-62 18 28-70" fill="none" stroke-width="5"/><path d="m-20-9 16-19 18 18-18 18Z"/>',
  rune: '<circle r="52" fill="none" stroke-width="7"/><circle r="32" fill="none" stroke-width="3"/><path d="M0-70 14-16 68 0 14 16 0 70-14 16-68 0-14-16Z"/><circle r="10"/>',
  spark: '<path d="M0-72 14-18 67 0 14 18 0 72-14 18-67 0-14-18Z"/><path d="m-48-48 96 96M48-48-48 48" fill="none" stroke-width="4"/>',
  crown: '<path d="M-62 35-48-35-18-4 0-58 19-4 49-35 63 35Z"/><path d="M-62 48H62" fill="none" stroke-width="7"/><circle cx="-48" cy="-35" r="7"/><circle cy="-58" r="8"/><circle cx="49" cy="-35" r="7"/>',
  moon: '<path d="M29-62C-14-61-44-29-40 11-36 48 1 69 37 49 7 50-15 25-14-4-13-33 6-54 29-62Z"/><path d="M37-42 44-25 62-18 44-11 37 7 30-11 12-18 30-25Z"/>',
  comet: '<path d="M26-54C58-34 59 9 26 34-8 60-48 34-43-4-40-35-3-65 26-54Z"/><path d="M-15 14-77 68-36-1M-2 25-49 76-20 8" fill="none" stroke-width="7"/><circle cx="17" cy="-13" r="11"/>',
  fortress: '<path d="M-57 52V-22L-34-42-11-22 0-48 11-22 34-42 57-22V52Z"/><path d="M-19 52V12Q0-8 19 12V52M-42-2H-25M25-2H42" fill="none" stroke-width="5"/>',
  thorn: '<path d="M0-67 14-20 55-44 27-5 68 9 20 18 32 62 0 29-32 62-20 18-68 9-27-5-55-44-14-20Z"/><circle r="15"/>'
};
function hash(value) {
  return Array.from(String(value)).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 17);
}
function motifFor(key) {
  const id = String(key).toLowerCase().replace(/^card-/, '');
  if (/witch|moon|eclipse|oracle|comet|star|nova|meteor|astral/.test(id)) return /comet|meteor|nova/.test(id) ? 'comet' : /eclipse|moon/.test(id) ? 'moon' : 'rune';
  if (/knight|aegis|rampart|bastion|shield|ward|guard|bulwark|armor/.test(id)) return /thorn|riposte|counter/.test(id) ? 'thorn' : /rampart|bastion/.test(id) ? 'fortress' : 'shield';
  if (/hammer|heavy|crush|execution|force/.test(id)) return 'hammer';
  if (/soul|drain|harvest|mend|siphon|phoenix/.test(id)) return 'soul';
  if (/eye|focus|insight|study|trance|meditat|weakness|hex/.test(id)) return 'eye';
  if (/rune|rhythm|sigil|brand/.test(id)) return 'rune';
  if (/slash|sweep|riposte|duelist|strike|oathfire|warpath/.test(id)) return 'blade';
  if (/spark|quick|cyclone|rain|fall/.test(id)) return 'spark';
  if (/flame|fire|inferno|ember|cinder|wildfire|kindle|flare/.test(id)) return 'flame';
  if (/thorn|counter/.test(id)) return 'thorn';
  if (/crown|oath/.test(id)) return 'crown';
  return 'rune';
}
function paletteFor(id, motif) {
  if (/^card-knight/.test(id)) return PALETTES.knight;
  if (/^card-witch/.test(id)) return PALETTES.witch;
  if (motif === 'soul' || motif === 'moon') return PALETTES.soul;
  if (motif === 'shield' || motif === 'fortress' || motif === 'hammer') return PALETTES.steel;
  if (motif === 'rune' || motif === 'eye' || motif === 'comet') return PALETTES.arcane;
  return PALETTES.flame;
}
export function renderCardArt(key = 'card-default') {
  const id = String(key), seed = hash(id), motif = motifFor(id), palette = paletteFor(id, motif);
  const [base, deep, glow, light] = palette;
  const shape = MOTIFS[motif] || MOTIFS.rune;
  const angle = (seed % 13) - 6;
  const stars = Array.from({ length: 13 }, (_, i) => {
    const x = ((seed * (i + 5) * 17) % 180) + 20;
    const y = ((seed * (i + 7) * 11) % 145) + 18;
    const radius = 1 + ((seed + i * 3) % 3);
    return '<circle cx="' + x + '" cy="' + y + '" r="' + radius + '" fill="' + light + '" opacity=".48"/>';
  }).join('');
  const uid = 'card-art-' + seed;
  return '<svg class="card-illustration" viewBox="0 0 220 190" role="img" aria-label="卡牌主题插画" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="' + uid + '-glow" cx="50%" cy="44%" r="62%"><stop stop-color="' + glow + '" stop-opacity=".82"/><stop offset="1" stop-color="' + base + '" stop-opacity="0"/></radialGradient><linearGradient id="' + uid + '-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + light + '"/><stop offset=".48" stop-color="' + glow + '"/><stop offset="1" stop-color="' + deep + '"/></linearGradient><pattern id="' + uid + '-grain" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9 9 0" stroke="' + light + '" stroke-opacity=".07" stroke-width="1"/></pattern></defs><rect width="220" height="190" fill="' + base + '"/><rect width="220" height="190" fill="url(#' + uid + '-glow)"/><path d="M0 0H220V190H0Z" fill="url(#' + uid + '-grain)"/><path d="M14 14H206V176H14Z" fill="none" stroke="' + light + '" stroke-opacity=".34" stroke-width="1.4"/><path d="M22 28Q110 -2 198 28M22 162Q110 192 198 162" fill="none" stroke="' + glow + '" stroke-opacity=".42" stroke-width="2"/><g>' + stars + '</g><g transform="translate(110 91) rotate(' + angle + ')" fill="url(#' + uid + '-metal)" stroke="' + light + '" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" filter="drop-shadow(0 8px 7px #0009)">' + shape + '</g><circle cx="110" cy="91" r="76" fill="none" stroke="' + light + '" stroke-opacity=".16" stroke-width="1" stroke-dasharray="3 8"/><path d="M18 182H202" stroke="' + light + '" stroke-opacity=".38" stroke-width="2"/><path d="M18 8 28 18M202 8 192 18M18 182 28 172M202 182 192 172" stroke="' + light + '" stroke-width="2" opacity=".65"/></svg>';
}
