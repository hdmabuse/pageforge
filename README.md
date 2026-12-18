# PageForge

Editor HTML WYSIWYG independente para **Linux, Windows e macOS**, inspirado nos editores visuais clássicos de páginas web (Design / Código / Dividido). Construído com **Electron + React + TypeScript**, com foco em edição visual e de código sincronizadas, sem depender de servidor ou nuvem.

> **Independência:** PageForge é um projeto de código aberto, sem qualquer vínculo com a Adobe Inc. “Dreamweaver” é marca registrada da Adobe Inc.; nenhum código, ícone, recurso ou ativo proprietário dessa empresa é utilizado aqui. O produto é uma implementação original inspirada em conceitos de editores visuais.

---

## Estado da implementação

### Implementado (seções 1 a 4 da especificação)

**1. Janela de documento**
- Modos **Design** (edição visual em iframe isolado e sem executar scripts), **Código** (CodeMirror 6 com realce de sintaxe HTML/CSS/JS, dobramento, autocompletar e quebra de linha) e **Dividido** (os dois lado a lado).
- **Seleção sincronizada** nos dois sentidos: clicar em um elemento no Design destaca o trecho correspondente no Código; posicionar o cursor no Código destaca o elemento no Design. O mapeamento usa offsets reais do parse5.
- **Seletor de tags** na parte inferior (`<body> › <table> › <tbody> › <tr> › <td> › <img>`): cada chip seleciona o elemento inteiro; a barra mostra o **tamanho da página** e o **tempo estimado de download em conexão discada de 56 kbps**.
- Barra rápida sobre a seleção: inserir/remover **linhas e colunas** de tabela com um clique e **redimensionar imagens e tabelas** arrastando a alça no canto.
- Inserção de blocos dentro de `<p>`/títulos divide o parágrafo automaticamente (HTML sempre válido).

**2. Barra Inserir (Objetos)** — abas **Comum, Layout, Formulários, Texto, HTML, Mídia, Aplicativo**. Cada botão abre um diálogo com os campos do elemento e insere o HTML no ponto do cursor (Design) ou no cursor do código:
- **Comum:** link, e-mail, imagem, tabela, data (estática ou via script) e comentário.
- **Layout:** tabela, célula `<td>`, camada (Elemento AP com `position:absolute`, z-index, cor etc.) e `div` em fluxo.
- **Formulários:** formulário, campo de texto (texto, e-mail, senha, número, data, telefone, pesquisa, URL), botão, lista `select`, caixa de seleção e `textarea`.
- **Texto:** títulos `h1–h6`, parágrafo, listas (`ul`, `ol`, `dl`) e caracteres especiais.
- **HTML:** linha horizontal, metadados (`<meta>` no `<head>`, incluindo `refresh`), frames (gera e substitui o documento por um frameset) e scripts (interno/externo, no ponto ou no `<head>`).
- **Mídia:** Flash (SWF), Shockwave, applet Java, plug-in (`<embed>/<object>`), vídeo HTML5, áudio HTML5 e iframe.
- **Aplicativo:** registro/Recordset, texto dinâmico, região repetida e formulário de registro, com geração para **PHP + MySQL**, **ASP (VBScript)** e **ColdFusion (CFML)**. Blocos `<?php … ?>` são preservados de ponta a ponta pelo editor visual (codificados como comentários inertes no iframe e restaurados na serialização).

**3. Inspetor de Propriedades** — painel inferior contextual que muda conforme a seleção:
- **Texto:** fonte, tamanho, negrito/itálico, cor do texto, cor de fundo, alinhamento, link e destino, ID, classe; para camadas AP, campos de X/Y, largura, altura, z-index e visibilidade.
- **Imagem:** origem, texto alternativo, largura, altura, borda, alinhamento, link com destino e **mapa de imagem** (diálogo para criar/remover áreas `rect`, `circle`, `poly` ou `default` em `<map>/<area>`).
- **Tabela** (para `<table>` ou qualquer célula/linha): linhas, colunas, largura, borda, espaçamento interno, espaçamento entre células, cor de fundo, alinhamento, ID e classe.
- **Página** (com `<body>` selecionado): título, cor de fundo, cor do texto e imagem de fundo.
- **Formulários, Mídia (inclusive `controls/autoplay/loop/muted`), Quadros (`frame`, `iframe`, `frameset`), elementos genéricos e elementos fora do `<body>`** (orientação para editar no modo Código).

