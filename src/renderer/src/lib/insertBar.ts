import type { LucideIcon } from 'lucide-react'
import {
  Calendar,
  Code2,
  Coffee,
  Database,
  Disc3,
  FileCode2,
  FileText,
  Film,
  FormInput,
  Frame,
  Grid3x3,
  Heading1,
  Image,
  Layers,
  Link,
  List,
  Mail,
  MessageSquare,
  Minus,
  Monitor,
  Music,
  Pilcrow,
  Plug,
  RectangleHorizontal,
  Repeat,
  Smile,
  Square,
  Table,
  TextCursorInput,
  Type,
  Video
} from 'lucide-react'
import type { DialogField, InsertTabId } from '../store/editorStore'
import { activeTabOf, useStore } from '../store/editorStore'
import { attrs, escapeAttr, escapeHtml, toInt } from './util'
import { parseHtmlDocument, serializeHtmlDocument } from './htmlDom'
import { FRAMESET_LAYOUTS, buildFramesetHtml } from './templates'

export interface InsertItem {
  id: string
  label: string
  tooltip: string
  icon: LucideIcon
  run(): void
}

export interface InsertTab {
  id: InsertTabId
  label: string
  items: InsertItem[]
}

type Values = Record<string, string | boolean>

function sv(values: Values, name: string, fallback = ''): string {
  const v = values[name]
  if (typeof v === 'string') return v
  if (typeof v === 'boolean') return v ? 'true' : ''
  return fallback
}

function bv(values: Values, name: string): boolean {
  return values[name] === true
}

function nv(values: Values, name: string, fallback: number): number {
  return toInt(values[name], fallback)
}

// ---------------------------------------------------------------------------
// Construtores de campos
// ---------------------------------------------------------------------------
const fText = (name: string, label: string, value = '', extra: Partial<DialogField> = {}): DialogField => ({
  name, label, type: 'text', value, ...extra
})
const fNum = (name: string, label: string, value: number | string = '', extra: Partial<DialogField> = {}): DialogField => ({
  name, label, type: 'number', value, ...extra
})
const fArea = (name: string, label: string, value = '', extra: Partial<DialogField> = {}): DialogField => ({
  name, label, type: 'textarea', value, rows: 4, full: true, ...extra
})
const fSel = (
  name: string,
  label: string,
  options: Array<[string, string]>,
  value = '',
  extra: Partial<DialogField> = {}
): DialogField => ({
  name,
  label,
  type: 'select',
  options: options.map(([v, l]) => ({ value: v, label: l })),
  value,
  ...extra
})
const fColor = (name: string, label: string, value = '#ffffff', extra: Partial<DialogField> = {}): DialogField => ({
  name, label, type: 'color', value, ...extra
})
const fCheck = (name: string, label: string, value = false, extra: Partial<DialogField> = {}): DialogField => ({
  name, label, type: 'checkbox', value, ...extra
})

function lineValue(s: string): string {
  return s.trim()
}

function parsePairs(text: string): Array<[string, string]> {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.search(/[:=]/)
      if (idx < 0) return [line, line] as [string, string]
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()] as [string, string]
    })
}

function escapeScript(code: string): string {
  return code.replace(/<\/script/gi, '<\\/script')
}

function styleAttr(pairs: Array<[string, string | number | null | undefined]>): string {
  const parts: string[] = []
  for (const [prop, raw] of pairs) {
    if (raw === undefined || raw === null || raw === '') continue
    parts.push(`${prop}: ${raw}`)
  }
  return parts.length ? ` style="${escapeAttr(parts.join('; '))}"` : ''
}

// ---------------------------------------------------------------------------
// Fábrica de itens
// ---------------------------------------------------------------------------
interface ItemDef {
  id: string
  label: string
  tooltip: string
  icon: LucideIcon
  title: string
  description?: string
  fields: DialogField[]
  submitLabel?: string
  wide?: boolean
  html?: (values: Values) => string
  apply?: (values: Values) => void
}

function makeItem(def: ItemDef): InsertItem {
  return {
    id: def.id,
    label: def.label,
    tooltip: def.tooltip,
    icon: def.icon,
    run: () => {
      const store = useStore.getState()
      store.openDialog({
        id: def.id,
        title: def.title,
        description: def.description,
        fields: def.fields,
        submitLabel: def.submitLabel ?? 'Inserir',
        wide: def.wide,
        onSubmit: (values) => {
          const current = useStore.getState()
          if (def.apply) def.apply(values)
          else if (def.html) {
            const html = def.html(values)
            if (html) current.insertHtml(html, def.label)
          }
        }
      })
    }
  }
}

function mutateDocument(label: string, fn: (doc: Document) => void): void {
  const store = useStore.getState()
  const tab = activeTabOf(store)
  const doc = parseHtmlDocument(tab.html)
  fn(doc)
  const next = serializeHtmlDocument(doc)
  store.setHtml(next, label, { icon: 'insert' })
  store.statusMessage(`${label}: documento atualizado.`)
}

// ---------------------------------------------------------------------------
// Comum
// ---------------------------------------------------------------------------
const targetOptions: Array<[string, string]> = [
  ['', 'Mesma janela (_self)'],
  ['_blank', 'Nova janela (_blank)'],
  ['_parent', 'Quadro pai (_parent)'],
  ['_top', 'Janela inteira (_top)']
]

function buildTableHtml(v: Values): string {
  const rows = Math.max(1, nv(v, 'rows', 3))
  const cols = Math.max(1, nv(v, 'cols', 3))
  const width = sv(v, 'width', '100%') || '100%'
  const border = sv(v, 'border', '1')
  const cellpadding = sv(v, 'cellpadding', '2')
  const cellspacing = sv(v, 'cellspacing', '0')
  const header = bv(v, 'header')
  const caption = sv(v, 'caption').trim()
  const tableAttrs = attrs({ width, border, cellpadding, cellspacing })
  const lines: string[] = [`<table${tableAttrs}>`]
  if (caption) lines.push(`  <caption>${escapeHtml(caption)}</caption>`)
  if (header) {
    const ths = Array.from({ length: cols }, (_, i) => `<th>Coluna ${i + 1}</th>`).join('')
    lines.push(`  <tr>${ths}</tr>`)
  }
  for (let r = 0; r < rows; r++) {
    const tds = Array.from({ length: cols }, () => '<td>&nbsp;</td>').join('')
    lines.push(`  <tr>${tds}</tr>`)
  }
  lines.push('</table>')
  return lines.join('\n')
}

// A largura aceita valores como "80%" ou "500" (px), por isso é um campo de texto.
const tableInsertItem = makeItem({
  id: 'table-full',
  label: 'Tabela',
  tooltip: 'Inserir tabela',
  icon: Table,
  title: 'Inserir tabela',
  fields: [
    fNum('rows', 'Linhas', 3, { min: 1, max: 200 }),
    fNum('cols', 'Colunas', 3, { min: 1, max: 50 }),
    fText('width', 'Largura', '100%', { placeholder: '100% ou 600' }),
    fNum('border', 'Borda', 1, { min: 0 }),
    fNum('cellpadding', 'Espaçamento interno', 2, { min: 0 }),
    fNum('cellspacing', 'Espaçamento entre células', 0, { min: 0 }),
    fCheck('header', 'Incluir linha de cabeçalho (<th>)'),
    fText('caption', 'Legenda (opcional)', '', { placeholder: 'Título da tabela' })
  ],
  html: (v) => buildTableHtml(v)
})

