# Steam - Ocultar / Arquivar Amigos

Esconde amigos da Steam da tela **sem desfazer a amizade**, e esconde os blocos
de "amigos jogando".

O projeto tem duas partes:

| Pasta | Para quê |
|---|---|
| [`extensao-navegador/`](extensao-navegador) | Extensão para Chrome / Opera GX: funciona no site da Steam (steamcommunity.com e store.steampowered.com). |
| [`app-steam-millennium/`](app-steam-millennium) | Tema + programinha para o **app da Steam no PC**, usando o [Millennium](https://steambrew.app). |

## O que some

- Painel **"Amigos em jogo"** da Comunidade
- Bloco **"Amigos que jogam" / "Amigos que também usam"** na Biblioteca e na Loja
- Amigos **arquivados**: somem da janela de amigos, do feed de atividades,
  dos comentários, da lista de amigos e da Loja

## Extensão do navegador

1. Abra `chrome://extensions` (ou `opera://extensions`).
2. Ligue o **Modo do desenvolvedor**.
3. **Carregar sem compactação** → escolha a pasta `extensao-navegador`.
4. Passe o mouse num amigo e clique no ícone de caixa para arquivar.
   O ícone da extensão mostra a lista de arquivados para restaurar.

## App da Steam (Millennium)

1. Instale o Millennium pelo site oficial: <https://steambrew.app>.
2. Rode `app-steam-millennium/Arquivar Amigos.pyw` (precisa do Python 3 no Windows).
3. Adicione os amigos pelo link do perfil, marque quem arquivar e clique em
   **Salvar e reiniciar a Steam**. O programa gera o tema "Ocultar Amigos"
   dentro da pasta do Millennium.
4. No Millennium, em **Temas**, deixe "Ocultar Amigos" em uso.

Mais detalhes no `LEIA-ME.txt` de cada pasta.

## Avisos

- É só visual e só no seu PC. Não muda nada na sua conta nem nas amizades.
- O Millennium não é da Valve. Atualizações da Steam podem mudar as telas; se
  algo voltar a aparecer, abra uma issue com um print.
- Sua lista de amigos (`amigos.json`) e seus arquivados (`arquivados.json`)
  ficam só no seu PC e estão no `.gitignore`.
