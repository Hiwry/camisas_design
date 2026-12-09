import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tabelaPrecosService } from '@/services/api'
import { TabelaPrecoRegra, TabelaPrecoServico } from '@/types/pedidoModulo'
import { brlMoney } from '@/lib/pedidoDocumentos'
import toast from 'react-hot-toast'
import { Copy, Edit3, Plus, Power, Tag, Trash2, X } from 'lucide-react'

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function TabelaPrecosPage() {
  const qc = useQueryClient()
  const [servicoSelId, setServicoSelId] = useState<number | null>(null)
  const [filtroPublico, setFiltroPublico] = useState<string>('todos')

  const [modalServico, setModalServico] = useState(false)
  const [srvNome, setSrvNome] = useState('')
  const [srvDesc, setSrvDesc] = useState('')
  const [srvMin, setSrvMin] = useState('1')
  const [srvUrgTipo, setSrvUrgTipo] = useState<'percentual' | 'valor'>('percentual')
  const [srvUrgVal, setSrvUrgVal] = useState('0')

  const [modalRegra, setModalRegra] = useState<{ editando?: TabelaPrecoRegra } | null>(null)
  const [rNome, setRNome] = useState('')
  const [rTipo, setRTipo] = useState<TabelaPrecoRegra['tipo_regra']>('faixa_quantidade')
  const [rPublico, setRPublico] = useState<TabelaPrecoRegra['publico']>('padrao')
  const [rTecido, setRTecido] = useState('')
  const [rModelo, setRModelo] = useState('')
  const [rTamanho, setRTamanho] = useState('')
  const [rVariante, setRVariante] = useState('')
  const [rMin, setRMin] = useState('1')
  const [rMax, setRMax] = useState('')
  const [rPreco, setRPreco] = useState('')
  const [rCusto, setRCusto] = useState('')
  const [rAdicCor, setRAdicCor] = useState('0')
  const [rPrecoCamisa, setRPrecoCamisa] = useState('')
  const [rSobConsulta, setRSobConsulta] = useState(false)

  const [modalDuplicar, setModalDuplicar] = useState(false)
  const [dupOrigem, setDupOrigem] = useState('padrao')
  const [dupDestino, setDupDestino] = useState('confeccao_parceira')
  const [dupAjuste, setDupAjuste] = useState('-10')

  const { data: servicos = [], isLoading } = useQuery<TabelaPrecoServico[]>({
    queryKey: ['tabela-precos'],
    queryFn: tabelaPrecosService.listar,
  })

  const servicoAtual = useMemo(
    () => servicos.find((s) => s.id === servicoSelId) || servicos[0] || null,
    [servicos, servicoSelId]
  )

  const refresh = () => qc.invalidateQueries({ queryKey: ['tabela-precos'] })

  const criarServicoMut = useMutation({
    mutationFn: () =>
      tabelaPrecosService.criarServico({
        nome: srvNome,
        descricao: srvDesc || null,
        quantidade_minima: parseInt(srvMin || '1', 10) || 1,
        adicional_urgencia_tipo: srvUrgTipo,
        adicional_urgencia_valor: parseFloat(srvUrgVal || '0') || 0,
      }),
    onSuccess: (s) => {
      toast.success('Serviço criado!')
      setServicoSelId(s.id)
      setModalServico(false)
      setSrvNome('')
      setSrvDesc('')
      refresh()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao criar serviço.'),
  })

  const atualizarServicoUrgMut = useMutation({
    mutationFn: (vars: { id: number; data: Record<string, unknown> }) =>
      tabelaPrecosService.atualizarServico(vars.id, vars.data),
    onSuccess: () => {
      toast.success('Configuração do serviço salva!')
      refresh()
    },
  })

  const salvarRegraMut = useMutation({
    mutationFn: () => {
      if (!servicoAtual) throw new Error('Selecione um serviço.')
      const payload = {
        servico_id: servicoAtual.id,
        nome_regra: rNome,
        tipo_regra: rTipo,
        publico: rPublico,
        tecido: rTecido || null,
        modelo: rModelo || null,
        tamanho: rTamanho || null,
        variante: rVariante || null,
        qtd_min: parseInt(rMin || '1', 10) || 1,
        qtd_max: rMax.trim() === '' ? null : parseInt(rMax, 10),
        preco_unitario: rSobConsulta || rPreco.trim() === '' ? null : parseFloat(rPreco),
        custo_unitario: rCusto.trim() === '' ? null : parseFloat(rCusto),
        adicional_por_cor: parseFloat(rAdicCor || '0') || 0,
        preco_com_camisa: rPrecoCamisa.trim() === '' ? null : parseFloat(rPrecoCamisa),
        sob_consulta: rSobConsulta,
      }
      return modalRegra?.editando
        ? tabelaPrecosService.atualizarRegra(modalRegra.editando.id, payload)
        : tabelaPrecosService.criarRegra(payload)
    },
    onSuccess: () => {
      toast.success('Regra salva com sucesso!')
      setModalRegra(null)
      refresh()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao salvar regra.'),
  })

  const toggleRegraMut = useMutation({
    mutationFn: (id: number) => tabelaPrecosService.toggleRegra(id),
    onSuccess: () => refresh(),
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Conflito ao ativar regra.'),
  })

  const excluirRegraMut = useMutation({
    mutationFn: (id: number) => tabelaPrecosService.excluirRegra(id),
    onSuccess: () => {
      toast.success('Regra removida.')
      refresh()
    },
  })

  const duplicarMut = useMutation({
    mutationFn: () =>
      tabelaPrecosService.duplicarTabela({
        servico_id: servicoAtual!.id,
        publico_origem: dupOrigem,
        publico_destino: dupDestino,
        ajuste_percentual: parseFloat(dupAjuste || '0') || 0,
      }),
    onSuccess: (res) => {
      toast.success(res.message || 'Tabela duplicada!')
      setModalDuplicar(false)
      refresh()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao duplicar tabela.'),
  })

  function abrirModalRegra(editando?: TabelaPrecoRegra) {
    if (editando) {
      setRNome(editando.nome_regra)
      setRTipo(editando.tipo_regra)
      setRPublico(editando.publico)
      setRTecido(editando.tecido || '')
      setRModelo(editando.modelo || '')
      setRTamanho(editando.tamanho || '')
      setRVariante(editando.variante || '')
      setRMin(String(editando.qtd_min))
      setRMax(editando.qtd_max !== null ? String(editando.qtd_max) : '')
      setRPreco(editando.preco_unitario !== null ? String(editando.preco_unitario) : '')
      setRCusto(editando.custo_unitario !== null && editando.custo_unitario !== undefined ? String(editando.custo_unitario) : '')
      setRAdicCor(String(editando.adicional_por_cor || 0))
      setRPrecoCamisa(editando.preco_com_camisa !== null ? String(editando.preco_com_camisa) : '')
      setRSobConsulta(editando.sob_consulta)
      setModalRegra({ editando })
    } else {
      setRNome('')
      setRTipo('faixa_quantidade')
      setRPublico('padrao')
      setRTecido('')
      setRModelo('')
      setRTamanho('')
      setRVariante('')
      setRMin('1')
      setRMax('')
      setRPreco('')
      setRCusto('')
      setRAdicCor('0')
      setRPrecoCamisa('')
      setRSobConsulta(false)
      setModalRegra({})
    }
  }

  const regrasFiltradas = (servicoAtual?.regras || []).filter(
    (r) => filtroPublico === 'todos' || r.publico === filtroPublico
  )

  return (
    <div className="min-h-screen bg-[#080808] text-white p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#FFC400]" />
            <h1 className="text-xl font-bold text-white">Gerenciamento da Tabela de Preços</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Configure preços, faixas sem sobreposição, custos internos, urgência e tabelas por público (varejo, atacado, confecções parceiras).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalServico(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-extrabold hover:bg-[#ffd033]"
        >
          <Plus className="w-4 h-4" /> Novo Serviço
        </button>
      </div>

      {isLoading ? (
        <div className="text-xs text-zinc-400">Carregando tabela de preços...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Lista de Serviços */}
          <aside className="lg:col-span-3 rounded-2xl border border-[#262626] bg-[#171717] p-3 space-y-1">
            <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Serviços ({servicos.length})</p>
            {servicos.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setServicoSelId(s.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors flex items-center justify-between ${
                  servicoAtual?.id === s.id
                    ? 'bg-[#FFC400] text-[#080808] font-bold'
                    : 'text-zinc-300 hover:bg-[#222]'
                }`}
              >
                <span className="truncate">{s.nome}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  servicoAtual?.id === s.id ? 'bg-[#080808]/20 text-[#080808]' : 'bg-[#222] text-zinc-400'
                }`}>
                  {s.regras?.length || 0}
                </span>
              </button>
            ))}
          </aside>

          {/* Regras do Serviço Selecionado */}
          <div className="lg:col-span-9 space-y-4">
            {servicoAtual && (
              <>
                <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">{servicoAtual.nome}</h2>
                    <p className="text-xs text-zinc-400">{servicoAtual.descricao || servicoAtual.codigo}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-zinc-300">
                      <span>Qtd mínima: <strong>{servicoAtual.quantidade_minima}</strong></span>
                      <span>· Urgência: <strong>{servicoAtual.adicional_urgencia_valor}{servicoAtual.adicional_urgencia_tipo === 'percentual' ? '%' : ' R$'}</strong></span>
                      <button
                        type="button"
                        onClick={() =>
                          atualizarServicoUrgMut.mutate({
                            id: servicoAtual.id,
                            data: { ativo: !servicoAtual.ativo },
                          })
                        }
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          servicoAtual.ativo ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {servicoAtual.ativo ? 'Ativo' : 'Inativo'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={filtroPublico}
                      onChange={(e) => setFiltroPublico(e.target.value)}
                      className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="todos">Todos os públicos</option>
                      <option value="padrao">Padrão</option>
                      <option value="varejo">Varejo</option>
                      <option value="atacado">Atacado</option>
                      <option value="confeccao_parceira">Confecções Parceiras</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setModalDuplicar(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1f1f1f] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
                    >
                      <Copy className="w-3.5 h-3.5" /> Duplicar Tabela
                    </button>

                    <button
                      type="button"
                      onClick={() => abrirModalRegra()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-bold hover:bg-[#ffd033]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Nova Regra
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
                  {regrasFiltradas.length === 0 ? (
                    <div className="p-8 text-center text-xs text-zinc-400">
                      Nenhuma regra cadastrada para este filtro. Serviços sem tabela usam preço manual no pedido ou você pode criar regras acima.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs min-w-[780px]">
                        <thead className="bg-[#111] text-[10px] uppercase text-zinc-400 border-b border-[#262626]">
                          <tr>
                            <th className="px-3.5 py-3">Regra / Tipo</th>
                            <th className="px-3.5 py-3">Público</th>
                            <th className="px-3.5 py-3">Atributos</th>
                            <th className="px-3.5 py-3 text-center">Faixa Qtd</th>
                            <th className="px-3.5 py-3 text-right">Preço Unit.</th>
                            <th className="px-3.5 py-3 text-right">Custo Int.</th>
                            <th className="px-3.5 py-3 text-center">Status</th>
                            <th className="px-3.5 py-3 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#222]">
                          {regrasFiltradas.map((r) => (
                            <tr key={r.id} className={!r.ativo ? 'opacity-50' : ''}>
                              <td className="px-3.5 py-2.5">
                                <p className="font-bold text-white">{r.nome_regra}</p>
                                <p className="text-[10px] text-zinc-400">{r.tipo_regra}{r.adicional_por_cor > 0 ? ` · +${brlMoney(r.adicional_por_cor)}/cor` : ''}</p>
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span className="px-2 py-0.5 rounded bg-[#222] text-[10px] text-zinc-200">{r.publico}</span>
                              </td>
                              <td className="px-3.5 py-2.5 text-[11px] text-zinc-300">
                                {[r.variante, r.tecido, r.modelo, r.tamanho].filter(Boolean).join(' · ') || 'Geral'}
                              </td>
                              <td className="px-3.5 py-2.5 text-center font-mono text-zinc-200">
                                {r.qtd_min} a {r.qtd_max ?? '∞'}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-bold text-[#FFC400]">
                                {r.sob_consulta || r.preco_unitario === null ? 'Sob consulta' : brlMoney(r.preco_unitario)}
                                {r.preco_com_camisa !== null && (
                                  <span className="block text-[10px] text-zinc-400">c/ camisa: {brlMoney(r.preco_com_camisa)}</span>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 text-right text-zinc-300">
                                {r.custo_unitario !== null && r.custo_unitario !== undefined ? brlMoney(r.custo_unitario) : '—'}
                              </td>
                              <td className="px-3.5 py-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => toggleRegraMut.mutate(r.id)}
                                  className={`p-1 rounded ${r.ativo ? 'text-emerald-400' : 'text-zinc-500'}`}
                                  title={r.ativo ? 'Desativar' : 'Ativar'}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </button>
                              </td>
                              <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                <button type="button" onClick={() => abrirModalRegra(r)} className="p-1.5 text-zinc-300 hover:text-white">
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button type="button" onClick={() => excluirRegraMut.mutate(r.id)} className="p-1.5 text-zinc-500 hover:text-red-400">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Regra */}
      {modalRegra && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setModalRegra(null)}>
          <div className="w-full max-w-lg rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#262626]">
              <h3 className="text-sm font-bold text-white">{modalRegra.editando ? 'Editar Regra' : 'Nova Regra de Preço'}</h3>
              <button type="button" onClick={() => setModalRegra(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Nome da Regra *</label>
                <input value={rNome} onChange={(e) => setRNome(e.target.value)} placeholder="Ex: 51 a 100 peças" className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">Tipo de Regra</label>
                  <select value={rTipo} onChange={(e) => setRTipo(e.target.value as any)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-white">
                    <option value="faixa_quantidade">Faixa de Quantidade</option>
                    <option value="camisa_lisa">Camisa Lisa</option>
                    <option value="serigrafia_faixa">Faixa de Serigrafia</option>
                    <option value="estampa_localizada">Estampa Localizada</option>
                    <option value="adicional_tecido">Adicional por Tecido</option>
                    <option value="adicional_modelo">Adicional por Modelo</option>
                    <option value="adicional_tamanho">Adicional por Tamanho</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Público</label>
                  <select value={rPublico} onChange={(e) => setRPublico(e.target.value as any)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-white">
                    <option value="padrao">Padrão</option>
                    <option value="varejo">Varejo</option>
                    <option value="atacado">Atacado</option>
                    <option value="confeccao_parceira">Confecção Parceira</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input value={rTecido} onChange={(e) => setRTecido(e.target.value)} placeholder="Tecido (opc)" className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                <input value={rModelo} onChange={(e) => setRModelo(e.target.value)} placeholder="Modelo (opc)" className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                <input value={rTamanho} onChange={(e) => setRTamanho(e.target.value)} placeholder="Tam. (opc)" className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                <input value={rVariante} onChange={(e) => setRVariante(e.target.value)} placeholder="Variante (opc)" className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1">Qtd Mín *</label>
                  <input type="number" min={1} value={rMin} onChange={(e) => setRMin(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Qtd Máx (vazio = ∞)</label>
                  <input type="number" min={1} value={rMax} onChange={(e) => setRMax(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Preço Unit. (R$)</label>
                  <input type="number" step="0.01" disabled={rSobConsulta} value={rPreco} onChange={(e) => setRPreco(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white disabled:opacity-40" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Custo Int. (R$)</label>
                  <input type="number" step="0.01" value={rCusto} onChange={(e) => setRCusto(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1">Adicional por cor (Serigrafia)</label>
                  <input type="number" step="0.01" value={rAdicCor} onChange={(e) => setRAdicCor(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Preço c/ camisa branca (Localizada)</label>
                  <input type="number" step="0.01" value={rPrecoCamisa} onChange={(e) => setRPrecoCamisa(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input type="checkbox" checked={rSobConsulta} onChange={(e) => setRSobConsulta(e.target.checked)} className="accent-[#FFC400]" />
                Marcar como "Sob consulta" (exige preço manual no pedido)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalRegra(null)} className="px-4 py-2 rounded-lg border border-[#2c2c2c] text-zinc-300">Cancelar</button>
                <button type="button" onClick={() => salvarRegraMut.mutate()} className="px-4 py-2 rounded-lg bg-[#FFC400] text-[#080808] font-bold">
                  {salvarRegraMut.isPending ? 'Salvando...' : 'Salvar Regra'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Novo Serviço */}
      {modalServico && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80" onClick={() => setModalServico(false)}>
          <div className="w-full max-w-md rounded-2xl border border-[#262626] bg-[#171717] p-5 space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Novo Serviço na Tabela</h3>
            <input value={srvNome} onChange={(e) => setSrvNome(e.target.value)} placeholder="Nome do serviço *" className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-white" />
            <input value={srvDesc} onChange={(e) => setSrvDesc(e.target.value)} placeholder="Descrição breve" className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-white" />
            <div className="grid grid-cols-3 gap-2">
              <div><label className="text-zinc-400">Qtd Mín.</label><input type="number" min={1} value={srvMin} onChange={(e) => setSrvMin(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" /></div>
              <div><label className="text-zinc-400">Urgência</label><select value={srvUrgTipo} onChange={(e) => setSrvUrgTipo(e.target.value as any)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1.5 text-white"><option value="percentual">%</option><option value="valor">R$</option></select></div>
              <div><label className="text-zinc-400">Valor Urg.</label><input type="number" step="0.01" value={srvUrgVal} onChange={(e) => setSrvUrgVal(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalServico(false)} className="px-4 py-2 rounded-lg border border-[#2c2c2c]">Cancelar</button>
              <button type="button" onClick={() => criarServicoMut.mutate()} className="px-4 py-2 rounded-lg bg-[#FFC400] text-[#080808] font-bold">Criar Serviço</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Duplicar Tabela */}
      {modalDuplicar && servicoAtual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80" onClick={() => setModalDuplicar(false)}>
          <div className="w-full max-w-md rounded-2xl border border-[#262626] bg-[#171717] p-5 space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Duplicar Tabela ({servicoAtual.nome})</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-zinc-400 mb-1">Origem</label>
                <select value={dupOrigem} onChange={(e) => setDupOrigem(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-white">
                  <option value="padrao">Padrão</option>
                  <option value="varejo">Varejo</option>
                  <option value="atacado">Atacado</option>
                  <option value="confeccao_parceira">Confecção Parceira</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Destino</label>
                <select value={dupDestino} onChange={(e) => setDupDestino(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-white">
                  <option value="confeccao_parceira">Confecção Parceira</option>
                  <option value="atacado">Atacado</option>
                  <option value="varejo">Varejo</option>
                  <option value="padrao">Padrão</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Ajuste Percentual (ex: -10 para 10% de desconto)</label>
              <input type="number" step="0.1" value={dupAjuste} onChange={(e) => setDupAjuste(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-white" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalDuplicar(false)} className="px-4 py-2 rounded-lg border border-[#2c2c2c]">Cancelar</button>
              <button type="button" onClick={() => duplicarMut.mutate()} className="px-4 py-2 rounded-lg bg-[#FFC400] text-[#080808] font-bold">Duplicar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
