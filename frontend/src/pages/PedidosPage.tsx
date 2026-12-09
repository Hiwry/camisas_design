import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  catalogoSolicitacoesService,
  pedidoModuloService,
  pedidoService,
} from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import {
  ORCAMENTO_STATUS_LABELS,
  OrcamentoStatus,
  PedidoIndicadores,
  SERVICOS_LABELS,
  STATUS_FINANCEIRO_LABELS,
  StatusFinanceiro,
} from '@/types/pedidoModulo'
import ModalCadastroRapidoCliente from '@/components/pedido/ModalCadastroRapidoCliente'
import {
  abrirWhatsappComTexto,
  brlMoney,
  exportarPedidosCsv,
  fmtDataBr,
  gerarPdfFichaEmbalagem,
  gerarPdfOrcamentoComercial,
  gerarPdfOrdemProducaoPedido,
  gerarPdfPedidoConfirmado,
  gerarTextoWhatsappPedido,
} from '@/lib/pedidoDocumentos'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  ArrowRightCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  List,
  MessageCircle,
  Package,
  Plus,
  Printer,
  Scissors,
  Search,
  Sparkles,
  Tag,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react'

/* eslint-disable @typescript-eslint/no-explicit-any */
export type PedidosTabPreset =
  | 'todos'
  | 'orcamentos_confeccao'
  | 'aguardando_aprovacao'
  | 'em_andamento'
  | 'finalizados'

