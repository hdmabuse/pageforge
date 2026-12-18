/**
 * Manual de referência interno (HTML, CSS e JavaScript) exibido no painel Referência.
 * Conteúdo original, resumido e em português, inspirado em documentação pública da web.
 */

export type ReferenceCategory = 'html' | 'css' | 'js'

export interface ReferenceEntry {
  name: string
  kind: string
  summary: string
  syntax: string
  example?: string
  notes?: string[]
  link?: string
}

const MDN = 'https://developer.mozilla.org/pt-BR/docs/Web/'

export const REFERENCE_CATEGORIES: Array<{ id: ReferenceCategory; label: string }> = [
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'js', label: 'JavaScript' }
]

const html: ReferenceEntry[] = [
  {
    name: 'a',
    kind: 'Elemento HTML — hyperlink',
    summary: 'Cria um link para outra página, um arquivo, um endereço de e-mail ou uma âncora dentro do próprio documento.',
    syntax: '<a href="url" target="_blank" title="dica">texto do link</a>',
    example: '<a href="https://exemplo.com" target="_blank" rel="noopener">Visite o site</a>\n<a href="mailto:contato@exemplo.com">Envie um e-mail</a>\n<a href="#secao2">Ir para a seção 2</a>',
    notes: [
      'href é o destino; sem href o elemento não é um link navegável.',
      'target="_blank" abre em nova aba/janela; combine com rel="noopener".',
      'Para âncoras internas, use href="#id" apontando para um elemento com id="secao2".'
    ],
    link: `${MDN}HTML/Element/a`
  },
  {
    name: 'img',
    kind: 'Elemento HTML — imagem',
    summary: 'Incorpora uma imagem na página. O navegador busca o arquivo indicado em src e o exibe no fluxo do texto ou como bloco.',
    syntax: '<img src="caminho/imagem.jpg" alt="descrição" width="300" height="200">',
    example: '<img src="imagens/foto.jpg" alt="Foto da equipe" width="480" height="320">',
    notes: [
      'alt é obrigatório para acessibilidade: descreve a imagem para leitores de tela e aparece se ela não carregar.',
      'Informe width e height para reservar espaço e evitar que o layout "pule" durante o carregamento.',
      'Formatos comuns: JPEG (fotos), PNG (transparência), GIF (animação), SVG (vetores) e WebP (moderno).'
    ],
    link: `${MDN}HTML/Element/img`
  },
  {
    name: 'table',
    kind: 'Elemento HTML — tabela',
    summary: 'Representa dados tabulares em linhas e colunas. Deve ser usada para dados, não para montar o layout da página.',
    syntax: '<table border="1" cellpadding="4" cellspacing="0" width="100%">\n  <caption>Legenda</caption>\n  <thead><tr><th>Coluna</th></tr></thead>\n  <tbody><tr><td>Dado</td></tr></tbody>\n</table>',
    notes: [
      'thead, tbody e tfoot agrupam linhas; O navegador cria o tbody automaticamente se você não o declarar.',
      'th é uma célula de cabeçalho; td é uma célula de dados.',
      'Atributos clássicos como border, cellpadding, cellspacing, bgcolor e align são obsoletos em HTML5 — prefira CSS.'
    ],
    link: `${MDN}HTML/Element/table`
  },
  {
    name: 'tr',
    kind: 'Elemento HTML — linha de tabela',
    summary: 'Define uma linha de células dentro de uma tabela, thead, tbody ou tfoot.',
    syntax: '<tr> <td>…</td> <td>…</td> </tr>',
    example: '<table border="1">\n  <tr><th>Nome</th><th>E-mail</th></tr>\n  <tr><td>Ana</td><td>ana@exemplo.com</td></tr>\n</table>',
    link: `${MDN}HTML/Element/tr`
  },
  {
    name: 'td',
    kind: 'Elemento HTML — célula de dados',
    summary: 'Representa uma célula de dados comum em uma linha de tabela. Pode ocupar várias colunas (colspan) ou linhas (rowspan).',
    syntax: '<td colspan="2" rowspan="1" align="center" valign="middle">conteúdo</td>',
    example: '<tr>\n  <td colspan="2">Total: R$ 120,00</td>\n</tr>',
    notes: [
      'colspan e rowspan permitem mesclar células; use com moderação para manter a tabela legível.',
      'align e valign são atributos clássicos; em CSS use text-align e vertical-align.'
    ],
    link: `${MDN}HTML/Element/td`
  },
  {
    name: 'th',
    kind: 'Elemento HTML — célula de cabeçalho',
    summary: 'Célula de cabeçalho de uma tabela. Por padrão o texto aparece em negrito e centralizado.',
    syntax: '<th scope="col">Título da coluna</th>',
    example: '<tr><th scope="col">Produto</th><th scope="col">Preço</th></tr>',
    link: `${MDN}HTML/Element/th`
  },
  {
    name: 'form',
    kind: 'Elemento HTML — formulário',
    summary: 'Agrupa controles de entrada e define para onde e como os dados serão enviados quando o formulário for submetido.',
    syntax: '<form action="processar.php" method="post" enctype="multipart/form-data">…</form>',
    example: '<form action="processar.php" method="post">\n  <label for="nome">Nome:</label>\n  <input type="text" id="nome" name="nome">\n  <input type="submit" value="Enviar">\n</form>',
    notes: [
      'method="get" envia os dados na URL (busca); method="post" envia no corpo da requisição (cadastro/login).',
      'enctype="multipart/form-data" é necessário para enviar arquivos (input type="file").'
    ],
    link: `${MDN}HTML/Element/form`
  },
  {
    name: 'input',
    kind: 'Elemento HTML — campo de entrada',
    summary: 'Cria um controle interativo de uma linha. O atributo type define o comportamento: texto, e-mail, senha, número, data, caixa de seleção, botão etc.',
    syntax: '<input type="text" id="nome" name="nome" value="" placeholder="Digite seu nome" required>',
    example: '<input type="email" name="email" placeholder="voce@exemplo.com" required>\n<input type="checkbox" name="aceite" value="sim"> Aceito os termos\n<input type="submit" value="Cadastrar">',
    notes: [
      'Use sempre id + <label for="id"> para rotular o campo.',
      'required impede o envio se o campo estiver vazio; pattern valida com expressão regular.',
      'name é o nome com que o valor chega ao servidor; sem name o campo não é enviado.'
    ],
    link: `${MDN}HTML/Element/input`
  },
  {
    name: 'select',
    kind: 'Elemento HTML — lista de seleção',
    summary: 'Cria uma lista suspensa (ou uma caixa de listagem com size > 1) com opções definidas por elementos option.',
    syntax: '<select name="estado" id="estado">\n  <option value="SP">São Paulo</option>\n</select>',
    example: '<label for="fruta">Fruta:</label>\n<select id="fruta" name="fruta">\n  <option value="">Selecione…</option>\n  <option value="maca">Maçã</option>\n  <option value="banana" selected>Banana</option>\n</select>',
    notes: ['multiple permite selecionar várias opções.', 'size define quantas opções ficam visíveis.'],
    link: `${MDN}HTML/Element/select`
  },
  {
    name: 'option',
    kind: 'Elemento HTML — opção',
    summary: 'Representa um item dentro de um select, optgroup ou datalist.',
    syntax: '<option value="valor" selected disabled>Rótulo</option>',
    notes: ['Sem o atributo value, o valor enviado é o próprio texto da opção.', 'selected marca a opção inicialmente escolhida.'],
    link: `${MDN}HTML/Element/option`
  },
  {
    name: 'textarea',
    kind: 'Elemento HTML — área de texto',
    summary: 'Campo de entrada de múltiplas linhas para textos longos, como mensagens e comentários.',
    syntax: '<textarea name="mensagem" rows="5" cols="40">texto inicial</textarea>',
    example: '<label for="msg">Mensagem:</label><br>\n<textarea id="msg" name="mensagem" rows="5" cols="40"></textarea>',
    link: `${MDN}HTML/Element/textarea`
  },
  {
    name: 'button',
    kind: 'Elemento HTML — botão',
    summary: 'Botão clicável que pode conter texto e outros elementos. O tipo padrão é submit quando dentro de um formulário.',
    syntax: '<button type="submit">Enviar</button>',
    example: '<button type="button" onclick="alert(\'Olá!\')">Clique</button>\n<button type="reset">Limpar</button>',
    notes: ['type="submit" envia o formulário; type="reset" limpa os campos; type="button" não faz nada por si só.'],
    link: `${MDN}HTML/Element/button`
  },
  {
    name: 'label',
    kind: 'Elemento HTML — rótulo',
    summary: 'Associa um texto descritivo a um controle de formulário. Clicar no rótulo foca ou ativa o controle associado.',
    syntax: '<label for="idDoCampo">Texto</label>',
    example: '<label for="telefone">Telefone:</label>\n<input type="tel" id="telefone" name="telefone">',
    link: `${MDN}HTML/Element/label`
  },
  {
    name: 'div',
    kind: 'Elemento HTML — contêiner genérico',
    summary: 'Bloco genérico sem significado semântico, usado para agrupar conteúdo e aplicar estilos, layout ou scripts.',
    syntax: '<div id="conteudo" class="caixa" style="width: 300px;">…</div>',
    notes: ['Prefira elementos semânticos (header, nav, main, section, article, footer) quando o papel do bloco for claro.'],
    link: `${MDN}HTML/Element/div`
  },
  {
    name: 'span',
    kind: 'Elemento HTML — contêiner em linha',
    summary: 'Contêiner genérico em linha para trechos de texto que precisam de estilo ou comportamento próprios.',
    syntax: '<span class="destaque">texto</span>',
    example: '<p>Atenção: <span style="color: #c0392b; font-weight: bold;">prazo final</span> na sexta-feira.</p>',
    link: `${MDN}HTML/Element/span`
  },
  {
    name: 'p',
    kind: 'Elemento HTML — parágrafo',
    summary: 'Representa um parágrafo de texto. O navegador aplica margens verticais e quebras de linha automáticas.',
    syntax: '<p>Texto do parágrafo</p>',
    notes: ['A tag de fechamento </p> pode ser omitida quando o parágrafo é seguido por outro bloco, mas incluí-la é boa prática.'],
    link: `${MDN}HTML/Element/p`
  },
  {
    name: 'h1 a h6',
    kind: 'Elementos HTML — títulos',
    summary: 'Definem títulos de seção em seis níveis hierárquicos: h1 é o mais importante e h6 o menos importante.',
    syntax: '<h1>Título principal</h1>\n<h2>Subtítulo</h2>',
    notes: ['Use apenas um h1 por página e não pule níveis (h1 → h3) para manter a estrutura acessível.'],
    link: `${MDN}HTML/Element/Heading_Elements`
  },
  {
    name: 'ul / ol / li',
    kind: 'Elementos HTML — listas',
    summary: 'ul cria listas com marcadores, ol listas numeradas e li cada item da lista.',
    syntax: '<ul>\n  <li>Item</li>\n</ul>\n<ol type="A">\n  <li>Primeiro</li>\n</ol>',
    notes: ['O atributo type em ul aceita disc, circle ou square; em ol aceita 1, A, a, I ou i.'],
    link: `${MDN}HTML/Element/ul`
  },
  {
    name: 'dl / dt / dd',
    kind: 'Elementos HTML — lista de definições',
    summary: 'dl agrupa termos (dt) e suas descrições (dd), como em glossários e perguntas frequentes.',
    syntax: '<dl>\n  <dt>HTML</dt>\n  <dd>Linguagem de marcação para páginas web.</dd>\n</dl>',
    link: `${MDN}HTML/Element/dl`
  },
  {
    name: 'head',
    kind: 'Elemento HTML — cabeçalho do documento',
    summary: 'Contém metadados do documento que não são exibidos na página: título, codificação, folhas de estilo, scripts e meta tags.',
    syntax: '<head>\n  <meta charset="utf-8">\n  <title>Título</title>\n  <link rel="stylesheet" href="estilo.css">\n</head>',
    notes: ['title é obrigatório e aparece na aba do navegador e nos resultados de busca.'],
    link: `${MDN}HTML/Element/head`
  },
  {
    name: 'meta',
    kind: 'Elemento HTML — metadados',
    summary: 'Fornece informações sobre o documento, como codificação, descrição, palavras-chave, autor, viewport e redirecionamento.',
    syntax: '<meta name="description" content="Descrição da página">\n<meta charset="utf-8">\n<meta http-equiv="refresh" content="5;url=https://exemplo.com">',
    notes: [
      'charset="utf-8" deve ser a primeira meta para garantir a acentuação correta.',
      'description é usada por buscadores; keywords é praticamente ignorada hoje.',
      'viewport controla a escala em dispositivos móveis: width=device-width, initial-scale=1.'
    ],
    link: `${MDN}HTML/Element/meta`
  },
  {
    name: 'link',
    kind: 'Elemento HTML — vínculo externo',
    summary: 'Liga o documento a recursos externos. O uso mais comum é carregar folhas de estilo CSS.',
    syntax: '<link rel="stylesheet" href="estilo.css" type="text/css">',
    example: '<link rel="stylesheet" href="css/site.css">\n<link rel="icon" href="favicon.ico">',
    notes: ['O elemento link é vazio (não tem tag de fechamento).'],
    link: `${MDN}HTML/Element/link`
  },
  {
    name: 'style',
    kind: 'Elemento HTML — folha de estilo interna',
    summary: 'Embute regras CSS diretamente no documento, normalmente dentro do head.',
    syntax: '<style type="text/css">\np { color: #333; }\n</style>',
    notes: ['O painel Estilos CSS cria e edita as regras do primeiro bloco style do documento.'],
    link: `${MDN}HTML/Element/style`
  },
  {
    name: 'script',
    kind: 'Elemento HTML — script',
    summary: 'Insere ou referencia código JavaScript executado pelo navegador. Pode ficar no head ou no fim do body.',
    syntax: '<script src="app.js" defer></script>\n<script>\n  console.log("Olá");\n</script>',
    notes: [
      'defer baixa o script em paralelo e o executa após o HTML ser analisado.',
      'async executa assim que o download termina, sem garantir a ordem.',
      'No modo Design do editor, scripts não são executados; use Visualizar (F5) para testá-los.'
    ],
    link: `${MDN}HTML/Element/script`
  },
  {
    name: 'iframe',
    kind: 'Elemento HTML — quadro embutido',
    summary: 'Incorpora outro documento HTML dentro da página atual: mapas, vídeos, formulários de terceiros etc.',
    syntax: '<iframe src="https://exemplo.com" width="560" height="315" title="Descrição" frameborder="0" allowfullscreen></iframe>',
    notes: ['Sempre informe title para acessibilidade.', 'Muitos sites bloqueiam incorporação por cabeçalhos X-Frame-Options ou Content-Security-Policy.'],
    link: `${MDN}HTML/Element/iframe`
  },
  {
    name: 'video',
    kind: 'Elemento HTML5 — vídeo',
    summary: 'Reproduz vídeos diretamente no navegador, sem plug-ins, com controles opcionais.',
    syntax: '<video src="video.mp4" width="480" height="270" controls poster="capa.jpg">\n  Seu navegador não suporta vídeo HTML5.\n</video>',
    notes: [
      'Atributos booleanos: controls, autoplay, loop, muted, playsinline.',
      'Para oferecer vários formatos, use elementos <source src="..." type="..."> dentro do video.',
      'Navegadores móveis geralmente exigem muted para permitir autoplay.'
    ],
    link: `${MDN}HTML/Element/video`
  },
  {
    name: 'audio',
    kind: 'Elemento HTML5 — áudio',
    summary: 'Reproduz arquivos de áudio no navegador com controles nativos.',
    syntax: '<audio src="som.mp3" controls preload="none">\n  Seu navegador não suporta áudio HTML5.\n</audio>',
    link: `${MDN}HTML/Element/audio`
  },
  {
    name: 'object / embed / applet',
    kind: 'Elementos HTML — conteúdo incorporado (legado)',
    summary: 'Incorpora conteúdos externos e plug-ins: Flash (object/embed), Shockwave e applets Java (applet). São tecnologias obsoletas nos navegadores atuais.',
    syntax: '<object type="application/x-shockwave-flash" data="filme.swf" width="300" height="200">…</object>\n<embed src="filme.swf" type="application/x-shockwave-flash" width="300" height="200">\n<applet code="MinhaApplet.class" width="300" height="200"></applet>',
    notes: [
      'Flash e Java Applets não são executados por navegadores modernos; use vídeo/áudio HTML5, canvas ou SVG.',
      'A barra Inserir › Mídia ainda gera essas marcações para manter páginas antigas.'
    ],
    link: `${MDN}HTML/Element/object`
  },
  {
    name: 'frameset / frame',
    kind: 'Elementos HTML — quadros (legado)',
    summary: 'Dividem a janela do navegador em vários documentos independentes. Foram removidos do HTML5 e são obsoletos.',
    syntax: '<frameset cols="150,50%">\n  <frame src="menu.html" name="leftFrame">\n  <frame src="principal.html" name="mainFrame">\n</frameset>',
    notes: ['Em projetos novos, prefira iframe, CSS Grid/Flexbox ou páginas separadas.', 'O painel Frames lista e permite selecionar cada quadro de um frameset.'],
    link: `${MDN}HTML/Element/frameset`
  },
  {
    name: 'map / area',
    kind: 'Elementos HTML — mapa de imagem',
    summary: 'map associa um nome a uma imagem; area define regiões clicáveis (retângulo, círculo, polígono) com links próprios.',
    syntax: '<img src="mapa.jpg" usemap="#mapa" alt="Mapa">\n<map name="mapa">\n  <area shape="rect" coords="0,0,100,80" href="sala.html" alt="Sala">\n</map>',
    notes: ['O usemap da imagem deve começar com # e corresponder ao name do map.', 'Coordenadas em pixels relativas ao canto superior esquerdo da imagem.'],
    link: `${MDN}HTML/Element/area`
  },
  {
    name: 'hr / br',
    kind: 'Elementos HTML — linha horizontal e quebra de linha',
    summary: 'hr insere uma linha horizontal temática (separação de conteúdo); br força uma quebra de linha.',
    syntax: '<hr width="100%" size="1" color="#999999">\n<p>Linha 1<br>Linha 2</p>',
    notes: ['Ambos são elementos vazios e não possuem tag de fechamento.'],
    link: `${MDN}HTML/Element/hr`
  },
  {
    name: 'strong / em / b / i',
    kind: 'Elementos HTML — ênfase',
    summary: 'strong indica importância (normalmente negrito) e em indica ênfase (normalmente itálico). b e i são estilísticos, sem significado semântico.',
    syntax: '<p><strong>Atenção:</strong> leia <em>todo</em> o contrato.</p>',
    link: `${MDN}HTML/Element/strong`
  },
  {
    name: 'blockquote / pre / code',
    kind: 'Elementos HTML — citação e código',
    summary: 'blockquote marca uma citação em bloco; pre preserva espaços e quebras de linha; code marca trechos de código.',
    syntax: '<blockquote cite="https://exemplo.com">Texto citado.</blockquote>\n<pre><code>console.log("Olá");</code></pre>',
    link: `${MDN}HTML/Element/blockquote`
  }
]

