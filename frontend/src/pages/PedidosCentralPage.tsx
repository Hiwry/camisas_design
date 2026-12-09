import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import PedidosPage, { type PedidosTabPreset } from '@/pages/PedidosPage'
import OrcamentosPage from '@/pages/OrcamentosPage'
import ModalCadastroRapidoCliente from '@/components/pedido/ModalCadastroRapidoCliente'
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Layers,
  Palette,
  Plus,
  Tag,
  UserPlus,
} from 'lucide-react'
import clsx from 'clsx'

export type PedidosCentralTab =
  | 'todos'
  | 'orcamentos_confeccao'
  | 'orcamentos_artes'
  | 'aguardando_aprovacao'
  | 'em_andamento'
  | 'finalizados'

const VALID_TABS: PedidosCentralTab[] = [
  'todos',
  'orcamentos_confeccao',
  'orcamentos_artes',
  'aguardando_aprovacao',
  'em_andamento',
  'finalizados',
]

export default function PedidosCentralPage({
  defaultTab = 'todos',
}: {
  defaultTab?: PedidosCentralTab
} = {}) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isAdmin } = useAuthStore()
  const admin = isAdmin()

  const paramAba = searchParams.get('aba') as PedidosCentralTab | null
  const initialTab =
    paramAba && VALID_TABS.includes(paramAba) && (paramAba !== 'orcamentos_artes' || admin)
      ? paramAba
      : defaultTab

  const [tab, setTab] = useState<PedidosCentralTab>(initialTab)
  const [showNovoCliente, setShowNovoCliente] = useState(false)

  useEffect(() => {
    if (paramAba && VALID_TABS.includes(paramAba)) {
      if (paramAba === 'orcamentos_artes' && !admin) return
      setTab(paramAba)
    } else if (!paramAba) {
      setTab(defaultTab)
    }
  }, [paramAba, defaultTab, admin])

  function selectTab(next: PedidosCentralTab) {
    setTab(next)
    const nextParams = new URLSearchParams(searchParams)
    if (next === 'todos') {
      nextParams.delete('aba')
    } else {
      nextParams.set('aba', next)
    }
    setSearchParams(nextParams, { replace: true })
  }

  const tabs: Array<{ id: PedidosCentralTab; label: string; icon: typeof ClipboardList; adminOnly?: boolean }> = [
    { id: 'todos', label: 'Todos os pedidos', icon: ClipboardList },
    { id: 'orcamentos_confeccao', label: 'Orçamentos de confecção', icon: FileText },
    { id: 'orcamentos_artes', label: 'Orçamentos de artes', icon: Palette, adminOnly: true },
    { id: 'aguardando_aprovacao', label: 'Aguardando aprovação', icon: Clock },
    { id: 'em_andamento', label: 'Em andamento', icon: Layers },
    { id: 'finalizados', label: 'Finalizados', icon: CheckCircle2 },
  ]

  const visibleTabs = tabs.filter((t) => !t.adminOnly || admin)

  return (
    <div className="min-h-screen bg-[#080808] text-white p-4 sm:p-6 space-y-5">
      {/* Cabeçalho Unificado */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#171717] border border-[#262626] flex-shrink-0">
            <ClipboardList className="w-4 h-4 text-[#FFC400]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Pedidos e Orçamentos
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Central comercial unificada: pedidos de confecção, orçamentos de artes e acompanhamento.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/pedidos/novo?tipo=orcamento')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#FFC400]/45 bg-[#FFC400]/10 text-[#FFC400] text-xs font-bold hover:bg-[#FFC400]/20"
          >
            <FileText className="w-3.5 h-3.5" /> Novo Orçamento
          </button>

          <button
            type="button"
            onClick={() => navigate('/pedidos/novo?tipo=pedido')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-extrabold hover:bg-[#ffd033]"
          >
            <Plus className="w-4 h-4" /> Novo Pedido
          </button>

          <button
            type="button"
            onClick={() => setShowNovoCliente(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2c2c2c] bg-[#171717] text-zinc-200 text-xs font-semibold hover:border-[#444]"
          >
            <UserPlus className="w-3.5 h-3.5" /> Cadastro Rápido
          </button>

          {admin && (
            <Link
              to="/tabela-precos"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2c2c2c] bg-[#171717] text-zinc-200 text-xs font-semibold hover:border-[#FFC400]/50"
            >
              <Tag className="w-3.5 h-3.5 text-[#FFC400]" /> Tabela de Preços
            </Link>
          )}
        </div>
      </div>

      {/* Abas Internas */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#222226]">
        {visibleTabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className={clsx(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors mb-1',
                active
                  ? 'bg-[#FFC400] text-[#080808] font-bold'
                  : 'bg-[#171717] text-zinc-400 border border-[#262626] hover:text-white'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* Conteúdo da Aba */}
      {tab === 'orcamentos_artes' && admin ? (
        <OrcamentosPage embedded />
      ) : (
        <PedidosPage embedded tabPreset={tab as PedidosTabPreset} />
      )}

      {showNovoCliente && (
        <ModalCadastroRapidoCliente onClose={() => setShowNovoCliente(false)} />
      )}
    </div>
  )
}