const linkItem = makeItem({
  id: 'link',
  label: 'Link',
  tooltip: 'Inserir link (hyperlink)',
  icon: Link,
  title: 'Inserir link',
  fields: [
    fText('href', 'Endereço (URL)', 'https://', { required: true, placeholder: 'https://exemplo.com ou pagina.html', full: true }),
    fText('text', 'Texto do link', 'Texto do link', { required: true }),
    fSel('target', 'Janela de destino', targetOptions, ''),
    fText('title', 'Dica (title)', '', { placeholder: 'Descrição exibida ao passar o mouse' })
  ],
  html: (v) => {
    const href = sv(v, 'href').trim()
    const text = sv(v, 'text') || 'Texto do link'
    return `<a${attrs({ href, target: sv(v, 'target'), title: sv(v, 'title') })}>${escapeHtml(text)}</a>`
  }
})

const emailItem = makeItem({
  id: 'email',
  label: 'E-mail',
  tooltip: 'Inserir link de e-mail',
  icon: Mail,
  title: 'Inserir link de e-mail',
  fields: [
    fText('email', 'Endereço de e-mail', '', { required: true, placeholder: 'contato@exemplo.com', full: true }),
    fText('text', 'Texto do link', 'Envie um e-mail'),
    fText('subject', 'Assunto', '', { placeholder: 'Assunto da mensagem (opcional)' })
  ],
  html: (v) => {
    const email = sv(v, 'email').trim()
    const subject = sv(v, 'subject').trim()
    const href = `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`
    return `<a href="${escapeAttr(href)}">${escapeHtml(sv(v, 'text') || email)}</a>`
  }
})

const imageItem = makeItem({
  id: 'image',
  label: 'Imagem',
  tooltip: 'Inserir imagem',
  icon: Image,
  title: 'Inserir imagem',
  fields: [
    fText('src', 'Origem (src)', '', { required: true, placeholder: 'imagens/foto.jpg', full: true }),
    fText('alt', 'Texto alternativo', '', { placeholder: 'Descrição da imagem' }),
    fNum('width', 'Largura (px)', '', { min: 1, placeholder: 'Automática' }),
    fNum('height', 'Altura (px)', '', { min: 1, placeholder: 'Automática' }),
    fSel(
      'align',
      'Alinhamento',
      [
        ['', 'Nenhum'],
        ['left', 'Esquerda'],
        ['right', 'Direita'],
        ['top', 'Superior'],
        ['middle', 'Meio'],
        ['bottom', 'Inferior']
      ],
      ''
    ),
    fNum('border', 'Borda', '', { min: 0, placeholder: '0' }),
    fText('link', 'Link (opcional)', '', { placeholder: 'https://...', full: true })
  ],
  html: (v) => {
    const img = `<img${attrs({
      src: sv(v, 'src').trim(),
      alt: sv(v, 'alt'),
      width: sv(v, 'width'),
      height: sv(v, 'height'),
      align: sv(v, 'align'),
      border: sv(v, 'border')
    })}>`
    const link = sv(v, 'link').trim()
    return link ? `<a href="${escapeAttr(link)}">${img}</a>` : img
  }
})

const dateItem = makeItem({
  id: 'date',
  label: 'Data',
  tooltip: 'Inserir data',
  icon: Calendar,
  title: 'Inserir data',
  fields: [
    fSel(
      'format',
      'Formato',
      [
        ['short', 'Curto (dd/mm/aaaa)'],
        ['long', 'Longo (dia de mês de ano)'],
        ['weekday', 'Dia da semana por extenso'],
        ['iso', 'ISO (aaaa-mm-dd)']
      ],
      'short'
    ),
    fCheck('dynamic', 'Atualizar automaticamente (script no navegador)')
  ],
  html: (v) => {
    const now = new Date()
    const format = sv(v, 'format', 'short')
    const dynamic = bv(v, 'dynamic')
    const optionsMap: Record<string, Intl.DateTimeFormatOptions> = {
      short: { day: '2-digit', month: '2-digit', year: 'numeric' },
      long: { day: 'numeric', month: 'long', year: 'numeric' },
      weekday: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    }
    if (dynamic) {
      const opt = format === 'iso' ? "{ year: 'numeric', month: '2-digit', day: '2-digit' }" : JSON.stringify(optionsMap[format] ?? optionsMap.short)
      return `<script>document.write(new Date().toLocaleDateString("pt-BR", ${opt}));</script>`
    }
    if (format === 'iso') return now.toISOString().slice(0, 10)
    if (format === 'short') return now.toLocaleDateString('pt-BR')
    return now.toLocaleDateString('pt-BR', optionsMap[format] ?? optionsMap.short)
  }
})

const commentItem = makeItem({
  id: 'comment',
  label: 'Comentário',
  tooltip: 'Inserir comentário HTML',
  icon: MessageSquare,
  title: 'Inserir comentário HTML',
  fields: [fArea('text', 'Texto do comentário', '', { required: true, placeholder: 'Ex.: início do cabeçalho' })],
  html: (v) => {
    const safe = sv(v, 'text').replace(/--/g, '- -').replace(/<!--/g, '<! - -').replace(/-->/g, '- - >')
    return `<!-- ${safe} -->`
  }
})

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
const cellItem = makeItem({
  id: 'cell',
  label: 'Célula',
  tooltip: 'Inserir célula de tabela (<td>)',
  icon: Grid3x3,
  title: 'Inserir célula de tabela',
  description: 'Gera uma célula <td>. No modo Design, posicione o cursor dentro de uma tabela; no modo Código, dentro de um <tr>.',
  fields: [
    fNum('colspan', 'Colunas ocupadas (colspan)', '', { min: 1, placeholder: '1' }),
    fNum('rowspan', 'Linhas ocupadas (rowspan)', '', { min: 1, placeholder: '1' }),
    fSel(
      'align',
      'Alinhamento horizontal',
      [['', 'Padrão'], ['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']],
      ''
    ),
    fSel(
      'valign',
      'Alinhamento vertical',
      [['', 'Padrão'], ['top', 'Superior'], ['middle', 'Meio'], ['bottom', 'Inferior']],
      ''
    ),
    fText('content', 'Conteúdo', '&nbsp;', { full: true })
  ],
  html: (v) =>
    `<td${attrs({ colspan: sv(v, 'colspan'), rowspan: sv(v, 'rowspan'), align: sv(v, 'align'), valign: sv(v, 'valign') })}>${sv(v, 'content') || '&nbsp;'}</td>`
})