const css: ReferenceEntry[] = [
  {
    name: 'color',
    kind: 'Propriedade CSS — texto',
    summary: 'Define a cor do texto de um elemento.',
    syntax: 'color: #333333;',
    example: 'p { color: #333333; }\na.destaque { color: rgb(192, 57, 43); }',
    notes: ['Formatos: nomes (red), hexadecimal (#rgb ou #rrggbb), rgb()/rgba(), hsl()/hsla().', 'Herda do elemento pai por padrão.'],
    link: `${MDN}CSS/color`
  },
  {
    name: 'background-color',
    kind: 'Propriedade CSS — fundo',
    summary: 'Define a cor de fundo da caixa do elemento.',
    syntax: 'background-color: #f5f5f5;',
    example: 'body { background-color: #ffffff; }\n.caixa { background-color: rgba(0, 0, 0, 0.06); }',
    notes: ['O fundo cobre o conteúdo, o padding e a borda (até a borda externa).'],
    link: `${MDN}CSS/background-color`
  },
  {
    name: 'background-image',
    kind: 'Propriedade CSS — fundo',
    summary: 'Aplica uma ou mais imagens como fundo de um elemento.',
    syntax: 'background-image: url("imagens/fundo.jpg");',
    example: 'body {\n  background-image: url("fundo.jpg");\n  background-repeat: no-repeat;\n  background-size: cover;\n}',
    notes: ['Controle a repetição com background-repeat e o ajuste com background-size/background-position.', 'Gradientes também são imagens: linear-gradient(#fff, #ccc).'],
    link: `${MDN}CSS/background-image`
  },
  {
    name: 'background',
    kind: 'Propriedade CSS — atalho de fundo',
    summary: 'Atalho para definir cor, imagem, repetição, posição e tamanho de fundo em uma única declaração.',
    syntax: 'background: #ffffff url("fundo.jpg") no-repeat center / cover;',
    link: `${MDN}CSS/background`
  },
  {
    name: 'font-family',
    kind: 'Propriedade CSS — tipografia',
    summary: 'Define a lista de fontes preferidas para o texto, da primeira à última alternativa genérica.',
    syntax: 'font-family: Arial, Helvetica, sans-serif;',
    example: 'body { font-family: "Segoe UI", Tahoma, sans-serif; }\nh1 { font-family: Georgia, "Times New Roman", serif; }',
    notes: ['Nomes com espaço devem ficar entre aspas.', 'Termine sempre com uma família genérica: serif, sans-serif, monospace, cursive ou fantasy.'],
    link: `${MDN}CSS/font-family`
  },
  {
    name: 'font-size',
    kind: 'Propriedade CSS — tipografia',
    summary: 'Define o tamanho da fonte do texto.',
    syntax: 'font-size: 16px;',
    example: 'p { font-size: 14px; }\nh1 { font-size: 2rem; }',
    notes: ['Unidades absolutas: px, pt. Relativas: em, rem, %, vw. Prefira rem/em para respeitar as preferências do usuário.'],
    link: `${MDN}CSS/font-size`
  },
  {
    name: 'font-weight',
    kind: 'Propriedade CSS — tipografia',
    summary: 'Define a espessura (peso) da fonte: normal, bold ou valores numéricos de 100 a 900.',
    syntax: 'font-weight: bold;',
    example: 'strong { font-weight: 700; }\n.leve { font-weight: 300; }',
    link: `${MDN}CSS/font-weight`
  },
  {
    name: 'font-style',
    kind: 'Propriedade CSS — tipografia',
    summary: 'Seleciona o estilo da fonte: normal, italic (itálico) ou oblique.',
    syntax: 'font-style: italic;',
    link: `${MDN}CSS/font-style`
  },
  {
    name: 'text-align',
    kind: 'Propriedade CSS — texto',
    summary: 'Alinha o texto (e conteúdo em linha) horizontalmente dentro do bloco: left, right, center ou justify.',
    syntax: 'text-align: center;',
    example: 'h1 { text-align: center; }\n.resumo { text-align: justify; }',
    link: `${MDN}CSS/text-align`
  },
  {
    name: 'text-decoration',
    kind: 'Propriedade CSS — texto',
    summary: 'Aplica linhas decorativas ao texto: underline, overline, line-through ou none.',
    syntax: 'text-decoration: none;',
    example: 'a { text-decoration: none; }\na:hover { text-decoration: underline; }',
    link: `${MDN}CSS/text-decoration`
  },
  {
    name: 'line-height',
    kind: 'Propriedade CSS — tipografia',
    summary: 'Define a altura da linha (espaçamento entre linhas de texto).',
    syntax: 'line-height: 1.5;',
    notes: ['Valores sem unidade (ex.: 1.5) são recomendados porque se ajustam ao tamanho da fonte.'],
    link: `${MDN}CSS/line-height`
  },
  {
    name: 'margin',
    kind: 'Propriedade CSS — caixa (espaçamento externo)',
    summary: 'Define os espaçamentos externos ao redor do elemento, entre ele e os vizinhos.',
    syntax: 'margin: 10px 20px;            /* vertical | horizontal */\nmargin: 10px 20px 30px 40px;  /* topo | direita | baixo | esquerda */\nmargin: 0 auto;               /* centraliza bloco com largura definida */',
    notes: ['margin-top/right/bottom/left controlam cada lado.', 'Margens verticais adjacentes podem colapsar (a maior prevalece).', 'Use margin: 0 auto para centralizar um bloco de largura fixa.'],
    link: `${MDN}CSS/margin`
  },
  {
    name: 'padding',
    kind: 'Propriedade CSS — caixa (espaçamento interno)',
    summary: 'Define o espaço entre o conteúdo e a borda do elemento.',
    syntax: 'padding: 8px 12px;',
    notes: ['Com box-sizing: border-box, padding e borda são incluídos na largura declarada.'],
    link: `${MDN}CSS/padding`
  },
  {
    name: 'border',
    kind: 'Propriedade CSS — borda',
    summary: 'Atalho para largura, estilo e cor da borda.',
    syntax: 'border: 1px solid #cccccc;',
    example: '.caixa { border: 1px solid #ccc; border-radius: 8px; }\n.so-embaixo { border-bottom: 2px solid #ff8a3d; }',
    notes: ['Estilos comuns: solid, dashed, dotted, double, none. Sem estilo, a borda não aparece mesmo com largura definida.'],
    link: `${MDN}CSS/border`
  },
  {
    name: 'border-radius',
    kind: 'Propriedade CSS3 — cantos arredondados',
    summary: 'Arredonda os cantos da caixa. Aceita um valor para todos os cantos ou quatro valores por canto.',
    syntax: 'border-radius: 8px;',
    notes: ['Com 50% em um quadrado, o elemento vira um círculo.', 'Não é suportado por navegadores muito antigos (IE8 e anteriores).'],
    link: `${MDN}CSS/border-radius`
  },
  {
    name: 'box-shadow',
    kind: 'Propriedade CSS3 — sombra',
    summary: 'Aplica uma ou mais sombras ao redor da caixa do elemento.',
    syntax: 'box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);',
    notes: ['Valores: deslocamento X, deslocamento Y, desfoque, expansão (opcionais) e cor. Use inset para sombra interna.'],
    link: `${MDN}CSS/box-shadow`
  },
  {
    name: 'width / height',
    kind: 'Propriedades CSS — dimensões',
    summary: 'Definem a largura e a altura da área de conteúdo do elemento.',
    syntax: 'width: 300px;\nheight: 200px;\nmax-width: 100%;',
    notes: ['Em elementos em linha (span, a), width/height não se aplicam sem display: inline-block ou block.', 'max-width: 100% torna imagens responsivas.'],
    link: `${MDN}CSS/width`
  },
  {
    name: 'display',
    kind: 'Propriedade CSS — exibição',
    summary: 'Define o tipo de caixa de exibição do elemento e como ele se relaciona com os vizinhos.',
    syntax: 'display: block;',
    example: '.menu li { display: inline-block; }\n.oculto { display: none; }\n.grade { display: grid; grid-template-columns: 1fr 1fr; }',
    notes: ['none remove o elemento do layout (diferente de visibility: hidden, que reserva o espaço).', 'Valores modernos: flex, grid, inline-flex, inline-grid.'],
    link: `${MDN}CSS/display`
  },
  {
    name: 'position',
    kind: 'Propriedade CSS — posicionamento',
    summary: 'Define como o elemento é posicionado no documento e serve de referência para top/right/bottom/left.',
    syntax: 'position: absolute;\nleft: 40px;\ntop: 40px;\nz-index: 1;',
    example: '.camada { position: absolute; left: 20px; top: 20px; width: 200px; }\n.cabecalho { position: fixed; top: 0; left: 0; right: 0; }',
    notes: [
      'static (padrão): fluxo normal; top/left não têm efeito.',
      'relative: desloca em relação à posição normal, sem tirar do fluxo.',
      'absolute: remove do fluxo e posiciona em relação ao ancestral posicionado mais próximo (ou à página).',
      'fixed: posiciona em relação à janela; fica parado ao rolar.',
      'sticky: alterna entre relativo e fixo conforme a rolagem.'
    ],
    link: `${MDN}CSS/position`
  },
  {
    name: 'top / right / bottom / left',
    kind: 'Propriedades CSS — deslocamento',
    summary: 'Deslocam um elemento posicionado (position diferente de static) em relação às bordas do seu bloco de contenção.',
    syntax: 'top: 10px;\nleft: 20px;',
    notes: ['Em elementos com position: absolute dentro de uma camada, definem a posição X/Y da camada.'],
    link: `${MDN}CSS/top`
  },
  {
    name: 'z-index',
    kind: 'Propriedade CSS — empilhamento',
    summary: 'Controla a ordem de sobreposição de elementos posicionados: valores maiores ficam na frente.',
    syntax: 'z-index: 10;',
    notes: ['Só tem efeito em elementos posicionados (position diferente de static) ou itens flex/grid.', 'Cria contextos de empilhamento; um filho não escapa do contexto do pai.'],
    link: `${MDN}CSS/z-index`
  },
  {
    name: 'overflow',
    kind: 'Propriedade CSS — transbordamento',
    summary: 'Define o que acontece quando o conteúdo excede a caixa do elemento: visible, hidden, scroll, auto ou clip.',
    syntax: 'overflow: hidden;',
    example: '.caixa { width: 200px; height: 100px; overflow: auto; }',
    notes: ['overflow: hidden também impede que filhos posicionados apareçam fora da caixa e evita colapso de margens.'],
    link: `${MDN}CSS/overflow`
  },
  {
    name: 'float / clear',
    kind: 'Propriedades CSS — flutuação',
    summary: 'float desloca o elemento para a esquerda ou direita, com o conteúdo em linha contornando-o. clear impede que o elemento fique ao lado de flutuantes.',
    syntax: 'float: left;\nclear: both;',
    example: 'img.foto { float: left; margin: 0 12px 8px 0; }\n.rodape { clear: both; }',
    notes: ['Para layouts modernos prefira Flexbox e Grid; float continua útil para texto contornando imagens.'],
    link: `${MDN}CSS/float`
  },
  {
    name: 'flex (display: flex)',
    kind: 'Propriedade CSS3 — layout Flexbox',
    summary: 'Ativa o layout flexível em uma dimensão, distribuindo e alinhando itens com controle de espaço e ordem.',
    syntax: '.container {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  gap: 12px;\n}',
    example: '.barra { display: flex; align-items: center; gap: 8px; }\n.barra .titulo { flex: 1; }',
    notes: ['Propriedades do contêiner: flex-direction, flex-wrap, justify-content, align-items, gap.', 'Propriedades dos itens: flex-grow, flex-shrink, flex-basis (atalho flex), align-self, order.'],
    link: `${MDN}CSS/CSS_flexible_box_layout`
  },
  {
    name: 'grid (display: grid)',
    kind: 'Propriedade CSS3 — layout Grid',
    summary: 'Ativa o layout em grade bidimensional, com linhas e colunas definidas explicitamente.',
    syntax: '.grade {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 16px;\n}',
    notes: ['fr representa uma fração do espaço disponível.', 'grid-column e grid-row posicionam itens em faixas específicas; grid-template-areas nomeia regiões.'],
    link: `${MDN}CSS/CSS_grid_layout`
  },
  {
    name: '@media (media queries)',
    kind: 'Regra CSS3 — consulta de mídia',
    summary: 'Aplica regras condicionalmente conforme características do dispositivo, como largura da tela, usado em layouts responsivos.',
    syntax: '@media (max-width: 768px) {\n  .coluna { width: 100%; float: none; }\n}',
    example: '@media (max-width: 900px) {\n  .menu { display: none; }\n}\n@media print {\n  .nao-imprimir { display: none; }\n}',
    notes: ['Mobile-first: escreva o estilo base para telas pequenas e use min-width para telas maiores.', 'O painel Estilos CSS exibe regras @media como itens especiais (edite-as no modo Código).'],
    link: `${MDN}CSS/At-rules/@media`
  },
  {
    name: 'opacity / visibility',
    kind: 'Propriedades CSS — transparência e visibilidade',
    summary: 'opacity controla a transparência (0 a 1). visibility: hidden oculta o elemento mantendo seu espaço no layout.',
    syntax: 'opacity: 0.5;\nvisibility: hidden;',
    notes: ['Há um elemento arbitrário com visibility: hidden continua ocupando espaço; display: none não.'],
    link: `${MDN}CSS/opacity`
  },
  {
    name: 'cursor / list-style / vertical-align',
    kind: 'Propriedades CSS — utilidades',
    summary: 'cursor muda o ponteiro do mouse; list-style define o marcador de listas; vertical-align alinha elementos em linha, células de tabela e imagens.',
    syntax: 'cursor: pointer;\nlist-style: none;\nvertical-align: middle;',
    notes: ['Para remover os marcadores de ul/ol: list-style: none; (e ajuste padding-left se necessário).'],
    link: `${MDN}CSS/cursor`
  }
]

