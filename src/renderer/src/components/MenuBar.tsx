import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  Clock,
  Code2,
  Columns2,
  ExternalLink,
  Eye,
  FileCode2,
  FilePlus2,
  FolderOpen,
  Info,
  Keyboard,
  Link2,
  LogOut,
  PanelRight,
  Redo2,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Undo2,
  X,
  type LucideIcon
} from 'lucide-react'
import { activeTabOf, useStore, type InsertTabId, type PanelId } from '../store/editorStore'
import { INSERT_TABS } from '../lib/insertBar'
import { PANEL_DEFS } from './panels/registry'
import { runCompatReport, runLinksReport, runSearchReport, runValidationReport } from '../lib/reportActions'
import { joinPath } from '../lib/util'
import type { AppInfo } from '../../../shared/api'

interface MenuEntry {
  kind?: 'item' | 'sep' | 'header'
  label?: string
  shortcut?: string
  icon?: LucideIcon
  action?: () => void
  disabled?: boolean
  checked?: boolean
}

interface MenuDef {
  id: string
  label: string
  items: MenuEntry[]
}

const sep: MenuEntry = { kind: 'sep' }
const header = (label: string): MenuEntry => ({ kind: 'header', label })

function shortPath(p: string, max = 44): string {
  return p.length <= max ? p : `…${p.slice(p.length - max + 1)}`
}

const ALL_INSERT_ITEMS = INSERT_TABS.flatMap((tab) => tab.items.map((item) => ({ tab: tab.id as InsertTabId, item })))

function insertEntries(groups: Array<[string, string[]]>): MenuEntry[] {
  const out: MenuEntry[] = []
  groups.forEach(([title, ids], groupIndex) => {
    if (groupIndex > 0) out.push(sep)
    out.push(header(title))
    for (const id of ids) {
      const found = ALL_INSERT_ITEMS.find((x) => x.item.id === id)
      if (!found) continue
      out.push({
        label: found.item.tooltip,
        icon: found.item.icon,
        action: () => {
          const st = useStore.getState()
          st.setInsertTab(found.tab)
          found.item.run()
        }
      })
    }
  })
  return out
}