const layerItem = makeItem({
  id: 'layer',
  label: 'Camada',
  tooltip: 'Inserir camada (elemento AP / div posicionado)',
  icon: Layers,
  title: 'Inserir camada (Elemento AP)',
  description: 'Cria um <div> com posicionamento absoluto. A camada aparece no painel Elementos AP.',
  fields: [
    fText('name', 'ID da camada', 'camada1', { required: true }),
    fNum('left', 'Esquerda (px)', 40, { min: 0 }),
    fNum('top', 'Topo (px)', 40, { min: 0 }),
    fNum('width', 'Largura (px)', 220, { min: 1 }),
    fNum('height', 'Altura (px)', 120, { min: 1 }),
    fNum('zindex', 'Z-index (ordem)', 1),
    fColor('bg', 'Cor de fundo', '#fff7e6'),
    fArea('content', 'Conteúdo', 'Conteúdo da camada', { rows: 3 })
  ],
  html: (v) => {
    const style = styleAttr([
      ['position', 'absolute'],
      ['left', `${nv(v, 'left', 40)}px`],
      ['top', `${nv(v, 'top', 40)}px`],
      ['width', `${nv(v, 'width', 220)}px`],
      ['height', `${nv(v, 'height', 120)}px`],
      ['z-index', String(nv(v, 'zindex', 1))],
      ['background-color', sv(v, 'bg')]
    ])
    return `<div id="${escapeAttr(sv(v, 'name', 'camada1'))}"${style}>\n  ${sv(v, 'content')}\n</div>`
  }
})

const divItem = makeItem({
  id: 'div',
  label: 'Div',
  tooltip: 'Inserir um bloco <div> no fluxo da página',
  icon: Square,
  title: 'Inserir Div (bloco)',
  fields: [
    fText('id', 'ID (opcional)', ''),
    fText('cls', 'Classe CSS (opcional)', ''),
    fNum('width', 'Largura (px)', 300, { min: 1, placeholder: 'Automática' }),
    fNum('padding', 'Espaçamento interno (px)', 8, { min: 0 }),
    fColor('bg', 'Cor de fundo', '#ffffff'),
    fSel(
      'align',
      'Alinhamento do texto',
      [['', 'Padrão'], ['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita'], ['justify', 'Justificado']],
      ''
    ),
    fArea('content', 'Conteúdo', 'Novo bloco de conteúdo', { rows: 3 })
  ],
  html: (v) => {
    const style = styleAttr([
      ['width', sv(v, 'width') ? `${nv(v, 'width', 300)}px` : ''],
      ['padding', `${nv(v, 'padding', 8)}px`],
      ['background-color', sv(v, 'bg')],
      ['text-align', sv(v, 'align')]
    ])
    return `<div${attrs({ id: sv(v, 'id'), class: sv(v, 'cls') })}${style}>\n  ${sv(v, 'content')}\n</div>`
  }
})

// ---------------------------------------------------------------------------
// Formulários
// ---------------------------------------------------------------------------
const formItem = makeItem({
  id: 'form',
  label: 'Formulário',
  tooltip: 'Inserir formulário (<form>)',
  icon: FileText,
  title: 'Inserir formulário',
  fields: [
    fText('action', 'Ação (action)', 'processar.php', { required: true, full: true }),
    fSel('method', 'Método', [['post', 'POST'], ['get', 'GET']], 'post'),
    fText('name', 'Nome', 'formulario'),
    fArea('content', 'Conteúdo inicial', '<p><label>Nome: <input type="text" name="nome"></label></p>\n<p><input type="submit" value="Enviar"></p>', { rows: 4 })
  ],
  html: (v) =>
    `<form${attrs({ action: sv(v, 'action'), method: sv(v, 'method', 'post'), name: sv(v, 'name') })}>\n${sv(v, 'content')
      .split('\n')
      .map((l) => `  ${l}`)
      .join('\n')}\n</form>`
})

const textFieldItem = makeItem({
  id: 'textfield',
  label: 'Campo de texto',
  tooltip: 'Inserir campo de texto',
  icon: TextCursorInput,
  title: 'Inserir campo de texto',
  fields: [
    fText('label', 'Rótulo', 'Nome:'),
    fText('name', 'Nome do campo (name)', 'nome', { required: true }),
    fSel(
      'type',
      'Tipo',
      [
        ['text', 'Texto'],
        ['email', 'E-mail'],
        ['password', 'Senha'],
        ['number', 'Número'],
        ['date', 'Data'],
        ['tel', 'Telefone'],
        ['search', 'Pesquisa'],
        ['url', 'URL']
      ],
      'text'
    ),
    fText('value', 'Valor inicial', ''),
    fText('placeholder', 'Texto de dica (placeholder)', ''),
    fText('width', 'Largura (CSS)', '', { placeholder: 'Ex.: 240px ou 100%' }),
    fCheck('required', 'Campo obrigatório')
  ],
  html: (v) => {
    const name = sv(v, 'name', 'campo')
    const label = sv(v, 'label')
    const style = sv(v, 'width') ? ` style="width: ${escapeAttr(sv(v, 'width'))}"` : ''
    const input = `<input${attrs({
      type: sv(v, 'type', 'text'),
      id: name,
      name,
      value: sv(v, 'value'),
      placeholder: sv(v, 'placeholder'),
      required: bv(v, 'required')
    })}${style}>`
    return label ? `<label for="${escapeAttr(name)}">${escapeHtml(label)}</label>\n${input}` : input
  }
})

const buttonItem = makeItem({
  id: 'button',
  label: 'Botão',
  tooltip: 'Inserir botão',
  icon: RectangleHorizontal,
  title: 'Inserir botão',
  fields: [
    fSel(
      'type',
      'Tipo',
      [
        ['submit', 'Enviar (submit)'],
        ['reset', 'Limpar (reset)'],
        ['button', 'Botão comum (button)']
      ],
      'submit'
    ),
    fText('label', 'Texto do botão', 'Enviar', { required: true }),
    fText('name', 'Nome (name)', 'enviar'),
    fText('value', 'Valor (value)', '')
  ],
  html: (v) => {
    const label = sv(v, 'label', 'Enviar')
    return `<input${attrs({
      type: sv(v, 'type', 'submit'),
      name: sv(v, 'name'),
      value: sv(v, 'value') || label
    })}>`
  }
})

const listItem = makeItem({
  id: 'list',
  label: 'Lista',
  tooltip: 'Inserir lista de seleção (select)',
  icon: List,
  title: 'Inserir lista de seleção',
  fields: [
    fText('label', 'Rótulo', 'Escolha:'),
    fText('name', 'Nome (name)', 'opcoes', { required: true }),
    fNum('size', 'Itens visíveis (size)', 1, { min: 1, max: 20 }),
    fCheck('multiple', 'Permitir múltiplas seleções'),
    fArea('options', 'Opções (uma por linha: valor: texto)', 'opcao1:Opção 1\nopcao2:Opção 2\nopcao3:Opção 3', { rows: 5 })
  ],
  html: (v) => {
    const name = sv(v, 'name', 'opcoes')
    const label = sv(v, 'label')
    const options = parsePairs(sv(v, 'options'))
    const opts = options
      .map(([val, text]) => `  <option value="${escapeAttr(val)}">${escapeHtml(text)}</option>`)
      .join('\n')
    const select = `<select${attrs({
      id: name,
      name,
      size: nv(v, 'size', 1) > 1 ? String(nv(v, 'size', 1)) : '',
      multiple: bv(v, 'multiple')
    })}>\n${opts}\n</select>`
    return label ? `<label for="${escapeAttr(name)}">${escapeHtml(label)}</label>\n${select}` : select
  }
})

