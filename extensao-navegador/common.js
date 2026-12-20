/* Funções compartilhadas entre a página (content.js) e o popup (popup.js). */
/* eslint-disable no-unused-vars */
var SFA = (() => {
  'use strict';

  const STEAMID_OFFSET = 76561197960265728n;
  const KEY_LIST = 'archived';
  const KEY_PAUSED = 'paused';
  const KEY_HIDE_BLOCK = 'hideFriendsBlock';
  const KEY_HIDE_INGAME = 'hideInGamePanel';

  /** Converte qualquer forma de ID (accountid, SteamID64, "s7656...") para accountid (texto). */
  function toAccountId(value) {
    if (value == null) return null;
    let v = String(value).trim();
    if (/^s\d+$/i.test(v)) v = v.slice(1);
    if (!/^\d+$/.test(v)) return null;
    if (v.length >= 16) {
      try {
        const id = BigInt(v) - STEAMID_OFFSET;
        return id > 0n ? id.toString() : null;
      } catch (e) {
        return null;
      }
    }
    return v === '0' ? null : v;
  }

  function toSteamId64(accountId) {
    try {
      return (BigInt(accountId) + STEAMID_OFFSET).toString();
    } catch (e) {
      return null;
    }
  }

  /** "https://steamcommunity.com/id/Fulano/" -> "id/fulano"; "/profiles/7656..." -> "profiles/7656...". */
  function profilePath(href, base) {
    if (!href) return null;
    try {
      const u = new URL(href, base || 'https://steamcommunity.com/');
      if (!/(^|\.)steamcommunity\.com$/i.test(u.hostname)) return null;
      const m = u.pathname.match(/^\/(id|profiles)\/([^/?#]+)/i);
      if (!m) return null;
      return m[1].toLowerCase() + '/' + decodeURIComponent(m[2]).toLowerCase();
    } catch (e) {
      return null;
    }
  }

  /** Lê o que o usuário digitou no popup: link do perfil, SteamID64 ou nome personalizado. */
  function parseUserInput(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    if (/^\d{5,}$/.test(t)) {
      const acc = toAccountId(t);
      return acc ? { accountid: acc, path: null } : null;
    }
    let path = profilePath(t.includes('://') ? t : (/^(id|profiles)\//i.test(t) ? 'https://steamcommunity.com/' + t : null));
    if (!path && /^[A-Za-z0-9_-]{2,64}$/.test(t)) path = 'id/' + t.toLowerCase();
    if (!path) return null;
    const rec = { accountid: null, path };
    if (path.startsWith('profiles/')) rec.accountid = toAccountId(path.slice(9));
    return rec;
  }

  function recordKey(rec) {
    return rec.accountid ? 'a:' + rec.accountid : 'p:' + rec.path;
  }

  /** Monta os conjuntos usados para comparar rapidamente. */
  function buildIndex(list) {
    const ids = new Set();
    const paths = new Set();
    for (const r of list || []) {
      if (r.accountid) {
        ids.add(String(r.accountid));
        const sid = toSteamId64(r.accountid);
        if (sid) paths.add('profiles/' + sid);
      }
      if (r.path) {
        paths.add(r.path);
        if (r.path.startsWith('profiles/')) {
          const acc = toAccountId(r.path.slice(9));
          if (acc) ids.add(acc);
        }
      }
    }
    return { ids, paths };
  }

  function sameFriend(a, b) {
    return (a.accountid && b.accountid && String(a.accountid) === String(b.accountid)) ||
      (a.path && b.path && a.path === b.path);
  }

  async function load() {
    const data = await chrome.storage.local.get([KEY_LIST, KEY_PAUSED, KEY_HIDE_BLOCK, KEY_HIDE_INGAME]);
    return {
      list: Array.isArray(data[KEY_LIST]) ? data[KEY_LIST] : [],
      paused: !!data[KEY_PAUSED],
      hideBlock: data[KEY_HIDE_BLOCK] !== false, // ligado por padrão
      hideInGame: data[KEY_HIDE_INGAME] !== false, // ligado por padrão
    };
  }

  async function saveList(list) {
    await chrome.storage.local.set({ [KEY_LIST]: list });
  }

  /** Adiciona (ou completa) um amigo arquivado. */
  async function archive(rec) {
    const { list } = await load();
    const existing = list.find((r) => sameFriend(r, rec));
    if (existing) {
      existing.accountid = existing.accountid || rec.accountid || null;
      existing.path = existing.path || rec.path || null;
      existing.name = rec.name || existing.name;
      existing.avatar = rec.avatar || existing.avatar;
    } else {
      list.push({
        accountid: rec.accountid || null,
        path: rec.path || null,
        name: rec.name || '',
        avatar: rec.avatar || '',
        addedAt: Date.now(),
      });
    }
    await saveList(list);
  }

  async function unarchive(rec) {
    const { list } = await load();
    await saveList(list.filter((r) => !sameFriend(r, rec)));
  }

  return {
    KEY_LIST, KEY_PAUSED, KEY_HIDE_BLOCK, KEY_HIDE_INGAME,
    toAccountId, toSteamId64, profilePath, parseUserInput, recordKey,
    buildIndex, sameFriend, load, saveList, archive, unarchive,
  };
})();
