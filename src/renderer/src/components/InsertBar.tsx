import { INSERT_TABS } from '../lib/insertBar'
import { useStore } from '../store/editorStore'

const TAB_HINTS: Record<string, string> = {
  common: 'Links, e-mail, imagens, tabelas, data e comentários',
  layout: 'Tabelas, células, camadas (elementos AP) e blocos div',
  forms: 'Formulários, campos de texto, botões, listas e caixas de seleção',
  text: 'Títulos, parágrafos, listas e caracteres especiais',
  html: 'Linha horizontal, metadados, quadros e scripts',
  media: 'Flash, Shockwave, applets Java, plug-ins, vídeo e áudio HTML5',
  application: 'Elementos dinâmicos ligados a banco de dados (PHP, ASP, ColdFusion)'
}

export function InsertBar(): React.JSX.Element {
  const activeTab = useStore((s) => s.insertTab)
  const setInsertTab = useStore((s) => s.setInsertTab)
  const current = INSERT_TABS.find((t) => t.id === activeTab) ?? INSERT_TABS[0]

  return (
    <div className="insertbar" aria-label="Barra Inserir">
      <div className="insert-tabs" role="tablist">
        {INSERT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === current.id}
            className={`insert-tab${tab.id === current.id ? ' active' : ''}`}
            onClick={() => setInsertTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="insert-items" role="toolbar" aria-label={`Inserir — ${current.label}`}>
        {current.items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="insert-item"
            title={item.tooltip}
            onClick={() => item.run()}
          >
            <item.icon size={19} strokeWidth={1.8} />
            <span>{item.label}</span>
          </button>
        ))}
        <span className="insert-hint">{TAB_HINTS[current.id]}</span>
      </div>
    </div>
  )
}