const checkboxItem = makeItem({
  id: 'checkbox',
  label: 'Caixa de seleção',
  tooltip: 'Inserir caixa de seleção (checkbox)',
  icon: FormInput,
  title: 'Inserir caixa de seleção',
  fields: [
    fText('name', 'Nome (name)', 'aceito', { required: true }),
    fText('value', 'Valor (value)', 'sim'),
    fText('label', 'Rótulo', 'Concordo com os termos'),
    fCheck('checked', 'Marcada inicialmente')
  ],
  html: (v) =>
    `<label><input${attrs({
      type: 'checkbox',
      name: sv(v, 'name', 'aceito'),
      value: sv(v, 'value'),
      checked: bv(v, 'checked')
    })}> ${escapeHtml(sv(v, 'label'))}</label>`
})

const textareaItem = makeItem({
  id: 'textarea',
  label: 'Área de texto',
  tooltip: 'Inserir área de texto (textarea)',
  icon: FileText,
  title: 'Inserir área de texto',
  fields: [
    fText('label', 'Rótulo', 'Mensagem:'),
    fText('name', 'Nome (name)', 'mensagem', { required: true }),
    fNum('rows', 'Linhas', 4, { min: 1, max: 40 }),
    fNum('cols', 'Colunas', 40, { min: 5, max: 200 }),
    fText('value', 'Texto inicial', '', { full: true })
  ],
  html: (v) => {
    const name = sv(v, 'name', 'mensagem')
    const ta = `<textarea${attrs({ id: name, name, rows: nv(v, 'rows', 4), cols: nv(v, 'cols', 40) })}>${escapeHtml(sv(v, 'value'))}</textarea>`
    return sv(v, 'label') ? `<label for="${escapeAttr(name)}">${escapeHtml(sv(v, 'label'))}</label>\n${ta}` : ta
  }
})

// ---------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------
const headingItem = makeItem({
  id: 'heading',
  label: 'Título',
  tooltip: 'Inserir título (h1–h6)',
  icon: Heading1,
  title: 'Inserir título',
  fields: [
    fSel('level', 'Nível', [['h1', 'Título 1 (h1)'], ['h2', 'Título 2 (h2)'], ['h3', 'Título 3 (h3)'], ['h4', 'Título 4 (h4)'], ['h5', 'Título 5 (h5)'], ['h6', 'Título 6 (h6)']], 'h1'),
    fText('text', 'Texto', 'Título', { required: true, full: true }),
    fSel('align', 'Alinhamento', [['', 'Padrão'], ['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']], '')
  ],
  html: (v) => {
    const level = sv(v, 'level', 'h1')
    return `<${level}${styleAttr([['text-align', sv(v, 'align')]])}>${escapeHtml(sv(v, 'text', 'Título'))}</${level}>`
  }
})

const paragraphItem = makeItem({
  id: 'paragraph',
  label: 'Parágrafo',
  tooltip: 'Inserir parágrafo',
  icon: Pilcrow,
  title: 'Inserir parágrafo',
  fields: [
    fArea('text', 'Texto', 'Escreva seu parágrafo aqui.', { rows: 3, required: true }),
    fSel('align', 'Alinhamento', [['', 'Padrão'], ['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita'], ['justify', 'Justificado']], '')
  ],
  html: (v) => `<p${styleAttr([['text-align', sv(v, 'align')]])}>${escapeHtml(sv(v, 'text')).replace(/\n/g, '<br>')}</p>`
})

const listTextItem = makeItem({
  id: 'text-list',
  label: 'Lista',
  tooltip: 'Inserir lista (ul, ol ou dl)',
  icon: List,
  title: 'Inserir lista',
  fields: [
    fSel('kind', 'Tipo de lista', [['ul', 'Com marcadores (<ul>)'], ['ol', 'Numerada (<ol>)'], ['dl', 'Lista de definições (<dl>)']], 'ul'),
    fSel(
      'marker',
      'Estilo',
      [
        ['disc', 'Disco (ul) / 1, 2, 3 (ol)'],
        ['circle', 'Círculo (ul) / A, B, C (ol)'],
        ['square', 'Quadrado (ul) / a, b, c (ol)'],
        ['none', 'Sem marcador (ul) / I, II, III (ol)']
      ],
      'disc'
    ),
    fArea('items', 'Itens (um por linha)', 'Primeiro item\nSegundo item\nTerceiro item', { rows: 5, required: true })
  ],
  html: (v) => {
    const kind = sv(v, 'kind', 'ul')
    const marker = sv(v, 'marker', 'disc')
    const items = sv(v, 'items')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (kind === 'dl') {
      const body = items
        .map((line) => {
          const idx = line.search(/[:=]/)
          if (idx < 0) return `  <dt>${escapeHtml(line)}</dt>\n  <dd>&nbsp;</dd>`
          return `  <dt>${escapeHtml(line.slice(0, idx).trim())}</dt>\n  <dd>${escapeHtml(line.slice(idx + 1).trim())}</dd>`
        })
        .join('\n')
      return `<dl>\n${body}\n</dl>`
    }
    if (kind === 'ul') {
      const type = marker === 'circle' || marker === 'square' ? marker : ''
      const style = marker === 'none' ? ' style="list-style-type: none"' : ''
      return `<ul${attrs({ type })}${style}>\n${items.map((l) => `  <li>${escapeHtml(l)}</li>`).join('\n')}\n</ul>`
    }
    const typeMap: Record<string, string> = { disc: '1', circle: 'A', square: 'a', none: 'I' }
    return `<ol${attrs({ type: typeMap[marker] ?? '1' })}>\n${items.map((l) => `  <li>${escapeHtml(l)}</li>`).join('\n')}\n</ol>`
  }
})

const SPECIAL_CHARS: Array<[string, string]> = [
  ['©', '© Símbolo de copyright'],
  ['®', '® Marca registrada'],
  ['™', '™ Marca comercial'],
  ['€', '€ Euro'],
  ['£', '£ Libra esterlina'],
  ['¥', '¥ Iene'],
  ['¢', '¢ Centavo'],
  ['§', '§ Seção'],
  ['°', '° Grau'],
  ['±', '± Mais ou menos'],
  ['×', '× Multiplicação'],
  ['÷', '÷ Divisão'],
  ['µ', 'µ Micro'],
  ['¶', '¶ Parágrafo'],
  ['•', '• Marcador'],
  ['…', '… Reticências'],
  ['–', '– Travessão curto (en dash)'],
  ['—', '— Travessão longo (em dash)'],
  ['“', '“ Aspas curvas de abertura'],
  ['”', '” Aspas curvas de fechamento'],
  ['‘', '‘ Aspas simples de abertura'],
  ['’', '’ Aspas simples de fechamento'],
  ['«', '« Aspas angulares de abertura'],
  ['»', '» Aspas angulares de fechamento'],
  ['á', 'á — a com acento agudo'],
  ['à', 'à — a com acento grave'],
  ['â', 'â — a com circunflexo'],
  ['ã', 'ã — a com til'],
  ['é', 'é — e com acento agudo'],
  ['ê', 'ê — e com circunflexo'],
  ['í', 'í — i com acento agudo'],
  ['ó', 'ó — o com acento agudo'],
  ['ô', 'ô — o com circunflexo'],
  ['õ', 'õ — o com til'],
  ['ú', 'ú — u com acento agudo'],
  ['ü', 'ü — u com trema'],
  ['ç', 'ç — c com cedilha'],
  ['ñ', 'ñ — n com til'],
  ['Á', 'Á — A com acento agudo'],
  ['É', 'É — E com acento agudo'],
  ['Í', 'Í — I com acento agudo'],
  ['Ó', 'Ó — O com acento agudo'],
  ['Ú', 'Ú — U com acento agudo'],
  ['Ç', 'Ç — C com cedilha'],
  ['Ã', 'Ã — A com til'],
  ['Õ', 'Õ — O com til'],
  ['¿', '¿ Interrogação invertida'],
  ['¡', '¡ Exclamação invertida'],
  ['≠', '≠ Diferente'],
  ['≤', '≤ Menor ou igual'],
  ['≥', '≥ Maior ou igual'],
  ['∞', '∞ Infinito'],
  ['∑', '∑ Somatório'],
  ['√', '√ Raiz quadrada'],
  ['≈', '≈ Aproximadamente'],
  ['→', '→ Seta para a direita'],
  ['←', '← Seta para a esquerda'],
  ['↑', '↑ Seta para cima'],
  ['↓', '↓ Seta para baixo'],
  ['♥', '♥ Coração'],
  ['★', '★ Estrela'],
  ['✓', '✓ Marca de verificação']
]