**4. Painéis encaixáveis e flutuantes** (dock à direita, com botão para abrir cada painel em janela flutuante arrastável/redimensionável e encaixar de volta):
- **Estilos CSS:** criação/edição/exclusão de regras sem escrever sintaxe (seletor + declarações com autocompletar de propriedades, pré-visualização e validação de seletor). Dois modos: **Todas as regras** e **Aplicadas ao elemento** (mostra quais regras correspondem à seleção). Grava no primeiro bloco `<style>` do documento (cria no `<head>` se não existir); regras especiais como `@media` são preservadas e exibidas como itens não editáveis pelo formulário.
- **Elementos AP (Camadas):** lista os blocos `absolute`/`fixed` (inclusive aninhados), com olho de visibilidade, ordem de sobreposição (z-index), seleção e destaque no código.
- **Comportamentos:** *espaço reservado* — o módulo completo depende dos detalhes da **seção 6** da especificação (ver “Pendências”).
- **Histórico:** lista todas as ações com desfazer/refazer por clique, gravando entradas com agrupamento inteligente de digitação. Inclui **gravação de comandos reutilizáveis**: Grave → faça alterações → Pare e salve com um nome → execute o comando depois (reaplica os passos gravados como uma única ação no histórico).
- **Referência:** manual interno de consulta de HTML, CSS e JavaScript com busca nas três linguagens, categorias, sintaxe, exemplos, observações e link para a MDN no navegador.
- **Inspetor de Tags:** tabela editável com todos os atributos da tag selecionada (alterar valor, remover, adicionar novos com validação de nome).
- **Frames:** mostra a estrutura de `<frameset>/<frame>` e lista `<iframe>`, permitindo selecionar cada quadro e editar suas propriedades (src, name, title, scrolling, largura/altura, allowfullscreen, cols/rows…).
- **Resultados:** busca no código (texto ou expressão regular, com diferenciar maiúsculas), **validação estrutural de HTML** (tags abertas/fechadas, fechamento cruzado, doctype, comentários, voids, com suporte a blocos PHP e conteúdo bruto de script/style), **verificação de links** (âncoras internas, links externos não verificados, links locais verificados contra a pasta do site escolhida) e **compatibilidade com navegadores** (tags/atributos obsoletos, Flash/applets, CSS moderno, HTML5, `const/let`/arrow functions, charset etc.). Clicar em um resultado leva o cursor ao trecho correspondente no editor.

**Extras:** múltiplas abas com indicação de alterações não salvas, restauração da sessão ao reabrir, abertura/salvamento via diálogos nativos, “Abrir pasta do site” com lista de arquivos no menu Site, visualização no navegador padrão (F5), menus completos (Arquivo, Editar, Exibir, Inserir, Comandos, Site, Relatórios, Ajuda) e atalhos de teclado.

### Pendências / próximos passos
- **Comportamentos (seção 6)**: o painel existe como placeholder; a lista de comportamentos/eventos será implementada quando a seção 6 for fornecida.
- **Seções seguintes da especificação** (não recebidas até o momento) podem ser adicionadas sobre a arquitetura atual.
- **Flash/Shockwave/Applets Java**: apenas a marcação histórica é gerada (esses plugins não executam em navegadores atuais) — o editor não os executa no modo Design.
- **Framesets**: não têm edição visual (o painel Design mostra um aviso com atalhos para o modo Código e para o painel Frames).
- **Mapa de imagem**: as áreas são editadas por formulário (coordenadas numéricas), não por desenho direto sobre a imagem.
- **Links locais** só são verificados quando o documento está salvo e a pasta do site foi escolhida.

---

## Stack e arquitetura

| Camada | Tecnologia |
| --- | --- |
| Shell desktop / empacotamento | Electron 45, electron-vite 5, electron-builder 26 |
| Interface | React 19 + TypeScript 5.9, CSS próprio (tema escuro) |
| Editor de código | CodeMirror 6 (`@codemirror/lang-html`, vice-versa CSS/JS) |
| Mapeamento HTML ↔ código | parse5 8 (offsets de origem de cada nó) |
| Estado | Zustand 5 |
| Ícones | lucide-react |
| Testes | Vitest (35 testes unitários de lógica pura) |
| QA de interface | playwright-core conectado via CDP ao Electron (scripts locais, não versionados) |

