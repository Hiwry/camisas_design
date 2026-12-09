import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import {
  Building2,
  Edit3,
  ExternalLink,
  Factory,
  History,
  Mail,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { clientesService, financeiroService } from '@/services/api'
import { ClienteRegistro, TipoCliente } from '@/types/pedidoModulo'
import ConfeccoesPage from '@/pages/ConfeccoesPage'
import ClienteBusca, { type ClienteSug } from '@/components/ClienteBusca'
import { brl, fmtData } from '@/lib/pdfOrcamento'

export type ClientesTab = 'clientes_finais' | 'empresas' | 'confeccoes' | 'historico'

const VALID_TABS: ClientesTab[] = ['clientes_finais', 'empresas', 'confeccoes', 'historico']

interface ClienteCompleto extends ClienteRegistro {
  observacoes?: string
  pedidos_count?: number
  created_at?: string
}

const PEDIDO_STATUS: Record<string, string> = {
  aguardando_briefing: 'Aguardando briefing',
  em_producao: 'Em produção',
  aguardando_aprovacao: 'Aguardando aprovação',
  aprovado: 'Aprovado',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
}

export default function ClientesCentralPage({
  defaultTab = 'clientes_finais',
}: {
  defaultTab?: ClientesTab
} = {}) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const abaParam = searchParams.get('aba') as ClientesTab | null
  const [tab, setTab] = useState<ClientesTab>(
    abaParam && VALID_TABS.includes(abaParam) ? abaParam : defaultTab
  )
  const [busca, setBusca] = useState('')

  // Modal de criar/editar cliente
  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<ClienteCompleto | null>(null)
  const [form, setForm] = useState({
    nome: '',
    whatsapp: '',
    cpf_cnpj: '',
    email: '',
    endereco: '',
    tipo_cliente: 'consumidor_final' as TipoCliente,
    observacoes: '',
  })

  // Histórico de atendimento
  const [histTexto, setHistTexto] = useState('')
  const [histCliente, setHistCliente] = useState<ClienteSug | null>(null)

  useEffect(() => {
    if (abaParam && VALID_TABS.includes(abaParam)) {
      setTab(abaParam)
    }
    if (searchParams.get('novo') === '1') {
      abrirNovo('consumidor_final')
    }
  }, [abaParam, searchParams])

  function selectTab(next: ClientesTab) {
    setTab(next)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('novo')
    if (next === 'clientes_finais') nextParams.delete('aba')
    else nextParams.set('aba', next)
    setSearchParams(nextParams, { replace: true })
  }

  const { data: todosClientes = [], isLoading } = useQuery<ClienteCompleto[]>({
    queryKey: ['clientes-diretorio'],
    queryFn: () => clientesService.listar(undefined, { completo: true }),
    enabled: tab === 'clientes_finais' || tab === 'empresas',
  })

  const { data: historicoData, isLoading: loadingHistorico } = useQuery({
    queryKey: ['cliente-historico', histCliente?.nome, histCliente?.whatsapp],
    queryFn: () => financeiroService.cliente(histCliente!.nome, histCliente!.whatsapp),
    enabled: tab === 'historico' && !!histCliente,
  })

  const salvarCliente = useMutation({
    mutationFn: () => {
      const payload = {
        nome: form.nome.trim(),
        whatsapp: form.whatsapp.trim() || null,
        cpf_cnpj: form.cpf_cnpj.trim() || null,
        email: form.email.trim() || null,
        endereco: form.endereco.trim() || null,
        tipo_cliente: form.tipo_cliente,
        observacoes: form.observacoes.trim() || null,
      }
      return editando?.id
        ? clientesService.atualizar(editando.id, payload)
        : clientesService.criar(payload)
    },
    onSuccess: () => {
      toast.success(editando ? 'Cadastro atualizado!' : 'Cliente cadastrado!')
      qc.invalidateQueries({ queryKey: ['clientes-diretorio'] })
      qc.invalidateQueries({ queryKey: ['clientes-busca'] })
      setModalOpen(false)
      setEditando(null)
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao salvar cadastro.'),
  })

  function abrirNovo(tipo: TipoCliente) {
    setEditando(null)
    setForm({
      nome: '',
      whatsapp: '',
      cpf_cnpj: '',
      email: '',
      endereco: '',
      tipo_cliente: tipo,
      observacoes: '',
    })
    setModalOpen(true)
  }

  function abrirEdicao(c: ClienteCompleto) {
    setEditando(c)
    setForm({
      nome: c.nome || '',
      whatsapp: c.whatsapp || '',
      cpf_cnpj: c.cpf_cnpj || '',
      email: c.email || '',
      endereco: c.endereco || '',
      tipo_cliente: c.tipo_cliente || 'consumidor_final',
      observacoes: c.observacoes || '',
    })
    setModalOpen(true)
  }

  function verHistorico(c: ClienteCompleto) {
    setHistCliente({
      nome: c.nome,
      whatsapp: c.whatsapp || '',
      orcamentos: 0,
      pedidos: c.pedidos_count ?? 0,
      ultimo: null,
    })
    setHistTexto(c.nome)
    selectTab('historico')
  }

  const listaFiltrada = useMemo(() => {
    const tipoAlvo: TipoCliente = tab === 'empresas' ? 'empresa' : 'consumidor_final'
    const q = busca.trim().toLowerCase()
    return todosClientes.filter((c) => {
      if (c.tipo_cliente !== tipoAlvo) return false
      if (!q) return true
      return (
        c.nome.toLowerCase().includes(q) ||
        (c.whatsapp || '').toLowerCase().includes(q) ||
        (c.cpf_cnpj || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      )
    })
  }, [todosClientes, tab, busca])

  const tabs: Array<{ id: ClientesTab; label: string; icon: typeof Users }> = [
    { id: 'clientes_finais', label: 'Clientes finais', icon: User },
    { id: 'empresas', label: 'Empresas', icon: Building2 },
    { id: 'confeccoes', label: 'Confecções parceiras', icon: Factory },
    { id: 'historico', label: 'Histórico de atendimento', icon: History },
  ]

  return (
    <div className="min-h-screen bg-[#080808] text-white p-4 sm:p-6 space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#171717] border border-[#262626] flex-shrink-0">
            <Users className="w-4 h-4 text-[#FFC400]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Clientes e Confecções Parceiras
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Central de cadastros comerciais, parceiros B2B e histórico completo de atendimentos.
            </p>
          </div>
        </div>

        {(tab === 'clientes_finais' || tab === 'empresas') && (
          <button
            type="button"
            onClick={() => abrirNovo(tab === 'empresas' ? 'empresa' : 'consumidor_final')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-extrabold hover:bg-[#ffd033]"
          >
            <UserPlus className="w-4 h-4" />
            <span>{tab === 'empresas' ? 'Nova Empresa' : 'Novo Cliente'}</span>
          </button>
        )}
      </div>

      {/* Abas */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#222226]">
        {tabs.map((t) => {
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

      {/* ── Aba: Clientes Finais / Empresas ── */}
      {(tab === 'clientes_finais' || tab === 'empresas') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={
                  tab === 'empresas'
                    ? 'Buscar empresa por razão social, CNPJ, WhatsApp...'
                    : 'Buscar cliente por nome, CPF, WhatsApp, e-mail...'
                }
                className="w-full rounded-lg border border-[#262626] bg-[#171717] pl-9 pr-8 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <span className="text-xs text-zinc-500">
              {listaFiltrada.length} registro{listaFiltrada.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-zinc-400">Carregando cadastros...</div>
            ) : listaFiltrada.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-semibold text-white">
                  Nenhum cadastro encontrado em {tab === 'empresas' ? 'Empresas' : 'Clientes finais'}
                </p>
                <p className="text-xs text-zinc-400">
                  Cadastre manualmente ou crie um pedido para registrar clientes automaticamente.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[780px]">
                  <thead className="bg-[#111113] text-[10px] uppercase tracking-wider text-zinc-400 border-b border-[#262626]">
                    <tr>
                      <th className="px-4 py-3">Nome / Razão Social</th>
                      <th className="px-4 py-3">WhatsApp</th>
                      <th className="px-4 py-3">CPF / CNPJ</th>
                      <th className="px-4 py-3">E-mail / Endereço</th>
                      <th className="px-4 py-3 text-center">Pedidos</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222226]">
                    {listaFiltrada.map((c) => (
                      <tr key={c.id || c.nome} className="hover:bg-[#1c1c20] transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{c.nome}</p>
                          {c.observacoes && (
                            <p className="text-[11px] text-zinc-500 truncate max-w-[240px]">
                              {c.observacoes}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-zinc-300">
                          {c.whatsapp ? (
                            <span className="inline-flex items-center gap-1">
                              <MessageCircle className="w-3.5 h-3.5 text-zinc-500" />
                              {c.whatsapp}
                            </span>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-zinc-300">
                          {c.cpf_cnpj || <span className="text-zinc-600">—</span>}
                        </td>
                        <td className="px-4 py-3 text-zinc-400 max-w-[240px]">
                          {c.email && (
                            <div className="flex items-center gap-1 truncate">
                              <Mail className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{c.email}</span>
                            </div>
                          )}
                          {c.endereco && (
                            <div className="flex items-center gap-1 truncate text-[11px] text-zinc-500">
                              <MapPin className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{c.endereco}</span>
                            </div>
                          )}
                          {!c.email && !c.endereco && <span className="text-zinc-600">—</span>}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#222226] text-zinc-200 font-bold">
                            {c.pedidos_count ?? 0}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => verHistorico(c)}
                              className="px-2.5 py-1 rounded-md bg-[#222226] text-zinc-200 hover:text-[#FFC400] text-[11px] font-semibold"
                              title="Ver histórico de atendimento"
                            >
                              Histórico
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirEdicao(c)}
                              className="p-1.5 rounded-md bg-[#222226] text-zinc-300 hover:text-white"
                              title="Editar cadastro"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate('/pedidos/novo')}
                              className="p-1.5 rounded-md bg-[#FFC400]/15 text-[#FFC400] hover:bg-[#FFC400]/25"
                              title="Novo pedido"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Aba: Confecções Parceiras ── */}
      {tab === 'confeccoes' && <ConfeccoesPage embedded />}

      {/* ── Aba: Histórico de Atendimento ── */}
      {tab === 'historico' && (
        <div className="space-y-4 max-w-5xl">
          <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Selecionar cliente ou confecção
            </h2>
            <ClienteBusca
              value={histTexto}
              onTexto={(t) => {
                setHistTexto(t)
                if (histCliente && t !== histCliente.nome) setHistCliente(null)
              }}
              onEscolher={(c) => {
                setHistCliente(c)
                setHistTexto(c.nome)
              }}
              placeholder="Digite o nome, CPF/CNPJ ou WhatsApp do cliente..."
            />
            <p className="text-[11px] text-zinc-500">
              Agrupa automaticamente todos os pedidos e orçamentos vinculados ao WhatsApp ou nome do cliente.
            </p>
          </div>

          {!histCliente ? (
            <div className="rounded-2xl border border-[#262626] bg-[#171717] p-8 text-center text-xs text-zinc-400">
              Selecione um cliente acima (ou clique em "Histórico" em qualquer cadastro) para visualizar os atendimentos.
            </div>
          ) : loadingHistorico ? (
            <div className="rounded-2xl border border-[#262626] bg-[#171717] p-8 text-center text-xs text-zinc-400">
              Carregando histórico de atendimento...
            </div>
          ) : historicoData ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#262626] bg-[#171717] p-3.5">
                  <p className="text-[11px] text-zinc-400">Total em pedidos</p>
                  <p className="text-lg font-black text-white mt-0.5">
                    {brl(historicoData.resumo?.total ?? 0)}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {historicoData.resumo?.qtd_pedidos ?? 0} pedido(s)
                  </p>
                </div>
                <div className="rounded-xl border border-[#262626] bg-[#171717] p-3.5">
                  <p className="text-[11px] text-zinc-400">Já pago</p>
                  <p className="text-lg font-black text-emerald-400 mt-0.5">
                    {brl(historicoData.resumo?.pago ?? 0)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#262626] bg-[#171717] p-3.5">
                  <p className="text-[11px] text-zinc-400">Em aberto</p>
                  <p className="text-lg font-black text-amber-400 mt-0.5">
                    {brl(historicoData.resumo?.em_aberto ?? 0)}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {historicoData.resumo?.qtd_em_aberto ?? 0} pendente(s)
                  </p>
                </div>
                <div className="rounded-xl border border-[#262626] bg-[#171717] p-3.5">
                  <p className="text-[11px] text-zinc-400">Orçamentos em aberto</p>
                  <p className="text-lg font-black text-[#FFC400] mt-0.5">
                    {historicoData.orcamentos_abertos?.qtd ?? 0}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {brl(historicoData.orcamentos_abertos?.valor ?? 0)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#242428] flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Atendimentos e Pedidos de {histCliente.nome}
                  </h3>
                  <Link
                    to="/financeiro?aba=receber"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFC400] hover:underline"
                  >
                    <span>Cobrança financeira</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>

                {!(historicoData.pedidos?.length) ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    Nenhum pedido registrado para este cliente ainda.
                  </div>
                ) : (
                  <div className="divide-y divide-[#222226]">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {historicoData.pedidos.map((p: any) => (
                      <div key={p.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/pedidos/${p.id}`}
                            className="text-sm font-semibold text-white hover:text-[#FFC400] transition-colors"
                          >
                            #{p.id} · {p.titulo}
                          </Link>
                          <p className="text-[11px] text-zinc-400">
                            {fmtData((p.created_at || '').slice(0, 10))} · {PEDIDO_STATUS[p.status] ?? p.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-white">{brl(p.valor)}</span>
                          <span
                            className={clsx(
                              'px-2 py-0.5 rounded-full text-[11px] font-bold',
                              p.pago
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : p.em_aberto
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-zinc-800 text-zinc-400'
                            )}
                          >
                            {p.pago ? 'Pago' : p.em_aberto ? 'Em aberto' : 'Sem cobrança'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* ── Modal Criar / Editar Cliente ── */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setModalOpen(false)}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#262626] bg-[#171717] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#262626]">
              <h3 className="text-sm font-bold text-white">
                {editando ? 'Editar Cadastro' : 'Novo Cadastro de Cliente'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!form.nome.trim()) return toast.error('Informe o nome ou razão social.')
                salvarCliente.mutate()
              }}
              className="p-5 space-y-3"
            >
              <div>
                <label className="label">Nome / Razão Social *</label>
                <input
                  required
                  className="input"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Tipo</label>
                  <select
                    className="input"
                    value={form.tipo_cliente}
                    onChange={(e) => setForm({ ...form, tipo_cliente: e.target.value as TipoCliente })}
                  >
                    <option value="consumidor_final">Cliente Final</option>
                    <option value="empresa">Empresa</option>
                    <option value="confeccao_parceira">Confecção Parceira</option>
                  </select>
                </div>
                <div>
                  <label className="label">WhatsApp</label>
                  <input
                    className="input"
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="(00) 00000-0000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">CPF / CNPJ</label>
                  <input
                    className="input"
                    value={form.cpf_cnpj}
                    onChange={(e) => setForm({ ...form, cpf_cnpj: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">E-mail</label>
                  <input
                    type="email"
                    className="input"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="label">Endereço</label>
                <input
                  className="input"
                  value={form.endereco}
                  onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                />
              </div>

              <div>
                <label className="label">Observações</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={form.observacoes}
                  onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary flex-1 text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvarCliente.isPending}
                  className="btn-primary flex-1 text-xs font-bold"
                >
                  {salvarCliente.isPending ? 'Salvando...' : 'Salvar Cadastro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