export default function PedidosPage({
  embedded = false,
  tabPreset = 'todos',
}: {
  embedded?: boolean
  tabPreset?: PedidosTabPreset
} = {}) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { isAdmin, user } = useAuthStore()
  const admin = isAdmin()

  const [busca, setBusca] = useState('')
  const [filtroTipoReg, setFiltroTipoReg] = useState<'todos' | 'pedido' | 'orcamento'>('todos')
  const [filtroFin, setFiltroFin] = useState<string>('todos')
  const [filtroProd, setFiltroProd] = useState<string>('todos')
  const [filtroServico, setFiltroServico] = useState<string>('todos')
  const [filtroPrazo, setFiltroPrazo] = useState<string>('todos')
  const [ordenacao, setOrdenacao] = useState<'data_desc' | 'data_asc' | 'prazo_asc' | 'valor_desc' | 'numero_desc'>('data_desc')
  const [visualizacao, setVisualizacao] = useState<'tabela' | 'cards'>('tabela')
  const [pagina, setPagina] = useState(1)
  const POR_PAGINA = 15

  const [selecionados, setSelecionados] = useState<number[]>([])
  const [showNovoCliente, setShowNovoCliente] = useState(false)
  const [showSolicitacoesModal, setShowSolicitacoesModal] = useState(false)

  useEffect(() => {
    setPagina(1)
  }, [tabPreset])

  const { data: pedidosRaw = [], isLoading } = useQuery<any[]>({
    queryKey: ['pedidos'],
    queryFn: () => pedidoService.listar(),
  })

  const { data: indicadores } = useQuery<PedidoIndicadores>({
    queryKey: ['pedidos-indicadores'],
    queryFn: pedidoModuloService.indicadores,
  })

  const { data: solicitacoesCatalogo = [] } = useQuery<any[]>({
    queryKey: ['catalogo-solicitacoes-pendentes'],
    queryFn: () => catalogoSolicitacoesService.listar('pendente'),
    enabled: admin,
  })

  const converterMutation = useMutation({
    mutationFn: (id: number) => pedidoModuloService.converterOrcamento(id),
    onSuccess: (res) => {
      toast.success('Orçamento convertido em pedido confirmado!')
      if (res?.estoque?.alertas?.length > 0) {
        toast(`Atenção: ${res.estoque.alertas.length} variação(ões) com estoque insuficiente (sob encomenda).`, { icon: '⚠️' })
      }
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      qc.invalidateQueries({ queryKey: ['pedidos-indicadores'] })
      qc.invalidateQueries({ queryKey: ['kanban'] })
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Erro ao converter orçamento.'),
  })

  const duplicarMutation = useMutation({
    mutationFn: (id: number) => pedidoModuloService.duplicar(id, 'orcamento'),
    onSuccess: (copia) => {
      toast.success('Pedido duplicado como novo orçamento!')
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      navigate(`/pedidos/${copia.id}/editar`)
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Erro ao duplicar.'),
  })

  const descartarSolicitacaoMutation = useMutation({
    mutationFn: (id: number) => catalogoSolicitacoesService.descartar(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['catalogo-solicitacoes-pendentes'] })
      toast.success('Solicitação descartada.')
    },
  })

  const hojeStr = new Date().toISOString().slice(0, 10)

  const pedidosFiltrados = useMemo(() => {
    const t = busca.trim().toLowerCase()
    const lista = pedidosRaw.filter((p) => {
      const num = String(p.numero_pedido || `#${p.id}`).toLowerCase()
      const cli = String(p.cliente_nome || p.nome_cliente || '').toLowerCase()
      const tel = String(p.cliente_whatsapp || p.whatsapp_cliente || '').toLowerCase()
      const tit = String(p.titulo || '').toLowerCase()
      const srv = String(SERVICOS_LABELS[p.servico_principal] || p.tipo_impressao || '').toLowerCase()

      if (t && !num.includes(t) && !cli.includes(t) && !tel.includes(t) && !tit.includes(t) && !srv.includes(t)) {
        return false
      }

      const tipoReg = p.tipo_registro || 'pedido'

      if (tabPreset === 'orcamentos_confeccao' && tipoReg !== 'orcamento') return false
      if (tabPreset === 'aguardando_aprovacao') {
        const emAprovacao =
          p.status === 'aguardando_aprovacao' ||
          p.status_arte === 'aguardando_aprovacao' ||
          (tipoReg === 'orcamento' && p.orcamento_status === 'aguardando_resposta')
        if (!emAprovacao) return false
      }
      if (tabPreset === 'em_andamento') {
        if (tipoReg !== 'pedido' || !['aguardando_briefing', 'em_producao', 'aprovado'].includes(p.status)) {
          return false
        }
      }
      if (tabPreset === 'finalizados' && p.status !== 'finalizado') return false

      if (filtroTipoReg !== 'todos' && tipoReg !== filtroTipoReg) return false

      const stFin = p.status_financeiro || (p.pagamento_status === 'pago' ? 'pago_integralmente' : 'aguardando_pagamento')
      if (filtroFin !== 'todos') {
        if (filtroFin === 'pendentes') {
          if (stFin === 'pago_integralmente' || stFin === 'reembolsado' || p.status === 'cancelado' || tipoReg === 'orcamento') return false
        } else if (stFin !== filtroFin) {
          return false
        }
      }

      if (filtroProd !== 'todos') {
        if (filtroProd === 'em_producao') {
          if (tipoReg === 'orcamento' || ['finalizado', 'cancelado'].includes(p.status)) return false
        } else if (p.status !== filtroProd && p.status_producao !== filtroProd) {
          return false
        }
      }

      if (filtroServico !== 'todos' && (p.servico_principal || p.tipo_impressao) !== filtroServico) {
        return false
      }

      if (filtroPrazo !== 'todos') {
        const prazo = p.prazo ? String(p.prazo).slice(0, 10) : null
        const ativo = tipoReg === 'pedido' && !['finalizado', 'cancelado'].includes(p.status)
        if (filtroPrazo === 'atrasados' && !(ativo && prazo && prazo < hojeStr)) return false
        if (filtroPrazo === 'hoje' && !(ativo && prazo && prazo === hojeStr)) return false
      }

      return true
    })

    return [...lista].sort((a, b) => {
      if (ordenacao === 'data_asc') return String(a.created_at).localeCompare(String(b.created_at))
      if (ordenacao === 'prazo_asc') return String(a.prazo || '9999-12-31').localeCompare(String(b.prazo || '9999-12-31'))
      if (ordenacao === 'valor_desc') return (Number(b.valor) || 0) - (Number(a.valor) || 0)
      if (ordenacao === 'numero_desc') return (Number(b.id) || 0) - (Number(a.id) || 0)
      return String(b.created_at).localeCompare(String(a.created_at))
    })
  }, [pedidosRaw, busca, tabPreset, filtroTipoReg, filtroFin, filtroProd, filtroServico, filtroPrazo, ordenacao, hojeStr])

  const totalPaginas = Math.max(1, Math.ceil(pedidosFiltrados.length / POR_PAGINA))
  const paginados = pedidosFiltrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  function toggleSel(id: number) {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function imprimirFichasLote() {
    const alvos = pedidosRaw.filter((p) => selecionados.includes(p.id))
    if (alvos.length === 0) {
      toast.error('Selecione pelo menos 1 pedido na tabela para imprimir fichas em lote.')
      return
    }
    await gerarPdfFichaEmbalagem(alvos, user?.name || '')
    toast.success(`${alvos.length} ficha(s) de embalagem gerada(s)!`)
  }

  const kpis = [
    {
      label: 'Orçamentos Pendentes',
      valor: indicadores?.orcamentos_pendentes ?? 0,
      cor: '#FFC400',
      icon: FileText,
      onClick: () => { setFiltroTipoReg('orcamento'); setFiltroProd('todos'); setFiltroFin('todos'); setFiltroPrazo('todos'); setPagina(1) },
    },
    {
      label: 'Aguardando Pagamento',
      valor: indicadores?.aguardando_pagamento ?? 0,
      cor: '#fb923c',
      icon: Wallet,
      onClick: () => { setFiltroTipoReg('pedido'); setFiltroFin('pendentes'); setFiltroProd('todos'); setFiltroPrazo('todos'); setPagina(1) },
    },
    {
      label: 'Em Produção',
      valor: indicadores?.em_producao ?? 0,
      cor: '#60a5fa',
      icon: Package,
      onClick: () => { setFiltroTipoReg('pedido'); setFiltroProd('em_producao'); setFiltroFin('todos'); setFiltroPrazo('todos'); setPagina(1) },
    },
    {
      label: 'Pedidos Atrasados',
      valor: indicadores?.atrasados ?? 0,
      cor: '#f87171',
      icon: AlertTriangle,
      onClick: () => { setFiltroTipoReg('pedido'); setFiltroPrazo('atrasados'); setFiltroProd('todos'); setFiltroFin('todos'); setPagina(1) },
    },
    {
      label: 'Entregar Hoje',
      valor: indicadores?.entregar_hoje ?? 0,
      cor: '#facc15',
      icon: Clock,
      onClick: () => { setFiltroTipoReg('pedido'); setFiltroPrazo('hoje'); setFiltroProd('todos'); setFiltroFin('todos'); setPagina(1) },
    },
    {
      label: 'Finalizados',
      valor: indicadores?.finalizados ?? 0,
      cor: '#4ade80',
      icon: CheckCircle2,
      onClick: () => { setFiltroTipoReg('pedido'); setFiltroProd('finalizado'); setFiltroFin('todos'); setFiltroPrazo('todos'); setPagina(1) },
    },
    ...(admin
      ? [
          {
            label: 'Valores a Receber',
            valor: brlMoney(indicadores?.valores_receber ?? 0),
            cor: '#fb923c',
            icon: Wallet,
            onClick: () => { setFiltroTipoReg('pedido'); setFiltroFin('pendentes'); setPagina(1) },
          },
          {
            label: 'Faturamento do Mês',
            valor: brlMoney(indicadores?.faturamento_mes ?? 0),
            cor: '#FFC400',
            icon: ClipboardList,
            onClick: () => { setFiltroTipoReg('pedido'); setFiltroFin('todos'); setFiltroProd('todos'); setFiltroPrazo('todos'); setPagina(1) },
          },
        ]
      : []),
  ]

  return (
    <div className={embedded ? 'text-white space-y-4' : 'min-h-screen bg-[#080808] text-white p-4 sm:p-6 space-y-5'}>
      {/* ── Header e Ações Principais ── */}
      {!embedded && (
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Pedidos e Orçamentos
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Atendimento rápido, calculadora integrada, controle financeiro e produção em um só lugar.
            </p>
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
              <UserPlus className="w-3.5 h-3.5" /> Cadastro Rápido de Cliente
            </button>

            {admin && (
              <Link
                to="/tabela-precos"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2c2c2c] bg-[#171717] text-zinc-200 text-xs font-semibold hover:border-[#FFC400]/50"
              >
                <Tag className="w-3.5 h-3.5 text-[#FFC400]" /> Tabela de Preços
              </Link>
            )}

            <button
              type="button"
              onClick={() => exportarPedidosCsv(pedidosFiltrados)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2c2c2c] bg-[#171717] text-zinc-200 text-xs font-semibold hover:border-[#444]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Exportar Relatório
            </button>
          </div>
        </div>
      )}

      {/* ── Barra Secundária Admin (Catálogo, Estoque, Costureiras, Lote) ── */}
      {admin && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSolicitacoesModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#262626] bg-[#171717] text-xs font-semibold text-zinc-300 hover:border-[#FFC400]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FFC400]" />
            Solicitações do Catálogo
            {solicitacoesCatalogo.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#FFC400] text-[#080808] text-[10px] font-black">
                {solicitacoesCatalogo.length}
              </span>
            )}
          </button>
          <Link
            to="/costureiras"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#262626] bg-[#171717] text-xs font-semibold text-zinc-300 hover:border-[#444]"
          >
            <Scissors className="w-3.5 h-3.5 text-zinc-400" /> Costureiras
          </Link>
          <Link
            to="/estoque"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#262626] bg-[#171717] text-xs font-semibold text-zinc-300 hover:border-[#444]"
          >
            <Package className="w-3.5 h-3.5 text-zinc-400" /> Estoque de Camisas
          </Link>
          {selecionados.length > 0 && (
            <button
              type="button"
              onClick={imprimirFichasLote}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FFC400]/40 bg-[#FFC400]/10 text-xs font-bold text-[#FFC400]"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir Fichas ({selecionados.length})
            </button>
          )}
        </div>
      )}

      {/* ── 8 Indicadores ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <button
              key={k.label}
              type="button"
              onClick={k.onClick}
              className="rounded-xl border border-[#262626] bg-[#171717] hover:border-[#FFC400]/40 p-3 text-left transition-colors"
            >
              <div className="flex items-center justify-between mb-1.5">
                <Icon className="w-4 h-4 text-zinc-400" />
                <span className="w-2 h-2 rounded-full" style={{ background: k.cor }} />
              </div>
              <p className="text-base sm:text-lg font-black text-white leading-tight truncate">{k.valor}</p>
              <p className="text-[10px] text-zinc-400 mt-0.5 truncate">{k.label}</p>
            </button>
          )
        })}
      </div>

      {/* ── Container da Listagem (Filtros + Tabela / Cards) ── */}
      <div className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
        {/* Filtros */}
        <div className="p-4 border-b border-[#242424] flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={busca}
              onChange={(e) => { setBusca(e.target.value); setPagina(1) }}
              placeholder="Pesquisar nº pedido, cliente, telefone, serviço..."
              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] pl-9 pr-8 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
            />
            {busca && (
              <button type="button" onClick={() => setBusca('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={filtroTipoReg}
            onChange={(e) => { setFiltroTipoReg(e.target.value as any); setPagina(1) }}
            className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-xs text-white"
          >
            <option value="todos">Pedidos & Orçamentos</option>
            <option value="pedido">Somente Pedidos</option>
            <option value="orcamento">Somente Orçamentos</option>
          </select>

          <select
            value={filtroServico}
            onChange={(e) => { setFiltroServico(e.target.value); setPagina(1) }}
            className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-xs text-white"
          >
            <option value="todos">Todos os serviços</option>
            {Object.entries(SERVICOS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>

          <select
            value={filtroFin}
            onChange={(e) => { setFiltroFin(e.target.value); setPagina(1) }}
            className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-xs text-white"
          >
            <option value="todos">Status financeiro</option>
            <option value="pendentes">A receber / pendentes</option>
            {Object.entries(STATUS_FINANCEIRO_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>

          <select
            value={filtroProd}
            onChange={(e) => { setFiltroProd(e.target.value); setPagina(1) }}
            className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-xs text-white"
          >
            <option value="todos">Status produção</option>
            <option value="em_producao">Em andamento</option>
            <option value="aguardando_briefing">Aguardando Briefing</option>
            <option value="aguardando_aprovacao">Aguardando Aprovação</option>
            <option value="aprovado">Aprovado</option>
            <option value="finalizado">Finalizado</option>
            <option value="cancelado">Cancelado</option>
          </select>

          <select
            value={ordenacao}
            onChange={(e) => setOrdenacao(e.target.value as any)}
            className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-xs text-white"
          >
            <option value="data_desc">Mais recentes</option>
            <option value="prazo_asc">Prazo mais próximo</option>
            <option value="valor_desc">Maior valor</option>
            <option value="numero_desc">Maior número</option>
            <option value="data_asc">Mais antigos</option>
          </select>

          <div className="flex rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] p-0.5">
            <button
              type="button"
              onClick={() => setVisualizacao('tabela')}
              className={`p-1.5 rounded-md ${visualizacao === 'tabela' ? 'bg-[#FFC400] text-[#080808]' : 'text-zinc-400 hover:text-white'}`}
              title="Visualização em Tabela"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setVisualizacao('cards')}
              className={`p-1.5 rounded-md ${visualizacao === 'cards' ? 'bg-[#FFC400] text-[#080808]' : 'text-zinc-400 hover:text-white'}`}
              title="Visualização em Cards"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Conteúdo */}
        {isLoading ? (
          <div className="p-8 text-center text-xs text-zinc-400">Carregando pedidos...</div>
        ) : paginados.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-semibold text-white">Nenhum registro encontrado</p>
            <p className="text-xs text-zinc-400">Ajuste os filtros ou crie um novo pedido/orçamento.</p>
          </div>
        ) : visualizacao === 'tabela' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[1100px]">
              <thead className="bg-[#111] text-[10px] uppercase tracking-wider text-zinc-400 border-b border-[#262626]">
                <tr>
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={paginados.length > 0 && paginados.every((p) => selecionados.includes(p.id))}
                      onChange={(e) =>
                        setSelecionados(e.target.checked ? paginados.map((p) => p.id) : [])
                      }
                      className="accent-[#FFC400]"
                    />
                  </th>
                  <th className="px-3 py-3">Nº Pedido</th>
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3">Telefone</th>
                  <th className="px-3 py-3">Serviço</th>
                  <th className="px-3 py-3 text-center">Peças</th>
                  <th className="px-3 py-3 text-right">Valor Total</th>
                  <th className="px-3 py-3 text-right">Pago</th>
                  <th className="px-3 py-3 text-right">Saldo</th>
                  <th className="px-3 py-3">Data</th>
                  <th className="px-3 py-3">Prazo</th>
                  <th className="px-3 py-3">Financeiro</th>
                  <th className="px-3 py-3">Produção</th>
                  <th className="px-3 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222]">
                {paginados.map((p) => {
                  const isOrc = p.tipo_registro === 'orcamento'
                  const prazoStr = p.prazo ? String(p.prazo).slice(0, 10) : null
                  const atrasado = !isOrc && prazoStr && prazoStr < hojeStr && !['finalizado', 'cancelado'].includes(p.status)
                  const stFin = (p.status_financeiro || (p.pagamento_status === 'pago' ? 'pago_integralmente' : 'aguardando_pagamento')) as StatusFinanceiro
                  const total = Number(p.valor) || 0
                  const pago = p.pagamento_status === 'pago' ? Math.max(Number(p.valor_pago) || 0, total) : Number(p.valor_pago) || 0
                  const saldo = Math.max(0, total - pago)

                  return (
                    <tr key={p.id} className="hover:bg-[#1f1f1f]/60 transition-colors">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selecionados.includes(p.id)}
                          onChange={() => toggleSel(p.id)}
                          className="accent-[#FFC400]"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Link to={`/pedidos/${p.id}`} className="font-mono font-bold text-[#FFC400] hover:underline block">
                          {p.numero_pedido || `#${p.id}`}
                        </Link>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                            isOrc ? 'bg-amber-500/15 text-amber-300' : 'bg-zinc-800 text-zinc-300'
                          }`}>
                            {isOrc ? `ORC · ${ORCAMENTO_STATUS_LABELS[(p.orcamento_status || 'rascunho') as OrcamentoStatus] || 'Rascunho'}` : 'PEDIDO'}
                          </span>
                          {p.prioridade && p.prioridade !== 'normal' && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 font-bold uppercase">
                              {p.prioridade === 'mesmo_dia' ? 'HOJE' : 'URGENTE'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-white truncate max-w-[160px]">{p.cliente_nome || p.nome_cliente || p.confeccao?.nome || '—'}</p>
                        <p className="text-[10px] text-zinc-400 truncate max-w-[160px]">{p.titulo}</p>
                      </td>
                      <td className="px-3 py-3 text-zinc-300 whitespace-nowrap">{p.cliente_whatsapp || p.whatsapp_cliente || '—'}</td>
                      <td className="px-3 py-3 text-zinc-200">{SERVICOS_LABELS[p.servico_principal] || p.tipo_impressao || '—'}</td>
                      <td className="px-3 py-3 text-center font-bold text-white">{p.quantidade_total || 0}</td>
                      <td className="px-3 py-3 text-right font-bold text-white whitespace-nowrap">{brlMoney(total)}</td>
                      <td className="px-3 py-3 text-right text-emerald-400 whitespace-nowrap">{brlMoney(pago)}</td>
                      <td className="px-3 py-3 text-right text-amber-400 font-semibold whitespace-nowrap">{brlMoney(saldo)}</td>
                      <td className="px-3 py-3 text-zinc-400 whitespace-nowrap">{fmtDataBr(p.created_at)}</td>
                      <td className={`px-3 py-3 whitespace-nowrap font-semibold ${atrasado ? 'text-red-400' : 'text-zinc-300'}`}>
                        {fmtDataBr(p.prazo)}
                        {atrasado && <span className="block text-[9px] uppercase">Atrasado</span>}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          stFin === 'pago_integralmente'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : stFin === 'entrada_recebida' || stFin === 'parcialmente_pago'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                        }`}>
                          {STATUS_FINANCEIRO_LABELS[stFin] || stFin}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#222] text-zinc-200 border border-[#333]">
                          {p.status_producao || p.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link to={`/pedidos/${p.id}`} className="p-1.5 rounded-md bg-[#222] text-zinc-200 hover:text-[#FFC400]" title="Abrir Detalhes / Produção / Pagamentos">
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                          <Link to={`/pedidos/${p.id}/editar`} className="p-1.5 rounded-md bg-[#222] text-zinc-200 hover:text-white" title="Editar">
                            <Edit3 className="w-3.5 h-3.5" />
                          </Link>
                          {isOrc && (
                            <button
                              type="button"
                              onClick={() => converterMutation.mutate(p.id)}
                              className="p-1.5 rounded-md bg-[#FFC400]/15 text-[#FFC400] hover:bg-[#FFC400]/25"
                              title="Converter Orçamento em Pedido (1 clique)"
                            >
                              <ArrowRightCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const txt = gerarTextoWhatsappPedido(p)
                              navigator.clipboard?.writeText(txt)
                              abrirWhatsappComTexto(p.cliente_whatsapp || p.whatsapp_cliente, txt)
                            }}
                            className="p-1.5 rounded-md bg-[#222] text-emerald-400 hover:bg-emerald-500/15"
                            title="Enviar Orçamento pelo WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => isOrc ? gerarPdfOrcamentoComercial(p) : gerarPdfPedidoConfirmado(p)}
                            className="p-1.5 rounded-md bg-[#222] text-zinc-200 hover:text-[#FFC400]"
                            title={isOrc ? 'PDF Orçamento Comercial' : 'PDF Pedido Confirmado'}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => gerarPdfOrdemProducaoPedido(p, false)}
                            className="p-1.5 rounded-md bg-[#222] text-zinc-300 hover:text-white"
                            title="Ordem de Produção Interna (PDF)"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicarMutation.mutate(p.id)}
                            className="p-1.5 rounded-md bg-[#222] text-zinc-400 hover:text-white"
                            title="Duplicar Pedido"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {paginados.map((p) => {
              const isOrc = p.tipo_registro === 'orcamento'
              const total = Number(p.valor) || 0
              const pago = p.pagamento_status === 'pago' ? Math.max(Number(p.valor_pago) || 0, total) : Number(p.valor_pago) || 0
              const saldo = Math.max(0, total - pago)
              return (
                <div key={p.id} className="rounded-xl border border-[#262626] bg-[#121212] p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/pedidos/${p.id}`} className="font-mono text-xs font-bold text-[#FFC400] hover:underline">
                        {p.numero_pedido || `#${p.id}`}
                      </Link>
                      <h3 className="text-sm font-bold text-white mt-0.5">{p.cliente_nome || p.nome_cliente || 'Cliente não informado'}</h3>
                      <p className="text-xs text-zinc-400">{p.titulo} · {p.quantidade_total || 0} pç</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isOrc ? 'bg-amber-500/15 text-amber-300' : 'bg-[#222] text-zinc-200'}`}>
                      {isOrc ? 'Orçamento' : 'Pedido'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#171717] p-2.5 text-center border border-[#222]">
                    <div><p className="text-[10px] text-zinc-500">Total</p><p className="text-xs font-bold text-white">{brlMoney(total)}</p></div>
                    <div><p className="text-[10px] text-zinc-500">Pago</p><p className="text-xs font-bold text-emerald-400">{brlMoney(pago)}</p></div>
                    <div><p className="text-[10px] text-zinc-500">Saldo</p><p className="text-xs font-bold text-amber-400">{brlMoney(saldo)}</p></div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>Prazo: <strong className="text-zinc-200">{fmtDataBr(p.prazo)}</strong></span>
                    <div className="flex items-center gap-1.5">
                      {isOrc && (
                        <button type="button" onClick={() => converterMutation.mutate(p.id)} className="px-2 py-1 rounded bg-[#FFC400] text-[#080808] font-bold text-[10px]">
                          Converter
                        </button>
                      )}
                      <Link to={`/pedidos/${p.id}`} className="px-2 py-1 rounded bg-[#222] text-white font-semibold text-[10px]">
                        Abrir
                      </Link>
                      <Link to={`/pedidos/${p.id}/editar`} className="px-2 py-1 rounded bg-[#222] text-zinc-300 font-semibold text-[10px]">
                        Editar
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Paginação */}
        {totalPaginas > 1 && (
          <div className="px-4 py-3 border-t border-[#242424] flex items-center justify-between text-xs text-zinc-400">
            <span>Página {pagina} de {totalPaginas} ({pedidosFiltrados.length} registros)</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={pagina <= 1}
                onClick={() => setPagina((p) => p - 1)}
                className="px-3 py-1 rounded border border-[#2c2c2c] bg-[#111] disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={pagina >= totalPaginas}
                onClick={() => setPagina((p) => p + 1)}
                className="px-3 py-1 rounded border border-[#2c2c2c] bg-[#111] disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Cadastro Rápido de Cliente */}
      {showNovoCliente && <ModalCadastroRapidoCliente onClose={() => setShowNovoCliente(false)} />}

      {/* Modal Solicitações do Catálogo Público */}
      {showSolicitacoesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowSolicitacoesModal(false)}>
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#262626]">
              <h3 className="text-sm font-bold text-white">Solicitações Recebidas do Catálogo Público</h3>
              <button type="button" onClick={() => setShowSolicitacoesModal(false)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3">
              {solicitacoesCatalogo.length === 0 ? (
                <p className="text-xs text-zinc-400 text-center py-8">Nenhuma solicitação pendente no momento.</p>
              ) : (
                solicitacoesCatalogo.map((s: any) => (
                  <div key={s.id} className="rounded-xl border border-[#2c2c2c] bg-[#111] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {s.referencia_modelo && <span className="font-mono text-[11px] text-[#FFC400]">{s.referencia_modelo}</span>}
                        <strong className="text-sm text-white">{s.nome_produto}</strong>
                      </div>
                      <p className="text-xs text-zinc-300">
                        Cliente: <strong>{s.cliente_nome}</strong> ({s.cliente_whatsapp}) · {s.quantidade} peça(s) · {s.tecido || 'Tecido a definir'}
                      </p>
                      {s.observacoes && <p className="text-[11px] text-zinc-400">{s.observacoes}</p>}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => descartarSolicitacaoMutation.mutate(s.id)}
                        className="px-3 py-1.5 rounded-lg border border-[#2c2c2c] text-xs text-zinc-400 hover:text-red-400"
                      >
                        Descartar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSolicitacoesModal(false)
                          navigate(`/pedidos/novo?tipo=orcamento&solicitacao_id=${s.id}`)
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-bold"
                      >
                        Importar p/ Orçamento
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
