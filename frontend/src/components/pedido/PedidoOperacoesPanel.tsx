import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { pedidoModuloService, producaoService } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import {
  FORMAS_PAGAMENTO_LABELS,
  FormaPagamento,
  ORCAMENTO_STATUS_LABELS,
  OrcamentoStatus,
  PedidoConferenciaItem,
  PedidoCosturaItem,
  PedidoPagamentoItem,
  SERVICOS_LABELS,
  STATUS_FINANCEIRO_LABELS,
  StatusArte,
  StatusFinanceiro,
} from '@/types/pedidoModulo'
import {
  abrirWhatsappComTexto,
  brlMoney,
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
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  FileText,
  History,
  MessageCircle,
  Package,
  Plus,
  Printer,
  Scissors,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react'

const CHECKLIST_ITENS = [
  { codigo: 'frente', label: 'Frente' },
  { codigo: 'costas', label: 'Costas' },
  { codigo: 'manga_direita', label: 'Manga direita' },
  { codigo: 'manga_esquerda', label: 'Manga esquerda' },
  { codigo: 'gola', label: 'Gola' },
  { codigo: 'partes_molde', label: 'Demais partes do molde' },
  { codigo: 'nome', label: 'Nome' },
  { codigo: 'numero', label: 'Número' },
  { codigo: 'tamanho', label: 'Tamanho' },
  { codigo: 'qualidade_impressao', label: 'Qualidade da impressão' },
  { codigo: 'qualidade_sublimacao', label: 'Qualidade da sublimação' },
  { codigo: 'qualidade_costura', label: 'Qualidade da costura' },
]

const STATUS_ARTE_LABELS: Record<StatusArte, string> = {
  aguardando_criacao: 'Aguardando criação',
  em_desenvolvimento: 'Em desenvolvimento',
  aguardando_aprovacao: 'Aguardando aprovação',
  alteracao_solicitada: 'Alteração solicitada',
  aprovada: 'Aprovada',
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function PedidoOperacoesPanel({ pedidoId }: { pedidoId: number }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { isAdmin, user } = useAuthStore()
  const admin = isAdmin()

  const [aba, setAba] = useState<'resumo' | 'pagamentos' | 'producao' | 'costura' | 'qa' | 'auditoria'>('resumo')
  const [exibirValoresOrdem, setExibirValoresOrdem] = useState(false)

  // Pagamento form
  const [pgValor, setPgValor] = useState('')
  const [pgForma, setPgForma] = useState<FormaPagamento>('pix')
  const [pgTipo, setPgTipo] = useState<'entrada' | 'pagamento' | 'reembolso'>('pagamento')
  const [pgData, setPgData] = useState(() => new Date().toISOString().slice(0, 10))
  const [pgObs, setPgObs] = useState('')
  const [pgArquivo, setPgArquivo] = useState<File | null>(null)

  // Produção form
  const [obsEtapa, setObsEtapa] = useState('')
  const [excecaoMotivo, setExcecaoMotivo] = useState('')

  // Costura form
  const [costureiraId, setCostureiraId] = useState('')
  const [costureiraNome, setCostureiraNome] = useState('')
  const [costuraQtd, setCosturaQtd] = useState('')
  const [costuraPrev, setCosturaPrev] = useState('')
  const [costuraValor, setCosturaValor] = useState('')
  const [costuraObs, setCosturaObs] = useState('')
  const [recebendoId, setRecebendoId] = useState<number | null>(null)
  const [qtdRecebidaInput, setQtdRecebidaInput] = useState('')

  const { data: pedido, isLoading } = useQuery<any>({
    queryKey: ['pedido-completo', pedidoId],
    queryFn: () => pedidoModuloService.buscarCompleto(pedidoId),
  })

  const { data: costureiras = [] } = useQuery<any[]>({
    queryKey: ['costureiras'],
    queryFn: producaoService.listarCostureiras,
    enabled: admin,
  })

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ['pedido-completo', pedidoId] })
    qc.invalidateQueries({ queryKey: ['pedido', String(pedidoId)] })
    qc.invalidateQueries({ queryKey: ['pedidos'] })
    qc.invalidateQueries({ queryKey: ['pedidos-indicadores'] })
    qc.invalidateQueries({ queryKey: ['kanban'] })
  }

  const converterMutation = useMutation({
    mutationFn: () => pedidoModuloService.converterOrcamento(pedidoId),
    onSuccess: () => {
      toast.success('Orçamento convertido em pedido confirmado!')
      refreshAll()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao converter orçamento.'),
  })

  const statusOrcMutation = useMutation({
    mutationFn: (st: OrcamentoStatus) => pedidoModuloService.atualizarStatusOrcamento(pedidoId, st),
    onSuccess: () => {
      toast.success('Status do orçamento atualizado.')
      refreshAll()
    },
  })

  const arteStatusMutation = useMutation({
    mutationFn: (st: StatusArte) => pedidoModuloService.atualizarArteStatus(pedidoId, st, user?.name),
    onSuccess: () => {
      toast.success('Status da arte atualizado!')
      refreshAll()
    },
  })

  const duplicarMutation = useMutation({
    mutationFn: () => pedidoModuloService.duplicar(pedidoId, 'orcamento'),
    onSuccess: (copia) => {
      toast.success('Pedido duplicado como orçamento!')
      navigate(`/pedidos/${copia.id}/editar`)
    },
  })

  const registrarPgMutation = useMutation({
    mutationFn: async () => {
      const val = parseFloat(pgValor.replace(',', '.'))
      if (!val || val <= 0) throw new Error('Informe um valor válido.')
      const fd = new FormData()
      fd.append('valor', String(val))
      fd.append('forma_pagamento', pgForma)
      fd.append('tipo', pgTipo)
      fd.append('data_pagamento', pgData)
      if (pgObs) fd.append('observacao', pgObs)
      if (pgArquivo) fd.append('comprovante', pgArquivo)
      return pedidoModuloService.registrarPagamento(pedidoId, fd)
    },
    onSuccess: () => {
      toast.success('Pagamento registrado!')
      setPgValor('')
      setPgObs('')
      setPgArquivo(null)
      refreshAll()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message || 'Erro ao registrar pagamento.'),
  })

  const removerPgMutation = useMutation({
    mutationFn: (pgId: number) => pedidoModuloService.removerPagamento(pedidoId, pgId),
    onSuccess: () => {
      toast.success('Pagamento removido.')
      refreshAll()
    },
  })

  const avancarEtapaMutation = useMutation({
    mutationFn: (vars: { etapa: string; etapa_label: string; forcar?: boolean }) =>
      producaoService.avancarEtapa(pedidoId, {
        etapa: vars.etapa,
        etapa_label: vars.etapa_label,
        observacao: obsEtapa || undefined,
        forcar_finalizacao_excecao: vars.forcar,
        motivo_excecao: vars.forcar ? excecaoMotivo || 'Exceção autorizada pelo administrador' : undefined,
      }),
    onSuccess: () => {
      toast.success('Etapa de produção atualizada!')
      setObsEtapa('')
      setExcecaoMotivo('')
      refreshAll()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao avançar etapa.'),
  })

  const enviarCosturaMutation = useMutation({
    mutationFn: () =>
      producaoService.enviarCostura(pedidoId, {
        costureira_id: costureiraId ? Number(costureiraId) : null,
        costureira_nome: costureiraNome || undefined,
        quantidade_enviada: Math.max(1, parseInt(costuraQtd || '1', 10) || 1),
        previsao_retorno: costuraPrev || null,
        valor_costura: costuraValor ? parseFloat(costuraValor) : 0,
        observacoes: costuraObs || null,
      }),
    onSuccess: () => {
      toast.success('Envio para costureira registrado!')
      setCosturaQtd('')
      setCosturaValor('')
      setCosturaObs('')
      refreshAll()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao registrar costura.'),
  })

  const receberCosturaMutation = useMutation({
    mutationFn: (vars: { id: number; qtd: number; status_pagamento?: string }) =>
      producaoService.receberCostura(vars.id, {
        quantidade_recebida: vars.qtd,
        status_pagamento: vars.status_pagamento,
      }),
    onSuccess: () => {
      toast.success('Recebimento de costura atualizado!')
      setRecebendoId(null)
      setQtdRecebidaInput('')
      refreshAll()
    },
  })

  const [qaLocal, setQaLocal] = useState<PedidoConferenciaItem[] | null>(null)
  const qaItens: PedidoConferenciaItem[] =
    qaLocal ??
    (pedido?.conferencias?.length > 0
      ? pedido.conferencias
      : CHECKLIST_ITENS.map((c) => ({
          tamanho: null,
          modelo: null,
          item_conferencia: c.codigo,
          status: 'pendente',
          quantidade_problema: 0,
          observacao: null,
          reposicao_solicitada: false,
          autorizacao_excecao: false,
        })))

  const salvarQaMutation = useMutation({
    mutationFn: (itens: PedidoConferenciaItem[]) => producaoService.salvarConferencia(pedidoId, itens as any),
    onSuccess: () => {
      toast.success('Conferência de qualidade salva!')
      setQaLocal(null)
      refreshAll()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao salvar conferência.'),
  })

  if (isLoading || !pedido) {
    return (
      <div className="rounded-2xl border border-[#262626] bg-[#171717] p-5 text-xs text-zinc-400">
        Carregando módulo operacional do pedido...
      </div>
    )
  }

  const isOrc = pedido.tipo_registro === 'orcamento'
  const stFin = (pedido.status_financeiro || 'aguardando_pagamento') as StatusFinanceiro
  const fluxo: Array<{ codigo: string; label: string }> =
    Array.isArray(pedido.fluxo_producao) && pedido.fluxo_producao.length > 0
      ? pedido.fluxo_producao
      : [
          { codigo: 'pedido_confirmado', label: 'Pedido confirmado' },
          { codigo: 'em_producao', label: 'Em produção' },
          { codigo: 'conferencia', label: 'Conferência' },
          { codigo: 'embalagem', label: 'Embalagem' },
          { codigo: 'entregue', label: 'Entregue' },
        ]

  const total = Number(pedido.valor) || 0
  const pago = Number(pedido.valor_pago) || 0
  const saldo = Math.max(0, total - pago)
  const custoTotal = (Number(pedido.custo_total) || 0) + (Number(pedido.despesas_adicionais) || 0)
  const margem = total - custoTotal

  return (
    <div className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden space-y-0">
      {/* ── Barra Superior de Ações Rápidas & Documentos ── */}
      <div className="px-5 py-4 border-b border-[#242424] flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#121212]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30">
            {pedido.numero_pedido || `#${pedido.id}`}
          </span>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
            isOrc ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'
          }`}>
            {isOrc ? `Orçamento (${ORCAMENTO_STATUS_LABELS[(pedido.orcamento_status || 'rascunho') as OrcamentoStatus]})` : 'Pedido Confirmado'}
          </span>
          <span className="text-xs text-zinc-400">
            {pedido.quantidade_total || 0} peça(s) · Total <strong className="text-white">{brlMoney(total)}</strong>
          </span>
          {!isOrc && (
            <span className="text-xs text-zinc-400">
              · Saldo <strong className={saldo > 0 ? 'text-amber-400' : 'text-emerald-400'}>{brlMoney(saldo)}</strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to={`/pedidos/${pedido.id}/editar`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
          >
            <Edit3 className="w-3.5 h-3.5" /> Editar
          </Link>

          {isOrc && (
            <button
              type="button"
              disabled={converterMutation.isPending}
              onClick={() => converterMutation.mutate()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-extrabold hover:bg-[#ffd033]"
            >
              <ArrowRightCircle className="w-3.5 h-3.5" /> Converter em Pedido
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const txt = gerarTextoWhatsappPedido(pedido)
              navigator.clipboard?.writeText(txt)
              abrirWhatsappComTexto(pedido.cliente_whatsapp || pedido.whatsapp_cliente, txt)
              toast.success('Texto copiado e WhatsApp aberto!')
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20"
          >
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
          </button>

          <button
            type="button"
            onClick={() => gerarPdfOrcamentoComercial(pedido)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
          >
            <Download className="w-3.5 h-3.5 text-[#FFC400]" /> PDF Orçamento
          </button>

          <button
            type="button"
            onClick={() => gerarPdfPedidoConfirmado(pedido)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
          >
            <FileText className="w-3.5 h-3.5" /> PDF Pedido
          </button>

          <button
            type="button"
            onClick={() => gerarPdfOrdemProducaoPedido(pedido, admin && exibirValoresOrdem)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
          >
            <Printer className="w-3.5 h-3.5" /> Ordem Produção
          </button>

          <button
            type="button"
            onClick={() => gerarPdfFichaEmbalagem([pedido], user?.name || '')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
          >
            <Package className="w-3.5 h-3.5" /> Ficha Embalagem
          </button>

          <button
            type="button"
            onClick={() => duplicarMutation.mutate()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-xs font-semibold text-zinc-400 hover:text-white"
            title="Duplicar este pedido para nova encomenda"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicar
          </button>
        </div>
      </div>

      {/* ── Abas Internas ── */}
      <div className="px-5 pt-3 border-b border-[#242424] flex flex-wrap items-center justify-between gap-2 bg-[#141414]">
        <div className="flex flex-wrap gap-1.5 pb-2.5">
          {[
            { id: 'resumo', label: 'Itens, Grade & Arte', icon: Package },
            { id: 'pagamentos', label: `Pagamentos (${pedido.pagamentos?.length || 0})`, icon: Wallet },
            ...(admin
              ? [
                  { id: 'producao', label: 'Fluxo de Produção', icon: CheckCircle2 },
                  { id: 'costura', label: `Costureiras (${pedido.costuras?.length || 0})`, icon: Scissors },
                  { id: 'qa', label: 'Conferência / QA', icon: ClipboardCheck },
                ]
              : []),
            { id: 'auditoria', label: 'Auditoria', icon: History },
          ].map((t) => {
            const Icon = t.icon
            const ativo = aba === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setAba(t.id as any)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  ativo
                    ? 'bg-[#FFC400] text-[#080808]'
                    : 'bg-[#1a1a1a] text-zinc-400 hover:text-white border border-[#262626]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            )
          })}
        </div>

        {admin && (
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 pb-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={exibirValoresOrdem}
              onChange={(e) => setExibirValoresOrdem(e.target.checked)}
              className="accent-[#FFC400]"
            />
            Exibir valores na Ordem de Produção
          </label>
        )}
      </div>

      {/* ── Conteúdo das Abas ── */}
      <div className="p-5">
        {aba === 'resumo' && (
          <div className="space-y-5">
            {/* Status Orçamento & Status Arte */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {isOrc && (
                <div className="rounded-xl border border-[#262626] bg-[#111] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-400">Status do Orçamento</p>
                    <p className="text-xs text-zinc-300 mt-0.5">
                      Validade: <strong>{fmtDataBr(pedido.orcamento_validade)}</strong>
                    </p>
                  </div>
                  <select
                    value={pedido.orcamento_status || 'rascunho'}
                    onChange={(e) => statusOrcMutation.mutate(e.target.value as OrcamentoStatus)}
                    className="rounded-lg border border-[#2c2c2c] bg-[#171717] px-2.5 py-1.5 text-xs text-white"
                  >
                    {Object.entries(ORCAMENTO_STATUS_LABELS).map(([k, l]) => (
                      <option key={k} value={k}>{l}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="rounded-xl border border-[#262626] bg-[#111] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-400">Status da Arte</p>
                  <p className="text-xs text-zinc-300 mt-0.5">
                    {pedido.arte_aprovada_em
                      ? `Aprovada em ${fmtDataBr(pedido.arte_aprovada_em)} por ${pedido.arte_aprovada_por || 'Cliente'}`
                      : 'Controle interno da etapa de criação'}
                  </p>
                </div>
                <select
                  value={pedido.status_arte || 'aguardando_criacao'}
                  onChange={(e) => arteStatusMutation.mutate(e.target.value as StatusArte)}
                  className="rounded-lg border border-[#2c2c2c] bg-[#171717] px-2.5 py-1.5 text-xs text-white"
                >
                  {Object.entries(STATUS_ARTE_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>{l}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Itens do Pedido */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Itens e Grades de Tamanhos ({pedido.itens?.length || 0})
              </h3>
              {(pedido.itens || []).length === 0 ? (
                <p className="text-xs text-zinc-500">Pedido criado pelo fluxo rápido (sem itens detalhados). Clique em Editar para adicionar produtos e grades.</p>
              ) : (
                (pedido.itens || []).map((it: any) => (
                  <div key={it.id} className="rounded-xl border border-[#262626] bg-[#111] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold text-white">{it.nome_produto}</span>
                        <span className="ml-2 text-xs text-[#FFC400]">{SERVICOS_LABELS[it.servico] || it.servico}</span>
                      </div>
                      <div className="text-xs text-zinc-300">
                        {it.quantidade} un × {brlMoney(it.valor_unitario)} = <strong className="text-white">{brlMoney(it.subtotal)}</strong>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {[it.tecido && `Tecido: ${it.tecido}`, it.cor && `Cor: ${it.cor}`, it.modelo && `Modelo: ${it.modelo}`, it.gola && `Gola: ${it.gola}`, it.manga && `Manga: ${it.manga}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {Array.isArray(it.grades) && it.grades.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {it.grades.map((g: any, gIdx: number) => {
                          const pares = Object.entries(g.tamanhos || {}).filter(([, q]) => Number(q) > 0)
                          if (pares.length === 0) return null
                          return (
                            <div key={gIdx} className="rounded-lg border border-[#262626] bg-[#171717] px-2.5 py-1 text-[11px]">
                              <span className="font-bold text-zinc-300 mr-1.5">{g.modelo}:</span>
                              {pares.map(([t, q]) => (
                                <span key={t} className="inline-block mr-1.5 text-zinc-200">
                                  <strong className="text-[#FFC400]">{t}</strong>:{String(q)}
                                </span>
                              ))}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Personalizações */}
            {(pedido.personalizacoes || []).length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Nomes e Números ({pedido.personalizacoes.length})
                </h3>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-[#262626]">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#111] text-[10px] text-zinc-400 uppercase">
                      <tr>
                        <th className="px-3 py-2">Nome</th>
                        <th className="px-3 py-2">Número</th>
                        <th className="px-3 py-2">Tamanho</th>
                        <th className="px-3 py-2">Modelo</th>
                        <th className="px-3 py-2">Qtd</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222]">
                      {pedido.personalizacoes.map((r: any) => (
                        <tr key={r.id}>
                          <td className="px-3 py-1.5 text-white">{r.nome || '-'}</td>
                          <td className="px-3 py-1.5 text-[#FFC400] font-bold">{r.numero || '-'}</td>
                          <td className="px-3 py-1.5">{r.tamanho}</td>
                          <td className="px-3 py-1.5 text-zinc-400">{r.modelo || '-'}</td>
                          <td className="px-3 py-1.5">{r.quantidade}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════ ABA PAGAMENTOS ══════════════ */}
        {aba === 'pagamentos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#262626] bg-[#111] p-3">
                  <p className="text-[10px] text-zinc-400 uppercase">Total do Pedido</p>
                  <p className="text-base font-black text-white">{brlMoney(total)}</p>
                </div>
                <div className="rounded-xl border border-[#262626] bg-[#111] p-3">
                  <p className="text-[10px] text-zinc-400 uppercase">Valor Recebido</p>
                  <p className="text-base font-black text-emerald-400">{brlMoney(pago)}</p>
                </div>
                <div className="rounded-xl border border-[#262626] bg-[#111] p-3">
                  <p className="text-[10px] text-zinc-400 uppercase">Saldo Restante</p>
                  <p className="text-base font-black text-amber-400">{brlMoney(saldo)}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">
                  Situação: <strong className="text-white">{STATUS_FINANCEIRO_LABELS[stFin] || stFin}</strong>
                </span>
                {admin && (
                  <span className="text-zinc-400">
                    Custo interno: <strong className="text-zinc-200">{brlMoney(custoTotal)}</strong> · Margem:{' '}
                    <strong className={margem >= 0 ? 'text-emerald-400' : 'text-red-400'}>{brlMoney(margem)}</strong>
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {(pedido.pagamentos || []).length === 0 ? (
                  <p className="text-xs text-zinc-500 py-4 text-center border border-dashed border-[#2c2c2c] rounded-xl">
                    Nenhum pagamento lançado ainda.
                  </p>
                ) : (
                  (pedido.pagamentos as PedidoPagamentoItem[]).map((pg) => (
                    <div key={pg.id} className="rounded-xl border border-[#262626] bg-[#111] p-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-emerald-400">{brlMoney(pg.valor)}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[#222] text-zinc-300 uppercase font-bold">{pg.tipo}</span>
                          <span className="text-xs text-zinc-300">{FORMAS_PAGAMENTO_LABELS[pg.forma_pagamento] || pg.forma_pagamento}</span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {fmtDataBr(pg.data_pagamento)} {pg.registrado_por_nome ? `· Por ${pg.registrado_por_nome}` : ''}
                          {pg.observacao ? ` · ${pg.observacao}` : ''}
                        </p>
                        {pg.comprovante_url && (
                          <a href={pg.comprovante_url} target="_blank" rel="noreferrer" className="text-[11px] text-[#FFC400] hover:underline">
                            Ver comprovante ({pg.comprovante_nome || 'arquivo'})
                          </a>
                        )}
                      </div>
                      {admin && (
                        <button
                          type="button"
                          onClick={() => removerPgMutation.mutate(pg.id)}
                          className="p-1.5 text-zinc-500 hover:text-red-400"
                          title="Remover lançamento"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#262626] bg-[#111] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#FFC400]">Registrar Pagamento</h4>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Valor (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={pgValor}
                    onChange={(e) => setPgValor(e.target.value)}
                    placeholder={saldo > 0 ? saldo.toFixed(2) : '0.00'}
                    className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Tipo</label>
                  <select
                    value={pgTipo}
                    onChange={(e) => setPgTipo(e.target.value as any)}
                    className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="entrada">Entrada</option>
                    <option value="pagamento">Pagamento</option>
                    <option value="reembolso">Reembolso</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Forma</label>
                  <select
                    value={pgForma}
                    onChange={(e) => setPgForma(e.target.value as FormaPagamento)}
                    className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
                  >
                    {Object.entries(FORMAS_PAGAMENTO_LABELS).map(([k, l]) => (
                      <option key={k} value={k}>{l}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Data</label>
                  <input
                    type="date"
                    value={pgData}
                    onChange={(e) => setPgData(e.target.value)}
                    className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Comprovante (opcional)</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setPgArquivo(e.target.files?.[0] || null)}
                  className="w-full text-[11px] text-zinc-400"
                />
              </div>

              <input
                value={pgObs}
                onChange={(e) => setPgObs(e.target.value)}
                placeholder="Observação do pagamento..."
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
              />

              <div className="flex gap-2">
                {saldo > 0 && (
                  <button
                    type="button"
                    onClick={() => setPgValor(saldo.toFixed(2))}
                    className="px-3 py-2 rounded-lg border border-[#2c2c2c] text-xs text-zinc-300 hover:text-white"
                  >
                    Quitar ({brlMoney(saldo)})
                  </button>
                )}
                <button
                  type="button"
                  disabled={registrarPgMutation.isPending}
                  onClick={() => registrarPgMutation.mutate()}
                  className="flex-1 rounded-lg bg-[#FFC400] py-2 text-xs font-bold text-[#080808] hover:bg-[#ffd033] disabled:opacity-50"
                >
                  {registrarPgMutation.isPending ? 'Registrando...' : 'Lançar Pagamento'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════ ABA FLUXO DE PRODUÇÃO ══════════════ */}
        {aba === 'producao' && admin && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={obsEtapa}
                onChange={(e) => setObsEtapa(e.target.value)}
                placeholder="Observação opcional da movimentação..."
                className="flex-1 min-w-[220px] rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-1.5 text-xs text-white"
              />
              <input
                value={excecaoMotivo}
                onChange={(e) => setExcecaoMotivo(e.target.value)}
                placeholder="Motivo de exceção (se houver divergência QA)..."
                className="flex-1 min-w-[220px] rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-1.5 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {fluxo.map((etapa, idx) => {
                const atual = pedido.status_producao === etapa.codigo
                const log = (pedido.producao_logs || []).find((l: any) => l.etapa === etapa.codigo)
                return (
                  <button
                    key={etapa.codigo}
                    type="button"
                    disabled={avancarEtapaMutation.isPending}
                    onClick={() =>
                      avancarEtapaMutation.mutate({
                        etapa: etapa.codigo,
                        etapa_label: etapa.label,
                        forcar: Boolean(excecaoMotivo.trim()),
                      })
                    }
                    className={`rounded-xl border p-3 text-left transition-all ${
                      atual
                        ? 'border-[#FFC400] bg-[#FFC400]/15'
                        : log
                        ? 'border-emerald-500/35 bg-emerald-500/5'
                        : 'border-[#262626] bg-[#111] hover:border-[#444]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className={atual ? 'text-[#FFC400]' : log ? 'text-emerald-400' : 'text-zinc-500'}>
                        ETAPA {idx + 1}
                      </span>
                      {atual && <span className="px-1.5 py-0.2 rounded bg-[#FFC400] text-[#080808]">ATUAL</span>}
                    </div>
                    <p className="text-xs font-bold text-white mt-1">{etapa.label}</p>
                    {log && (
                      <p className="text-[10px] text-zinc-400 mt-1">
                        {log.responsavel_nome} · {new Date(log.registrado_em).toLocaleString('pt-BR')}
                      </p>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ══════════════ ABA COSTUREIRAS ══════════════ */}
        {aba === 'costura' && admin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-2.5">
              {(pedido.costuras || []).length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center border border-dashed border-[#2c2c2c] rounded-xl">
                  Nenhuma remessa enviada para costura ainda.
                </p>
              ) : (
                (pedido.costuras as PedidoCosturaItem[]).map((c) => (
                  <div key={c.id} className="rounded-xl border border-[#262626] bg-[#111] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong className="text-sm text-white">{c.costureira_nome}</strong>
                        <p className="text-[11px] text-zinc-400">
                          Enviado: <strong>{c.quantidade_enviada}</strong> · Recebido: <strong className="text-emerald-400">{c.quantidade_recebida}</strong> · Pendente: <strong className="text-amber-400">{c.quantidade_pendente}</strong>
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-bold text-white">{brlMoney(c.valor_costura)}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${c.status_pagamento === 'pago' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                          {c.status_pagamento}
                        </span>
                      </div>
                    </div>

                    {c.tem_divergencia && (
                      <div className="text-[11px] text-red-400 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Divergência entre quantidade enviada e recebida!
                      </div>
                    )}

                    {recebendoId === c.id ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={0}
                          value={qtdRecebidaInput}
                          onChange={(e) => setQtdRecebidaInput(e.target.value)}
                          placeholder="Qtd recebida"
                          className="w-28 rounded border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-1 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => receberCosturaMutation.mutate({ id: c.id, qtd: parseInt(qtdRecebidaInput || '0', 10) || 0 })}
                          className="px-3 py-1 rounded bg-[#FFC400] text-[#080808] text-xs font-bold"
                        >
                          Salvar Recebimento
                        </button>
                        <button
                          type="button"
                          onClick={() => receberCosturaMutation.mutate({ id: c.id, qtd: c.quantidade_recebida, status_pagamento: 'pago' })}
                          className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-bold"
                        >
                          Marcar Pago
                        </button>
                        <button type="button" onClick={() => setRecebendoId(null)} className="text-xs text-zinc-400">Cancelar</button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setRecebendoId(c.id); setQtdRecebidaInput(String(c.quantidade_enviada)) }}
                        className="text-xs text-[#FFC400] hover:underline font-semibold"
                      >
                        Registrar Recebimento Parcial / Pagamento
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#262626] bg-[#111] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#FFC400]">Enviar Lote para Costureira</h4>
              <select
                value={costureiraId}
                onChange={(e) => {
                  setCostureiraId(e.target.value)
                  const f = costureiras.find((x) => String(x.id) === e.target.value)
                  if (f) setCostureiraNome(f.nome)
                }}
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-2 text-xs text-white"
              >
                <option value="">Selecionar costureira cadastrada...</option>
                {costureiras.map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
              <input
                value={costureiraNome}
                onChange={(e) => setCostureiraNome(e.target.value)}
                placeholder="Ou digite o nome da costureira"
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  value={costuraQtd}
                  onChange={(e) => setCosturaQtd(e.target.value)}
                  placeholder="Qtd pçs"
                  className="rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="date"
                  value={costuraPrev}
                  onChange={(e) => setCosturaPrev(e.target.value)}
                  className="rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-1.5 text-xs text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  value={costuraValor}
                  onChange={(e) => setCosturaValor(e.target.value)}
                  placeholder="Valor R$"
                  className="rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <input
                value={costuraObs}
                onChange={(e) => setCosturaObs(e.target.value)}
                placeholder="Observações..."
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                disabled={enviarCosturaMutation.isPending}
                onClick={() => enviarCosturaMutation.mutate()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFC400] py-2 text-xs font-bold text-[#080808]"
              >
                <Plus className="w-3.5 h-3.5" /> Registrar Envio
              </button>
            </div>
          </div>
        )}

        {/* ══════════════ ABA CONFERÊNCIA / QA ══════════════ */}
        {aba === 'qa' && admin && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-zinc-400">
                Checklist de conferência e qualidade. Divergências não resolvidas bloqueiam a finalização do pedido sem autorização.
              </p>
              <button
                type="button"
                disabled={salvarQaMutation.isPending}
                onClick={() => salvarQaMutation.mutate(qaItens)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-bold"
              >
                <ShieldCheck className="w-4 h-4" /> Salvar Conferência
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {qaItens.map((item, idx) => {
                const label = CHECKLIST_ITENS.find((c) => c.codigo === item.item_conferencia)?.label || item.item_conferencia
                return (
                  <div key={item.item_conferencia + idx} className="rounded-xl border border-[#262626] bg-[#111] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{label}</span>
                      <select
                        value={item.status}
                        onChange={(e) => {
                          const novo = e.target.value as PedidoConferenciaItem['status']
                          const copy = qaItens.map((x, i) => (i === idx ? { ...x, status: novo, reposicao_solicitada: novo === 'reposicao_solicitada' } : x))
                          setQaLocal(copy)
                        }}
                        className="rounded border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-1 text-xs text-white"
                      >
                        <option value="pendente">Pendente</option>
                        <option value="aprovado">Aprovado</option>
                        <option value="defeito">Com defeito</option>
                        <option value="faltando">Faltando peça/parte</option>
                        <option value="reposicao_solicitada">Reposição / Reimpressão solicitada</option>
                      </select>
                    </div>
                    {item.status !== 'aprovado' && item.status !== 'pendente' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={item.quantidade_problema || ''}
                          onChange={(e) => {
                            const copy = qaItens.map((x, i) => (i === idx ? { ...x, quantidade_problema: parseInt(e.target.value || '0', 10) || 0 } : x))
                            setQaLocal(copy)
                          }}
                          placeholder="Qtd"
                          className="w-16 rounded border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-1 text-xs text-white"
                        />
                        <input
                          value={item.observacao || ''}
                          onChange={(e) => {
                            const copy = qaItens.map((x, i) => (i === idx ? { ...x, observacao: e.target.value } : x))
                            setQaLocal(copy)
                          }}
                          placeholder="Descreva a parte p/ reimpressão ou defeito..."
                          className="flex-1 rounded border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-1 text-xs text-white"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ══════════════ ABA AUDITORIA ══════════════ */}
        {aba === 'auditoria' && (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {(pedido.auditorias || []).length === 0 ? (
              <p className="text-xs text-zinc-500">Nenhum evento de auditoria registrado ainda.</p>
            ) : (
              pedido.auditorias.map((a: any) => (
                <div key={a.id} className="rounded-lg border border-[#242424] bg-[#111] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-white">{a.descricao}</p>
                    <p className="text-[10px] text-zinc-400">
                      {a.usuario_nome || 'Sistema'} · Ação: {a.acao} {a.ip ? `· IP ${a.ip}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] text-zinc-400 whitespace-nowrap">
                    {new Date(a.created_at).toLocaleString('pt-BR')}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