const specialCharItem = makeItem({
  id: 'specialchar',
  label: 'Caractere especial',
  tooltip: 'Inserir caractere especial',
  icon: Smile,
  title: 'Inserir caractere especial',
  fields: [fSel('char', 'Caractere', SPECIAL_CHARS, '©', { required: true, full: true })],
  html: (v) => sv(v, 'char', '©')
})

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------
const hrItem = makeItem({
  id: 'hr',
  label: 'Linha horizontal',
  tooltip: 'Inserir linha horizontal (<hr>)',
  icon: Minus,
  title: 'Inserir linha horizontal',
  fields: [
    fText('width', 'Largura', '100%', { placeholder: '100% ou 400' }),
    fNum('size', 'Espessura (px)', 1, { min: 1 }),
    fColor('color', 'Cor', '#999999'),
    fSel('align', 'Alinhamento', [['', 'Centro'], ['left', 'Esquerda'], ['right', 'Direita']], ''),
    fCheck('shade', 'Com sombreamento (noshade desmarcado)', true)
  ],
  html: (v) =>
    `<hr${attrs({
      width: sv(v, 'width', '100%'),
      size: nv(v, 'size', 1),
      color: sv(v, 'color'),
      align: sv(v, 'align'),
      noshade: !bv(v, 'shade')
    })}>`
})

const metaItem = makeItem({
  id: 'meta',
  label: 'Metadados',
  tooltip: 'Inserir metadados (<meta>) no <head>',
  icon: FileCode2,
  title: 'Inserir metadados',
  description: 'As tags <meta> são adicionadas ao <head> do documento.',
  fields: [
    fSel(
      'name',
      'Nome do metadado',
      [
        ['description', 'description — descrição da página'],
        ['keywords', 'keywords — palavras-chave'],
        ['author', 'author — autor'],
        ['robots', 'robots — indexação por buscadores'],
        ['viewport', 'viewport — área visível em dispositivos móveis'],
        ['generator', 'generator — ferramenta utilizada'],
        ['refresh', 'refresh — redirecionamento/atualização (http-equiv)'],
        ['custom', 'Outro (personalizado)']
      ],
      'description'
    ),
    fText('customName', 'Nome personalizado (se "Outro")', '', { placeholder: 'Ex.: rating' }),
    fArea('content', 'Conteúdo (content)', '', {
      rows: 2,
      required: true,
      placeholder: 'Ex.: Meu site pessoal — para refresh: 5;url=https://exemplo.com'
    })
  ],
  apply: (v) => {
    const selected = sv(v, 'name', 'description')
    const name = selected === 'custom' ? sv(v, 'customName').trim() : selected
    const content = sv(v, 'content').trim()
    if (!name) {
      useStore.getState().statusMessage('Informe o nome do metadado.')
      return
    }
    mutateDocument('Inserir metadados', (doc) => {
      const meta = doc.createElement('meta')
      if (name === 'refresh') meta.setAttribute('http-equiv', 'refresh')
      else meta.setAttribute('name', name)
      meta.setAttribute('content', content)
      doc.head.appendChild(meta)
    })
  }
})

const insertFramesetItem = makeItem({
  id: 'frameset',
  label: 'Frames',
  tooltip: 'Inserir página com quadros (frameset)',
  icon: Frame,
  title: 'Inserir quadros (frameset)',
  description:
    'Cria uma página de quadros e substitui o documento atual. Será possível selecionar e inspecionar cada quadro no painel Frames. Use Ctrl+Z para desfazer.',
  wide: true,
  fields: [
    fSel('layout', 'Layout', FRAMESET_LAYOUTS.map((l) => [l.id, l.label] as [string, string]), 'cols-2'),
    fText('title', 'Título do documento', 'Documento com quadros', { full: true }),
    fText('mainSrc', 'Página do quadro principal', 'principal.html', {
      hint: 'Os demais quadros usam os nomes de arquivo sugeridos pelo layout; ajuste depois no painel Frames.'
    })
  ],
  apply: (v) => {
    const layout = FRAMESET_LAYOUTS.find((l) => l.id === sv(v, 'layout', 'cols-2')) ?? FRAMESET_LAYOUTS[0]
    const mainSrc = sv(v, 'mainSrc').trim()
    const frames = layout.frames.map((f) =>
      f.name === 'mainFrame' && mainSrc ? { ...f, src: mainSrc } : { ...f }
    )
    const html = buildFramesetHtml({ ...layout, frames }, sv(v, 'title', 'Documento com quadros'))
    useStore.getState().replaceDocument(html, 'Inserir quadros')
  }
})

const scriptItem = makeItem({
  id: 'script',
  label: 'Script',
  tooltip: 'Inserir script (JavaScript)',
  icon: Code2,
  title: 'Inserir script',
  wide: true,
  fields: [
    fSel('kind', 'Origem do script', [['internal', 'Código interno'], ['external', 'Arquivo externo (.js)']], 'internal'),
    fText('src', 'Arquivo (src)', 'scripts/app.js', { full: true }),
    fArea('code', 'Código JavaScript', '// Seu código JavaScript aqui\n', { rows: 7 }),
    fSel('position', 'Posição', [['inline', 'No ponto de inserção'], ['head', 'No <head> (carregamento antecipado)']], 'inline'),
    fCheck('defer', 'Adiar execução (defer) — apenas para arquivo externo')
  ],
  apply: (v) => {
    const kind = sv(v, 'kind', 'internal')
    const defer = kind === 'external' && bv(v, 'defer')
    const code = escapeScript(sv(v, 'code'))
    let tag = ''
    if (kind === 'external') tag = `<script src="${escapeAttr(sv(v, 'src', 'scripts/app.js'))}"${defer ? ' defer' : ''}></script>`
    else tag = `<script>\n${code}\n</script>`
    if (sv(v, 'position', 'inline') === 'head') {
      mutateDocument('Inserir script', (doc) => {
        const holder = doc.createElement('div')
        holder.innerHTML = tag
        const el = holder.firstElementChild
        if (el) {
          el.textContent = kind === 'external' ? '' : code
          if (kind === 'external') {
            el.setAttribute('src', sv(v, 'src', 'scripts/app.js'))
            if (defer) el.setAttribute('defer', '')
          }
          doc.head.appendChild(el)
        }
      })
    } else {
      useStore.getState().insertHtml(tag, 'Inserir script')
    }
  }
})

