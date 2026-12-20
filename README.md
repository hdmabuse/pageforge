# PageForge

Editor **desktop** para **páginas HTML isoladas** e **arquivos Markdown**, para **Linux, Windows e macOS**. Tem modos **Design**, **Código** e **Dividido**, lê `.md` e exporta tanto **Markdown** quanto um **HTML único** (um só arquivo com texto e imagens embutidas, limpo e fácil de ler por pessoas e LLMs).

Construído com **Electron + React + TypeScript**. Não faz gestão de sites nem de servidores: abre, edita, visualiza e exporta documentos isolados.

> **Independência:** PageForge é um projeto de código aberto, sem qualquer vínculo com a Adobe Inc. “Dreamweaver” é marca registrada da Adobe Inc.; nenhum código, ícone, recurso ou ativo proprietário dessa empresa é utilizado aqui.

---

## O que o app faz

### 1. Janela de documento (Design / Código / Dividido)
- **Design:** edição visual em iframe isolado; scripts não executam. Imagens e links relativos do documento salvo aparecem corretamente na pré-visualização (uma tag `<base>` é injetada só na exibição e removida da serialização).
- **Código:** CodeMirror 6 com realce de sintaxe HTML/CSS/JS, dobramento, autocompletar, quebra de linha e busca.
- **Dividido:** os dois lado a lado com **seleção sincronizada** nos dois sentidos (clique no Design → trecho destacado no Código; cursor no Código → elemento destacado no Design), usando offsets reais do parse5.
- **Seletor de tags** inferior (`<body> › <table> › <tbody> › <tr> › <td> › <img>`), com clique para selecionar o elemento inteiro, além do **tamanho da página** e do **tempo estimado de download em conexão discada de 56 kbps**.
- Barra rápida sobre a seleção: inserir/remover linhas e colunas de tabela e redimensionar imagens/tabelas por alça. Inserir blocos dentro de `<p>` ou títulos divide o parágrafo automaticamente (HTML sempre válido).

### 2. Barra Inserir
Abas **Comum, Layout, Formulários, Texto, HTML e Mídia**; cada botão abre um diálogo e insere o HTML no cursor (Design) ou no cursor do código:
- **Comum:** link, e-mail, imagem, tabela, data (estática ou via script) e comentário.
- **Layout:** tabela, célula `<td>`, camada (Elemento AP com `position:absolute`, z-index, cor etc.) e `div` em fluxo.
- **Formulários:** formulário, campo de texto (texto, e-mail, senha, número, data, telefone, pesquisa, URL), botão, lista `select`, caixa de seleção e `textarea`.
- **Texto:** títulos `h1–h6`, parágrafo, listas (`ul`, `ol`, `dl`) e caracteres especiais.
- **HTML:** linha horizontal, metadados (`<meta>` no `<head>`, incluindo `refresh`), frames (gera e substitui o documento por um frameset) e scripts.
- **Mídia:** Flash (SWF), Shockwave, applet Java, plug-in (`<embed>/<object>`), vídeo HTML5, áudio HTML5 e iframe. *(Flash/Shockwave/Applets geram apenas a marcação histórica; navegadores atuais não os executam.)*

### 3. Inspetor de Propriedades
Painel inferior contextual:
- **Texto:** fonte, tamanho, negrito/itálico, cores, alinhamento, link e destino, ID, classe; para camadas AP: X/Y, largura, altura, z-index e visibilidade.
- **Imagem:** origem, texto alternativo, largura, altura, borda, alinhamento, link e **mapa de imagem** (`<map>/<area>` com áreas `rect`, `circle`, `poly` ou `default`).
- **Tabela** (para `<table>` ou qualquer célula/linha): linhas, colunas, largura, borda, espaçamento interno/entre células, cor de fundo, alinhamento, ID e classe.
- **Página** (`<body>` selecionado): título, cor de fundo, cor do texto e imagem de fundo.
- **Formulários, Mídia, Quadros (`frame`, `iframe`, `frameset`), genéricos e elementos fora do `<body>`.**

