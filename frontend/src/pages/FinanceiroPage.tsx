import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Wallet, Package, FileText, TrendingDown, Plus, Trash2, Pencil, Loader2, Save, X, ExternalLink, CheckCircle2, Clock, Users, Copy, Download, MessageCircle, ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from 'lucide-react'
import { financeiroService, type OrigemFin } from '@/services/api'
import { brl, fmtData, parseValor, textoCobranca, gerarPdfExtrato } from '@/lib/pdfOrcamento'
import ClienteBusca, { type ClienteSug } from '@/components/ClienteBusca'

// Paleta do sistema: fundo #0B0B0C · card #151516 · superfície #1D1D1F · borda #303034 · primária #E7B32C
const CARD = { background: '#151516', borderColor: '#303034' }
const FIELD = { background: '#1D1D1F', borderColor: '#303034' }
const fieldCls = 'w-full rounded-lg border px-2.5 py-2 text-sm text-zinc-100 outline-none focus:border-[#E7B32C]'
const CATEGORIAS = ['Material', 'Impressão', 'Papel / Tinta', 'Terceiros / Freelancer', 'Frete', 'Software', 'Marketing', 'Salário', 'Outros']
const PEDIDO_STATUS: Record<string, string> = {
  aguardando_briefing: 'Aguardando briefing', em_producao: 'Em produção', aguardando_aprovacao: 'Aguardando aprovação',
  aprovado: 'Aprovado', finalizado: 'Finalizado', cancelado: 'Cancelado',
}
const PERIODOS = [['mes', 'Este mês'], ['3m', 'Últimos 3 meses'], ['6m', 'Últimos 6 meses'], ['ano', 'Últimos 12 meses'], ['tudo', 'Tudo']] as const
const ORIGEM_LABEL: Record<OrigemFin, string> = { pedidos: 'Pedidos normais', orcamentos: 'Pedidos de orçamento' }
const ORIGEM_COR: Record<OrigemFin, string> = { pedidos: '#60a5fa', orcamentos: '#E7B32C' }
const VERDE = '#45DB92', VERMELHO = '#f87171', AMARELO = '#E7B32C', LARANJA = '#fb923c'

type Aba = 'pedidos' | 'orcamentos' | 'saidas' | 'clientes' | 'fluxo'
interface Saida { id: number; descricao: string; categoria: string | null; valor: number; data: string; origem: OrigemFin; observacoes: string | null }

const hoje = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/* eslint-disable @typescript-eslint/no-explicit-any */
const msgErro = (e: any, padrao: string) => e?.response?.data?.message || Object.values(e?.response?.data?.errors ?? {})[0]?.toString() || padrao

function resolveAbaFromParam(param: string | null): Aba {
  if (param === 'orcamentos') return 'orcamentos'
  if (param === 'saidas' || param === 'pagar') return 'saidas'
  if (param === 'clientes' || param === 'receber') return 'clientes'
  if (param === 'fluxo') return 'fluxo'
  return 'pedidos'
}

export default function FinanceiroPage() {
  const [sp, setSp] = useSearchParams()
  const abaIni = sp.get('aba')
  const [aba, setAba] = useState<Aba>(() => resolveAbaFromParam(abaIni))
  const [origemNova, setOrigemNova] = useState<OrigemFin>(sp.get('origem') === 'orcamentos' ? 'orcamentos' : 'pedidos')

  useEffect(() => {
    setAba(resolveAbaFromParam(sp.get('aba')))
    if (sp.get('origem') === 'orcamentos') setOrigemNova('orcamentos')
  }, [sp])

  function selecionarAba(next: Aba) {
    setAba(next)
    const nextSp = new URLSearchParams(sp)
    if (next === 'pedidos') nextSp.set('aba', 'visao')
    else if (next === 'clientes') nextSp.set('aba', 'receber')
    else if (next === 'saidas') nextSp.set('aba', 'pagar')
    else nextSp.set('aba', next)
    setSp(nextSp, { replace: true })
  }

  const Tab = ({ id, icon: Icon, children, cor }: { id: Aba; icon: any; children: React.ReactNode; cor?: string }) => (
    <button type="button" onClick={() => selecionarAba(id)} className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors"
      style={aba === id ? { background: cor ?? '#FFC400', color: '#080808' } : { background: '#171717', color: '#a1a1aa', border: '1px solid #262626' }}>
      <Icon className="w-4 h-4" /> {children}
    </button>
  )

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#171717] border border-[#262626]">
          <Wallet className="w-4 h-4 text-[#FFC400]" />
        </div>
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white leading-tight">Financeiro</h1>
          <p className="text-xs text-zinc-400">Visão financeira, contas a receber, contas a pagar e fluxo de caixa consolidado.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pb-1 border-b border-[#222226]">
        <Tab id="pedidos" icon={Package} cor="#FFC400">Visão · Pedidos normais</Tab>
        <Tab id="orcamentos" icon={FileText} cor="#FFC400">Visão · Orçamentos</Tab>
        <Tab id="clientes" icon={ArrowDownLeft} cor="#FFC400">Contas a receber</Tab>
        <Tab id="saidas" icon={ArrowUpRight} cor="#FFC400">Contas a pagar (Saídas)</Tab>
        <Tab id="fluxo" icon={ArrowLeftRight} cor="#FFC400">Fluxo de caixa</Tab>
      </div>

      {(aba === 'pedidos' || aba === 'orcamentos') && (
        <DashboardFin key={aba} origem={aba} onNovaSaida={() => { setOrigemNova(aba); selecionarAba('saidas') }} />
      )}
      {aba === 'saidas' && <SaidasTab origemInicial={origemNova} />}
      {aba === 'clientes' && <CobrancaCliente />}
      {aba === 'fluxo' && <FluxoCaixaTab />}
    </div>
  )
}

