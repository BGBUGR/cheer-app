'use strict';
/* 사람 층: 닉네임 검색과 중복 확인, 친구, 길드, 요청. 모든 확인과 저장은 서버가 함 */
const People = (() => {
  let my = () => '', wait = 0, seen = {}; const note = u => { if (u) { u.img = ''; seen[u.id] = u; } return u; };
  return {
    init: f => { my = f; }, get: id => seen[id], waiting: () => wait, setWaiting: n => { wait = n; }, forget: () => { seen = {}; wait = 0; }, name: (id, name) => { if (id && !seen[id]) seen[id] = { id, name: name || '알 수 없음', level: 1, title: -1 }; },
    async check(raw) { if (raw.trim() && raw.trim().replace(/\s+/g, ' ') === my().name) return { ok: true, same: true, name: my().name, why: '지금 쓰고 있는 닉네임이에요' }; return Net.rpc('check_name', { p_name: raw }); },
    async search(q) { return (await Net.rpc('search_users', { p_q: q })).map(note); },
    async friends() { return (await Net.rpc('friends')).map(note); },
    async requests() { const r = await Net.rpc('requests'); for (const l of [r.got, r.sent]) l.forEach(x => note(x.user)); wait = r.got.length; return r; },
    async askFriend(id) { return (await Net.rpc('ask_friend', { p_id: id })).r; }, askGuild: id => Net.rpc('invite_guild', { p_id: id }), info: async id => note(await Net.rpc('friend_info', { p_id: id })), unfriend: id => Net.rpc('unfriend', { p_id: id }),
    async answer(id, yes) { await Net.rpc('answer', { p_id: id, p_yes: yes }); wait = Math.max(0, wait - 1); }, cancel: id => Net.rpc('cancel_request', { p_id: id }),
    async guild() { const g = await Net.rpc('my_guild_info'); if (!g) return null; g.owner = g.owner === my().id ? 'me' : g.owner; g.members = g.members.map(m => m.id === my().id ? { ...m, me: true, id: 'me' } : note(m)); return g; },
    createGuild: name => Net.rpc('create_guild', { p_name: name }), renameGuild: name => Net.rpc('rename_guild', { p_name: name }), searchGuilds: q => Net.rpc('search_guilds', { p_q: q }), async askJoin(id) { return (await Net.rpc('ask_join', { p_guild: id })).r; }, ranks: () => Net.rpc('guild_ranks'),
    async joinGuild(code, move) { const r = await Net.rpc('join_guild', { p_code: code, p_move: !!move }); if (r.why) throw Error(r.why); return r.name; }, hall: async () => { const h = await Net.rpc('guild_hall'); if (h) h.members = h.members.map(m => m.id === my().id ? { ...m, me: true, id: 'me' } : note(m)); return h; }, crown: () => Net.rpc('guild_crown'), async hallHistory() { const l = await Net.rpc('hall_history'); for (const r of l) for (const w of r.winners) if (w.id) note(w); return l; }, leaveGuild: () => Net.rpc('leave_guild'), kick: id => Net.rpc('guild_kick', { p_id: id }), async newCode() { return (await Net.rpc('guild_new_code')).code; }
  };
})();
