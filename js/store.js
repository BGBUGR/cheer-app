'use strict';
/* 저장 층: 문서 단위로 LocalStorage와 IndexedDB에 함께 저장.
   LocalStorage는 입력 즉시(강제 종료 대비), IndexedDB는 큰 용량과 사진용.
   불러올 때는 둘 중 나중에 저장된 쪽을 사용 */
const Store = (() => {
  const LK = 'dambi2:', wait = {}, last = {};
  let dbp = null;
  const idb = () => dbp ??= new Promise(ok => {
    try {
      const q = indexedDB.open('dambi-kingdom', 1);
      q.onupgradeneeded = () => { q.result.createObjectStore('doc'); q.result.createObjectStore('blob'); };
      q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => ok(null);
    } catch (e) { ok(null); }
  });
  const tx = async (name, mode, f) => {
    const d = await idb(); if (!d) return;
    return new Promise(ok => { try { const t = d.transaction(name, mode), q = f(t.objectStore(name)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => ok(); } catch (e) { ok(); } });
  };
  const ls = k => { try { return JSON.parse(localStorage.getItem(LK + k)); } catch (e) { return null; } };
  const put = k => { clearTimeout(wait[k]); delete wait[k]; return tx('doc', 'readwrite', s => s.put(JSON.parse(last[k]), k)); };
  const flush = () => Object.keys(wait).forEach(put);
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  return {
    async load(k) { const a = ls(k), b = await tx('doc', 'readonly', s => s.get(k)); return !a ? b ?? null : !b || a.at >= b.at ? a : b; },
    save(k, doc) {
      doc.at = Date.now(); last[k] = JSON.stringify(doc);
      try { localStorage.setItem(LK + k, last[k]); } catch (e) { }
      clearTimeout(wait[k]); wait[k] = setTimeout(() => put(k), 300);
    },
    flush,
    drop(k) { clearTimeout(wait[k]); delete wait[k]; delete last[k]; try { localStorage.removeItem(LK + k); } catch (e) { } return tx('doc', 'readwrite', s => s.delete(k)); },
    putBlob: (id, blob) => tx('blob', 'readwrite', s => s.put(blob, id)),
    getBlob: id => tx('blob', 'readonly', s => s.get(id)),
    delBlob: id => tx('blob', 'readwrite', s => s.delete(id)),
    clearBlobs: () => tx('blob', 'readwrite', s => s.clear())
  };
})();
const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
