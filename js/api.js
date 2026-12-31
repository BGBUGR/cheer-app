'use strict';
/* 서비스 층: 길드 채팅, 포인트, 상점, 쿠폰. 포인트와 쿠폰은 읽기만 하고, 바꾸는 일은 모두 서버 함수가 함 */
const Api = (() => {
  let st = null, unread = 0, bal = 0, bg = 'cream', share = { all: 0, cards: 0 }, last = '', msgs = [], setBg = () => { }; const me = id => id === st.id ? 'me' : id;
  /* 기본 상품 14종의 그림 이름(관리자 화면의 그림 고르기용) */
  const PICS = ['iced_americano', 'convenience_3000', 'convenience_5000', 'oliveyoung_5000', 'tteokbokki', 'burger_set', 'pizza', 'chicken', 'deputy_cafe', 'leader_dinner', 'rest_day', 'part_leader_aegyo', 'deputy_butt_name', 'leader_dance'].map(k => 's/' + k);
  return {
    test: false, pics: () => PICS, init(s, o) { st = s; bal = s.balance; share = s.share; bg = o.bg || 'cream'; setBg = o.setBg; }, setBalance: n => { bal = n; },
    /* 새 대화, 요청, 포인트 변화를 가볍게 확인함. 대화가 바뀌었으면 chat이 true */
    async pulse() { const p = await Net.rpc('pulse'), chat = p.last !== last; last = p.last; unread = p.chat; bal = p.balance ?? bal; const req = p.reqs !== People.waiting(); People.setWaiting(p.reqs); return { chat, req, ver: p.ver }; },
    chat: {
      unread: () => unread, bg: () => bg, count: () => share, setBg: async k => { bg = k; setBg(k); }, async read() { if (unread) { unread = 0; Net.rpc('chat_seen').catch(() => { }); } },
      async list() { msgs = (await Net.rpc('chat_list')).map(m => { People.name(m.who, m.by); for (const r of m.re || []) People.name(r[0], r[3]); return { ...m, who: me(m.who), rx: Object.fromEntries(Object.entries(m.rx || {}).map(([e, a]) => [e, a.map(me)])), re: (m.re || []).map(([w, x, t]) => [me(w), x, t]) }; }); return msgs; }, last: () => msgs,
      async send(o) { const p = { x: o.x, s: o.s, card: o.card, vq: o.vq, img: o.img, reply: o.rq?.id }; try { await Net.rpc('chat_send', { p }); } catch (e) { throw Error((await Net.rpc('my_guild_info').catch(() => 1)) ? e.message : '길드에 들어가면 나눔을 쓸 수 있어요'); } share.all++; if (o.card && !o.vq) share.cards++; return (await Net.rpc('chat_after')).titles; },
      edit: (id, x) => Net.rpc('chat_edit', { p_id: id, p_x: x }), react: (id, e) => Net.rpc('chat_react', { p_id: id, p_emoji: e }), comment: (id, x) => Net.rpc('chat_comment', { p_id: id, p_x: x }),
      async remove(id) { const m = msgs.find(m => m.id === id); await Net.rpc('chat_remove', { p_id: id }); if (m?.img) Net.remove('chat', m.img); }
    },
    friends: { list: () => People.friends(), get: id => People.get(id) },
    wallet: { balance: () => bal, log: () => Net.rpc('my_points') },
    shop: {
      products: () => Net.rpc('shop_list'), coupons: () => Net.rpc('my_coupons'),
      async redeem(pid, reqId, price) { const c = await Net.rpc('redeem', { p_product: pid, p_price: price, p_request: reqId }); bal = c.balance; return c; }
    }
  };
})();
