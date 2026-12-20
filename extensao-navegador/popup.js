(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);

  function profileUrl(r) {
    if (r.path) return 'https://steamcommunity.com/' + r.path + '/';
    if (r.accountid) return 'https://steamcommunity.com/profiles/' + SFA.toSteamId64(r.accountid) + '/';
    return null;
  }

  function render(state) {
    const list = [...state.list].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    $('paused').checked = state.paused;
    $('hideBlock').checked = state.hideBlock;
    $('hideInGame').checked = state.hideInGame;
    $('count').textContent = list.length ? '(' + list.length + ')' : '';
    $('empty').hidden = list.length > 0;

    const ul = $('list');
    ul.textContent = '';
    for (const r of list) {
      const li = document.createElement('li');

      let img;
      if (r.avatar) {
        img = document.createElement('img');
        img.src = r.avatar;
        img.alt = '';
      } else {
        img = document.createElement('div');
        img.className = 'noimg';
      }
      li.appendChild(img);

      const who = document.createElement('div');
      who.className = 'who';
      const a = document.createElement('a');
      a.textContent = r.name || r.path || ('ID ' + r.accountid);
      const url = profileUrl(r);
      if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
      who.appendChild(a);
      if (r.addedAt) {
        const s = document.createElement('small');
        s.textContent = 'arquivado em ' + new Date(r.addedAt).toLocaleDateString('pt-BR');
        who.appendChild(s);
      }
      li.appendChild(who);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Restaurar';
      btn.title = 'Voltar a mostrar este amigo';
      btn.addEventListener('click', () => SFA.unarchive(r));
      li.appendChild(btn);

      ul.appendChild(li);
    }
  }

  async function refresh() {
    render(await SFA.load());
  }

  $('paused').addEventListener('change', (e) => chrome.storage.local.set({ [SFA.KEY_PAUSED]: e.target.checked }));
  $('hideBlock').addEventListener('change', (e) => chrome.storage.local.set({ [SFA.KEY_HIDE_BLOCK]: e.target.checked }));

  $('hideInGame').addEventListener('change', (e) => chrome.storage.local.set({ [SFA.KEY_HIDE_INGAME]: e.target.checked }));

  $('addForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('addMsg');
    const rec = SFA.parseUserInput($('addInput').value);
    if (!rec) {
      msg.textContent = 'Não entendi. Cole o link do perfil (steamcommunity.com/id/... ou /profiles/...) ou o SteamID64.';
      msg.hidden = false;
      return;
    }
    msg.hidden = true;
    $('addInput').value = '';
    await SFA.archive({ ...rec, name: rec.path || '' });
  });

  chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local') refresh(); });
  refresh();
})();
