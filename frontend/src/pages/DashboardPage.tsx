import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { dashboardService } from '@/services/api'
import { brlMoney, fmtDataBr } from '@/lib/pedidoDocumentos'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarCheck2,
  ClipboardList,
  Columns,
  FileText,
  LayoutDashboard,
  Package,
  PackageMinus,
  Palette,
  Plus,
  Scissors,
  Shirt,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react'
import clsx from 'clsx'

interface PedidoMini {
  id: number
  numero_pedido: string
  titulo: string
  cliente_nome: string
  prazo: string | null
  status: string
  quantidade: number
}

interface EstoqueBaixoMini {
  id: number
  tecido: string
  cor: string
  modelo: string
  tamanho: string
  saldo_livre: number
  estoque_minimo: number
}

interface CosturaMini {
  id: number
  pedido_id: number
  numero_pedido: string
  pedido_titulo: string
  costureira_nome: string
  quantidade_pendente: number
  previsao_retorno: string | null
}

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  aguardando_briefing:  { label: 'Aguardando Briefing',  color: '#71717a' },
  em_producao:          { label: 'Em Produção',           color: '#60a5fa' },
  aguardando_aprovacao: { label: 'Aguardando Aprovação',  color: '#FFC400' },
  aprovado:             { label: 'Aprovado',              color: '#34d399' },
  finalizado:           { label: 'Finalizado',            color: '#a78bfa' },
  cancelado:            { label: 'Cancelado',             color: '#f87171' },
}

const STATUS_ORDER = [
  'aguardando_briefing',
  'em_producao',
  'aguardando_aprovacao',
  'aprovado',
  'finalizado',
  'cancelado',
]

