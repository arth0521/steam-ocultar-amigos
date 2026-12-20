"""Arquivar Amigos - escolha quais amigos somem do app da Steam (tema do Millennium).

Não desfaz amizade: só gera o tema "Ocultar Amigos" que esconde esses amigos na tela.
"""
import json
import os
import re
import subprocess
import sys
import threading
import time
import tkinter as tk
import urllib.request
import xml.etree.ElementTree as ET
from tkinter import messagebox, ttk

AQUI = os.path.dirname(os.path.abspath(__file__))
ARQ_AMIGOS = os.path.join(AQUI, 'amigos.json')        # lista de amigos (foto, nome, IDs)
ARQ_CONFIG = os.path.join(AQUI, 'arquivados.json')    # quem está arquivado + opções
MODELO_JS = os.path.join(AQUI, 'modelo-tema.js')
OFFSET = 76561197960265728


def pasta_steam():
    try:
        import winreg
        for raiz, chave in ((winreg.HKEY_LOCAL_MACHINE, r'SOFTWARE\WOW6432Node\Valve\Steam'),
                            (winreg.HKEY_CURRENT_USER, r'Software\Valve\Steam')):
            try:
                with winreg.OpenKey(raiz, chave) as k:
                    for nome in ('InstallPath', 'SteamPath'):
                        try:
                            return winreg.QueryValueEx(k, nome)[0]
                        except OSError:
                            pass
            except OSError:
                pass
    except ImportError:
        pass
    return r'C:\Program Files (x86)\Steam'


def hash_avatar(url):
    m = re.search(r'([0-9a-f]{40})', url or '')
    return m.group(1) if m else ''


def ler_json(caminho, padrao):
    try:
        with open(caminho, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return padrao


def salvar_json(caminho, dados):
    with open(caminho, 'w', encoding='utf-8') as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)


def buscar_perfil(texto):
    """Link do perfil / SteamID64 / nome personalizado -> dados do amigo (pelo site público da Steam)."""
    t = texto.strip()
    m = re.search(r'steamcommunity\.com/(id|profiles)/([^/?#\s]+)', t)
    if m:
        url = f'https://steamcommunity.com/{m.group(1)}/{m.group(2)}/?xml=1'
    elif re.fullmatch(r'7656\d{13}', t):
        url = f'https://steamcommunity.com/profiles/{t}/?xml=1'
    elif re.fullmatch(r'[A-Za-z0-9_-]{2,64}', t):
        url = f'https://steamcommunity.com/id/{t}/?xml=1'
    else:
        raise ValueError('Cole o link do perfil (steamcommunity.com/id/... ou /profiles/...).')
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=15) as r:
        raiz = ET.fromstring(r.read())
    sid = (raiz.findtext('steamID64') or '').strip()
    if not sid:
        raise ValueError('Perfil não encontrado.')
    return {
        'steamid': sid,
        'accountid': str(int(sid) - OFFSET),
        'name': (raiz.findtext('steamID') or sid).strip(),
        'avatar': (raiz.findtext('avatarMedium') or '').strip(),
    }


# ---------------------------------------------------------------- gerar o tema

