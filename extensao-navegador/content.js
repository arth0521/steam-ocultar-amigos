/* Esconde os amigos arquivados e coloca o botão "arquivar" nas listas de amigos. */
(() => {
  'use strict';
  if (window.__sfaLoaded) return;
  window.__sfaLoaded = true;

  // Blocos que representam UM amigo (ou uma publicação dele). O mais próximo é o que some.
  const CONTAINERS = [
    '.friendBlock',                 // "Amigos em jogo", amigos no perfil, membros de grupo
    '.friend_block_v2',             // página "Amigos" (lista completa)
    '.friend_block_holder',         // loja: "amigos que jogam"
    '.friend_block',                // loja / outros
    '.member_block',                // membros de grupo
    '.commentthread_comment',       // comentários feitos pelo amigo
    '.blotter_daily_rollup_line',   // linhas curtas do feed ("Fulano jogou X...")
    '.blotter_block',               // publicações do feed de atividades
    '.friendactivity_ctn',
    '.newmodal_content .friend',
  ].join(',');

  // Linhas onde aparece o botão de arquivar.
  const ROWS = ['.friendBlock', '.friend_block_v2', '.friend_block_holder', '.blotter_author_block'].join(',');

  const ICON_ARCHIVE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
    '<rect x="1.5" y="2.5" width="13" height="3.5" rx="0.8"/><path d="M2.8 6v7.2h10.4V6"/><path d="M6.2 9h3.6"/></svg>';
  const ICON_RESTORE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
    '<path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3 2.5V5h2.5"/></svg>';

  let index = { ids: new Set(), paths: new Set() };
  let paused = false;
  let hideBlock = false;
  let hideInGame = true;
  let myPath = null;

  // ---------- identificar quem é o amigo de um elemento ----------

  function ownIdentity(el) {
    const ids = [];
    const paths = [];
    for (const attr of ['data-miniprofile', 'data-steamid']) {
      const acc = SFA.toAccountId(el.getAttribute(attr));
      if (acc) ids.push(acc);
    }
    const link = el.closest('a[href]');
    if (link) {
      const p = SFA.profilePath(link.getAttribute('href'), location.href);
      if (p) paths.push(p);
    }
    return { ids, paths };
  }

  function rowIdentity(row) {
    const id = ownIdentity(row);
    if (!id.ids.length) {
      const mp = row.querySelector('[data-miniprofile],[data-steamid]');
      if (mp) id.ids.push(...ownIdentity(mp).ids);
    }
    if (!id.paths.length) {
      for (const a of row.querySelectorAll('a[href]')) {
        const p = SFA.profilePath(a.getAttribute('href'), location.href);
        if (p) { id.paths.push(p); break; }
      }
    }
    return id;
  }

  function isArchived(identity) {
    return identity.ids.some((i) => index.ids.has(i)) || identity.paths.some((p) => index.paths.has(p));
  }

  // ---------- esconder ----------

  function hideMatches(root) {
    if (paused || (!index.ids.size && !index.paths.size)) return;
    const els = root.querySelectorAll('[data-miniprofile],[data-steamid],' + ROWS);
    for (const el of els) {
      if (el.classList.contains('sfa-hidden')) continue;
      const identity = el.matches(ROWS) ? rowIdentity(el) : ownIdentity(el);
      if (!isArchived(identity)) continue;
      const target = el.closest(CONTAINERS) || el;
      target.classList.add('sfa-hidden');
    }
  }

  // Bloco inteiro "Amigos que jogam / Amigos que também usam" nas páginas de jogos (opção do popup).
  const FRIENDS_BLOCK_INNER = '.friend_blocks_twoxtwo, .friend_blocks_row, .friend_blocks_grid, #friend_block_container, .friendactivity_ctn';
  function hideFriendsBlocks(root) {
    if (!hideBlock) return;
    for (const el of root.querySelectorAll(FRIENDS_BLOCK_INNER)) {
      const block = el.closest('.block, .game_area_friends, .gamehub_friends, .rightcol .block_content') || el;
      block.classList.add('sfa-hidden', 'sfa-block-hidden');
    }
  }

  // Seções inteiras encontradas pelo título.
  //  - "Amigos em jogo" na coluna lateral da comunidade
  //  - "Amigos que jogam" / "Amigos que também usam" nas páginas de jogos da loja
  const INGAME_TITLES = ['amigos em jogo', 'amigos jogando', 'friends in-game', 'friends in game', 'amigos jugando',
    'amigos en el juego', 'amigos en juego', 'freunde im spiel', 'amis en jeu'];
  const STORE_TITLES = ['amigos que jogam', 'amigos que também usam', 'amigos que tambem usam', 'friends who play',
    'friends who also use', 'amigos que juegan', 'freunde, die spielen'];
  const norm = (t) => t.replace(/\s+/g, ' ').trim().toLowerCase();

  function hideTitledSections(titles, prefixMatch) {
    for (const h of document.querySelectorAll('div, span, h1, h2, h3, h4, a')) {
      if (h.children.length > 1 || h.closest('.sfa-hidden')) continue;
      const text = norm(h.textContent);
      if (text.length > 80) continue;
      if (!titles.some((t) => (prefixMatch ? text.startsWith(t) : text === t))) continue;

      // Loja: cada seção da coluna direita é um ".block" — some ele inteiro.
      const storeBlock = h.closest('.block');
      if (storeBlock && storeBlock !== document.body && norm(storeBlock.textContent).length < 3000) {
        storeBlock.classList.add('sfa-hidden', 'sfa-block-hidden');
        continue;
      }

      // Sobe até o elemento que é "irmão" das outras seções da coluna (ex.: "Próximos eventos").
      let title = h;
      while (title.parentElement && norm(title.parentElement.textContent) === text) title = title.parentElement;
      const parent = title.parentElement;
      if (!parent) continue;
      const otherHeadings = [...parent.children].filter((c) => c !== title && c.className && c.className === title.className && norm(c.textContent) !== text);
      if (!otherHeadings.length && parent.querySelector('.friendBlock, [data-miniprofile], img') &&
          parent !== document.body && norm(parent.textContent).length < 3000) {
        // O título está dentro de uma caixa só dele: esconde a caixa toda.
        parent.classList.add('sfa-hidden', 'sfa-block-hidden');
        continue;
      }
      // Senão: esconde o título e tudo que vem depois até o próximo título igual.
      const titleClass = title.className;
      title.classList.add('sfa-hidden', 'sfa-block-hidden');
      let sib = title.nextElementSibling;
      while (sib && !(titleClass && sib.className === titleClass)) {
        sib.classList.add('sfa-hidden', 'sfa-block-hidden');
        sib = sib.nextElementSibling;
      }
    }
  }

  function hideInGamePanel() {
    if (hideInGame && location.hostname === 'steamcommunity.com') hideTitledSections(INGAME_TITLES, false);
    if (hideBlock && location.hostname === 'store.steampowered.com') hideTitledSections(STORE_TITLES, true);
  }

  function refreshAll() {
    for (const el of document.querySelectorAll('.sfa-hidden')) el.classList.remove('sfa-hidden', 'sfa-block-hidden');
    hideInGamePanel();
    hideFriendsBlocks(document);
    hideMatches(document);
    addButtons(document);
    updateProfileButton();
  }

  // ---------- botão "arquivar" nas listas ----------

  function textOf(row) {
    const nameEl = row.querySelector('.friendBlockContent, .friend_block_content, .blotter_author_block a:not(:has(img)), .persona_name, .friend_name');
    const scope = nameEl || row;
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (t && !n.parentElement.closest('.sfa-btn')) return t;
    }
    const img = row.querySelector('img[alt]');
    return img ? img.alt : '';
  }

  function infoFromRow(row) {
    const id = rowIdentity(row);
    const img = row.querySelector('img[src]:not([src=""])');
    return {
      accountid: id.ids[0] || (id.paths[0] && id.paths[0].startsWith('profiles/') ? SFA.toAccountId(id.paths[0].slice(9)) : null),
      path: id.paths[0] || null,
      name: textOf(row),
      avatar: img ? img.src : '',
    };
  }

  function addButtons(root) {
    for (const row of root.querySelectorAll(ROWS)) {
      if (row.querySelector(':scope > .sfa-btn')) continue;
      if (row.closest('.sfa-hidden')) continue;
      const id = rowIdentity(row);
      if (!id.ids.length && !id.paths.length) continue;
      if (myPath && id.paths.includes(myPath)) continue; // não oferecer arquivar você mesmo
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sfa-btn';
      btn.title = 'Arquivar este amigo (esconder no site da Steam)';
      btn.setAttribute('aria-label', btn.title);
      btn.innerHTML = ICON_ARCHIVE;
      btn.addEventListener('click', onArchiveClick, true);
      row.classList.add('sfa-row');
      row.appendChild(btn);
    }
  }

  async function onArchiveClick(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    const row = ev.currentTarget.parentElement;
    const info = infoFromRow(row);
    if (!info.accountid && !info.path) return;
    await SFA.archive(info);
    toast(`"${info.name || 'Amigo'}" foi arquivado.`, 'Desfazer', () => SFA.unarchive(info));
  }

  // ---------- botão na página de perfil ----------

  function profilePageInfo() {
    const path = SFA.profilePath(location.href);
    if (!path) return null;
    const header = document.querySelector('.profile_header');
    if (!header) return null;
    let accountid = path.startsWith('profiles/') ? SFA.toAccountId(path.slice(9)) : null;
    if (!accountid) {
      for (const s of document.querySelectorAll('script:not([src])')) {
        const m = s.textContent.match(/"steamid"\s*:\s*"(\d{17})"/);
        if (m) { accountid = SFA.toAccountId(m[1]); break; }
      }
    }
    const nameEl = document.querySelector('.actual_persona_name');
    const img = document.querySelector('.playerAvatarAutoSizeInner > img, .playerAvatar img');
    return { accountid, path, name: nameEl ? nameEl.textContent.trim() : '', avatar: img ? img.src : '', header };
  }

  let profileInfo = null;
  let profileBtn = null;

  function updateProfileButton() {
    if (!profileInfo) return;
    const archived = isArchived({ ids: profileInfo.accountid ? [profileInfo.accountid] : [], paths: [profileInfo.path] });
    profileBtn.innerHTML = (archived ? ICON_RESTORE : ICON_ARCHIVE) +
      '<span>' + (archived ? 'Desarquivar amigo' : 'Arquivar amigo') + '</span>';
    profileBtn.title = archived
      ? 'Voltar a mostrar este amigo no site da Steam'
      : 'Esconder este amigo das listas e do feed do site da Steam (não desfaz a amizade)';
    profileBtn.dataset.archived = archived ? '1' : '';
  }

  function setupProfileButton() {
    profileInfo = profilePageInfo();
    if (!profileInfo || (myPath && profileInfo.path === myPath)) { profileInfo = null; return; }
    profileBtn = document.createElement('button');
    profileBtn.type = 'button';
    profileBtn.className = 'sfa-profile-btn';
    profileBtn.addEventListener('click', async () => {
      const { header, ...rec } = profileInfo;
      if (profileBtn.dataset.archived) await SFA.unarchive(rec);
      else await SFA.archive(rec);
    });
    const spot = document.querySelector('.profile_header_actions') ||
      document.querySelector('.profile_header_centered_persona') || profileInfo.header;
    spot.appendChild(profileBtn);

    // Se o amigo foi arquivado só pelo link (sem ID), completa o ID agora.
    if (profileInfo.accountid) {
      SFA.load().then(({ list }) => {
        const r = list.find((x) => !x.accountid && x.path === profileInfo.path);
        if (r) SFA.archive({ ...r, accountid: profileInfo.accountid, avatar: profileInfo.avatar });
      });
    }
  }

  // ---------- aviso ----------

  let toastTimer = null;
  function toast(msg, actionLabel, action) {
    document.querySelectorAll('.sfa-toast').forEach((t) => t.remove());
    const el = document.createElement('div');
    el.className = 'sfa-toast';
    const span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);
    if (actionLabel) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = actionLabel;
      b.addEventListener('click', () => { action(); el.remove(); });
      el.appendChild(b);
    }
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 6000);
  }

  // ---------- inicialização ----------

  function applyState(st) {
    index = SFA.buildIndex(st.list);
    paused = st.paused;
    hideBlock = st.hideBlock;
    hideInGame = st.hideInGame;
    refreshAll();
  }

  function findMyPath() {
    const a = document.querySelector('#global_actions a.user_avatar, #global_actions .playerAvatar a, a.user_avatar');
    return a ? SFA.profilePath(a.getAttribute('href'), location.href) : null;
  }

  async function init() {
    myPath = findMyPath();
    setupProfileButton();
    const st = await SFA.load();
    applyState(st);

    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area !== 'local') return;
      if (![SFA.KEY_LIST, SFA.KEY_PAUSED, SFA.KEY_HIDE_BLOCK, SFA.KEY_HIDE_INGAME].some((k) => k in changes)) return;
      const s = await SFA.load();
      applyState(s);
    });

    // A Steam carrega partes da página depois (feed infinito, listas). Reaplica quando mudar.
    let pending = false;
    new MutationObserver((muts) => {
      if (pending) return;
      if (!muts.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && !n.classList.contains('sfa-btn') && !n.classList.contains('sfa-toast')))) return;
      pending = true;
      setTimeout(() => {
        pending = false;
        hideInGamePanel();
        hideFriendsBlocks(document);
        hideMatches(document);
        addButtons(document);
      }, 120);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  init();
})();