```
src/
  main/index.ts              processo principal: janela, IPC (arquivos, pastas, preview, sessão)
  preload/index.ts           contextBridge → window.pageforge
  shared/api.ts              contrato tipado da API
  renderer/
    index.html
    src/
      App.tsx                layout, atalhos globais, persistência de sessão
      components/
        MenuBar.tsx          menus, ações de site/relatórios, modais Ajuda
        InsertBar.tsx        barra Inserir
        DocumentTabs.tsx     abas de documentos
        DocumentWindow.tsx   barra do documento, alternância de modos
        DesignCanvas.tsx     iframe de design, seleção, overlay, alça de redimensionamento, inserção
        CodeEditor.tsx       CodeMirror e sincronização
        TagBar.tsx           seletor de tags + tamanho/tempo de download
        PropertiesInspector.tsx  inspetor contextual
        ImageMapDialog.tsx   editor de mapa de imagem
        Dock.tsx / FloatingPanels.tsx  painéis encaixáveis e flutuantes
        GenericDialog.tsx    diálogos de formulário (barra Inserir, gravar comando)
        controls.tsx         campos reutilizáveis (rascunho/blur, select, cor)
        panels/              CSS, Elementos AP, Comportamentos, Histórico, Referência,
                             Inspetor de Tags, Frames, Resultados + registry
      lib/
        htmlDom.ts           conversões HTML ↔ DOM (DOMParser) preservando blocos de servidor
        serverBlocks.ts      round-trip de <?php … ?> no modo Design
        sourceMap.ts         paths e offsets com parse5 (também usado nos testes em Node)
        reports.ts           busca, validação, links, compatibilidade (funções puras)
        reportActions.ts     ações dos relatórios no store
        cssRules.ts          parsing/escrita de regras CSS via CSSOM
        insertBar.ts         definição de todos os itens da barra Inserir e diálogos
        referenceData.ts     conteúdo do manual de referência
        templates.ts         documento novo e layouts de frameset
        diff.ts              edição mínima (splice) para gravação/reprodução de comandos
        refs.ts              pontes imperativas entre store, CodeMirror e iframe
        util.ts              utilitários (bytes, download 56 kbps, cores, caminhos)
      store/editorStore.ts   estado global (abas, histórico, seleção, painéis, gravação, sessão)
      styles/global.css      tema e layout
tests/                       testes Vitest (serverBlocks, sourceMap, diff, util, reports)
build/                       ícone e entitlements do macOS
scripts/make-icons.sh        regenera build/icon.png (ImageMagick)
.github/workflows/build.yml  CI: testes + empacotamento Linux/Windows/macOS
electron-builder.yml         configuração de instaladores
```

### Decisões técnicas relevantes
- **Design sem poluir o HTML:** o iframe usa `sandbox="allow-same-origin"` (scripts não executam), `document.designMode = 'on'` e nenhum atributo é injetado no documento. A seleção é desenhada por um overlay no documento hospedeiro.
- **Sincronização robusta:** seleção no Design → path relativo ao `<body>` → offset no parse5 → seleção no CodeMirror; cursor no Código → elemento mais interno no offset → seleção no Design. Eventos de seleção gerados pela sincronização interna do CodeMirror são ignorados até interação real do usuário.
- **Histórico unificado:** alterações do Design, do Código, de propriedades, de CSS e de inserções passam pelo mesmo histórico por aba; digitação é agrupada em uma única entrada.
- **Comandos gravados:** cada alteração confirmada vira uma edição mínima (`start`, `removed`, `inserted`). A reprodução reaplica os passos; substituições cujo trecho original não existe mais no mesmo ponto são ignoradas com segurança.
- **Preservação de PHP:** blocos `<?php … ?>` em conteúdo de texto são convertidos em comentários `<!--dwphp:BASE64-->` dentro do iframe e decodificados em toda serialização; em atributos permanecem intactos.

---

## Desenvolvimento