def gerar_css(arquivados, cfg):
    regras = []
    if cfg.get('comunidade', True):
        regras.append('/* Painel "Amigos em jogo" (Comunidade > Atividade) */\n'
                      '#friendactivity_right_column .profile_friends_ingame,\n'
                      '#friendactivity_right_column .friends_launch_area > .friendBlock,\n'
                      '#friendactivity_right_column .profile_friends_ingame_viewall')
    if cfg.get('loja', True):
        regras.append('/* Amigos nas páginas de jogos da Loja */\n'
                      '.recommendation_reasons .friend_blocks_grid,\n'
                      '.recommendation_reasons p.reason:has(+ .friend_blocks_grid),\n'
                      '.recommendation_reasons hr:has(+ p.reason + .friend_blocks_grid),\n'
                      '.block:has(.friend_block_holder):has(a[href*="/friendsthatplay/"]):not(.recommendation_reasons)')
    for a in arquivados:
        aid, sid, h = a.get('accountid'), a.get('steamid'), hash_avatar(a.get('avatar'))
        nome_seguro = a.get('name', '').replace('*/', '').replace('/*', '')
        sel = [f'/* {nome_seguro} */']
        if aid:
            sel += [f'[data-miniprofile="{aid}"]',
                    f'.friendBlock[data-miniprofile="{aid}"]',
                    f'.friend_block_holder[data-miniprofile="{aid}"]',
                    f'.blotter_block:has(.blotter_author_block [data-miniprofile="{aid}"])',
                    f'.blotter_daily_rollup_line:has([data-miniprofile="{aid}"])',
                    f'.commentthread_comment:has([data-miniprofile="{aid}"])']
        if sid:
            sel += [f'.friend_block_v2[data-steamid="{sid}"]',
                    f'.blotter_block:has(.blotter_author_block a[href*="/profiles/{sid}"])']
        if h:
            sel += [f'.friend:has(img[src*="{h}"])']
        regras.append(sel[0] + '\n' + ',\n'.join(sel[1:]))
    if not regras:
        return '/* nada para esconder */\n'
    return '\n\n'.join(r + '\n{ display: none !important; }' for r in regras) + '\n'


def gerar_tema(arquivados, cfg):
    destino = os.path.join(pasta_steam(), 'millennium', 'themes', 'ocultar-amigos')
    if not os.path.isdir(os.path.join(pasta_steam(), 'millennium')):
        raise RuntimeError('O Millennium não está instalado nesta Steam.')
    os.makedirs(destino, exist_ok=True)
    dados = {
        'biblioteca': cfg.get('biblioteca', True),
        'nomes': [a.get('name', '') for a in arquivados if a.get('name')],
        'hashes': [h for h in (hash_avatar(a.get('avatar')) for a in arquivados) if h],
    }
    with open(MODELO_JS, encoding='utf-8') as f:
        js = f.read().replace('/*DADOS*/{}', json.dumps(dados, ensure_ascii=False))
    skin = {
        'name': 'Ocultar Amigos',
        'author': 'Voce',
        'description': 'Esconde blocos de amigos e os amigos arquivados no app da Steam. '
                       'Para escolher quem esconder, use o programa "Arquivar Amigos".',
        'version': '2.0.0',
        'header_image': '',
        'splash_image': '',
        'tags': ['Amigos'],
        'github': {'owner': 'local', 'repo_name': 'ocultar-amigos'},
        'Patches': [
            {'MatchRegexString': '.*', 'TargetCss': 'ocultar-amigos.css', 'TargetJs': 'ocultar-amigos.js'},
        ],
    }
    for nome, conteudo in (('ocultar-amigos.js', js), ('ocultar-amigos.css', gerar_css(arquivados, cfg)),
                           ('skin.json', json.dumps(skin, ensure_ascii=False, indent=2))):
        with open(os.path.join(destino, nome), 'w', encoding='utf-8') as f:
            f.write(conteudo)
    return destino


def reiniciar_steam():
    exe = os.path.join(pasta_steam(), 'steam.exe')
    subprocess.Popen([exe, '-shutdown'])
    for _ in range(60):
        time.sleep(1)
        r = subprocess.run(['tasklist', '/FI', 'IMAGENAME eq steam.exe', '/NH'], capture_output=True, text=True,
                           creationflags=0x08000000)
        if 'steam.exe' not in r.stdout.lower():
            break
    time.sleep(2)
    subprocess.Popen([exe])


# ---------------------------------------------------------------- janela