/* ───────────────────────── Dashboard ───────────────────────── */
export function DashboardFin({ origem, onNovaSaida }: { origem: OrigemFin; onNovaSaida: () => void }) {
  const qc = useQueryClient()
  const [periodo, setPeriodo] = useState('mes')
  const [filtroPg, setFiltroPg] = useState<'todos' | 'pago' | 'pendente'>('todos')
  const { data, isLoading, isError } = useQuery({ queryKey: ['fin-dashboard', origem, periodo], queryFn: () => financeiroService.dashboard(origem, periodo) })
  const cor = ORIGEM_COR[origem]
  const marcar = useMutation({
    mutationFn: ({ id, pago }: { id: number; pago: boolean }) => financeiroService.marcarPago(id, pago),
    onSuccess: (_r, v) => { toast.success(v.pago ? 'Marcado como pago' : 'Marcado como a receber'); qc.invalidateQueries({ queryKey: ['fin-dashboard'] }); qc.invalidateQueries({ queryKey: ['orcamentos'] }) },
    onError: (e) => toast.error(msgErro(e, 'Não consegui alterar o pagamento.')),
  })
  const pedidosFiltrados = (data?.recentes_pedidos ?? []).filter((p: any) =>
    filtroPg === 'todos' || (filtroPg === 'pago' ? p.pago : !p.pago && p.valor > 0 && p.status !== 'cancelado'))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="text-sm text-zinc-300">
          <b style={{ color: cor }}>{ORIGEM_LABEL[origem]}</b>
          <span className="ml-2 text-xs" style={{ color: '#909098' }}>
            {origem === 'pedidos' ? 'pedidos criados direto no sistema (sem orçamento)' : 'pedidos gerados ao converter um orçamento'}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <select className={fieldCls + ' !w-auto'} style={FIELD} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            {PERIODOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button type="button" onClick={onNovaSaida} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold" style={{ background: '#E7B32C', color: '#0B0B0C' }}>
            <Plus className="w-4 h-4" /> Nova saída
          </button>
        </div>
      </div>

      {isLoading && <div className="text-sm" style={{ color: '#909098' }}><Loader2 className="w-4 h-4 animate-spin inline mr-1" /> Carregando…</div>}
      {isError && <div className="text-sm text-red-400">Não consegui carregar o dashboard.</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <Kpi label="Faturado (valor dos pedidos)" big={brl(data.resumo.entradas)} cor={AMARELO} sub={`${data.resumo.pedidos} pedido(s) · ticket ${brl(data.resumo.ticket_medio)}`} />
            <Kpi label="Recebido (pago)" big={brl(data.resumo.recebido)} cor={VERDE} sub={`${data.resumo.pedidos_pagos} pedido(s) pago(s)`} />
            <Kpi label="A receber (não pago)" big={brl(data.resumo.a_receber)} cor={LARANJA} sub={`${data.resumo.pedidos_pendentes} pedido(s) pendente(s)`} />
            <Kpi label="Saídas" big={brl(data.resumo.saidas)} cor={VERMELHO} sub={`${data.resumo.qtd_saidas} lançamento(s)`} />
            <Kpi label="Resultado em caixa" big={brl(data.resumo.resultado_caixa)} cor={data.resumo.resultado_caixa >= 0 ? VERDE : VERMELHO} sub="recebido − saídas" />
            <Kpi label="Resultado previsto" big={brl(data.resumo.resultado)} cor={data.resumo.resultado >= 0 ? VERDE : VERMELHO} sub={`faturado − saídas · ${data.resumo.cancelados} cancelado(s) fora`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border p-4" style={CARD}>
              <h2 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#909098' }}>Faturado, recebido e saídas por mês</h2>
              <Grafico meses={data.meses} />
            </section>

            <section className="rounded-xl border p-4" style={CARD}>
              <h2 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#909098' }}>Saídas por categoria</h2>
              {data.saidas_por_categoria.length === 0 ? <p className="text-sm" style={{ color: '#909098' }}>Nenhuma saída neste período.</p> : (
                <div className="space-y-2">
                  {data.saidas_por_categoria.map((c: any) => {
                    const pct = data.resumo.saidas > 0 ? (c.total / data.resumo.saidas) * 100 : 0
                    return (
                      <div key={c.categoria}>
                        <div className="flex justify-between text-xs text-zinc-300 mb-0.5"><span>{c.categoria}</span><span>{brl(c.total)} · {pct.toFixed(0)}%</span></div>
                        <div className="h-1.5 rounded-full" style={{ background: '#2a2a2a' }}><div className="h-full rounded-full" style={{ width: `${pct}%`, background: VERMELHO }} /></div>
                      </div>
                    )
                  })}
                </div>
              )}
              <h2 className="text-xs font-bold uppercase tracking-wider mt-5 mb-2" style={{ color: '#909098' }}>Pedidos por status</h2>
              <div className="flex flex-wrap gap-2">
                {Object.entries(data.pedidos_por_status as Record<string, number>).filter(([, n]) => n > 0).map(([st, n]) => (
                  <span key={st} className="rounded-full border px-2.5 py-1 text-xs text-zinc-200" style={{ borderColor: '#303034' }}>{PEDIDO_STATUS[st] ?? st}: <b>{n}</b></span>
                ))}
                {data.resumo.pedidos + data.resumo.cancelados === 0 && <span className="text-sm" style={{ color: '#909098' }}>Sem pedidos neste período.</span>}
              </div>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border p-4" style={CARD}>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider mr-auto" style={{ color: '#909098' }}>Pedidos do período</h2>
                {(['todos', 'pago', 'pendente'] as const).map((f) => (
                  <button key={f} type="button" onClick={() => setFiltroPg(f)} className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={filtroPg === f ? { background: f === 'pago' ? VERDE : f === 'pendente' ? LARANJA : AMARELO, color: '#0B0B0C', borderColor: 'transparent' } : { borderColor: '#303034', color: '#a1a1aa' }}>
                    {f === 'todos' ? 'Todos' : f === 'pago' ? 'Pagos' : 'A receber'}
                  </button>
                ))}
              </div>
              {pedidosFiltrados.length === 0 ? <p className="text-sm" style={{ color: '#909098' }}>Nenhum pedido neste filtro.</p> : (
                <div className="max-h-[360px] overflow-auto">
                  <table className="w-full text-sm"><tbody>
                    {pedidosFiltrados.map((p: any) => (
                      <tr key={p.id} className="border-t first:border-0" style={{ borderColor: '#303034' }}>
                        <td className="py-2 pr-2 text-zinc-100 max-w-[150px] truncate">
                          <Link to={`/pedidos/${p.id}`} className="hover:underline">{p.titulo}</Link>
                          <div className="text-[11px]" style={{ color: '#909098' }}>{PEDIDO_STATUS[p.status] ?? p.status}</div>
                        </td>
                        <td className="pr-2 text-right font-semibold whitespace-nowrap" style={{ color: p.pago ? VERDE : LARANJA }}>{brl(p.valor)}</td>
                        <td className="text-right whitespace-nowrap">
                          {p.status === 'cancelado' || !(p.valor > 0) ? <span className="text-[11px]" style={{ color: '#909098' }}>{p.status === 'cancelado' ? 'cancelado' : 'sem valor'}</span> : p.pago ? (
                            <button type="button" disabled={marcar.isPending} onClick={() => marcar.mutate({ id: p.id, pago: false })} title="Clique para desfazer"
                              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold" style={{ color: VERDE, background: VERDE + '1f' }}>
                              <CheckCircle2 className="w-3 h-3" /> Pago
                            </button>
                          ) : (
                            <button type="button" disabled={marcar.isPending} onClick={() => marcar.mutate({ id: p.id, pago: true })} title="Marcar como pago"
                              className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold hover:bg-white/5" style={{ color: LARANJA, borderColor: LARANJA + '55' }}>
                              <Clock className="w-3 h-3" /> Marcar pago
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody></table>
                </div>
              )}
            </section>
            <section className="rounded-xl border p-4" style={CARD}>
              <h2 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#909098' }}>Últimas saídas</h2>
              {data.recentes_saidas.length === 0 ? <p className="text-sm" style={{ color: '#909098' }}>Nenhuma saída neste período.</p> : (
                <table className="w-full text-sm"><tbody>
                  {data.recentes_saidas.map((s: any) => (
                    <tr key={s.id} className="border-t first:border-0" style={{ borderColor: '#303034' }}>
                      <td className="py-2 pr-2 text-zinc-100">{s.descricao}<div className="text-[11px]" style={{ color: '#909098' }}>{s.categoria || 'Sem categoria'}</div></td>
                      <td className="pr-2 text-xs text-zinc-400">{fmtData(s.data)}</td>
                      <td className="text-right font-semibold" style={{ color: VERMELHO }}>−{brl(s.valor)}</td>
                    </tr>
                  ))}
                </tbody></table>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function Kpi({ label, big, sub, cor }: { label: string; big: string; sub?: string; cor?: string }) {
  return (
    <div className="rounded-xl border p-3" style={CARD}>
      <div className="text-[11px]" style={{ color: '#909098' }}>{label}</div>
      <div className="text-xl font-bold mt-0.5" style={{ color: cor ?? '#F5F5F6' }}>{big}</div>
      {sub && <div className="text-[11px] mt-0.5" style={{ color: '#909098' }}>{sub}</div>}
    </div>
  )
}

function Grafico({ meses }: { meses: { mes: string; entradas: number; recebido: number; saidas: number; resultado: number }[] }) {
  const max = Math.max(1, ...meses.map((m) => Math.max(m.entradas, m.recebido, m.saidas)))
  const nome = (m: string) => { const [y, mm] = m.split('-'); return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+mm - 1]}/${y.slice(2)}` }
  return (
    <div>
      <div className="flex items-end gap-2 h-40">
        {meses.map((m) => (
          <div key={m.mes} className="flex-1 flex flex-col items-center justify-end h-full gap-1" title={`${nome(m.mes)}: faturado ${brl(m.entradas)} · recebido ${brl(m.recebido)} · saídas ${brl(m.saidas)}`}>
            <div className="flex items-end gap-0.5 w-full justify-center flex-1">
              <div className="w-1/3 max-w-[14px] rounded-t" style={{ height: `${(m.entradas / max) * 100}%`, minHeight: m.entradas ? 3 : 0, background: AMARELO }} />
              <div className="w-1/3 max-w-[14px] rounded-t" style={{ height: `${(m.recebido / max) * 100}%`, minHeight: m.recebido ? 3 : 0, background: VERDE }} />
              <div className="w-1/3 max-w-[14px] rounded-t" style={{ height: `${(m.saidas / max) * 100}%`, minHeight: m.saidas ? 3 : 0, background: VERMELHO }} />
            </div>
            <span className="text-[10px]" style={{ color: '#909098' }}>{nome(m.mes)}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-4 mt-3 text-xs text-zinc-300">
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: AMARELO }} /> Faturado</span>
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: VERDE }} /> Recebido</span>
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: VERMELHO }} /> Saídas</span>
      </div>
    </div>
  )
}

/* ───────────────────────── Saídas ───────────────────────── */
function SaidasTab({ origemInicial }: { origemInicial: OrigemFin }) {
  const qc = useQueryClient()
  const vazio = () => ({ id: 0, descricao: '', categoria: '', valor: '', data: hoje(), origem: origemInicial as OrigemFin, observacoes: '' })
  const [f, setF] = useState(vazio)
  const [filtroOrigem, setFiltroOrigem] = useState<'todas' | OrigemFin>('todas')
  const [mes, setMes] = useState('')

  const { data: lista, isLoading } = useQuery<Saida[]>({
    queryKey: ['saidas', filtroOrigem, mes],
    queryFn: () => financeiroService.saidas({ origem: filtroOrigem === 'todas' ? undefined : filtroOrigem, mes: mes || undefined }),
  })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['saidas'] }); qc.invalidateQueries({ queryKey: ['fin-dashboard'] }) }

  const salvar = useMutation({
    mutationFn: () => {
      const body = { descricao: f.descricao.trim(), categoria: f.categoria.trim() || null, valor: parseValor(f.valor), data: f.data, origem: f.origem, observacoes: f.observacoes.trim() || null }
      return f.id ? financeiroService.atualizarSaida(f.id, body) : financeiroService.criarSaida(body)
    },
    onSuccess: () => { toast.success(f.id ? 'Saída atualizada' : 'Saída cadastrada'); setF({ ...vazio(), origem: f.origem, data: f.data }); refresh() },
    onError: (e) => toast.error(msgErro(e, 'Não consegui salvar a saída.')),
  })
  const excluir = useMutation({
    mutationFn: (id: number) => financeiroService.excluirSaida(id),
    onSuccess: () => { toast.success('Saída excluída'); refresh() },
    onError: (e) => toast.error(msgErro(e, 'Não consegui excluir.')),
  })

  const categorias = useMemo(() => [...new Set([...CATEGORIAS, ...((lista ?? []).map((s) => s.categoria).filter(Boolean) as string[])])], [lista])
  const totalLista = useMemo(() => (lista ?? []).reduce((a, s) => a + s.valor, 0), [lista])

  function enviar() {
    if (!f.descricao.trim()) return toast.error('Informe a descrição da saída.')
    if (!(parseValor(f.valor) > 0)) return toast.error('Informe um valor maior que zero.')
    salvar.mutate()
  }
  function editar(s: Saida) {
    setF({ id: s.id, descricao: s.descricao, categoria: s.categoria ?? '', valor: String(s.valor).replace('.', ','), data: s.data, origem: s.origem, observacoes: s.observacoes ?? '' })
    window.scrollTo?.({ top: 0 })
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[400px_1fr] items-start">
      <section className="rounded-xl border p-4" style={CARD}>
        <h2 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#909098' }}>{f.id ? `Editar saída #${f.id}` : 'Nova saída'}</h2>
        <div className="space-y-3">
          <label className="text-xs text-zinc-400 space-y-1 block">Descrição
            <input className={fieldCls} style={FIELD} placeholder="Ex.: Papel sublimático, freelancer, frete…" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-zinc-400 space-y-1">Valor (R$)
              <input className={fieldCls + ' text-right'} style={FIELD} inputMode="decimal" placeholder="0,00" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />
            </label>
            <label className="text-xs text-zinc-400 space-y-1">Data
              <input className={fieldCls} style={FIELD} type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
            </label>
          </div>
          <label className="text-xs text-zinc-400 space-y-1 block">Categoria
            <input className={fieldCls} style={FIELD} list="cats-saida" placeholder="Escolha ou digite" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} />
            <datalist id="cats-saida">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          <div>
            <div className="text-xs text-zinc-400 mb-1">Esta saída é de qual fluxo?</div>
            <div className="flex rounded-lg border overflow-hidden" style={{ borderColor: '#303034' }}>
              {(['pedidos', 'orcamentos'] as OrigemFin[]).map((o) => (
                <button key={o} type="button" onClick={() => setF({ ...f, origem: o })} className="flex-1 py-2 text-xs font-semibold"
                  style={f.origem === o ? { background: ORIGEM_COR[o], color: '#0B0B0C' } : { background: '#151516', color: '#909098' }}>
                  {ORIGEM_LABEL[o]}
                </button>
              ))}
            </div>
          </div>
          <label className="text-xs text-zinc-400 space-y-1 block">Observações (opcional)
            <textarea className={fieldCls} style={FIELD} rows={2} value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} />
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={enviar} disabled={salvar.isPending} className="flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold disabled:opacity-60" style={{ background: '#E7B32C', color: '#0B0B0C' }}>
              {salvar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {f.id ? 'Salvar alterações' : 'Cadastrar saída'}
            </button>
            {f.id > 0 && <button type="button" onClick={() => setF(vazio())} className="rounded-lg border px-3 text-zinc-300" style={{ borderColor: '#303034' }} title="Cancelar edição"><X className="w-4 h-4" /></button>}
          </div>
        </div>
      </section>

      <section className="rounded-xl border p-4 min-w-0" style={CARD}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {(['todas', 'pedidos', 'orcamentos'] as const).map((o) => (
            <button key={o} type="button" onClick={() => setFiltroOrigem(o)} className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={filtroOrigem === o ? { background: o === 'todas' ? '#E7B32C' : ORIGEM_COR[o], color: '#0B0B0C', borderColor: 'transparent' } : { borderColor: '#303034', color: '#a1a1aa' }}>
              {o === 'todas' ? 'Todas' : ORIGEM_LABEL[o]}
            </button>
          ))}
          <input type="month" className={fieldCls + ' !w-auto ml-auto'} style={FIELD} value={mes} onChange={(e) => setMes(e.target.value)} title="Filtrar por mês" />
          {mes && <button type="button" onClick={() => setMes('')} className="text-xs text-zinc-400 hover:text-zinc-200">limpar</button>}
        </div>

        {isLoading ? <div className="text-sm" style={{ color: '#909098' }}>Carregando…</div> : !lista?.length ? (
          <p className="text-sm py-6 text-center" style={{ color: '#909098' }}>Nenhuma saída {filtroOrigem !== 'todas' || mes ? 'neste filtro' : 'cadastrada ainda'}.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs" style={{ color: '#909098' }}><th className="py-1.5 pr-3">Data</th><th className="pr-3">Descrição</th><th className="pr-3">Fluxo</th><th className="pr-3 text-right">Valor</th><th /></tr></thead>
                <tbody>
                  {lista.map((s) => (
                    <tr key={s.id} className="border-t" style={{ borderColor: '#303034' }}>
                      <td className="py-2 pr-3 text-zinc-300 whitespace-nowrap">{fmtData(s.data)}</td>
                      <td className="pr-3 text-zinc-100">{s.descricao}<div className="text-[11px]" style={{ color: '#909098' }}>{s.categoria || 'Sem categoria'}</div></td>
                      <td className="pr-3"><span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ color: ORIGEM_COR[s.origem], background: ORIGEM_COR[s.origem] + '1f' }}>{s.origem === 'pedidos' ? 'Pedidos' : 'Orçamentos'}</span></td>
                      <td className="pr-3 text-right font-semibold whitespace-nowrap" style={{ color: VERMELHO }}>−{brl(s.valor)}</td>
                      <td className="text-right whitespace-nowrap">
                        <button type="button" title="Editar" onClick={() => editar(s)} className="p-1.5 text-zinc-400 hover:text-white"><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" title="Excluir" onClick={() => { if (window.confirm(`Excluir a saída "${s.descricao}"?`)) excluir.mutate(s.id) }} className="p-1.5 text-zinc-500 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 pt-3 border-t flex justify-between text-sm" style={{ borderColor: '#303034' }}>
              <span style={{ color: '#909098' }}>{lista.length} lançamento(s)</span>
              <b style={{ color: VERMELHO }}>Total: −{brl(totalLista)}</b>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

/* ───────────────────────── Cobrança por cliente ───────────────────────── */
const EXTRA_KEY = 'cobrancaObs'

function CobrancaCliente() {
  const qc = useQueryClient()
  const [texto, setTexto] = useState('')
  const [escolhido, setEscolhido] = useState<ClienteSug | null>(null)
  const [mostrarPagos, setMostrarPagos] = useState(false)
  const [fora, setFora] = useState<Set<number>>(new Set()) // pedidos desmarcados da cobrança
  const [extra, setExtra] = useState(() => { try { return localStorage.getItem(EXTRA_KEY) ?? '' } catch { return '' } })

  const { data, isLoading, isError } = useQuery({
    queryKey: ['fin-cliente', escolhido?.nome, escolhido?.whatsapp],
    queryFn: () => financeiroService.cliente(escolhido!.nome, escolhido!.whatsapp),
    enabled: !!escolhido,
  })
  const marcar = useMutation({
    mutationFn: ({ id, pago }: { id: number; pago: boolean }) => financeiroService.marcarPago(id, pago),
    onSuccess: (_r, v) => {
      toast.success(v.pago ? 'Marcado como pago' : 'Marcado como a receber')
      qc.invalidateQueries({ queryKey: ['fin-cliente'] }); qc.invalidateQueries({ queryKey: ['fin-dashboard'] }); qc.invalidateQueries({ queryKey: ['orcamentos'] })
    },
    onError: (e) => toast.error(msgErro(e, 'Não consegui alterar o pagamento.')),
  })

  const pedidos: any[] = data?.pedidos ?? []
  const abertos = pedidos.filter((p) => p.em_aberto)
  const selecionados = abertos.filter((p) => !fora.has(p.id))
  const totalSel = selecionados.reduce((a, p) => a + p.valor, 0)
  const visiveis = mostrarPagos ? pedidos : abertos
  const linhas = selecionados.map((p) => ({ titulo: p.titulo, data: p.created_at, valor: p.valor, pago: false, status: p.status }))
  const nomeCliente = data?.cliente?.nome || escolhido?.nome || ''
  const mensagem = textoCobranca(nomeCliente, linhas, extra)

  function salvarExtra(v: string) { setExtra(v); try { localStorage.setItem(EXTRA_KEY, v) } catch { /* ignora */ } }
  function escolher(c: ClienteSug) { setEscolhido(c); setTexto(c.nome); setFora(new Set()) }
  async function copiar() {
    try { await navigator.clipboard.writeText(mensagem); toast.success('Mensagem copiada. É só colar no WhatsApp.') } catch { toast.error('Não consegui copiar.') }
  }
  function abrirWhats() {
    const fone = (escolhido?.whatsapp || data?.cliente?.whatsapp || '').replace(/\D/g, '')
    if (!fone) return toast.error('Este cliente não tem WhatsApp cadastrado.')
    const num = fone.startsWith('55') ? fone : '55' + fone
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(mensagem)}`, '_blank', 'noopener')
  }

  return (
    <div className="space-y-4 max-w-5xl">
      <section className="rounded-xl border p-4" style={CARD}>
        <h2 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#909098' }}>Escolha o cliente</h2>
        <ClienteBusca value={texto} onTexto={(t) => { setTexto(t); if (escolhido && t !== escolhido.nome) setEscolhido(null) }} onEscolher={escolher} placeholder="Digite o nome ou o telefone do cliente" />
        <p className="text-[11px] mt-2" style={{ color: '#909098' }}>A lista mostra clientes que já tiveram orçamento ou pedido. O sistema junta todos os pedidos do mesmo WhatsApp.</p>
      </section>

      {!escolhido && <p className="text-sm" style={{ color: '#909098' }}>Escolha um cliente para ver quanto ele tem em aberto.</p>}
      {escolhido && isLoading && <div className="text-sm" style={{ color: '#909098' }}><Loader2 className="w-4 h-4 animate-spin inline mr-1" /> Carregando…</div>}
      {escolhido && isError && <div className="text-sm text-red-400">Não consegui carregar os pedidos deste cliente.</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Em aberto" big={brl(data.resumo.em_aberto)} cor="#fb923c" sub={`${data.resumo.qtd_em_aberto} pedido(s) não pago(s)`} />
            <Kpi label="Já pago" big={brl(data.resumo.pago)} cor={VERDE} />
            <Kpi label="Total dos pedidos" big={brl(data.resumo.total)} sub={`${data.resumo.qtd_pedidos} pedido(s) · ${data.resumo.cancelados} cancelado(s)`} />
            <Kpi label="Orçamentos ainda em aberto" big={String(data.orcamentos_abertos.qtd)} cor={AMARELO} sub={`${brl(data.orcamentos_abertos.valor)} (não entram na cobrança)`} />
          </div>

          <section className="rounded-xl border p-4" style={CARD}>
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider mr-auto" style={{ color: '#909098' }}>Pedidos de {nomeCliente || 'cliente'}</h2>
              <label className="flex items-center gap-1.5 text-xs text-zinc-300"><input type="checkbox" checked={mostrarPagos} onChange={(e) => setMostrarPagos(e.target.checked)} /> Mostrar também os pagos</label>
            </div>
            {visiveis.length === 0 ? <p className="text-sm" style={{ color: '#909098' }}>Este cliente não tem pedidos em aberto. 🎉</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <tbody>
                    {visiveis.map((p) => {
                      const incluido = p.em_aberto && !fora.has(p.id)
                      return (
                        <tr key={p.id} className="border-t first:border-0" style={{ borderColor: '#303034', opacity: p.em_aberto && !incluido ? 0.5 : 1 }}>
                          <td className="py-2 pr-2 w-6">
                            {p.em_aberto && <input type="checkbox" checked={incluido} title="Incluir na cobrança"
                              onChange={() => setFora((f) => { const n = new Set(f); n.has(p.id) ? n.delete(p.id) : n.add(p.id); return n })} />}
                          </td>
                          <td className="py-2 pr-2 text-zinc-100">
                            <Link to={`/pedidos/${p.id}`} className="hover:underline">{p.titulo}</Link>
                            <div className="text-[11px]" style={{ color: '#909098' }}>
                              {fmtData((p.created_at || '').slice(0, 10))} · {PEDIDO_STATUS[p.status] ?? p.status}
                              {p.origem === 'orcamento' && ` · orçamento Nº ${String(p.orcamento_numero ?? '').padStart(4, '0')}`}
                            </div>
                          </td>
                          <td className="pr-2 text-right font-semibold whitespace-nowrap" style={{ color: p.pago ? VERDE : p.em_aberto ? '#fb923c' : '#909098' }}>{brl(p.valor)}</td>
                          <td className="text-right whitespace-nowrap">
                            {p.status === 'cancelado' || !(p.valor > 0) ? <span className="text-[11px]" style={{ color: '#909098' }}>{p.status === 'cancelado' ? 'cancelado' : 'sem valor'}</span> : p.pago ? (
                              <button type="button" disabled={marcar.isPending} onClick={() => marcar.mutate({ id: p.id, pago: false })} title="Clique para desfazer" className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold" style={{ color: VERDE, background: VERDE + '1f' }}><CheckCircle2 className="w-3 h-3" /> Pago</button>
                            ) : (
                              <button type="button" disabled={marcar.isPending} onClick={() => marcar.mutate({ id: p.id, pago: true })} title="Marcar como pago" className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold hover:bg-white/5" style={{ color: LARANJA, borderColor: LARANJA + '55' }}><Clock className="w-3 h-3" /> Marcar pago</button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {abertos.length > 0 && (
            <section className="rounded-xl border p-4" style={CARD}>
              <h2 className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#909098' }}>Enviar para o cliente</h2>
              <label className="text-xs text-zinc-400 space-y-1 block mb-3">Observação no final da mensagem (ex.: chave Pix) — fica salva
                <textarea className={fieldCls} style={FIELD} rows={2} placeholder="Ex.: Pix: 00.000.000/0001-00 (Camiseta Design)" value={extra} onChange={(e) => salvarExtra(e.target.value)} />
              </label>
              <pre className="whitespace-pre-wrap rounded-lg border p-3 text-sm text-zinc-200 mb-3" style={{ background: '#1D1D1F', borderColor: '#303034', fontFamily: 'inherit' }}>{selecionados.length ? mensagem : 'Marque pelo menos um pedido para montar a mensagem.'}</pre>
              <div className="flex flex-wrap items-center gap-2">
                <div className="mr-auto text-sm text-zinc-300">Total na cobrança: <b className="text-lg" style={{ color: '#fb923c' }}>{brl(totalSel)}</b></div>
                <button type="button" disabled={!selecionados.length} onClick={copiar} className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold text-zinc-200 disabled:opacity-50" style={{ borderColor: '#303034' }}><Copy className="w-4 h-4" /> Copiar mensagem</button>
                <button type="button" disabled={!selecionados.length} onClick={() => gerarPdfExtrato(nomeCliente, escolhido?.whatsapp || '', linhas, { total: data.resumo.total, pago: data.resumo.pago, em_aberto: totalSel }, extra)} className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold text-zinc-200 disabled:opacity-50" style={{ borderColor: '#303034' }}><Download className="w-4 h-4" /> PDF</button>
                <button type="button" disabled={!selecionados.length} onClick={abrirWhats} className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50" style={{ background: '#25D366', color: '#0B0B0C' }}><MessageCircle className="w-4 h-4" /> Abrir no WhatsApp</button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

/* ───────────────────────── Fluxo de Caixa Consolidado ───────────────────────── */
function FluxoCaixaTab() {
  const [periodo, setPeriodo] = useState('6m')

  const { data: dashPedidos, isLoading: l1 } = useQuery({
    queryKey: ['fin-dashboard', 'pedidos', periodo],
    queryFn: () => financeiroService.dashboard('pedidos', periodo),
  })
  const { data: dashOrc, isLoading: l2 } = useQuery({
    queryKey: ['fin-dashboard', 'orcamentos', periodo],
    queryFn: () => financeiroService.dashboard('orcamentos', periodo),
  })

  const loading = l1 || l2

  const mesesConsolidados = useMemo(() => {
    const mapa = new Map<string, { mes: string; faturado: number; recebido: number; saidas: number; saldo: number }>()
    for (const m of dashPedidos?.meses ?? []) {
      mapa.set(m.mes, {
        mes: m.mes,
        faturado: m.entradas,
        recebido: m.recebido,
        saidas: m.saidas,
        saldo: m.recebido - m.saidas,
      })
    }
    for (const m of dashOrc?.meses ?? []) {
      const atual = mapa.get(m.mes) ?? { mes: m.mes, faturado: 0, recebido: 0, saidas: 0, saldo: 0 }
      atual.faturado += m.entradas
      atual.recebido += m.recebido
      atual.saidas += m.saidas
      atual.saldo = atual.recebido - atual.saidas
      mapa.set(m.mes, atual)
    }
    return Array.from(mapa.values()).sort((a, b) => a.mes.localeCompare(b.mes))
  }, [dashPedidos, dashOrc])

  const totalRecebido = (dashPedidos?.resumo?.recebido ?? 0) + (dashOrc?.resumo?.recebido ?? 0)
  const totalAReceber = (dashPedidos?.resumo?.a_receber ?? 0) + (dashOrc?.resumo?.a_receber ?? 0)
  const totalSaidas = (dashPedidos?.resumo?.saidas ?? 0) + (dashOrc?.resumo?.saidas ?? 0)
  const saldoCaixa = totalRecebido - totalSaidas

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">Fluxo de Caixa Consolidado</h2>
          <p className="text-xs text-zinc-400">Soma real de entradas recebidas e saídas registradas (pedidos normais + orçamentos).</p>
        </div>
        <select className={fieldCls + ' !w-auto'} style={FIELD} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          {PERIODOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-zinc-400"><Loader2 className="w-4 h-4 animate-spin inline mr-1" /> Carregando fluxo de caixa...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Total Recebido" big={brl(totalRecebido)} cor={VERDE} sub="Entradas efetivas em caixa" />
            <Kpi label="Total de Saídas" big={brl(totalSaidas)} cor={VERMELHO} sub="Despesas registradas" />
            <Kpi label="Saldo Líquido em Caixa" big={brl(saldoCaixa)} cor={saldoCaixa >= 0 ? VERDE : VERMELHO} sub="Recebido − Saídas" />
            <Kpi label="A Receber (Previsão)" big={brl(totalAReceber)} cor={AMARELO} sub="Valores em aberto de clientes" />
          </div>

          <section className="rounded-xl border p-4" style={CARD}>
            <h3 className="text-xs font-bold uppercase tracking-wider mb-3 text-zinc-400">Evolução Mensal do Caixa</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-xs text-zinc-400 border-b border-[#262626]">
                    <th className="py-2 pr-3">Mês</th>
                    <th className="py-2 pr-3 text-right">Faturado</th>
                    <th className="py-2 pr-3 text-right">Recebido</th>
                    <th className="py-2 pr-3 text-right">Saídas</th>
                    <th className="py-2 text-right">Saldo do Mês</th>
                  </tr>
                </thead>
                <tbody>
                  {mesesConsolidados.map((m) => (
                    <tr key={m.mes} className="border-t border-[#222226]">
                      <td className="py-2.5 pr-3 font-medium text-zinc-200">{m.mes}</td>
                      <td className="py-2.5 pr-3 text-right text-zinc-300">{brl(m.faturado)}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold" style={{ color: VERDE }}>{brl(m.recebido)}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold" style={{ color: VERMELHO }}>−{brl(m.saidas)}</td>
                      <td className="py-2.5 text-right font-bold" style={{ color: m.saldo >= 0 ? VERDE : VERMELHO }}>{brl(m.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