export default function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardService.buscar,
    retry: 1,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-zinc-400">
          <div className="w-5 h-5 rounded-full border-2 border-[#FFC400] border-t-transparent animate-spin" />
          <span className="text-sm">Carregando central operacional...</span>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-2 text-zinc-500">
        <AlertTriangle className="w-7 h-7 opacity-50" />
        <p className="text-sm">Não foi possível carregar o dashboard.</p>
      </div>
    )
  }

  const op = data.operacional ?? {}
  const pendencias = data.pendencias ?? {}
  const por_status: Record<string, number> = data.por_status ?? {}
  const uso_por_plano: Array<{
    id: number
    nome: string
    plano: string
    artes_usadas: number
    limite_mensal: number
    percentual_uso: number
  }> = data.uso_por_plano ?? []
  const total_geral: number = data.total_geral ?? 0

  const atrasadosLista: PedidoMini[] = pendencias.atrasados ?? []
  const entregasHojeLista: PedidoMini[] = pendencias.entregas_hoje ?? []
  const entregasProximasLista: PedidoMini[] = pendencias.entregas_proximas ?? []
  const aprovacaoArteLista: PedidoMini[] = pendencias.aprovacao_arte ?? []
  const estoqueBaixoLista: EstoqueBaixoMini[] = pendencias.estoque_baixo ?? []
  const costurasAbertasLista: CosturaMini[] = pendencias.costuras_abertas ?? []

  const indicadores = [
    {
      label: 'Pedidos em aberto',
      valor: String(op.pedidos_em_aberto ?? 0),
      sub: `${op.orcamentos_pendentes ?? 0} orçamento(s) pendente(s)`,
      icon: ClipboardList,
      to: '/pedidos?aba=em_andamento',
      alerta: false,
    },
    {
      label: 'Entregas de hoje',
      valor: String(op.entregas_hoje ?? 0),
      sub: 'Prazo para hoje',
      icon: CalendarCheck2,
      to: '/pedidos',
      alerta: (op.entregas_hoje ?? 0) > 0,
    },
    {
      label: 'Entregas próximas',
      valor: String(op.entregas_proximas ?? 0),
      sub: 'Próximos 3 dias',
      icon: CalendarClock,
      to: '/pedidos',
      alerta: false,
    },
    {
      label: 'Pedidos atrasados',
      valor: String(op.pedidos_atrasados ?? data.atrasados ?? 0),
      sub: 'Prazo vencido',
      icon: AlertTriangle,
      to: '/pedidos',
      alerta: (op.pedidos_atrasados ?? data.atrasados ?? 0) > 0,
      critico: (op.pedidos_atrasados ?? data.atrasados ?? 0) > 0,
    },
    {
      label: 'Aguard. aprovação de arte',
      valor: String(op.aguardando_aprovacao_arte ?? 0),
      sub: 'Aguardando cliente',
      icon: Palette,
      to: '/pedidos?aba=aguardando_aprovacao',
      alerta: false,
    },
    {
      label: 'Peças em produção',
      valor: String(op.pecas_em_producao ?? 0),
      sub: 'Unidades em aberto',
      icon: Shirt,
      to: '/kanban',
      alerta: false,
    },
    {
      label: 'Peças com costureiras',
      valor: String(op.pecas_com_costureiras ?? 0),
      sub: 'Aguardando retorno',
      icon: Scissors,
      to: '/costureiras',
      alerta: false,
    },
    {
      label: 'Valores a receber',
      valor: brlMoney(op.valores_a_receber ?? 0),
      sub: 'Saldo em aberto',
      icon: Wallet,
      to: '/financeiro?aba=receber',
      alerta: false,
    },
    {
      label: 'Faturamento mensal',
      valor: brlMoney(op.faturamento_mensal ?? 0),
      sub: 'Pedidos do mês atual',
      icon: TrendingUp,
      to: '/financeiro?aba=visao',
      destaque: true,
    },
    {
      label: 'Estoque baixo',
      valor: String(op.estoque_baixo ?? 0),
      sub: 'Abaixo do mínimo',
      icon: PackageMinus,
      to: '/estoque',
      alerta: (op.estoque_baixo ?? 0) > 0,
    },
  ]

  const atalhos = [
    { label: 'Novo pedido', to: '/pedidos/novo?tipo=pedido', icon: Plus, primary: true },
    { label: 'Novo orçamento', to: '/pedidos/novo?tipo=orcamento', icon: FileText },
    { label: 'Consultar estoque', to: '/estoque', icon: Package },
    { label: 'Acompanhar produção', to: '/kanban', icon: Columns },
    { label: 'Registrar pagamento', to: '/financeiro?aba=receber', icon: Wallet },
    { label: 'Cadastrar cliente', to: '/clientes?novo=1', icon: UserPlus },
  ]

  const totalPendencias =
    atrasadosLista.length +
    entregasHojeLista.length +
    aprovacaoArteLista.length +
    estoqueBaixoLista.length +
    costurasAbertasLista.length

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto w-full animate-[fadeIn_0.2s_ease-out]">

      {/* ── Cabeçalho + Atalhos Operacionais ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#171717] border border-[#262626] flex-shrink-0">
            <LayoutDashboard className="w-4 h-4 text-[#FFC400]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Central Operacional
            </h1>
            <p className="text-xs text-zinc-400">
              Visão diária de pedidos, entregas, produção, estoque e financeiro.
            </p>
          </div>
        </div>

        {/* Atalhos Rápidos */}
        <div className="flex flex-wrap items-center gap-2">
          {atalhos.map((a) => {
            const Icon = a.icon
            return (
              <Link
                key={a.label}
                to={a.to}
                className={clsx(
                  'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors',
                  a.primary
                    ? 'bg-[#FFC400] text-[#080808] font-bold hover:bg-[#ffd033]'
                    : 'bg-[#171717] text-zinc-200 border border-[#262626] hover:border-[#FFC400]/50 hover:text-white'
                )}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={a.primary ? 2.4 : 1.75} />
                <span>{a.label}</span>
              </Link>
            )
          })}
        </div>
      </div>

      {/* ── 10 Indicadores Reais ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {indicadores.map((ind) => {
          const Icon = ind.icon
          return (
            <Link
              key={ind.label}
              to={ind.to}
              className={clsx(
                'rounded-xl border p-3.5 bg-[#171717] transition-colors flex flex-col justify-between gap-2 group',
                ind.critico
                  ? 'border-red-500/40 hover:border-red-400'
                  : ind.alerta
                  ? 'border-[#FFC400]/40 hover:border-[#FFC400]'
                  : 'border-[#262626] hover:border-[#3a3a3f]'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-zinc-400 leading-tight">
                  {ind.label}
                </span>
                <Icon
                  className={clsx(
                    'w-4 h-4 flex-shrink-0',
                    ind.critico
                      ? 'text-red-400'
                      : ind.destaque || ind.alerta
                      ? 'text-[#FFC400]'
                      : 'text-zinc-400 group-hover:text-white'
                  )}
                  strokeWidth={1.75}
                />
              </div>

              <div>
                <p
                  className={clsx(
                    'text-xl sm:text-2xl font-black tracking-tight leading-none',
                    ind.critico ? 'text-red-400' : ind.destaque ? 'text-[#FFC400]' : 'text-white'
                  )}
                >
                  {ind.valor}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1 truncate">{ind.sub}</p>
              </div>
            </Link>
          )
        })}
      </div>

      {/* ── Tarefas e Pendências Prioritárias ── */}
      <section className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#242428] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Tarefas e Pendências Prioritárias</h2>
            <p className="text-[11px] text-zinc-400">
              Itens reais que demandam atenção imediata na operação.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#222226] text-zinc-200">
            {totalPendencias} pendência{totalPendencias === 1 ? '' : 's'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#242428]">
          {/* Coluna 1: Atrasados & Entregas */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Prazos & Entregas
              </h3>
              <Link to="/pedidos" className="text-[11px] text-[#FFC400] hover:underline flex items-center gap-0.5">
                Ver pedidos <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {atrasadosLista.length === 0 && entregasHojeLista.length === 0 && entregasProximasLista.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">Nenhum pedido atrasado ou com entrega iminente.</p>
            ) : (
              <div className="space-y-2">
                {atrasadosLista.map((p) => (
                  <Link
                    key={`atr-${p.id}`}
                    to={`/pedidos/${p.id}`}
                    className="block rounded-lg border border-red-500/30 bg-red-950/20 px-3 py-2 hover:border-red-400 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {p.numero_pedido} · {p.titulo}
                      </span>
                      <span className="text-[10px] font-bold text-red-400 flex-shrink-0">
                        ATRASADO
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {p.cliente_nome} · Prazo {fmtDataBr(p.prazo)}
                    </p>
                  </Link>
                ))}

                {entregasHojeLista.map((p) => (
                  <Link
                    key={`hj-${p.id}`}
                    to={`/pedidos/${p.id}`}
                    className="block rounded-lg border border-[#FFC400]/35 bg-[#FFC400]/5 px-3 py-2 hover:border-[#FFC400] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {p.numero_pedido} · {p.titulo}
                      </span>
                      <span className="text-[10px] font-bold text-[#FFC400] flex-shrink-0">
                        HOJE
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {p.cliente_nome} · {p.quantidade} pç(s)
                    </p>
                  </Link>
                ))}

                {entregasProximasLista.slice(0, 3).map((p) => (
                  <Link
                    key={`px-${p.id}`}
                    to={`/pedidos/${p.id}`}
                    className="block rounded-lg border border-[#262626] bg-[#111113] px-3 py-2 hover:border-zinc-500 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-200 truncate">
                        {p.numero_pedido} · {p.titulo}
                      </span>
                      <span className="text-[10px] text-zinc-400 flex-shrink-0">
                        {fmtDataBr(p.prazo)}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 truncate mt-0.5">{p.cliente_nome}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Coluna 2: Aprovação de Arte & Costureiras */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Arte & Costura Externa
              </h3>
              <Link to="/costureiras" className="text-[11px] text-[#FFC400] hover:underline flex items-center gap-0.5">
                Costureiras <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {aprovacaoArteLista.length === 0 && costurasAbertasLista.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">Nenhuma arte pendente de aprovação ou remessa aberta.</p>
            ) : (
              <div className="space-y-2">
                {aprovacaoArteLista.slice(0, 4).map((p) => (
                  <Link
                    key={`art-${p.id}`}
                    to={`/pedidos/${p.id}`}
                    className="block rounded-lg border border-[#262626] bg-[#111113] px-3 py-2 hover:border-[#FFC400]/50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {p.numero_pedido} · {p.titulo}
                      </span>
                      <span className="text-[10px] font-semibold text-[#FFC400] flex-shrink-0">
                        Aprov. Arte
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">{p.cliente_nome}</p>
                  </Link>
                ))}

                {costurasAbertasLista.slice(0, 4).map((c) => (
                  <Link
                    key={`cost-${c.id}`}
                    to={`/pedidos/${c.pedido_id}`}
                    className="block rounded-lg border border-[#262626] bg-[#111113] px-3 py-2 hover:border-zinc-500 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-200 truncate">
                        {c.costureira_nome} · {c.numero_pedido}
                      </span>
                      <span className="text-[10px] font-bold text-zinc-300 flex-shrink-0">
                        {c.quantidade_pendente} pç(s)
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                      {c.pedido_titulo}{c.previsao_retorno ? ` · Prev. ${fmtDataBr(c.previsao_retorno)}` : ''}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Coluna 3: Alertas de Estoque Baixo */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Reposição de Estoque
              </h3>
              <Link to="/estoque" className="text-[11px] text-[#FFC400] hover:underline flex items-center gap-0.5">
                Abrir estoque <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {estoqueBaixoLista.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">Todos os itens do estoque estão acima do mínimo.</p>
            ) : (
              <div className="space-y-2">
                {estoqueBaixoLista.map((item) => (
                  <Link
                    key={`est-${item.id}`}
                    to="/estoque"
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#262626] bg-[#111113] px-3 py-2 hover:border-[#FFC400]/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {item.tecido} · {item.cor}
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {item.modelo} · Tam. {item.tamanho}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="text-xs font-bold text-red-400 block">{item.saldo_livre} livre</span>
                      <span className="text-[10px] text-zinc-500">mín. {item.estoque_minimo}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Resumo de Status + Uso dos Planos (Confecções Parceiras) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white">Pedidos por Status</h2>
            <span className="text-xs text-zinc-500">{total_geral} total</span>
          </div>

          <div className="flex h-2 rounded-full overflow-hidden mb-4 gap-0.5 bg-[#242428]">
            {STATUS_ORDER.map((s) => {
              const n = por_status[s] ?? 0
              const pct = total_geral > 0 ? (n / total_geral) * 100 : 0
              if (pct === 0) return null
              return (
                <div
                  key={s}
                  style={{ width: `${pct}%`, background: STATUS_CFG[s]?.color ?? '#555' }}
                  title={`${STATUS_CFG[s]?.label}: ${n}`}
                />
              )
            })}
          </div>

          <div className="space-y-2">
            {STATUS_ORDER.map((status) => {
              const n = por_status[status] ?? 0
              const pct = total_geral > 0 ? Math.round((n / total_geral) * 100) : 0
              const cfg = STATUS_CFG[status]
              return (
                <div key={status} className="flex items-center gap-3 text-xs">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: cfg?.color ?? '#555' }} />
                  <span className="text-zinc-300 flex-1 truncate">{cfg?.label ?? status}</span>
                  <span className="font-bold text-white">{n}</span>
                  <span className="text-[11px] text-zinc-500 w-8 text-right">{pct}%</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white">Confecções Parceiras · Uso do Plano</h2>
            <Link to="/confeccoes" className="text-xs text-[#FFC400] hover:underline">
              Gerenciar
            </Link>
          </div>

          {uso_por_plano.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">Nenhuma confecção ativa cadastrada.</p>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {uso_por_plano.map((c) => {
                const barColor =
                  c.percentual_uso >= 90 ? '#ef4444' : c.percentual_uso >= 70 ? '#FFC400' : '#10b981'
                return (
                  <div key={c.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-200 truncate pr-2">{c.nome}</span>
                      <span className="text-zinc-400 flex-shrink-0">
                        <b style={{ color: barColor }}>{c.artes_usadas}</b> / {c.limite_mensal} ({c.percentual_uso}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden bg-[#242428]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, c.percentual_uso)}%`, background: barColor }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