export function MenuBar(): React.JSX.Element {
  const state = useStore()
  const [open, setOpen] = useState<string | null>(null)
  const [helpModal, setHelpModal] = useState<'about' | 'shortcuts' | null>(null)
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const tab = activeTabOf(state)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(null)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (helpModal === 'about' && !appInfo) {
      void window.pageforge?.info().then(setAppInfo)
    }
  }, [helpModal, appInfo])

  const promptStopRecording = (): void => {
    const st = useStore.getState()
    const count = st.recording?.edits.length ?? 0
    if (count === 0) {
      st.stopRecording('')
      return
    }
    st.openDialog({
      id: 'record-name-menu',
      title: 'Parar e salvar comando',
      description: `A gravação capturou ${count} alteração(ões). Dê um nome ao comando para reutilizá-lo depois.`,
      fields: [
        {
          name: 'name',
          label: 'Nome do comando',
          type: 'text',
          value: `Comando ${st.commands.length + 1}`,
          required: true,
          full: true
        }
      ],
      submitLabel: 'Salvar comando',
      onSubmit: (values) => useStore.getState().stopRecording(String(values.name ?? ''))
    })
  }

  const openPanel = (id: PanelId): void => {
    const st = useStore.getState()
    if (st.floatingPanels[id]) {
      if (!st.openPanels[id]) st.togglePanel(id)
      return
    }
    st.setDockOpen(true)
    if (!st.openPanels[id]) st.togglePanel(id)
  }

  const menus: MenuDef[] = useMemo<MenuDef[]>(() => {
    const st = state
    const mode = tab?.viewMode ?? 'design'
    const recentEntries: MenuEntry[] =
      st.recentFiles.length > 0
        ? [
            header('Documentos recentes'),
            ...st.recentFiles.slice(0, 6).map((filePath) => ({
              label: shortPath(filePath),
              icon: Clock,
              action: () => void useStore.getState().openFileFromPath(filePath)
            }))
          ]
        : [{ label: 'Nenhum documento recente', icon: Clock, disabled: true }]

    const siteEntries: MenuEntry[] = st.siteFolder
      ? [
          header(`Arquivos do site (${st.siteFiles.length})`),
          ...st.siteFiles.slice(0, 14).map((file) => ({
            label: file,
            icon: FileCode2,
            action: () => void useStore.getState().openFileFromPath(joinPath(st.siteFolder as string, file))
          })),
          ...(st.siteFiles.length > 14
            ? [{ label: `… e mais ${st.siteFiles.length - 14} arquivo(s)`, disabled: true }]
            : [])
        ]
      : [header('Nenhuma pasta de site selecionada')]

    return [
      {
        id: 'file',
        label: 'Arquivo',
        items: [
          { label: 'Novo documento', shortcut: 'Ctrl+N', icon: FilePlus2, action: () => st.newDocument() },
          { label: 'Abrir…', shortcut: 'Ctrl+O', icon: FolderOpen, action: () => void st.openFile() },
          sep,
          { label: 'Salvar', shortcut: 'Ctrl+S', icon: Save, action: () => void st.saveActive() },
          { label: 'Salvar como…', shortcut: 'Ctrl+Shift+S', icon: Save, action: () => void st.saveActiveAs() },
          sep,
          ...recentEntries,
          sep,
          {
            label: 'Visualizar no navegador',
            shortcut: 'F5',
            icon: ExternalLink,
            action: () => void st.previewActive()
          },
          sep,
          { label: 'Fechar aba', shortcut: 'Ctrl+W', icon: X, action: () => st.closeTab(st.activeTabId) },
          { label: 'Sair', icon: LogOut, action: () => window.close() }
        ]
      },
      {
        id: 'edit',
        label: 'Editar',
        items: [
          {
            label: 'Desfazer',
            shortcut: 'Ctrl+Z',
            icon: Undo2,
            disabled: (tab?.historyIndex ?? 0) <= 0,
            action: () => useStore.getState().undo()
          },
          {
            label: 'Refazer',
            shortcut: 'Ctrl+Y',
            icon: Redo2,
            disabled: !tab || tab.historyIndex >= tab.history.length - 1,
            action: () => useStore.getState().redo()
          },
          sep,
          {
            label: 'Selecionar a página (<body>)',
            icon: Square,
            action: () => {
              const s = useStore.getState()
              s.selectBody()
              s.setInspectorOpen(true)
            }
          }
        ]
      },
      {
        id: 'view',
        label: 'Exibir',
        items: [
          {
            label: 'Modo Design',
            shortcut: 'Ctrl+1',
            icon: Eye,
            checked: mode === 'design',
            action: () => st.setViewMode('design')
          },
          {
            label: 'Modo Código',
            shortcut: 'Ctrl+2',
            icon: Code2,
            checked: mode === 'code',
            action: () => st.setViewMode('code')
          },
          {
            label: 'Modo Dividido',
            shortcut: 'Ctrl+3',
            icon: Columns2,
            checked: mode === 'split',
            action: () => st.setViewMode('split')
          },
          sep,
          {
            label: 'Painéis laterais',
            icon: PanelRight,
            checked: st.dockOpen,
            action: () => st.setDockOpen(!st.dockOpen)
          },
          {
            label: 'Inspetor de propriedades',
            icon: SlidersHorizontal,
            checked: st.inspectorOpen,
            action: () => st.setInspectorOpen(!st.inspectorOpen)
          },
          sep,
          header('Painéis'),
          ...PANEL_DEFS.map<MenuEntry>((def) => ({
            label: def.title,
            icon: def.icon,
            checked: !!st.openPanels[def.id],
            action: () => {
              const s = useStore.getState()
              if (s.floatingPanels[def.id]) {
                s.togglePanel(def.id)
              } else {
                s.setDockOpen(true)
                s.togglePanel(def.id)
              }
            }
          }))
        ]
      },
      {
        id: 'insert',
        label: 'Inserir',
        items: insertEntries([
          ['Comum', ['link', 'email', 'image', 'table-full', 'date', 'comment']],
          ['Layout', ['layer', 'div', 'cell']],
          ['Formulários', ['form', 'textfield', 'button', 'list', 'checkbox', 'textarea']],
          ['Texto', ['heading', 'paragraph', 'text-list', 'specialchar']],
          ['HTML', ['hr', 'meta', 'frameset', 'script']],
          ['Mídia', ['flash', 'shockwave', 'applet', 'plugin', 'video', 'audio', 'iframe']],
          ['Aplicativo', ['app-recordset', 'app-dynamic-text', 'app-repeat', 'app-insert-form']]
        ])
      },
      {
        id: 'commands',
        label: 'Comandos',
        items: [
          {
            label: 'Gravar comando…',
            icon: Square,
            disabled: !!st.recording?.active,
            action: () => {
              const s = useStore.getState()
              s.startRecording()
              s.setDockOpen(true)
              s.setPanelOpen('history', true)
            }
          },
          {
            label: 'Parar e salvar comando…',
            icon: Sparkles,
            disabled: !st.recording?.active,
            action: () => promptStopRecording()
          },
          {
            label: 'Cancelar gravação',
            icon: X,
            disabled: !st.recording?.active,
            action: () => useStore.getState().cancelRecording()
          },
          sep,
          {
            label: 'Abrir painel Histórico',
            icon: Clock,
            action: () => openPanel('history')
          },
          {
            label: `Comandos gravados: ${st.commands.length}`,
            icon: Sparkles,
            disabled: true
          }
        ]
      },
      {
        id: 'site',
        label: 'Site',
        items: [
          { label: 'Abrir pasta do site…', icon: FolderOpen, action: () => void st.chooseSiteFolder() },
          {
            label: 'Atualizar lista de arquivos',
            icon: RefreshCw,
            disabled: !st.siteFolder,
            action: () => void useStore.getState().refreshSiteFiles()
          },
          sep,
          ...siteEntries
        ]
      },
      {
        id: 'reports',
        label: 'Relatórios',
        items: [
          { label: 'Validar HTML', icon: ShieldCheck, action: () => runValidationReport() },
          { label: 'Verificar links', icon: Link2, action: () => void runLinksReport() },
          { label: 'Compatibilidade com navegadores', icon: Info, action: () => runCompatReport() },
          sep,
          {
            label: 'Buscar no código…',
            icon: Search,
            action: () => {
              const s = useStore.getState()
              openPanel('results')
              window.setTimeout(() => {
                document.querySelector<HTMLInputElement>('.results-search input')?.focus()
              }, 60)
              s.statusMessage('Digite o texto a localizar no painel Resultados e pressione Enter.')
            }
          }
        ]
      },
      {
        id: 'help',
        label: 'Ajuda',
        items: [
          {
            label: 'Manual de referência (HTML, CSS, JavaScript)',
            icon: BookOpen,
            action: () => openPanel('reference')
          },
          { label: 'Atalhos de teclado', icon: Keyboard, action: () => setHelpModal('shortcuts') },
          sep,
          { label: 'Sobre o PageForge', icon: Info, action: () => setHelpModal('about') }
        ]
      }
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, tab, helpModal])

  const currentMenu = menus.find((m) => m.id === open) ?? null

  return (
    <>
      <nav className="menubar" ref={navRef} aria-label="Barra de menus">
        <div className="brand" title="PageForge — editor HTML visual">
          <span className="brand-mark">PF</span>
          <span>PageForge</span>
        </div>
        {menus.map((menu) => (
          <div className="menu-root" key={menu.id}>
            <button
              type="button"
              className={`menu-trigger${open === menu.id ? ' open' : ''}`}
              aria-haspopup="menu"
              aria-expanded={open === menu.id}
              onClick={() => setOpen(open === menu.id ? null : menu.id)}
              onMouseEnter={() => {
                if (open && open !== menu.id) setOpen(menu.id)
              }}
            >
              {menu.label}
            </button>
          </div>
        ))}
        <div className="menubar-right">
          <span title="Documento ativo">
            {tab?.viewMode === 'design' ? 'Design' : tab?.viewMode === 'code' ? 'Código' : 'Dividido'}
          </span>
        </div>
        {currentMenu && (
          <div
            className="menu-dropdown"
            role="menu"
            aria-label={currentMenu.label}
            style={{
              position: 'fixed',
              top: 31,
              left: Math.max(4, Math.min(triggerLeft(navRef.current, currentMenu.id), window.innerWidth - 280)),
              maxHeight: '74vh',
              overflowY: 'auto'
            }}
          >
            {currentMenu.items.map((entry, idx) => {
              if (entry.kind === 'sep') return <div className="menu-sep" key={`sep-${idx}`} />
              if (entry.kind === 'header') {
                return (
                  <div
                    key={`h-${idx}`}
                    style={{
                      padding: '5px 9px 3px',
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: 0.6,
                      textTransform: 'uppercase',
                      color: 'var(--text-faint)'
                    }}
                  >
                    {entry.label}
                  </div>
                )
              }
              const Icon = entry.icon
              return (
                <button
                  key={`${entry.label}-${idx}`}
                  type="button"
                  role={entry.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
                  aria-checked={entry.checked !== undefined ? entry.checked : undefined}
                  className={`menu-item${entry.checked ? ' checked' : ''}`}
                  disabled={entry.disabled}
                  onClick={() => {
                    setOpen(null)
                    entry.action?.()
                  }}
                >
                  <span className="menu-icon">
                    {entry.checked ? <Check size={13} /> : Icon ? <Icon size={13} /> : null}
                  </span>
                  <span className="menu-label">{entry.label}</span>
                  {entry.shortcut && <span className="menu-shortcut">{entry.shortcut}</span>}
                </button>
              )
            })}
          </div>
        )}
      </nav>

      {helpModal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setHelpModal(null)
          }}
        >
          <div className="modal narrow" role="dialog" aria-modal="true" aria-label={helpModal === 'about' ? 'Sobre o PageForge' : 'Atalhos de teclado'}>
            <div className="modal-head">
              <div className="modal-icon">{helpModal === 'about' ? <Info size={16} /> : <Keyboard size={16} />}</div>
              <div>
                <h3 className="modal-title">{helpModal === 'about' ? 'Sobre o PageForge' : 'Atalhos de teclado'}</h3>
                <p className="modal-desc">
                  {helpModal === 'about'
                    ? 'Editor HTML visual independente, com modos Design, Código e Dividido.'
                    : 'Os principais atalhos disponíveis na aplicação.'}
                </p>
              </div>
              <button type="button" className="modal-close" onClick={() => setHelpModal(null)} aria-label="Fechar">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              {helpModal === 'about' ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <span className="brand-mark" style={{ width: 38, height: 38, fontSize: 16, borderRadius: 10 }}>
                      PF
                    </span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>PageForge</div>
                      <div className="faint" style={{ fontSize: 11.5 }}>
                        Versão {appInfo?.version ?? '0.1.0'} · Licença MIT
                      </div>
                    </div>
                  </div>
                  <dl className="doc-info-grid">
                    <dt>Plataforma</dt>
                    <dd>{appInfo?.platform ?? '—'}</dd>
                    <dt>Electron</dt>
                    <dd>{appInfo?.electron ?? '—'}</dd>
                    <dt>Chromium</dt>
                    <dd>{appInfo?.chrome ?? '—'}</dd>
                    <dt>Node.js</dt>
                    <dd>{appInfo?.node ?? '—'}</dd>
                  </dl>
                  <p className="panel-note" style={{ marginTop: 12 }}>
                    PageForge é um projeto independente e de código aberto, inspirado nos editores visuais clássicos de
                    páginas web. Não é afiliado, patrocinado ou endossado pela Adobe Inc. Dreamweaver é marca registrada
                    da Adobe Inc.; nenhum código, ícone ou recurso proprietário dessa empresa é utilizado aqui.
                  </p>
                </>
              ) : (
                <div className="shortcut-list">
                  {(
                    [
                      ['Ctrl+N', 'Novo documento'],
                      ['Ctrl+O', 'Abrir arquivo'],
                      ['Ctrl+S', 'Salvar'],
                      ['Ctrl+Shift+S', 'Salvar como'],
                      ['Ctrl+W', 'Fechar aba'],
                      ['Ctrl+Z', 'Desfazer'],
                      ['Ctrl+Y / Ctrl+Shift+Z', 'Refazer'],
                      ['Ctrl+1', 'Modo Design'],
                      ['Ctrl+2', 'Modo Código'],
                      ['Ctrl+3', 'Modo Dividido'],
                      ['F5', 'Visualizar no navegador'],
                      ['Enter / Esc', 'Confirmar / cancelar diálogos e campos do inspetor'],
                      ['Duplo clique na regra CSS', 'Editar regra no painel Estilos CSS']
                    ] as Array<[string, string]>
                  ).map(([keys, desc]) => (
                    <div className="shortcut-row" key={keys}>
                      <span>{desc}</span>
                      <span>
                        {keys.split(' / ').map((k, i) => (
                          <span key={k}>
                            {i > 0 && ' / '}
                            <span className="kbd">{k}</span>
                          </span>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button type="button" className="btn primary" onClick={() => setHelpModal(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/** Calcula a posição horizontal do dropdown a partir do botão do menu acionado. */
function triggerLeft(nav: HTMLElement | null, menuId: string): number {
  if (!nav) return 8
  const buttons = Array.from(nav.querySelectorAll<HTMLButtonElement>('.menu-trigger'))
  const ids = ['file', 'edit', 'view', 'insert', 'commands', 'site', 'reports', 'help']
  const idx = ids.indexOf(menuId)
  const btn = buttons[idx]
  if (!btn) return 8
  const rect = btn.getBoundingClientRect()
  return Math.max(4, Math.min(rect.left, window.innerWidth - 290))
}
