'use strict';
/* 서버 연결 층: Supabase 로그인과 서버 함수 호출을 여기서만 함.
   앱에는 프로젝트 주소와 공개용(publishable) 키만 있음. 무엇을 할 수 있는지는 데이터베이스가 정함 */
const Net = (() => {
  /* 다른 사이트가 이 앱을 화면 속에 몰래 끼워 넣고 누르게 하는 것을 막음 */
  if (window.top !== window.self) { document.body.textContent = '이 앱은 직접 열어 주세요.'; throw Error('framed'); }
  if (!/^https?:\/\//.test(DAMBI_ENV.url) || !/^sb_publishable_/.test(DAMBI_ENV.key)) throw Error('서버 설정(env.js)이 비어 있거나 공개용 키가 아니에요');
  const DOMAIN = '@id.dambi.invalid', sb = supabase.createClient(DAMBI_ENV.url, DAMBI_ENV.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'dambi-auth' } });
  const LOST = '연결을 확인하고 다시 해 주세요'; let lost = () => { };
  const mail = id => String(id).trim().toLowerCase() + DOMAIN;
  /* 서버 함수 부르기. 서버가 사용자에게 보여 주라고 한 안내(P0001)만 그대로 보여 주고, 나머지는 자세한 내용을 감춤 */
  const rpc = async (f, args = {}) => {
    let r; try { r = await sb.rpc(f, args); } catch (e) { throw Error(LOST); } if (!r.error) return r.data;
    if (r.error.code === 'P0001') { if (r.error.hint === 'login') lost(); throw Error(r.error.message); } if (r.status === 401) lost(); throw Error(r.status ? '지금은 처리할 수 없어요. 잠시 뒤에 다시 해 주세요' : LOST);
  };
  const account = async (what, body = {}) => {
    const { data: { session } } = await sb.auth.getSession(); let r, d; try { r = await fetch(DAMBI_ENV.url + '/functions/v1/account', { method: 'POST', headers: { 'content-type': 'application/json', apikey: DAMBI_ENV.key, ...(session ? { authorization: 'Bearer ' + session.access_token } : {}) }, body: JSON.stringify({ do: what, ...body }) }); d = await r.json(); } catch (e) { throw Error(LOST); }
    if (!r.ok) throw Error(d?.message || LOST); return d;
  };
  const pics = {};
  return {
    rpc, account, onLost: f => { lost = f; }, sb,
    async session() { const { data } = await sb.auth.getSession(); return data.session; }, myId: async () => (await sb.auth.getSession()).data.session?.user.email?.split('@')[0] || '',
    async login(id, password) { const { error } = await sb.auth.signInWithPassword({ email: mail(id), password }); if (error) throw Error(error.status === 429 ? '여러 번 시도했어요. 잠시 뒤에 다시 해 주세요' : error.status ? '아이디 또는 비밀번호가 맞지 않아요' : LOST); },
    async logout(scope = 'local') { try { await sb.auth.signOut({ scope }); } catch (e) { } },
    /* 2단계 인증(관리자) */
    mfa: {
      async need() { const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); return data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2'; },
      async list() { const { data } = await sb.auth.mfa.listFactors(); return data?.totp || []; },
      async enroll() { const { data: l } = await sb.auth.mfa.listFactors(); for (const f of l?.all || []) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id }); const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: '담비의 왕국 관리자' }); if (error) throw Error('지금은 등록할 수 없어요'); return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret }; },
      async verify(factorId, code) { const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\D/g, '') }); if (error) throw Error('인증 번호가 맞지 않아요'); }
    },
    /* 비공개 사진: 로그인한 권한으로만 받아서 기기 안의 임시 주소로 보여 줌 */
    async photo(bucket, path, ver = '') { const k = `${bucket}/${path}?${ver}`; return pics[k] ??= sb.storage.from(bucket).download(path).then(({ data, error }) => { if (error) throw error; return URL.createObjectURL(data); }).catch(() => { delete pics[k]; return null; }); },
    async upload(bucket, path, blob) { const { error } = await sb.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: bucket === 'avatars', cacheControl: '0' }); if (error) throw Error('사진을 올리지 못했어요'); },
    async remove(bucket, path) { await sb.storage.from(bucket).remove([path]).catch(() => { }); }
  };
})();
