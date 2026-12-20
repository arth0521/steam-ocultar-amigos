/* Ocultar Amigos (tema do Millennium para o app da Steam).
   ARQUIVO GERADO pelo programa "Arquivar Amigos" - não edite aqui. */
(function () {
  'use strict';
  if (window.__ocultarAmigos) return;
  window.__ocultarAmigos = true;

  var CFG = /*DADOS*/{};

  var NOMES = (CFG.nomes || []).map(function (n) { return norm(n); });
  var HASHES = CFG.hashes || [];

  // Biblioteca: títulos do bloco de amigos na página do jogo.
  var TITULOS = ['amigos que também usam', 'amigos que tambem usam', 'amigos que jogam', 'friends who play',
    'friends who also use', 'amigos que juegan'];
  var LIMITE = 900;

  var OUTROS = ['conquistas', 'achievements', 'atividade', 'activity', 'cartas colecionáveis', 'trading cards',
    'capturas de tela', 'screenshots', 'notícias', 'news', 'anotações', 'notes', 'jogar', 'play', 'instalar', 'install',
    'pontos steam', 'workshop', 'oficina', 'guias', 'guides', 'conteúdo adicional', 'dlc'];
  function contemOutroTitulo(el, proprio) {
    var filhos = el.querySelectorAll('div, span, h1, h2, h3, h4, a, button');
    for (var i = 0; i < filhos.length; i++) {
      var f = filhos[i];
      if (proprio.contains(f) || f.children.length > 1) continue;
      if (OUTROS.indexOf(norm(f.textContent)) !== -1) return true;
    }
    return false;
  }

  function norm(t) { return (t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }

  function esconder(el, motivo) {
    el.setAttribute('data-ocultar-amigos', motivo);
    el.style.setProperty('display', 'none', 'important');
  }
  function mostrar(el) {
    el.removeAttribute('data-ocultar-amigos');
    el.style.removeProperty('display');
  }

  function ehTitulo(texto) {
    for (var j = 0; j < TITULOS.length; j++) {
      if (texto === TITULOS[j] || texto.indexOf(TITULOS[j] + ' ') === 0) return true;
    }
    return false;
  }

  // O app reaproveita as mesmas caixas ao trocar de jogo: se a caixa escondida
  // não tem mais o bloco de amigos, mostra de novo.
  function revisar(doc) {
    var ocultos = doc.querySelectorAll('[data-ocultar-amigos="bloco"]');
    for (var i = 0; i < ocultos.length; i++) {
      var el = ocultos[i];
      var aindaTem = false;
      var filhos = el.querySelectorAll('div, span, h1, h2, h3, h4, a');
      for (var k = 0; k < filhos.length && !aindaTem; k++) {
        if (filhos[k].children.length <= 1 && ehTitulo(norm(filhos[k].textContent))) aindaTem = true;
      }
      if (!aindaTem) mostrar(el);
    }
  }

  function blocoBiblioteca(doc) {
    if (!CFG.biblioteca) return;
    var els = doc.querySelectorAll('div, span, h1, h2, h3, h4, a');
    for (var i = 0; i < els.length; i++) {
      var h = els[i];
      if (h.children.length > 1 || h.closest('[data-ocultar-amigos]')) continue;
      var texto = norm(h.textContent);
      if (!texto || texto.length > 60 || !ehTitulo(texto)) continue;
      // Sobe até a caixa do bloco; para antes de pegar outros blocos junto.
      var bloco = h;
      while (bloco.parentElement && bloco.parentElement !== doc.body) {
        var pai = bloco.parentElement;
        if (norm(pai.textContent).length > LIMITE || contemOutroTitulo(pai, bloco)) break;
        bloco = pai;
      }
      esconder(bloco, 'bloco');
    }
  }

  // Janela "Amigos e conversas": esconde a linha do amigo arquivado (pela foto ou pelo nome).
  function janelaAmigos(doc) {
    if (!NOMES.length && !HASHES.length) return;
    var linhas = doc.querySelectorAll('.friend');
    for (var i = 0; i < linhas.length; i++) {
      var l = linhas[i];
      if (l.hasAttribute('data-ocultar-amigos')) continue;
      var img = l.querySelector('img.avatar, img');
      var src = img ? img.getAttribute('src') || '' : '';
      var achou = false;
      for (var h = 0; h < HASHES.length && !achou; h++) if (src.indexOf(HASHES[h]) !== -1) achou = true;
      if (!achou) {
        var nomeEl = l.querySelector('.labelHolder div div');
        if (nomeEl && NOMES.indexOf(norm(nomeEl.textContent)) !== -1) achou = true;
      }
      if (achou) esconder(l, 'amigo');
    }
  }

  function varrer(doc) {
    revisar(doc);
    blocoBiblioteca(doc);
    janelaAmigos(doc);
  }

  function iniciar(doc) {
    if (!doc || !doc.documentElement || doc.__ocultarAmigosObs) return;
    doc.__ocultarAmigosObs = true;
    var pendente = false;
    varrer(doc);
    new MutationObserver(function () {
      if (pendente) return;
      pendente = true;
      setTimeout(function () { pendente = false; varrer(doc); }, 150);
    }).observe(doc.documentElement, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { iniciar(document); });
  } else {
    iniciar(document);
  }
})();