class App:
    def __init__(self, raiz):
        self.raiz = raiz
        raiz.title('Arquivar Amigos - Steam')
        raiz.geometry('520x640')
        raiz.minsize(420, 480)
        raiz.configure(bg='#1b2838')

        self.amigos = ler_json(ARQ_AMIGOS, [])
        self.cfg = ler_json(ARQ_CONFIG, {})
        self.cfg.setdefault('arquivados', [])
        for k in ('comunidade', 'loja', 'biblioteca'):
            self.cfg.setdefault(k, True)
        # amigos adicionados por link também aparecem na lista
        ids = {a['steamid'] for a in self.amigos}
        for a in self.cfg['arquivados']:
            if a.get('steamid') not in ids:
                self.amigos.append(a)

        estilo = ttk.Style()
        estilo.theme_use('clam')
        estilo.configure('.', background='#1b2838', foreground='#c7d5e0', fieldbackground='#10161d')
        estilo.configure('TCheckbutton', background='#1b2838', foreground='#c7d5e0')
        estilo.map('TCheckbutton', background=[('active', '#1b2838')])
        estilo.configure('TButton', background='#2a475e', foreground='#ffffff', borderwidth=0, padding=6)
        estilo.map('TButton', background=[('active', '#66c0f4')], foreground=[('active', '#10161d')])
        estilo.configure('Treeview', background='#10161d', foreground='#dcdedf', rowheight=26, borderwidth=0)
        estilo.map('Treeview', background=[('selected', '#2a475e')])
        estilo.configure('Treeview.Heading', background='#2a475e', foreground='#ffffff')

        topo = tk.Frame(raiz, bg='#1b2838')
        topo.pack(fill='x', padx=12, pady=(12, 4))
        tk.Label(topo, text='Marque os amigos que devem sumir do app da Steam', bg='#1b2838', fg='#ffffff',
                 font=('Segoe UI', 11, 'bold')).pack(anchor='w')
        tk.Label(topo, text='Eles continuam seus amigos; só não aparecem na tela. Dois cliques = marcar/desmarcar.',
                 bg='#1b2838', fg='#8f98a0', font=('Segoe UI', 9)).pack(anchor='w')

        busca = tk.Frame(raiz, bg='#1b2838')
        busca.pack(fill='x', padx=12, pady=4)
        tk.Label(busca, text='Procurar:', bg='#1b2838', fg='#c7d5e0').pack(side='left')
        self.filtro = tk.StringVar()
        self.filtro.trace_add('write', lambda *a: self.preencher())
        tk.Entry(busca, textvariable=self.filtro, bg='#10161d', fg='#dcdedf', insertbackground='#dcdedf',
                 relief='flat').pack(side='left', fill='x', expand=True, padx=6, ipady=3)

        meio = tk.Frame(raiz, bg='#1b2838')
        meio.pack(fill='both', expand=True, padx=12, pady=4)
        self.lista = ttk.Treeview(meio, columns=('estado', 'nome'), show='headings', selectmode='browse')
        self.lista.heading('estado', text='Arquivado')
        self.lista.heading('nome', text='Amigo')
        self.lista.column('estado', width=90, anchor='center', stretch=False)
        self.lista.column('nome', width=360)
        barra = ttk.Scrollbar(meio, orient='vertical', command=self.lista.yview)
        self.lista.configure(yscrollcommand=barra.set)
        self.lista.pack(side='left', fill='both', expand=True)
        barra.pack(side='right', fill='y')
        self.lista.bind('<Double-1>', lambda e: self.alternar())
        self.lista.bind('<space>', lambda e: self.alternar())

        botoes = tk.Frame(raiz, bg='#1b2838')
        botoes.pack(fill='x', padx=12, pady=4)
        ttk.Button(botoes, text='Arquivar / Desarquivar selecionado', command=self.alternar).pack(side='left')
        ttk.Button(botoes, text='Adicionar pelo link do perfil...', command=self.adicionar_link).pack(side='right')

        opc = tk.LabelFrame(raiz, text=' Esconder também (para todos os amigos) ', bg='#1b2838', fg='#8f98a0')
        opc.pack(fill='x', padx=12, pady=6)
        self.v = {}
        for chave, texto in (('comunidade', 'Painel "Amigos em jogo" na Comunidade'),
                             ('biblioteca', 'Bloco "Amigos que também usam" na Biblioteca'),
                             ('loja', 'Amigos nas páginas de jogos da Loja')):
            self.v[chave] = tk.BooleanVar(value=self.cfg[chave])
            ttk.Checkbutton(opc, text=texto, variable=self.v[chave]).pack(anchor='w', padx=8, pady=1)

        fim = tk.Frame(raiz, bg='#1b2838')
        fim.pack(fill='x', padx=12, pady=(4, 12))
        ttk.Button(fim, text='Salvar e reiniciar a Steam', command=lambda: self.salvar(True)).pack(side='right')
        ttk.Button(fim, text='Só salvar', command=lambda: self.salvar(False)).pack(side='right', padx=6)
        self.status = tk.Label(fim, text='', bg='#1b2838', fg='#66c0f4')
        self.status.pack(side='left')

        self.preencher()

    def arquivado(self, a):
        return any(x.get('steamid') == a.get('steamid') for x in self.cfg['arquivados'])

    def preencher(self):
        f = self.filtro.get().strip().lower()
        self.lista.delete(*self.lista.get_children())
        ordem = sorted(self.amigos, key=lambda a: (not self.arquivado(a), a.get('name', '').lower()))
        for a in ordem:
            if f and f not in a.get('name', '').lower():
                continue
            self.lista.insert('', 'end', iid=a['steamid'],
                              values=('📦 sim' if self.arquivado(a) else '', a.get('name', a['steamid'])))
        n = len(self.cfg['arquivados'])
        self.status.config(text=f'{n} arquivado(s)')

    def alternar(self):
        sel = self.lista.selection()
        if not sel:
            return
        sid = sel[0]
        if any(x.get('steamid') == sid for x in self.cfg['arquivados']):
            self.cfg['arquivados'] = [x for x in self.cfg['arquivados'] if x.get('steamid') != sid]
        else:
            a = next(x for x in self.amigos if x['steamid'] == sid)
            self.cfg['arquivados'].append(dict(a))
        self.preencher()
        if self.lista.exists(sid):
            self.lista.selection_set(sid)
            self.lista.see(sid)

    def adicionar_link(self):
        janela = tk.Toplevel(self.raiz, bg='#1b2838')
        janela.title('Adicionar pelo link')
        janela.geometry('460x120')
        tk.Label(janela, text='Cole o link do perfil da Steam do amigo:', bg='#1b2838', fg='#c7d5e0').pack(
            anchor='w', padx=10, pady=(10, 4))
        e = tk.Entry(janela, bg='#10161d', fg='#dcdedf', insertbackground='#dcdedf', relief='flat')
        e.pack(fill='x', padx=10, ipady=3)
        e.focus_set()

        def ok():
            texto = e.get()
            try:
                a = buscar_perfil(texto)
            except Exception as erro:  # noqa: BLE001
                messagebox.showerror('Não deu', str(erro), parent=janela)
                return
            if not any(x['steamid'] == a['steamid'] for x in self.amigos):
                self.amigos.append(a)
            if not self.arquivado(a):
                self.cfg['arquivados'].append(a)
            janela.destroy()
            self.preencher()

        ttk.Button(janela, text='Arquivar', command=ok).pack(anchor='e', padx=10, pady=8)
        janela.bind('<Return>', lambda ev: ok())

    def salvar(self, reiniciar):
        for k, var in self.v.items():
            self.cfg[k] = var.get()
        salvar_json(ARQ_CONFIG, self.cfg)
        try:
            gerar_tema(self.cfg['arquivados'], self.cfg)
        except Exception as erro:  # noqa: BLE001
            messagebox.showerror('Não deu para salvar o tema', str(erro))
            return
        if reiniciar:
            self.status.config(text='Reiniciando a Steam...')
            threading.Thread(target=reiniciar_steam, daemon=True).start()
            self.raiz.after(4000, lambda: self.status.config(text='Pronto! A Steam vai abrir de novo.'))
        else:
            self.status.config(text='Salvo. Vale quando a Steam reiniciar.')


if __name__ == '__main__':
    if '--gerar' in sys.argv:  # uso interno: gera o tema sem abrir janela
        c = ler_json(ARQ_CONFIG, {})
        for k in ('comunidade', 'loja', 'biblioteca'):
            c.setdefault(k, True)
        print(gerar_tema(c.get('arquivados', []), c))
    else:
        raiz = tk.Tk()
        App(raiz)
        raiz.mainloop()