### 4. Painéis encaixáveis e flutuantes
Dock à direita; cada painel pode ser aberto em janela flutuante arrastável/redimensionável e encaixado de volta:
- **Estilos CSS:** criar/editar/excluir regras sem escrever sintaxe (seletor + declarações com autocompletar, pré-visualização e validação). Modos **Todas as regras** e **Aplicadas ao elemento**. Grava no primeiro bloco `<style>` (cria no `<head>` se não existir); regras como `@media` são preservadas e exibidas como itens não editáveis pelo formulário.
- **Elementos AP (Camadas):** blocos `absolute`/`fixed`, visibilidade, ordem de sobreposição (z-index) e seleção sincronizada.
- **Comportamentos:** *espaço reservado* — aguarda a seção 6 da especificação original.
- **Histórico:** desfazer/refazer por clique e **gravação de comandos reutilizáveis** (Gravar → alterações → Parar e salvar → executar depois).
- **Referência:** manual interno de HTML, CSS e JavaScript com busca, categorias, sintaxe, exemplos, observações e link para a MDN.
- **Inspetor de Tags:** todos os atributos da tag selecionada em tabela editável (alterar, remover, adicionar).
- **Frames:** estrutura de `<frameset>/<frame>` e lista de `<iframe>`, com seleção e edição de propriedades.
- **Resultados:** busca no código (texto ou regex), validação estrutural de HTML, verificação de links e compatibilidade com navegadores. Na verificação de links, âncoras internas (`#id`) são conferidas no documento; links externos e relativos/locais são apenas classificados como não verificados (não há verificação contra uma pasta de site). Clicar em um resultado leva ao trecho no editor.

### 5. Markdown: abrir e exportar
- **Abrir `.md` / `.markdown` / `.mdown` / `.mkd`:** o Markdown (GFM) é convertido com `marked` em um documento HTML limpo e editável no PageForge. A aba mostra um selo **MD** e o status bar indica **Markdown**.
- **Salvar (Ctrl+S):** se o arquivo for `.md`/`.markdown`, o conteúdo é convertido de volta para Markdown e gravado no mesmo arquivo; se for `.html`/`.htm`, é gravado como HTML. **Salvar como…** decide o formato pela extensão escolhida (`.md` → Markdown; `.html` → HTML).
- **Exportar como Markdown…** (menu *Arquivo*, ou *Exportar como Markdown*): gera um `.md` GFM com `turndown` + `turndown-plugin-gfm` — títulos ATX (`#`), listas com `-`, tabelas GFM, `**negrito**`, `*itálico*`, `~~riscado~~`, blocos de código cercados com linguagem, citações e imagens `![alt](src)`. Imagens em data URI permanecem como estão; caminhos relativos permanecem relativos.
- **Exportar como HTML único…** (botão **Exportar HTML** na barra do documento ou menu *Arquivo*): gera um só arquivo `.html` autocontido, descrito a seguir.

### 6. Formato de exportação HTML único (o que é e por quê)

**Formato escolhido:** HTML5 semântico, UTF-8, com CSS mínimo embutido e **imagens embutidas como data URIs** (`<img src="data:image/…;base64,…">`). É o formato autocontido mais portátil hoje: abre em qualquer navegador sem rede, não depende de um contêiner binário nem de MIME multipart, e é lido por qualquer parser de HTML, navegador ou LLM.

