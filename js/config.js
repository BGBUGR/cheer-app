'use strict';
/* 운영 설정 층: 서버의 설정을 앱의 규칙 값에 적용함. 저장은 관리자 함수로만 되고 서버가 값을 다시 확인함 */
const Config = (() => {
  const base = { levelExp: LEVEL_EXP, pass: PASS, cfg: JSON.parse(JSON.stringify(CFG)), stages: STAGES.map(s => s[2]), titles: TITLES.map(t => t[3]), dayCap: 500, readGap: 15 };
  const fixed = TITLES.map(t => !t[1].includes(String(t[3])) || t[1].includes('전체')), imgs = {}, sent = new Set(); let cur = { ...base, notice: '', products: [] }, ver = 0;
  const urlOk = v => typeof v === 'string' && v.length < 400000 && /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v), copy = o => JSON.parse(JSON.stringify(o));
  const apply = (d, v) => { cur = { ...cur, ...copy(d) }; ver = v; LEVEL_EXP = d.levelExp; PASS = d.pass; for (const k in CFG) CFG[k] = [...d.cfg[k]]; STAGES.forEach((s, i) => { s[2] = d.stages[i]; }); TITLES.forEach((t, i) => { if (t[3] !== d.titles[i]) t[1] = t[1].replace(String(t[3]), String(d.titles[i])); t[3] = d.titles[i]; }); };
  return {
    apply, get: () => copy(cur), base: () => copy(base), ver: () => ver, fixed: i => fixed[i], clean: o => o, pic: k => imgs[k] || '', pics: () => Api.pics(), stagePic: (k, u) => { if (urlOk(u)) imgs[k] = u; },
    async loadPics() { for (const [k, u] of Object.entries(await Net.rpc('shop_pics'))) if (urlOk(u)) { imgs[k] = u; sent.add(k); } },
    async loadProducts() { cur.products = await Net.rpc('admin_products'); },
    async save(o) {
      const n = (v, d) => v === '' || v == null ? d : Number(v), c = copy(o); for (const k of ['levelExp', 'pass', 'dayCap', 'readGap']) c[k] = n(c[k], -1); for (const k in c.cfg) c.cfg[k] = c.cfg[k].map(v => n(v, -1)); c.stages = c.stages.map(v => n(v, -1)); c.titles = c.titles.map(v => n(v, -1));
      c.products = c.products.map(p => ({ id: p.id, name: String(p.name).trim(), cat: +p.cat, price: n(p.price, -1), img: p.img, stock: n(p.stock, null), out: !!p.out, on: p.on !== false, from: p.from || '', to: p.to || '' }));
      for (const k of new Set(c.products.map(p => p.img))) if (k.startsWith('x:') && imgs[k] && !sent.has(k)) { await Net.rpc('admin_pic', { p_key: k, p_data: imgs[k] }); sent.add(k); }
      const r = await Net.rpc('admin_save', { p: c }); const { products, ...d } = c; apply(d, r.ver); await this.loadProducts();
    }
  };
})();