// ---------------------------------------------------------------------------
// Mídia
// ---------------------------------------------------------------------------
const flashItem = makeItem({
  id: 'flash',
  label: 'Flash',
  tooltip: 'Inserir filme Flash (.swf)',
  icon: Film,
  title: 'Inserir filme Flash (SWF)',
  description:
    'Gera a marcação clássica <object>/<embed> para arquivos .swf. Navegadores atuais não executam mais Flash; use para manter páginas antigas.',
  wide: true,
  fields: [
    fText('src', 'Arquivo Flash (.swf)', 'flash/animacao.swf', { required: true, full: true }),
    fNum('width', 'Largura (px)', 300, { min: 1 }),
    fNum('height', 'Altura (px)', 200, { min: 1 }),
    fSel('quality', 'Qualidade', [['high', 'Alta'], ['autohigh', 'Automática alta'], ['medium', 'Média'], ['autolow', 'Automática baixa'], ['low', 'Baixa']], 'high'),
    fColor('bg', 'Cor de fundo', '#ffffff'),
    fCheck('loop', 'Repetir (loop)', true),
    fCheck('autoplay', 'Executar automaticamente', true)
  ],
  html: (v) => {
    const src = escapeAttr(sv(v, 'src', 'flash/animacao.swf'))
    const width = nv(v, 'width', 300)
    const height = nv(v, 'height', 200)
    const quality = sv(v, 'quality', 'high')
    const bg = sv(v, 'bg', '#ffffff')
    const loop = bv(v, 'loop')
    const play = bv(v, 'autoplay')
    return `<object type="application/x-shockwave-flash" data="${src}" width="${width}" height="${height}">
  <param name="movie" value="${src}">
  <param name="quality" value="${quality}">
  <param name="bgcolor" value="${escapeAttr(bg)}">
  <param name="loop" value="${loop}">
  <param name="play" value="${play}">
  <embed src="${src}" type="application/x-shockwave-flash" width="${width}" height="${height}" quality="${quality}" bgcolor="${escapeAttr(bg)}" loop="${loop}" play="${play}"></embed>
</object>`
  }
})

const shockwaveItem = makeItem({
  id: 'shockwave',
  label: 'Shockwave',
  tooltip: 'Inserir filme Shockwave (.dcr/.dir)',
  icon: Disc3,
  title: 'Inserir filme Shockwave',
  description: 'Gera a marcação <object> para arquivos Shockwave (.dcr/.dir).',
  fields: [
    fText('src', 'Arquivo Shockwave', 'midia/filme.dcr', { required: true, full: true }),
    fNum('width', 'Largura (px)', 400, { min: 1 }),
    fNum('height', 'Altura (px)', 300, { min: 1 }),
    fText('name', 'Nome do objeto (name)', 'ShockwaveMovie'),
    fCheck('play', 'Executar automaticamente', true),
    fCheck('loop', 'Repetir', true),
    fColor('bg', 'Cor de fundo', '#ffffff')
  ],
  html: (v) => {
    const src = escapeAttr(sv(v, 'src', 'midia/filme.dcr'))
    const name = escapeAttr(sv(v, 'name', 'ShockwaveMovie'))
    const width = nv(v, 'width', 400)
    const height = nv(v, 'height', 300)
    const bg = escapeAttr(sv(v, 'bg', '#ffffff'))
    return `<object classid="clsid:166B1BCA-3F9C-11CF-8075-444553540000" codebase="https://download.macromedia.com/pub/shockwave/cabs/dir/sw.cab#version=8,5,0,0" width="${width}" height="${height}" name="${name}">
  <param name="src" value="${src}">
  <param name="swStretchStyle" value="none">
  <param name="bgColor" value="${bg}">
  <param name="swPlay" value="${bv(v, 'play')}">
  <param name="swLoop" value="${bv(v, 'loop')}">
  <embed src="${src}" type="application/x-director" width="${width}" height="${height}" bgColor="${bg}" pluginspage="https://www.adobe.com/shockwave/download/"></embed>
</object>`
  }
})

const appletItem = makeItem({
  id: 'applet',
  label: 'Applet Java',
  tooltip: 'Inserir applet Java (<applet>)',
  icon: Coffee,
  title: 'Inserir applet Java',
  description: 'Gera a tag <applet>, obsoleta em navegadores modernos, para manter páginas antigas.',
  fields: [
    fText('code', 'Classe principal (code)', 'MinhaApplet.class', { required: true }),
    fText('archive', 'Arquivo .jar (archive)', 'applet.jar'),
    fNum('width', 'Largura (px)', 300, { min: 1 }),
    fNum('height', 'Altura (px)', 200, { min: 1 }),
    fText('alt', 'Texto alternativo', 'Seu navegador não executa applets Java.'),
    fArea('params', 'Parâmetros (nome=valor por linha)', '', { rows: 3, placeholder: 'cor=azul\ntamanho=12' })
  ],
  html: (v) => {
    const params = parsePairs(sv(v, 'params'))
      .filter(([k]) => k)
      .map(([k, val]) => `  <param name="${escapeAttr(k)}" value="${escapeAttr(val)}">`)
    const inner = [`  <param name="code" value="${escapeAttr(sv(v, 'code', 'MinhaApplet.class'))}">`, ...params].join('\n')
    return `<applet${attrs({
      code: sv(v, 'code', 'MinhaApplet.class'),
      archive: sv(v, 'archive'),
      width: nv(v, 'width', 300),
      height: nv(v, 'height', 200),
      alt: sv(v, 'alt')
    })}>\n${inner}\n  ${escapeHtml(sv(v, 'alt'))}\n</applet>`
  }
})

const pluginItem = makeItem({
  id: 'plugin',
  label: 'Plug-in',
  tooltip: 'Inserir conteúdo para plug-in (<embed>)',
  icon: Plug,
  title: 'Inserir conteúdo para plug-in',
  fields: [
    fText('src', 'Arquivo (src)', '', { required: true, placeholder: 'midia/documento.pdf', full: true }),
    fText('type', 'Tipo MIME', 'application/pdf', { placeholder: 'application/pdf' }),
    fNum('width', 'Largura (px)', 400, { min: 1 }),
    fNum('height', 'Altura (px)', 300, { min: 1 }),
    fText('pluginspage', 'Página do plug-in (pluginspage)', '', { placeholder: 'https://...' }),
    fText('fallback', 'Texto alternativo', 'Conteúdo requer plug-in.')
  ],
  html: (v) => {
    const inner = `<embed${attrs({
      src: sv(v, 'src'),
      type: sv(v, 'type'),
      width: nv(v, 'width', 400),
      height: nv(v, 'height', 300),
      pluginspage: sv(v, 'pluginspage')
    })}>`
    return `<object${attrs({ type: sv(v, 'type'), width: nv(v, 'width', 400), height: nv(v, 'height', 300) })}>\n  ${inner}\n  <p>${escapeHtml(sv(v, 'fallback'))}</p>\n</object>`
  }
})

