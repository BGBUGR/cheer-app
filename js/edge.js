'use strict';
/* 화면 맨 위(시계가 있는 줄)를 앱 배경색으로 이어 채움.
   아이폰은 그 줄을 맨 위에 고정된 요소의 배경색이나 body의 배경색으로 칠하고, 안드로이드와 예전 아이폰은 theme-color를 씀.
   색이 없으면 흰색이 되고 경계가 흐려지므로, 화면이 바뀔 때마다 그 화면의 맨 위 색을 세 곳에 함께 넣음 */
{
const $ = id => document.getElementById(id), strip = $('edge'), app = $('app'), meta = document.querySelector('meta[name=theme-color]');
const SKY = '#6DBBFD', IVORY = '#FFF8E8', HEDGE = '#2F5A2F', SPLASH = '#2996FB', GATE = '#E3EDEB', BORN = '#AED1D2', ROOM = { baby: '#5E2910', student: '#C0976F', bronze: '#AF815F', silver: '#B39E97', gold: '#DBA85A', king: '#BC8059' };
/* 어두운 막(#2B190E, 80%)이 덮였을 때의 색 */
const dim = c => '#' + [0x2B, 0x19, 0x0E].map((d, i) => Math.round(d * .8 + parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * .2).toString(16).padStart(2, '0')).join('');
const color = () => {
  const g = $('gate'); if (g.classList.contains('open')) { const c = g.classList.contains('splash') ? SPLASH : g.classList.contains('full') ? BORN : GATE; return document.querySelector('.gpop') ? dim(c) : c; }
  if ($('full').classList.contains('open')) return IVORY;
  const c = app.classList.contains('v-home') ? SKY : app.classList.contains('v-castle') ? ROOM[app.querySelector('.rm')?.getAttribute('style').match(/c\/(\w+)\.webp/)?.[1]] || IVORY : IVORY;
  return $('modal').classList.contains('open') ? dim(c) : c;
};
let now = '', t = 0;
const paint = () => { t = 0; const wide = app.offsetWidth < innerWidth - 1, c = wide ? HEDGE : color(); strip.hidden = wide; if (c === now) return; now = c; strip.style.backgroundColor = document.body.style.backgroundColor = c; meta.content = c; };
const later = () => { if (!t) t = setTimeout(paint, 0); };
new MutationObserver(later).observe(app, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); addEventListener('resize', later); paint();
}