**Como o arquivo é gerado:**
- Imagens **locais** (caminhos relativos ao documento salvo, absolutos ou `file://`) são lidas do disco e embutidas; limite de **25 MB** por imagem. Imagens **http(s)** são baixadas e embutidas; limite de **15 MB** e timeout de 15 s. Imagens que já são `data:` permanecem como estão.
- Imagens que não puderem ser lidas/baixadas **mantêm o `src` original** e são listadas como avisos no painel **Resultados** (a exportação não falha por causa delas).
- **Removido:** scripts, `<style>`/folhas externas (`<link>`), `<iframe>`, `<object>/<embed>`, `<video>/<audio>`, `<canvas>`, SVG inline, controles de formulário (`input`, `button`, `select`, `textarea`…), comentários, atributos de apresentação/comportamento (`class`, `style`, `data-*`, `on*`, `target`, `rel`, `width`…). O `<form>` é desembrulhado (os rótulos/textos internos ficam). Links `javascript:` perdem o `href`.
- **Mantido:** a estrutura semântica (títulos, parágrafos, listas, tabelas, `figure`/`figcaption`, citações, `pre`/`code`), links `href`, âncoras `id`, `alt`/`title` das imagens, `colspan`/`rowspan`/`scope`, `lang`, `datetime` e `cite`.
- **Cabeçalho:** `<meta charset="utf-8">`, `viewport`, `<title>` (do documento ou do primeiro `<h1>`) e uma folha de estilo mínima para leitura confortável (claro/escuro e impressão).
- O nome sugerido é `<nome>.single.html` na mesma pasta do documento.

**Por que não MHTML ou Web Bundles?**
- **MHTML (`.mht`)**: é MIME multipart; na prática só o Chromium/Edge abre bem, o suporte em Firefox/Safari é ausente ou irregular e ferramentas/LLMs tratam o arquivo como e-mail empacotado, não como HTML.
- **Web Bundles (`.wbn`)**: contêiner binário CBOR; a navegação experimental foi **removida do Chrome em fevereiro de 2023** e o formato ficou restrito a casos experimentais/IWA — nada amigável a LLMs ou a leitores de HTML.
- **HTML único com data URIs**: é o que ferramentas consolidadas como o SingleFile produzem; qualquer navegador abre, qualquer parser lê e o texto continua em tags semânticas. O custo é o crescimento de ~33% das imagens em base64 e o fato de LLMs de texto não “verem” a imagem — por isso `alt` e `figcaption` são preservados e o **Markdown** fica disponível como exportação irmã, mais leve para prompts de texto.
- **Markdown** é o formato mais econômico em tokens para LLMs de texto; para um arquivo único com imagens visíveis, use o HTML único. Os dois podem ser exportados do mesmo documento.