Requisitos: **Node.js 20+** (recomendado 22) e npm.

```bash
npm install
npm run dev          # desenvolvimento com hot reload (Electron + Vite)
npm run build        # compila main, preload e renderer para out/
npm start            # executa a build de produção
npm run typecheck    # TypeScript (main/preload/shared + renderer/testes)
npm test             # testes unitários (Vitest)
```

### Gerar instaladores

Os instaladores são gerados com `electron-builder` (configuração em `electron-builder.yml`), sempre a partir de uma build (`npm run build`):

| Plataforma | Comando | Artefatos em `release/` |
| --- | --- | --- |
| Linux | `npm run dist:linux` | `PageForge-<versão>-x86_64.AppImage` e `PageForge-<versão>-amd64.deb` |
| Windows | `npm run dist:win` | `PageForge-<versão>-setup-x64.exe` (instalador NSIS, permite escolher pasta, atalhos na área de trabalho e menu Iniciar) |
| macOS | `npm run dist:mac` | `PageForge-<versão>-x64.dmg`, `PageForge-<versão>-arm64.dmg` e `.zip` (Intel e Apple Silicon) |
| Todos (no OS atual) | `npm run dist` | conforme a plataforma |

Observações:
- **Assinatura de código:** os builds são gerados sem assinatura por padrão. No macOS, o Gatekeeper exibirá aviso (“abrir mesmo assim” em Ajustes → Privacidade e Segurança); no Windows, o SmartScreen pode avisar. Para distribuição pública, configure `CSC_LINK`/`CSC_KEY_PASSWORD` (Windows/macOS) e `APPLE_ID`/`APPLE_APP_SPECIFIC_PASSWORD`/`APPLE_TEAM_ID` (notarização macOS) no ambiente — o `electron-builder.yml` já deixa `hardenedRuntime` e entitlements prontos.
- **Ícone:** `build/icon.png` (512×512) é usado nas três plataformas; o electron-builder gera `.ico`/`.icns` a partir dele. Para regenerar: `npm run icons` (requer ImageMagick).
- **CI multi-OS:** `.github/workflows/build.yml` executa `typecheck`, testes e empacotamento em `ubuntu-latest`, `windows-latest` e `macos-latest`, publicando os artefatos de cada plataforma. Como não é possível gerar instaladores de Windows/macOS confiáveis a partir de Linux, o workflow é o caminho recomendado para essas builds (ou execute `npm run dist:win` / `npm run dist:mac` diretamente em cada sistema).
- Builds deste repositório já verificadas localmente: `AppImage` e `.deb` (Linux x64), além da execução do app empacotado (`release/linux-unpacked/pageforge`) a partir do `app.asar`.

---

## Atalhos de teclado

| Atalho | Ação |
| --- | --- |
| `Ctrl+N` / `Ctrl+O` | Novo documento / abrir arquivo |
| `Ctrl+S` / `Ctrl+Shift+S` | Salvar / salvar como |
| `Ctrl+W` | Fechar aba |
| `Ctrl+Z` / `Ctrl+Y` ou `Ctrl+Shift+Z` | Desfazer / refazer |
| `Ctrl+1` / `Ctrl+2` / `Ctrl+3` | Modos Design / Código / Dividido |
| `F5` | Visualizar no navegador padrão |
| `Enter` / `Esc` | Confirmar / cancelar campos do inspetor e diálogos |
| Duplo clique em regra CSS | Editar regra no painel Estilos CSS |

---

## Limitações conhecidas

- O editor visual usa o motor do Chromium para interpretar o HTML; documentos malformados são normalizados ao serem editados no modo Design (como em qualquer editor WYSIWYG baseado em navegador).
- Scripts não são executados no modo Design (use Visualizar/F5). No modo Código eles são preservados intactos.
- Recursos de servidor (PHP/ASP/CFML) são inseridos como trechos de código; o editor não executa nem valida servidor/banco de dados.
- O painel **Comportamentos** ainda não aplica efeitos JavaScript — aguarda a seção 6 da especificação.
- O relatório de compatibilidade é baseado em regras heurísticas (tags/atributos obsoletos, recursos CSS/JS conhecidos), não em um motor de caniuse completo.

## Licença

MIT — veja [LICENSE](LICENSE).