const videoItem = makeItem({
  id: 'video',
  label: 'Vídeo HTML5',
  tooltip: 'Inserir vídeo HTML5 (<video>)',
  icon: Video,
  title: 'Inserir vídeo HTML5',
  wide: true,
  fields: [
    fText('src', 'Arquivo de vídeo (src)', 'midia/video.mp4', { required: true, full: true }),
    fNum('width', 'Largura (px)', 480, { min: 1 }),
    fNum('height', 'Altura (px)', 270, { min: 1 }),
    fText('poster', 'Imagem de capa (poster)', '', { placeholder: 'midia/capa.jpg', full: true }),
    fCheck('controls', 'Mostrar controles', true),
    fCheck('autoplay', 'Reproduzir automaticamente', false),
    fCheck('loop', 'Repetir', false),
    fCheck('muted', 'Sem som (muted)', false)
  ],
  html: (v) => {
    const width = nv(v, 'width', 480)
    const height = nv(v, 'height', 270)
    return `<video${attrs({
      src: sv(v, 'src'),
      width,
      height,
      poster: sv(v, 'poster'),
      controls: bv(v, 'controls'),
      autoplay: bv(v, 'autoplay'),
      loop: bv(v, 'loop'),
      muted: bv(v, 'muted')
    })}>\n  Seu navegador não suporta a reprodução de vídeos HTML5.\n</video>`
  }
})

const audioItem = makeItem({
  id: 'audio',
  label: 'Áudio HTML5',
  tooltip: 'Inserir áudio HTML5 (<audio>)',
  icon: Music,
  title: 'Inserir áudio HTML5',
  fields: [
    fText('src', 'Arquivo de áudio (src)', 'midia/audio.mp3', { required: true, full: true }),
    fCheck('controls', 'Mostrar controles', true),
    fCheck('autoplay', 'Reproduzir automaticamente', false),
    fCheck('loop', 'Repetir', false),
    fSel('preload', 'Pré-carregamento', [['none', 'Nenhum'], ['metadata', 'Metadados'], ['auto', 'Automático']], 'none')
  ],
  html: (v) =>
    `<audio${attrs({
      src: sv(v, 'src'),
      controls: bv(v, 'controls'),
      autoplay: bv(v, 'autoplay'),
      loop: bv(v, 'loop'),
      preload: sv(v, 'preload', 'none')
    })}>\n  Seu navegador não suporta a reprodução de áudio HTML5.\n</audio>`
})

const iframeItem = makeItem({
  id: 'iframe',
  label: 'Iframe',
  tooltip: 'Inserir quadro flutuante (iframe) — ex.: vídeo do YouTube',
  icon: Monitor,
  title: 'Inserir iframe',
  description: 'Insere um quadro embutido (<iframe>), como um mapa ou vídeo do YouTube. O quadro aparece no painel Frames.',
  wide: true,
  fields: [
    fText('src', 'Endereço (src)', 'https://www.youtube.com/embed/ID_DO_VIDEO', { required: true, full: true }),
    fText('title', 'Título (acessibilidade)', 'Conteúdo incorporado', { full: true }),
    fNum('width', 'Largura (px)', 560, { min: 1 }),
    fNum('height', 'Altura (px)', 315, { min: 1 }),
    fText('name', 'Nome (name)', 'quadro1'),
    fCheck('allowfullscreen', 'Permitir tela cheia', true),
    fCheck('border', 'Mostrar borda', false)
  ],
  html: (v) =>
    `<iframe${attrs({
      src: sv(v, 'src'),
      title: sv(v, 'title'),
      width: nv(v, 'width', 560),
      height: nv(v, 'height', 315),
      name: sv(v, 'name'),
      allowfullscreen: bv(v, 'allowfullscreen'),
      frameborder: bv(v, 'border') ? '1' : '0'
    })}></iframe>`
})

// ---------------------------------------------------------------------------
// Aplicativo (elementos dinâmicos / banco de dados)
// ---------------------------------------------------------------------------
const serverModels: Array<[string, string]> = [
  ['php', 'PHP + MySQL'],
  ['asp', 'ASP (VBScript)'],
  ['cfml', 'ColdFusion (CFML)']
]

