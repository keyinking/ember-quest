/* Illustrated card scenes: each card id selects a semantic composition, while hero ownership selects its visual language. */
const PALETTES = {
  knight: { sky:"#171b26", deep:"#3d2528", mid:"#a64f35", glow:"#efad63", light:"#ffe3ad", accent:"#7c9ba6" },
  witch: { sky:"#15152b", deep:"#30204f", mid:"#704c9d", glow:"#c18bea", light:"#f0ddff", accent:"#70cbd1" },
  neutral: { sky:"#18212a", deep:"#263d4a", mid:"#527c82", glow:"#9bd0c5", light:"#e1f4e7", accent:"#d1ad73" }
};
const SCENES = {
  blade: '<path d="M107 24 123 87 116 127 105 151 94 127 91 87Z" fill="url(#metal)" stroke="currentColor" stroke-width="2"/><path d="m87 111 36-5 17 15-35 18-35-18Z" fill="#704331" stroke="currentColor" stroke-width="3"/><path d="M105 137v29m-24-7h48" stroke="#e8c18a" stroke-width="8" stroke-linecap="round"/><path d="m44 148 42-60m-28 82 53-76" stroke="#fff2c8" stroke-width="3" opacity=".8"/>',
  hammer: '<path d="M105 65 120 65 126 161 98 161Z" fill="url(#metal)" stroke="currentColor" stroke-width="3"/><path d="m48 39 111 0-9 48H58Z" fill="url(#metal)" stroke="currentColor" stroke-width="4"/><path d="m49 39 54-17 56 17" fill="none" stroke="#fff0c5" stroke-width="4"/><path d="m35 112 24-17m91 20 28-22" stroke="#ffc47b" stroke-width="4"/>',
  shield: '<path d="m105 24 61 25-8 63q-13 48-53 70-40-22-53-70l-8-63Z" fill="url(#metal)" stroke="currentColor" stroke-width="4"/><path d="m105 43 39 16-5 49q-10 31-34 46-24-15-34-46l-5-49Z" fill="#283d4b" stroke="#ffe2ad" stroke-width="3"/><path d="M105 58v79m-25-39h50" stroke="#f5d5a0" stroke-width="7"/>',
  eye: '<path d="M28 96q77-84 154 0-77 84-154 0Z" fill="#392e5d" stroke="currentColor" stroke-width="4"/><circle cx="105" cy="96" r="37" fill="url(#orb)" stroke="#f5dcff" stroke-width="3"/><circle cx="105" cy="96" r="15" fill="#17162c"/><circle cx="117" cy="82" r="8" fill="#fff"/><path d="M105 23v-14m0 188v-14M32 96H15m180 0h-17" stroke="#d7b6ff" stroke-width="3"/>',
  flame: '<path d="M104 177C40 147 53 89 88 50q-4 37 17 46 28-36 20-75 68 69 39 119-18 32-60 37Z" fill="url(#fire)" stroke="#ffd49a" stroke-width="3"/><path d="M105 158q-29-27 2-60 5 23 22 30 7 17-24 30Z" fill="#fff0bb"/><path d="M46 158q-13-20 4-37m108 40q22-18 12-39" fill="none" stroke="#ffbd74" stroke-width="4"/>',
  soul: '<circle cx="105" cy="96" r="59" fill="url(#orb)" stroke="currentColor" stroke-width="3"/><path d="M105 36q42 30 0 60-42 30 0 60m0-120q-42 30 0 60 42 30 0 60" fill="none" stroke="#f7e4ff" stroke-width="5"/><circle cx="105" cy="96" r="17" fill="#fff0d5"/><path d="M42 96q-22-34 4-54m122 108q22-34-4-54" fill="none" stroke="#d9b6ff" stroke-width="5"/>',
  slash: '<path d="M22 153Q83 38 192 31 121 83 22 153Z" fill="url(#metal)" stroke="currentColor" stroke-width="3"/><path d="m38 164 126-119m-145 78 101-98" stroke="#fff1c8" stroke-width="4"/><path d="m85 68 24-17 16 19-20 17Z" fill="#d18a52"/>',
  rune: '<circle cx="105" cy="96" r="65" fill="none" stroke="currentColor" stroke-width="7"/><circle cx="105" cy="96" r="47" fill="none" stroke="#f1d5ff" stroke-width="3" stroke-dasharray="5 7"/><path d="m105 24 15 54 55 18-55 18-15 54-15-54-55-18 55-18Z" fill="url(#orb)" stroke="currentColor" stroke-width="3"/><circle cx="105" cy="96" r="13" fill="#fff"/>',
  comet: '<path d="M126 36q48 18 33 68-14 48-67 38-45-9-35-54 9-43 69-52Z" fill="url(#orb)" stroke="currentColor" stroke-width="3"/><path d="M93 115 24 180l42-84m43 33-34 48" fill="none" stroke="#f4dfff" stroke-width="9" stroke-linecap="round"/><circle cx="135" cy="65" r="10" fill="#fff"/>',
  moon: '<path d="M140 25q-61 3-67 65-6 61 54 79-83 13-103-54Q3 48 72 20q34-14 68 5Z" fill="url(#orb)" stroke="currentColor" stroke-width="3"/><path d="m155 38 8 20 21 8-21 8-8 20-8-20-21-8 21-8Z" fill="#fff0c7"/><circle cx="52" cy="39" r="4" fill="#fff"/>',
  fortress: '<path d="M35 163V69l25-23 23 22 22-43 22 43 23-22 25 23v94Z" fill="url(#metal)" stroke="currentColor" stroke-width="4"/><path d="M85 163v-48q20-32 40 0v48M49 89h20m72 0h20" fill="none" stroke="#ffe4b4" stroke-width="5"/><path d="M22 171h166" stroke="#f4bd7d" stroke-width="5"/>',
  thorn: '<path d="m105 21 17 48 48-27-27 48 48 17-48 17 27 48-48-27-17 48-17-48-48 27 27-48-48-17 48-17-27-48 48 27Z" fill="url(#metal)" stroke="currentColor" stroke-width="3"/><circle cx="105" cy="105" r="23" fill="#542c3e" stroke="#ffe4b4" stroke-width="4"/>',
  crown: '<path d="m37 143 12-89 35 42 21-66 22 66 35-42 12 89Z" fill="url(#metal)" stroke="currentColor" stroke-width="4"/><path d="M37 155h137" stroke="#ffe4b4" stroke-width="8"/><circle cx="49" cy="54" r="8" fill="#fff0c7"/><circle cx="105" cy="30" r="9" fill="#fff0c7"/><circle cx="161" cy="54" r="8" fill="#fff0c7"/>'
};
function hash(value) { return Array.from(String(value)).reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,5381); }
function motifFor(id) {
  if (/comet|meteor|nova|starfall/.test(id)) return 'comet';
  if (/eclipse|moon|well/.test(id)) return 'moon';
  if (/hammer|heavy|crush|execution|force|sundering|bastion/.test(id)) return 'hammer';
  if (/thorn|riposte|counter/.test(id)) return 'thorn';
  if (/rampart|aegis|shield|ward|guard|bulwark|armor|fortress|ironwill|iron-will/.test(id)) return /rampart|bastion|fortress/.test(id) ? 'fortress' : 'shield';
  if (/soul|drain|harvest|mend|siphon|phoenix|cinder-soul/.test(id)) return 'soul';
  if (/eye|focus|insight|study|trance|meditat|weakness|hex|oracle/.test(id)) return 'eye';
  if (/rune|rhythm|sigil|brand/.test(id)) return 'rune';
  if (/slash|sweep|duelist|strike|oathfire|warpath|blade/.test(id)) return 'blade';
  if (/spark|quick|cyclone|rain|fall/.test(id)) return 'comet';
  if (/flame|fire|inferno|ember|cinder|wildfire|kindle|flare/.test(id)) return 'flame';
  if (/crown|oath/.test(id)) return 'crown';
  return 'rune';
}
export function renderCardArt(key='card-default', card=null) {
  const id=String(key).toLowerCase().replace(/^card-/,'');
  const artKey=String(card?.art || '').toLowerCase();
  const hero=card?.hero || (id.startsWith('knight')?'knight':id.startsWith('witch')?'witch':'neutral');
  const p=PALETTES[PALETTES[hero] ? hero : 'neutral'];
  const motif=motifFor(artKey || id), seed=hash(id+'-'+artKey), uid='art-'+seed.toString(36);
  const scene=SCENES[motif], sparks=Array.from({length:18},(_,i)=>{
    const x=(seed*(i+11)*17)%210+5, y=(seed*(i+7)*13)%180+5, r=1+(seed+i*5)%3;
    return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+p.light+'" opacity="'+(.22+(i%4)*.12)+'"/>';
  }).join('');
  const slash=id.includes('knight')?'<path d="M12 174Q75 143 115 4" stroke="'+p.glow+'" stroke-width="5" opacity=".7" fill="none"/>':'';
  return '<svg class="card-illustration" data-art-theme="'+hero+'" data-art-scene="'+motif+'" viewBox="0 0 220 190" role="img" aria-label="卡牌场景插画" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="'+uid+'-sky" x2="0" y2="1"><stop stop-color="'+p.sky+'"/><stop offset=".65" stop-color="'+p.deep+'"/><stop offset="1" stop-color="#0d1019"/></linearGradient><linearGradient id="'+uid+'-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+p.light+'"/><stop offset=".45" stop-color="'+p.glow+'"/><stop offset="1" stop-color="'+p.mid+'"/></linearGradient><radialGradient id="'+uid+'-orb"><stop stop-color="#fff"/><stop offset=".35" stop-color="'+p.light+'"/><stop offset="1" stop-color="'+p.mid+'"/></radialGradient><linearGradient id="'+uid+'-fire" x2="0" y2="1"><stop stop-color="#fff4bd"/><stop offset=".4" stop-color="'+p.glow+'"/><stop offset="1" stop-color="'+p.mid+'"/></linearGradient></defs><rect width="220" height="190" fill="url(#'+uid+'-sky)"/><path d="M0 151 38 118l27 23 39-54 34 48 35-38 47 49v44H0Z" fill="#090d17" opacity=".72"/><path d="M0 168Q52 145 104 166t116 0v24H0Z" fill="'+p.deep+'"/><g fill="'+p.light+'" opacity=".55">'+sparks+'</g><g style="color:'+p.light+'" stroke-linejoin="round" stroke-linecap="round">'+scene+'</g>'+slash+'<circle cx="110" cy="94" r="82" fill="none" stroke="'+p.accent+'" stroke-opacity=".24" stroke-width="2"/><path d="M14 14h18M14 14v18m174-18h-18m18 0v18M14 176h18m-18 0v-18m174 18h-18m18 0v-18" fill="none" stroke="'+p.light+'" stroke-width="2" opacity=".7"/></svg>';
}
