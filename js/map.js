'use strict';
/* 월드맵: 첨부된 지도 이미지 위에 학습 지점을 길을 따라 올리고 확대·축소·이동을 처리. 학습 기록은 모름 */
const WorldMap = (() => {
  const W = 1024, H = 1536;
  /* 길의 중심선. bible: 성경 1독 지도(world.webp), rev: 계시록 암송 지도(revelation.webp) */
  const ROAD = { bible: [[185, 1385], [200, 1335], [215, 1295], [290, 1290], [345, 1275], [378, 1240], [375, 1200], [340, 1170], [290, 1150], [240, 1125], [222, 1095], [238, 1065], [262, 1040], [235, 1005], [195, 975], [183, 945], [200, 915], [240, 900], [300, 897], [370, 892], [440, 890], [500, 878], [530, 855], [530, 825], [510, 790], [493, 760], [500, 735], [530, 718], [590, 708], [650, 700], [700, 685], [735, 655], [732, 625], [700, 600], [660, 583], [650, 565], [670, 550], [710, 535], [735, 510], [735, 480], [705, 460], [655, 452], [605, 440], [578, 420], [585, 395], [625, 380], [670, 370], [702, 350], [700, 330], [715, 315], [760, 300], [780, 280], [800, 250], [818, 228]], rev: [[448, 1485], [452, 1430], [420, 1370], [383, 1320], [398, 1280], [442, 1248], [500, 1220], [565, 1180], [594, 1142], [588, 1108], [555, 1076], [500, 1046], [425, 1030], [370, 1022], [377, 992], [420, 967], [495, 951], [570, 931], [627, 904], [654, 865], [642, 836], [605, 816], [545, 799], [470, 779], [385, 756], [344, 730], [366, 706], [425, 685], [480, 666], [530, 658], [582, 652], [612, 630], [598, 610], [545, 590], [482, 571], [464, 551], [498, 534], [565, 516], [610, 492], [614, 470], [592, 446], [545, 426], [518, 404], [532, 380], [564, 354], [558, 320]] };
  const path = Object.fromEntries(Object.entries(ROAD).map(([k, P]) => { const L = [0]; P.slice(1).forEach((p, i) => L.push(L[i] + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]))); return [k, { P, L, len: L[L.length - 1] }]; }));
  const points = (n, kind) => { const { P, L, len } = path[kind]; return Array.from({ length: n }, (_, k) => { const d = len * k / (n - 1); let i = 1; while (i < L.length - 1 && L[i] < d) i++; const t = (d - L[i - 1]) / (L[i] - L[i - 1]); return P[i - 1].map((v, a) => v + (P[i][a] - v) * t); }); };
  /* 돌 모양 지점: 상태별 색으로 작은 픽셀 그림을 만듦 */
  const stone = (face, rim, edge) => {
    const c = document.createElement('canvas'); c.width = 22; c.height = 22; const g = c.getContext('2d');
    const disc = (col, r, dy) => { g.fillStyle = col; for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) if ((x - 10.5) ** 2 + (y - 9.5 - dy) ** 2 <= r * r) g.fillRect(x, y, 1, 1); };
    disc(edge, 10.4, 1.5); disc(edge, 10.4, 0); disc(rim, 9.3, 1.2); disc(face, 9.3, -.4); g.fillStyle = '#ffffff70'; g.fillRect(6, 2, 7, 1); g.fillRect(4, 3, 3, 1); g.fillRect(3, 4, 1, 2); return `url(${c.toDataURL()})`;
  };
  let skins;
  /* box 안에 .plane(1024×1536)이 있고 지점은 [data-x][data-y] 요소. spacing은 지점 간격(지도 px) */
  const mount = (box, { count, at, zoom, kind }) => {
    if (!skins) { skins = { none: stone('#DDD6C9', '#B9AE9C', '#6F6353'), some: stone('#FBCB3E', '#DE9D1D', '#80500F'), done: stone('#97CF58', '#63A033', '#35611F'), due: stone('#F7A044', '#D3702A', '#81400F') }; const r = document.documentElement.style; Object.entries(skins).forEach(([k, v]) => r.setProperty('--st-' + k, v)); }
    const plane = box.querySelector('.plane'), gap = kind === 'rev' ? 74 : path[kind].len / (count - 1) /* 계시록 길은 굽이가 많아 실제로 가장 가까운 지점 간격을 기준으로 함 */; let s = zoom, tx = 0, ty = 0, vw = 0, vh = 0;
    const min = () => Math.max(vw / W, vh / H), max = 2.2;
    const apply = () => {
      s = Math.min(max, Math.max(min(), s)); tx = Math.min(0, Math.max(vw - W * s, tx)); ty = Math.min(0, Math.max(vh - H * s, ty));
      const ds = Math.min(46, Math.max(11, gap * s * .94));
      plane.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; plane.style.setProperty('--k', 1 / s); plane.style.setProperty('--ds', ds + 'px');
      box.dataset.z = ds < 25 ? 0 : gap * s < 38 ? 1 : 2;
    };
    const zoomAt = (f, x = vw / 2, y = vh / 2) => { const o = s; s = Math.min(max, Math.max(min(), s * f)); tx = x - (x - tx) * s / o; ty = y - (y - ty) * s / o; apply(); };
    const center = (x, y, z = s) => { s = Math.min(max, Math.max(min(), z)); tx = vw / 2 - x * s; ty = vh * .56 - y * s; apply(); };
    const size = first => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const cx = (vw / 2 - tx) / s, cy = (vh / 2 - ty) / s; vw = w; vh = h; first ? center(...at) : (tx = vw / 2 - cx * s, ty = vh / 2 - cy * s, apply()); };
    const pts = new Map(); let moved = 0, dist = 0;
    const pos = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    box.addEventListener('pointerdown', e => { if (e.target.closest('.mctl')) return; pts.set(e.pointerId, pos(e)); if (pts.size === 1) moved = 0; dist = 0; });
    box.addEventListener('pointermove', e => {
      const o = pts.get(e.pointerId); if (!o) return; const n = pos(e); pts.set(e.pointerId, n);
      if (pts.size === 1) { moved += Math.hypot(n[0] - o[0], n[1] - o[1]); if (moved > 6) { box.setPointerCapture?.(e.pointerId); tx += n[0] - o[0]; ty += n[1] - o[1]; apply(); } }
      else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; if (dist) zoomAt(d / dist, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); dist = d; }
    });
    const up = e => { pts.delete(e.pointerId); dist = 0; };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('click', e => { if (moved > 6 && !e.target.closest('.mctl')) { e.stopPropagation(); e.preventDefault(); } }, true);
    box.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * .0015), ...pos(e)); }, { passive: false });
    const ro = new ResizeObserver(() => box.isConnected ? size(!vw) : ro.disconnect()); ro.observe(box); size(true);
    return { zoomAt, center, far: () => box.dataset.z === '0', state: () => ({ s, tx, ty }) };
  };
  return { points, mount };
})();
