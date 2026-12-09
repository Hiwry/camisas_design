import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { producaoService } from '@/services/api'
import { CostureiraItem, PedidoCosturaItem } from '@/types/pedidoModulo'
import { brlMoney, fmtDataBr } from '@/lib/pedidoDocumentos'
import toast from 'react-hot-toast'
import { AlertTriangle, Plus, Scissors } from 'lucide-react'

export default function CostureirasPage() {
  const qc = useQueryClient()
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [especialidade, setEspecialidade] = useState('')
  const [valorPadrao, setValorPadrao] = useState('')

  const { data: costureiras = [] } = useQuery<CostureiraItem[]>({
    queryKey: ['costureiras'],
    queryFn: producaoService.listarCostureiras,
  })

  const { data: costuras = [] } = useQuery<PedidoCosturaItem[]>({
    queryKey: ['costuras-geral'],
    queryFn: producaoService.listarCosturas,
  })

  const criarCostureira = useMutation({
    mutationFn: () =>
      producaoService.criarCostureira({
        nome,
        telefone: telefone || null,
        especialidade: especialidade || null,
        valor_padrao_peca: valorPadrao ? parseFloat(valorPadrao) : null,
      }),
    onSuccess: () => {
      toast.success('Costureira cadastrada!')
      setNome('')
      setTelefone('')
      setEspecialidade('')
      setValorPadrao('')
      qc.invalidateQueries({ queryKey: ['costureiras'] })
    },
  })

  const marcarPago = useMutation({
    mutationFn: (c: PedidoCosturaItem) =>
      producaoService.receberCostura(c.id, {
        quantidade_recebida: c.quantidade_recebida,
        status_pagamento: 'pago',
      }),
    onSuccess: () => {
      toast.success('Pagamento marcado como pago!')
      qc.invalidateQueries({ queryKey: ['costuras-geral'] })
    },
  })

  return (
    <div className="min-h-screen bg-[#080808] text-white p-4 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5">
        <Scissors className="w-5 h-5 text-[#FFC400]" />
        <div>
          <h1 className="text-xl font-bold text-white">Controle de Costureiras</h1>
          <p className="text-xs text-zinc-400">Acompanhe remessas enviadas, recebimentos parciais, divergências e pagamentos.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Cadastro e Lista de Costureiras */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4 space-y-3 text-xs">
            <h2 className="font-bold text-white">Cadastrar Costureira</h2>
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome completo *" className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="Telefone / WhatsApp" className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-white" />
              <input type="number" step="0.01" value={valorPadrao} onChange={(e) => setValorPadrao(e.target.value)} placeholder="Valor p/ peça (R$)" className="rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-2 text-white" />
            </div>
            <input value={especialidade} onChange={(e) => setEspecialidade(e.target.value)} placeholder="Especialidade (ex: Gola V, Dry Fit)" className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-white" />
            <button
              type="button"
              disabled={!nome.trim() || criarCostureira.isPending}
              onClick={() => criarCostureira.mutate()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFC400] py-2 font-bold text-[#080808] disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" /> Cadastrar
            </button>
          </div>

          <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Costureiras ({costureiras.length})</h3>
            {costureiras.map((c) => (
              <div key={c.id} className="rounded-xl border border-[#242424] bg-[#111] px-3 py-2.5 text-xs flex items-center justify-between">
                <div>
                  <p className="font-bold text-white">{c.nome}</p>
                  <p className="text-[11px] text-zinc-400">{c.telefone || 'Sem telefone'} {c.especialidade ? `· ${c.especialidade}` : ''}</p>
                </div>
                <span className="text-[11px] text-[#FFC400] font-semibold">{c.costuras_count || 0} lote(s)</span>
              </div>
            ))}
          </div>
        </div>

        {/* Remessas em andamento / histórico */}
        <div className="lg:col-span-8 rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#242424]">
            <h2 className="text-sm font-bold text-white">Remessas de Costura</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-[#111] text-[10px] uppercase text-zinc-400 border-b border-[#262626]">
                <tr>
                  <th className="px-3.5 py-2.5">Pedido</th>
                  <th className="px-3.5 py-2.5">Costureira</th>
                  <th className="px-3.5 py-2.5 text-center">Enviada</th>
                  <th className="px-3.5 py-2.5 text-center">Recebida</th>
                  <th className="px-3.5 py-2.5 text-center">Pendente</th>
                  <th className="px-3.5 py-2.5">Previsão</th>
                  <th className="px-3.5 py-2.5 text-right">Valor</th>
                  <th className="px-3.5 py-2.5">Pgto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222]">
                {costuras.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3.5 py-2.5">
                      <Link to={`/pedidos/${c.pedido_id}`} className="font-mono font-bold text-[#FFC400] hover:underline">
                        {c.pedido?.numero_pedido || `#${c.pedido_id}`}
                      </Link>
                      <p className="text-[10px] text-zinc-400 truncate max-w-[140px]">{c.pedido?.titulo}</p>
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-white">
                      {c.costureira_nome}
                      {c.tem_divergencia && (
                        <span className="flex items-center gap-1 text-[10px] text-red-400"><AlertTriangle className="w-3 h-3" /> Divergência</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">{c.quantidade_enviada}</td>
                    <td className="px-3.5 py-2.5 text-center text-emerald-400 font-bold">{c.quantidade_recebida}</td>
                    <td className="px-3.5 py-2.5 text-center text-amber-400 font-bold">{c.quantidade_pendente}</td>
                    <td className="px-3.5 py-2.5 text-zinc-300">{fmtDataBr(c.previsao_retorno)}</td>
                    <td className="px-3.5 py-2.5 text-right font-bold">{brlMoney(c.valor_costura)}</td>
                    <td className="px-3.5 py-2.5">
                      {c.status_pagamento === 'pago' ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">Pago</span>
                      ) : (
                        <button type="button" onClick={() => marcarPago.mutate(c)} className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold hover:bg-amber-500/30">
                          {c.status_pagamento} (Quitar)
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