Referências consultadas: [Chrome for Developers — Web Bundles](https://developer.chrome.com/docs/web-platform/web-bundles) (implementação experimental removida em 2023), [SingleFile](https://github.com/gildas-lormeau/SingleFile), [MDN — data URLs](https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Basics_of_HTTP/Data_URLs), [MDN — MIME types](https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Basics_of_HTTP/MIME_types) e [discussão sobre MHTML no Hacker News](https://news.ycombinator.com/item?id=21433758).

### Extras
Múltiplas abas com indicação de alterações não salvas; restauração da sessão; visualização no navegador padrão (F5, com `<base>` para o arquivo salvo); menus completos (Arquivo, Editar, Exibir, Inserir, Comandos, Relatórios, Ajuda) e atalhos de teclado.

### Removido nesta simplificação (v0.2.0)
- Menu **Site**, escolha de pasta de site, lista de arquivos do site e verificação de links contra pasta de site.
- Aba **Aplicativo** da barra Inserir (Recordset, texto dinâmico, região repetida, formulário de registro) e todo o suporte a geração/preservação de blocos de servidor PHP/ASP/CFML.
- A verificação de links agora confere apenas âncoras internas e classifica os demais links.

---

## Stack e arquitetura

| Camada | Tecnologia |
| --- | --- |
| Shell desktop / empacotamento | Electron 45, electron-vite 5, electron-builder 26 |
| Interface | React 19 + TypeScript 5.9, CSS próprio (tema escuro) |
| Editor de código | CodeMirror 6 |
| Mapeamento HTML ↔ código | parse5 8 |
| Markdown → HTML | `marked` (GFM) |
| HTML → Markdown | `turndown` + `turndown-plugin-gfm` |
| Estado | Zustand 5 |
| Ícones | lucide-react |
| Testes | Vitest (38 testes: markdown, HTML único, relatórios, sourceMap, diff, util) + `happy-dom` para testes de DOM |

```
src/
  main/index.ts              processo principal: janela, IPC (abrir/salvar, escolher caminho, resolver imagens, preview, sessão)
  preload/index.ts           contextBridge → window.pageforge
  shared/api.ts              contrato tipado da API
  renderer/
    index.html
    src/
      App.tsx                layout, atalhos globais, persistência de sessão
      components/
        MenuBar.tsx          menus (Arquivo com Exportar), Ajuda
        InsertBar.tsx        barra Inserir (6 abas)
        DocumentTabs.tsx     abas de documentos
        DocumentWindow.tsx   barra do documento, modos, botões Exportar HTML / Salvar / Visualizar
        DesignCanvas.tsx     iframe de design, seleção, overlay, alça, inserção, <base> de pré-visualização
        CodeEditor.tsx       CodeMirror e sincronização
        TagBar.tsx           seletor de tags + tamanho/tempo de download
        PropertiesInspector.tsx  inspetor contextual
        ImageMapDialog.tsx   editor de mapa de imagem
        Dock.tsx / FloatingPanels.tsx  painéis encaixáveis e flutuantes
        GenericDialog.tsx    diálogos de formulário
        controls.tsx         campos reutilizáveis (rascunho/blur, select, cor)
        StatusBar.tsx        status, modo, selo Markdown
        panels/              CSS, Elementos AP, Comportamentos, Histórico, Referência,
                             Inspetor de Tags, Frames, Resultados + registry
      lib/
        markdown.ts          isMarkdownPath, markdownToHtmlDocument (marked), htmlToMarkdown (turndown + GFM)
        exportHtml.ts        buildSingleFileHtml: limpeza + imagens em data URI + HTML semântico com CSS mínimo
        htmlDom.ts           conversões HTML ↔ DOM (DOMParser)
        sourceMap.ts         paths e offsets com parse5
        reports.ts           busca, validação, links, compatibilidade (funções puras)
        reportActions.ts     ações dos relatórios no store
        cssRules.ts          parsing/escrita de regras CSS via CSSOM
        insertBar.ts         itens da barra Inserir e diálogos
        referenceData.ts     conteúdo do manual de referência
        templates.ts         documento novo e layouts de frameset
        diff.ts              edição mínima (splice) para gravação/reprodução de comandos
        refs.ts              pontes imperativas entre store, CodeMirror e iframe
        util.ts              utilitários (bytes, download 56 kbps, cores, caminhos)
      store/editorStore.ts   estado global (abas, histórico, seleção, painéis, gravação, exportação, sessão)
      styles/global.css      tema e layout
      types/                 declarações de tipos (turndown-plugin-gfm)
tests/                       Vitest: markdown, exportHtml (happy-dom), reports, sourceMap, diff, util
build/                       ícone e entitlements do macOS
scripts/make-icons.sh        regenera build/icon.png (ImageMagick)
.github/workflows/build.yml  CI: testes + empacotamento Linux/Windows/macOS
electron-builder.yml         configuração de instaladores
```

### Decisões técnicas
- **Design sem poluir o HTML:** iframe com `sandbox="allow-same-origin"` (scripts não executam), `document.designMode = 'on'` e nenhum atributo injetado no documento; a seleção é desenhada por overlay no documento hospedeiro. A tag `<base data-pf-preview-base>` existe apenas no iframe e é removida em toda serialização.
- **Pré-visualização de caminhos relativos:** ao abrir um `.html` ou `.md` salvo, o iframe recebe `<base href="file:///pasta/">`, então imagens relativas aparecem no Design; o preview (F5) grava um arquivo temporário com a mesma base.
- **Histórico unificado:** Design, Código, propriedades, CSS e inserções passam pelo mesmo histórico por aba; digitação é agrupada.
- **Comandos gravados:** cada alteração confirmada vira uma edição mínima (`start`, `removed`, `inserted`); a reprodução reaplica os passos e ignora substituições cujo trecho original não existe mais no mesmo ponto.
- **Exportação HTML única desacoplada:** o núcleo (`buildSingleFileHtml`) só depende de `DOMParser` e de um `resolveImage(src)`; o processo principal resolve arquivos locais/remotos com limites de tamanho e timeout.

---

## Desenvolvimento

Requisitos: **Node.js 20+** (recomendado 22) e npm.

```bash
npm install
npm run dev          # desenvolvimento com hot reload
npm run build        # compila main, preload e renderer para out/
npm start            # executa a build de produção
npm run typecheck    # TypeScript (main/preload/shared + renderer/testes)
npm test             # testes unitários (Vitest)
```

### Gerar instaladores

Configuração em `electron-builder.yml`, sempre a partir de `npm run build`:

| Plataforma | Comando | Artefatos em `release/` |
| --- | --- | --- |
| Linux | `npm run dist:linux` | `PageForge-<versão>-x86_64.AppImage` e `PageForge-<versão>-amd64.deb` |
| Windows | `npm run dist:win` | `PageForge-<versão>-setup-x64.exe` (NSIS) |
| macOS | `npm run dist:mac` | `.dmg` e `.zip` para Intel (`x64`) e Apple Silicon (`arm64`) |
| Todos (no OS atual) | `npm run dist` | conforme a plataforma |

- **Assinatura:** builds sem assinatura por padrão (SmartScreen no Windows; no macOS use menu de contexto → Abrir ou Ajustes → Privacidade e Segurança). Para distribuição pública, configure `CSC_LINK`/`CSC_KEY_PASSWORD` e as credenciais da Apple no ambiente.
- **CI multi-OS:** `.github/workflows/build.yml` roda `typecheck`, testes e empacotamento em `ubuntu-latest`, `windows-latest` e `macos-latest`, com argumentos explícitos de arquitetura (`--x64`, `--arm64` no macOS), e publica os artefatos.
- O repositório é publicado em https://github.com/hdmabuse/pageforge (tag `v0.1.0` corresponde à versão anterior, com gestão de sites e aba Aplicativo; a versão atual é `0.2.0`).

---

## Atalhos de teclado

| Atalho | Ação |
| --- | --- |
| `Ctrl+N` / `Ctrl+O` | Novo documento / abrir arquivo (HTML ou Markdown) |
| `Ctrl+S` / `Ctrl+Shift+S` | Salvar / salvar como (Markdown se `.md`; HTML se `.html`) |
| `Ctrl+W` | Fechar aba |
| `Ctrl+Z` / `Ctrl+Y` ou `Ctrl+Shift+Z` | Desfazer / refazer |
| `Ctrl+1` / `Ctrl+2` / `Ctrl+3` | Modos Design / Código / Dividido |
| `F5` | Visualizar no navegador padrão |
| `Enter` / `Esc` | Confirmar / cancelar campos do inspetor e diálogos |
| Duplo clique em regra CSS | Editar regra no painel Estilos CSS |

---

## Limitações conhecidas

- **Comportamentos:** painel ainda sem efeitos JavaScript (aguarda a especificação original, seção 6).
- **Markdown:** a conversão é estrutural. Markdown não carrega CSS, classes, `id`, alinhamentos, células mescladas ou HTML de layout complexo; o ida-e-volta preserva títulos, parágrafos, ênfase, links, listas, tabelas simples, imagens, citações e blocos de código, mas descarta estilos inline e scripts.
- **HTML único:** imagens embutidas em base64 aumentam o arquivo (~33%); LLMs de texto não interpretam a imagem em si (apenas `alt`/legenda). Imagens acima dos limites (25 MB locais / 15 MB remotas), caminhos relativos de documentos não salvos ou URLs inacessíveis não são embutidos e são reportados. O formato final é uma página para leitura, não preserva interatividade, formulários, vídeos ou scripts.
- **Flash/Shockwave/Applets Java:** apenas marcação histórica; **framesets** não têm edição visual (use o modo Código ou o painel Frames).
- **Mapa de imagem:** áreas definidas por coordenadas em formulário, não por desenho direto.
- **Relatório de compatibilidade:** heurístico (tags/atributos obsoletos e recursos CSS/JS conhecidos), não é um caniuse completo.

## Licença

MIT — veja [LICENSE](LICENSE).
