import { Zap } from 'lucide-react'

/**
 * Módulo de Comportamentos (Behaviors).
 * A especificação detalhada deste painel (seção 6) ainda será fornecida; este espaço
 * reserva a estrutura para receber eventos, ações JavaScript prontas e o vínculo com
 * o elemento selecionado.
 */
export function BehaviorsPanel(): React.JSX.Element {
  return (
    <div>
      <div className="behav-placeholder">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6, color: 'var(--text)' }}>
          <Zap size={15} style={{ color: 'var(--accent-strong)' }} />
          <strong>Módulo de Comportamentos</strong>
        </div>
        Este painel aplicará efeitos JavaScript prontos (eventos como <code className="mono">onClick</code>,{' '}
        <code className="mono">onMouseOver</code> e <code className="mono">onLoad</code>) aos elementos selecionados.
        <br />
        <br />
        A relação completa de comportamentos e eventos será implementada conforme a seção 6 da especificação.
      </div>
    </div>
  )
}
