/* Deterministic, scalable card-specific SVG artwork. Each card ID gets its own composition. */
const PALETTES = [
  ['#321d29','#b84e3e','#ffd18a'],['#182d3a','#4d9b9b','#d7f0df'],['#2c2040','#9a6cc2','#f1c8e8'],
  ['#3b2920','#bd8450','#f7dfaa'],['#202b38','#6d91b8','#e2edff'],['#342039','#c35f79','#ffe0bd'],
  ['#172e2b','#4f9b77','#d4f0b5'],['#302b20','#b9a15c','#fff0b4']
];
const FORMS = [
 '<path d="M0-66 12-15 4 40-8 62-17 8Z"/><path d="m-9 13 18 0 13 14-17 8-18-8Z" opacity=".75"/>',
 '<path d="M0-70 48-42 39 25Q22 57 0 70-22 57-39 25L-48-42Z"/><path d="M0-48 24-32 19 19 0 44-19 19-24-32Z" opacity=".65"/>',
 '<path d="M0 64C-62 25-49-26-8-65-8-26 31-34 21-72 78-15 50 37 0 64Z"/><path d="M0 44C-25 16-6-9 7-27 5 0 35 13 0 44Z" opacity=".7"/>',
 '<circle r="52" fill="none" stroke-width="7"/><circle r="34" fill="none" stroke-width="3"/><path d="M0-67 15-15 67 0 15 15 0 67-15 15-67 0-15-15Z"/>',
 '<path d="M-58 0Q-38-52 0-52T58 0Q38 52 0 52T-58 0Z"/><circle r="21"/><circle r="8" fill="#fff2d1"/>',
 '<path d="M-55 40-42-38-8-10 0-63 15-12 48-42 36 8 63 28 14 25 0 62-14 25Z"/>',
 '<path d="M-52 42-35-43 0-18 35-43 52 42 0 22Z"/><path d="M-22 12 0-32 22 12 0 34Z" opacity=".65"/>',
 '<path d="M-58 35-40-42-10-18 0-60 14-15 43-44 58 35 0 55Z"/><path d="M-18 0 0-25 18 0 0 25Z" opacity=".7"/>'
];
const ORNAMENTS = [
 '<path d="M-88-52Q0-102 88-52M-88 52Q0 102 88 52" fill="none" stroke-width="2"/>',
 '<path d="M-78 0H78M0-78V78M-55-55 55 55M55-55-55 55" fill="none" stroke-width="2"/>',
 '<path d="M-70-35Q0-80 70-35M-70 35Q0 80 70 35" fill="none" stroke-width="3"/>',
 '<path d="M-72-62 72 62M72-62-72 62" fill="none" stroke-width="2" stroke-dasharray="5 7"/>'
];
export function renderCardArt(key='card-default'){
 const seed=Array.from(String(key)).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,17);
 const p=PALETTES[seed%PALETTES.length], form=FORMS[(seed>>>3)%FORMS.length], ornament=ORNAMENTS[(seed>>>6)%ORNAMENTS.length];
 const angle=(seed%17)-8, stars=Array.from({length:7},(_,i)=>{const x=((seed*(i+3)*13)%150)-75,y=((seed*(i+5)*19)%120)-60,r=1+(seed+i)%3;return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+p[2]+'" opacity=".75"/>';}).join('');
 return '<svg class="card-illustration" viewBox="0 0 220 190" role="img" aria-label="卡牌专属插画" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="g'+seed+'"><stop stop-color="'+p[1]+'" stop-opacity=".9"/><stop offset="1" stop-color="'+p[0]+'" stop-opacity="0"/></radialGradient><linearGradient id="m'+seed+'" x2="1" y2="1"><stop stop-color="'+p[2]+'"/><stop offset="1" stop-color="'+p[1]+'"/></linearGradient></defs><rect width="220" height="190" fill="'+p[0]+'"/><circle cx="110" cy="92" r="100" fill="url(#g'+seed+')"/><g stroke="'+p[2]+'" opacity=".42">'+ornament+'</g>'+stars+'<g transform="translate(110 91) rotate('+angle+')" fill="url(#m'+seed+')" stroke="'+p[2]+'" stroke-width="3" stroke-linejoin="round">'+form+'</g><path d="M18 166Q110 139 202 166" fill="none" stroke="'+p[2]+'" stroke-width="2" opacity=".45"/></svg>';
}