const js: ReferenceEntry[] = [
  {
    name: 'document.getElementById()',
    kind: 'Método — DOM',
    summary: 'Retorna o elemento cujo atributo id é igual à string informada, ou null se não existir.',
    syntax: 'const elemento = document.getElementById("id");',
    example: 'const titulo = document.getElementById("titulo");\ntitulo.textContent = "Novo título";',
    notes: ['IDs devem ser únicos no documento.', 'Retorna um único elemento (ou null), diferente de querySelectorAll.'],
    link: `${MDN}Web/API/Document/getElementById`
  },
  {
    name: 'document.querySelector() / querySelectorAll()',
    kind: 'Método — DOM',
    summary: 'Seleciona o primeiro elemento (ou todos os elementos) que correspondem a um seletor CSS.',
    syntax: 'const el = document.querySelector(".caixa > p");\nconst itens = document.querySelectorAll("ul li");',
    example: 'document.querySelectorAll(".item").forEach((item) => {\n  item.classList.add("ativo");\n});',
    notes: ['querySelector devolve null se nada corresponder; querySelectorAll devolve uma NodeList estática (use forEach ou Array.from).'],
    link: `${MDN}Web/API/Document/querySelector`
  },
  {
    name: 'addEventListener()',
    kind: 'Método — eventos',
    summary: 'Registra uma função para ser executada quando um evento ocorrer no alvo (elemento, document ou window).',
    syntax: 'alvo.addEventListener("click", (evento) => { /* … */ });',
    example: 'const botao = document.getElementById("salvar");\nbotao.addEventListener("click", (evento) => {\n  evento.preventDefault();\n  alert("Salvo!");\n});',
    notes: ['Prefira addEventListener a atributos onclick no HTML: permite vários ouvintes e remove com removeEventListener.', 'evento.target é o elemento que originou o evento; evento.preventDefault() cancela a ação padrão.'],
    link: `${MDN}Web/API/EventTarget/addEventListener`
  },
  {
    name: 'window.onload / DOMContentLoaded',
    kind: 'Evento — carregamento',
    summary: 'Dispara quando a página termina de carregar. DOMContentLoaded ocorre assim que o HTML é analisado, sem esperar imagens e folhas de estilo.',
    syntax: 'document.addEventListener("DOMContentLoaded", () => { /* DOM pronto */ });\nwindow.addEventListener("load", () => { /* tudo carregado */ });',
    example: 'document.addEventListener("DOMContentLoaded", () => {\n  document.getElementById("ano").textContent = new Date().getFullYear();\n});',
    link: `${MDN}Web/API/Document/DOMContentLoaded_event`
  },
  {
    name: 'window.open()',
    kind: 'Método — janelas',
    summary: 'Abre uma nova janela ou aba do navegador e devolve a referência da janela aberta (ou null se bloqueada).',
    syntax: 'const janela = window.open(url, nome, "width=600,height=400");',
    example: 'window.open("https://exemplo.com", "_blank", "noopener");',
    notes: ['Pop-ups costumam ser bloqueados se não forem consequência de uma ação do usuário (como um clique).'],
    link: `${MDN}Web/API/Window/open`
  },
  {
    name: 'alert() / confirm() / prompt()',
    kind: 'Funções — caixas de diálogo',
    summary: 'Exibem caixas de diálogo nativas: alert mostra uma mensagem, confirm pede OK/Cancelar (retorna booleano) e prompt solicita um texto.',
    syntax: 'alert("Mensagem");\nconst ok = confirm("Deseja continuar?");\nconst nome = prompt("Seu nome:", "Visitante");',
    example: 'if (confirm("Excluir o item?")) {\n  alert("Item excluído.");\n}',
    notes: ['Use com moderação: são bloqueantes e pouco amigáveis. Prefira painéis na própria página.'],
    link: `${MDN}Web/API/Window/alert`
  },
  {
    name: 'textContent / innerHTML',
    kind: 'Propriedades — DOM',
    summary: 'textContent lê ou define o texto de um elemento; innerHTML lê ou substitui todo o HTML interno.',
    syntax: 'el.textContent = "Olá";\nel.innerHTML = "<strong>Olá</strong>";',
    example: 'document.getElementById("aviso").textContent = "Preencha os campos obrigatórios.";',
    notes: ['Nunca insira innerHTML com dados não confiáveis do usuário (risco de XSS).', 'textContent é mais seguro e rápido quando só há texto.'],
    link: `${MDN}Web/API/Node/textContent`
  },
  {
    name: 'classList / setAttribute()',
    kind: 'Métodos — atributos e classes',
    summary: 'classList adiciona, remove e alterna classes CSS. setAttribute/getAttribute/removeAttribute manipulam qualquer atributo HTML.',
    syntax: 'el.classList.add("ativo");\nel.classList.toggle("aberto");\nel.setAttribute("aria-expanded", "true");',
    example: 'const menu = document.querySelector(".menu");\nbotao.addEventListener("click", () => {\n  menu.classList.toggle("aberto");\n  botao.setAttribute("aria-expanded", menu.classList.contains("aberto"));\n});',
    link: `${MDN}Web/API/Element/classList`
  },
  {
    name: 'style (CSSOM)',
    kind: 'Propriedade — estilos inline',
    summary: 'Permite ler e alterar estilos inline de um elemento via JavaScript.',
    syntax: 'el.style.backgroundColor = "#ff8a3d";\nel.style.display = "none";',
    notes: ['Nomes de propriedades CSS com hífen viram camelCase (background-color → backgroundColor).', 'Para remover: el.style.removeProperty("display") ou el.style.display = "".'],
    link: `${MDN}Web/API/HTMLElement/style`
  },
  {
    name: 'setTimeout() / setInterval()',
    kind: 'Funções — temporizadores',
    summary: 'setTimeout executa uma função após um atraso (em milissegundos); setInterval a repete a cada intervalo.',
    syntax: 'const id = setTimeout(() => { /* depois */ }, 1000);\nclearTimeout(id);\nconst id2 = setInterval(() => { /* repetidamente */ }, 500);\nclearInterval(id2);',
    example: 'setTimeout(() => {\n  document.getElementById("mensagem").style.display = "none";\n}, 3000);',
    link: `${MDN}Web/API/Window/setTimeout`
  },
  {
    name: 'JSON.parse() / JSON.stringify()',
    kind: 'Métodos — JSON',
    summary: 'Convertem entre texto JSON e objetos/valores JavaScript.',
    syntax: 'const obj = JSON.parse(\'{"nome":"Ana"}\');\nconst texto = JSON.stringify(obj);',
    notes: ['JSON.parse lança erro se o texto não for JSON válido: envolva em try/catch.'],
    link: `${MDN}Web/JavaScript/Reference/Global_Objects/JSON`
  },
  {
    name: 'fetch()',
    kind: 'Função — requisições de rede',
    summary: 'Faz requisições HTTP assíncronas e retorna uma Promise com a resposta.',
    syntax: 'fetch("dados.json")\n  .then((resposta) => resposta.json())\n  .then((dados) => console.log(dados))\n  .catch((erro) => console.error(erro));',
    example: 'async function carregar() {\n  try {\n    const resposta = await fetch("dados.json");\n    if (!resposta.ok) throw new Error("Falha: " + resposta.status);\n    const dados = await resposta.json();\n    console.log(dados);\n  } catch (erro) {\n    console.error(erro);\n  }\n}',
    notes: ['fetch só rejeita em falhas de rede; verifique resposta.ok para erros HTTP (404, 500).'],
    link: `${MDN}Web/API/Fetch_API`
  },
  {
    name: 'Funções e arrow functions',
    kind: 'Sintaxe — funções',
    summary: 'Funções agrupam código reutilizável. Arrow functions (=>) têm sintaxe curta e não criam seu próprio this.',
    syntax: 'function somar(a, b) { return a + b; }\nconst somar2 = (a, b) => a + b;',
    example: 'const itens = [1, 2, 3];\nconst dobrados = itens.map((n) => n * 2);\nconsole.log(dobrados); // [2, 4, 6]',
    link: `${MDN}Web/JavaScript/Guide/Functions`
  },
  {
    name: 'var / let / const',
    kind: 'Sintaxe — variáveis',
    summary: 'Declaram variáveis. let tem escopo de bloco e pode ser reatribuída; const tem escopo de bloco e não pode ser reatribuída (mas objetos/arrays continuam mutáveis). var é a forma antiga, com escopo de função.',
    syntax: 'let contador = 0;\nconst nome = "Ana";\ncontador += 1;',
    notes: ['Prefira const por padrão e let quando o valor precisar mudar. Evite var em código novo.'],
    link: `${MDN}Web/JavaScript/Reference/Statements/let`
  },
  {
    name: 'if / else / switch',
    kind: 'Sintaxe — controle de fluxo',
    summary: 'Executam blocos de código conforme condições. switch compara um valor com vários casos.',
    syntax: 'if (condicao) {\n  // verdadeiro\n} else {\n  // falso\n}\n\nswitch (valor) {\n  case "a": break;\n  default: break;\n}',
    example: 'const idade = 20;\nif (idade >= 18) {\n  console.log("Maior de idade");\n} else {\n  console.log("Menor de idade");\n}',
    link: `${MDN}Web/JavaScript/Reference/Statements/if...else`
  },
  {
    name: 'for / while / forEach',
    kind: 'Sintaxe — laços de repetição',
    summary: 'Repetem um bloco de código. for é comum para contadores; for...of percorre iteráveis; while repete enquanto a condição for verdadeira; forEach é um método de arrays.',
    syntax: 'for (let i = 0; i < 5; i++) { /* … */ }\nfor (const item of lista) { /* … */ }\nwhile (condicao) { /* … */ }\nlista.forEach((item, indice) => { /* … */ });',
    example: 'const frutas = ["maçã", "banana", "uva"];\nfrutas.forEach((fruta, i) => {\n  console.log(i + 1, fruta);\n});',
    link: `${MDN}Web/JavaScript/Reference/Statements/for`
  },
  {
    name: 'try / catch / throw',
    kind: 'Sintaxe — tratamento de erros',
    summary: 'try executa código que pode falhar; catch captura o erro lançado; throw lança um erro personalizado.',
    syntax: 'try {\n  // código arriscado\n} catch (erro) {\n  console.error(erro);\n} finally {\n  // sempre executa\n}',
    example: 'try {\n  const dados = JSON.parse(texto);\n} catch (erro) {\n  alert("JSON inválido: " + erro.message);\n}',
    link: `${MDN}Web/JavaScript/Reference/Statements/try...catch`
  },
  {
    name: 'String: length, slice, replace, split, trim',
    kind: 'Métodos — strings',
    summary: 'Manipulam textos: length informa o tamanho; slice extrai um trecho; replace substitui; split divide em array; trim remove espaços das pontas.',
    syntax: 'const texto = "  Olá, mundo!  ";\ntexto.trim();            // "Olá, mundo!"\ntexto.trim().slice(0, 3); // "Olá"\ntexto.split(", ");       // ["  Olá", "mundo!  "]\n"a-b".replace("-", "+"); // "a+b"',
    link: `${MDN}Web/JavaScript/Reference/Global_Objects/String`
  },
  {
    name: 'Array: push, pop, map, filter, reduce, join',
    kind: 'Métodos — arrays',
    summary: 'push/pop adicionam e removem no fim; map transforma cada item; filter seleciona itens; reduce acumula um valor; join une itens em texto.',
    syntax: 'const nums = [1, 2, 3, 4];\nnums.map((n) => n * 2);        // [2, 4, 6, 8]\nnums.filter((n) => n % 2 === 0); // [2, 4]\nnums.reduce((soma, n) => soma + n, 0); // 10\n["a", "b"].join(", ");           // "a, b"',
    link: `${MDN}Web/JavaScript/Reference/Global_Objects/Array`
  }
]

export const REFERENCE: Record<ReferenceCategory, ReferenceEntry[]> = {
  html,
  css,
  js
}