function tableFields(v: Values, fallback = 'id, nome, email'): string[] {
  return sv(v, 'fields', fallback)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

const recordsetItem = makeItem({
  id: 'app-recordset',
  label: 'Registro',
  tooltip: 'Inserir conjunto de registros (Recordset) ligado a banco de dados',
  icon: Database,
  title: 'Inserir conjunto de registros (Recordset)',
  description: 'Gera o código de consulta ao banco de dados para o modelo de servidor escolhido.',
  wide: true,
  fields: [
    fSel('model', 'Modelo de servidor', serverModels, 'php'),
    fText('name', 'Nome do recordset', 'Recordset1', { required: true }),
    fText('connection', 'Conexão / fonte de dados', 'conn', { required: true }),
    fText('table', 'Tabela', 'clientes', { required: true }),
    fText('fields', 'Campos (separados por vírgula)', 'id, nome, email', { full: true }),
    fText('where', 'Filtro WHERE (opcional)', '', { placeholder: 'ativo = 1', full: true }),
    fText('sort', 'Ordenação (ORDER BY)', 'id ASC', { full: true })
  ],
  html: (v) => {
    const model = sv(v, 'model', 'php')
    const name = sv(v, 'name', 'Recordset1') || 'Recordset1'
    const table = sv(v, 'table', 'clientes') || 'clientes'
    const fields = tableFields(v).join(', ') || '*'
    const where = sv(v, 'where').trim()
    const sort = sv(v, 'sort').trim()
    if (model === 'cfml') {
      const sql = `SELECT ${fields}\nFROM ${table}${where ? `\nWHERE ${where}` : ''}${sort ? `\nORDER BY ${sort}` : ''}`
      return `<cfquery name="${escapeAttr(name)}" datasource="${escapeAttr(sv(v, 'connection', 'conn'))}">\n${sql}\n</cfquery>`
    }
    const sql = `SELECT ${fields} FROM ${table}${where ? ` WHERE ${where}` : ''}${sort ? ` ORDER BY ${sort}` : ''}`
    if (model === 'asp') {
      return `<%
Dim ${name}, ${name}_sql
${name}_sql = "${sql.replace(/"/g, '""')}"
Set ${name} = Server.CreateObject("ADODB.Recordset")
${name}.ActiveConnection = "${escapeAttr(sv(v, 'connection', 'conn'))}"
${name}.Source = ${name}_sql
${name}.CursorType = 3
${name}.Open
%>`
    }
    return `<?php
// Conexão com o banco de dados (ajuste as credenciais)
$conn = mysqli_connect("localhost", "usuario", "senha", "banco") or die("Falha na conexão: " . mysqli_connect_error());
$sql_${name} = "${sql.replace(/"/g, '\\"')}";
$${name} = mysqli_query($conn, $sql_${name}) or die(mysqli_error($conn));
$row_${name} = mysqli_fetch_assoc($${name});
$totalRows_${name} = mysqli_num_rows($${name});
?>`
  }
})

const dynamicTextItem = makeItem({
  id: 'app-dynamic-text',
  label: 'Texto dinâmico',
  tooltip: 'Inserir texto dinâmico vindo de um recordset',
  icon: Type,
  title: 'Inserir texto dinâmico',
  fields: [
    fSel('model', 'Modelo de servidor', serverModels, 'php'),
    fText('recordset', 'Recordset', 'Recordset1', { required: true }),
    fText('field', 'Campo', 'nome', { required: true }),
    fText('default', 'Valor padrão (se vazio)', '')
  ],
  html: (v) => {
    const model = sv(v, 'model', 'php')
    const rs = sv(v, 'recordset', 'Recordset1') || 'Recordset1'
    const field = sv(v, 'field', 'nome') || 'nome'
    const def = escapeHtml(sv(v, 'default'))
    if (model === 'asp') return `<%= ${rs}("${escapeAttr(field)}") & "" %>`
    if (model === 'cfml') return `<cfoutput>#${rs}.${field}#</cfoutput>`
    return `<?php echo htmlspecialchars($row_${rs}["${field}"] ?? "${def.replace(/"/g, '\\"')}"); ?>`
  }
})

const repeatRegionItem = makeItem({
  id: 'app-repeat',
  label: 'Região repetida',
  tooltip: 'Inserir região repetida (repete o conteúdo para cada registro)',
  icon: Repeat,
  title: 'Inserir região repetida',
  wide: true,
  fields: [
    fSel('model', 'Modelo de servidor', serverModels, 'php'),
    fText('recordset', 'Recordset', 'Recordset1', { required: true }),
    fText('field', 'Campo exibido em cada item', 'nome'),
    fArea('content', 'Conteúdo repetido (HTML)', '<p><?php echo htmlspecialchars($row_Recordset1["nome"]); ?></p>', { rows: 4 })
  ],
  html: (v) => {
    const model = sv(v, 'model', 'php')
    const rs = sv(v, 'recordset', 'Recordset1') || 'Recordset1'
    let content = sv(v, 'content').trim() || '<p>Item</p>'
    // Ajusta o recordset referenciado no exemplo padrão.
    content = content.replace(/\$row_Recordset1/g, `$row_${rs}`).replace(/Recordset1\./g, `${rs}.`)
    if (model === 'cfml') return `<cfoutput query="${escapeAttr(rs)}">\n${content}\n</cfoutput>`
    if (model === 'asp') return `<% Do While Not ${rs}.EOF %>\n${content}\n<% ${rs}.MoveNext : Loop %>`
    return `<?php do { ?>\n${content}\n<?php } while ($row_${rs} = mysqli_fetch_assoc($${rs})); ?>`
  }
})

const insertRecordFormItem = makeItem({
  id: 'app-insert-form',
  label: 'Formulário de registro',
  tooltip: 'Inserir formulário para cadastrar registros no banco de dados',
  icon: FormInput,
  title: 'Inserir formulário de registro',
  description: 'Gera um formulário HTML com um campo para cada campo informado e os blocos de inserção do modelo escolhido.',
  wide: true,
  fields: [
    fSel('model', 'Modelo de servidor', serverModels, 'php'),
    fText('action', 'Página de destino (action)', 'inserir.php', { required: true }),
    fText('connection', 'Conexão / fonte de dados', 'conn', { required: true }),
    fText('table', 'Tabela', 'clientes', { required: true }),
    fText('fields', 'Campos do formulário (vírgula)', 'nome, email, telefone', { full: true }),
    fText('buttonLabel', 'Texto do botão', 'Inserir registro')
  ],
  html: (v) => {
    const model = sv(v, 'model', 'php')
    const fields = tableFields(v, 'nome, email, telefone')
    const rows = fields
      .map(
        (f) =>
          `  <p>\n    <label for="${escapeAttr(f)}">${escapeHtml(f)}:</label><br>\n    <input type="text" id="${escapeAttr(f)}" name="${escapeAttr(f)}">\n  </p>`
      )
      .join('\n')
    const button = `  <p><input type="submit" value="${escapeAttr(sv(v, 'buttonLabel', 'Inserir registro'))}"></p>`
    let server = ''
    if (model === 'cfml') {
      server = `<cfinsert datasource="${escapeAttr(sv(v, 'connection', 'conn'))}" tablename="${escapeAttr(sv(v, 'table', 'clientes'))}" formfields="${escapeAttr(fields.join(', '))}">`
      return `<form action="${escapeAttr(sv(v, 'action', 'inserir.php'))}" method="post">\n${rows}\n${button}\n</form>\n${server}`
    }
    if (model === 'asp') {
      const cols = fields.join(', ')
      const vals = fields.map((f) => `' & Request.Form("${f}") & '`).join(', ')
      return `<form action="${escapeAttr(sv(v, 'action', 'inserir.php'))}" method="post">\n${rows}\n${button}\n</form>\n<%\nSet conn = Server.CreateObject("ADODB.Connection")\nconn.Open "${escapeAttr(sv(v, 'connection', 'conn'))}"\nconn.Execute "INSERT INTO ${escapeAttr(sv(v, 'table', 'clientes'))} (${cols}) VALUES (${vals})"\nconn.Close\n%>`
    }
    const cols = fields.join(', ')
    const placeholders = fields.map(() => '?').join(', ')
    const binds = fields.map((f) => `$_POST["${f}"]`).join(', ')
    return `<form action="${escapeAttr(sv(v, 'action', 'inserir.php'))}" method="post">\n${rows}\n${button}\n</form>`
      + `\n<?php\n// Conexão com o banco de dados (ajuste as credenciais)\n$conn = new mysqli("localhost", "usuario", "senha", "banco");\n$stmt = $conn->prepare("INSERT INTO ${sv(v, 'table', 'clientes').replace(/"/g, '\\"')} (${cols}) VALUES (${placeholders})");\n$stmt->bind_param("${fields.map(() => 's').join('')}", ${binds});\n$stmt->execute();\n?>`
  }
})

// ---------------------------------------------------------------------------
// Abas
// ---------------------------------------------------------------------------
export const INSERT_TABS: InsertTab[] = [
  {
    id: 'common',
    label: 'Comum',
    items: [linkItem, emailItem, imageItem, tableInsertItem, dateItem, commentItem]
  },
  {
    id: 'layout',
    label: 'Layout',
    items: [tableInsertItem, cellItem, layerItem, divItem]
  },
  {
    id: 'forms',
    label: 'Formulários',
    items: [formItem, textFieldItem, buttonItem, listItem, checkboxItem, textareaItem]
  },
  {
    id: 'text',
    label: 'Texto',
    items: [headingItem, paragraphItem, listTextItem, specialCharItem]
  },
  {
    id: 'html',
    label: 'HTML',
    items: [hrItem, metaItem, insertFramesetItem, scriptItem]
  },
  {
    id: 'media',
    label: 'Mídia',
    items: [flashItem, shockwaveItem, appletItem, pluginItem, videoItem, audioItem, iframeItem]
  },
  {
    id: 'application',
    label: 'Aplicativo',
    items: [recordsetItem, dynamicTextItem, repeatRegionItem, insertRecordFormItem]
  }
]
