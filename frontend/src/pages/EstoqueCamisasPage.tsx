import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { estoqueCamisasService } from '@/services/api'
import { EstoqueCamisaItem, MODELOS_GRADE, TAMANHOS_ADULTOS } from '@/types/pedidoModulo'
import { brlMoney } from '@/lib/pedidoDocumentos'
import toast from 'react-hot-toast'
import { AlertTriangle, Package, Plus } from 'lucide-react'

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function EstoqueCamisasPage() {
  const qc = useQueryClient()
  const [tecido, setTecido] = useState('Poliéster')
  const [cor, setCor] = useState('Branca')
  const [modelo, setModelo] = useState('Tradicional')
  const [tamanho, setTamanho] = useState('M')
  const [qtd, setQtd] = useState('20')
  const [minimo, setMinimo] = useState('5')
  const [custo, setCusto] = useState('10.00')

  const { data } = useQuery<{ itens: EstoqueCamisaItem[]; movimentacoes: any[] }>({
    queryKey: ['estoque-camisas'],
    queryFn: () => estoqueCamisasService.listar(),
  })

  const itens = data?.itens ?? []
  const movs = data?.movimentacoes ?? []

  const salvarMut = useMutation({
    mutationFn: () =>
      estoqueCamisasService.salvar({
        tecido,
        cor,
        modelo,
        tamanho,
        quantidade_disponivel: parseInt(qtd || '0', 10) || 0,
        estoque_minimo: parseInt(minimo || '5', 10) || 5,
        custo_unitario: custo ? parseFloat(custo) : null,
      }),
    onSuccess: () => {
      toast.success('Estoque atualizado!')
      qc.invalidateQueries({ queryKey: ['estoque-camisas'] })
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Erro ao salvar estoque.'),
  })

  const entradaMut = useMutation({
    mutationFn: (vars: { id: number; qtd: number }) =>
      estoqueCamisasService.movimentar(vars.id, { tipo: 'entrada', quantidade: vars.qtd, observacao: 'Reposição rápida' }),
    onSuccess: () => {
      toast.success('Entrada registrada!')
      qc.invalidateQueries({ queryKey: ['estoque-camisas'] })
    },
  })

  return (
    <div className="min-h-screen bg-[#080808] text-white p-4 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5">
        <Package className="w-5 h-5 text-[#FFC400]" />
        <div>
          <h1 className="text-xl font-bold text-white">Estoque de Camisas Lisas</h1>
          <p className="text-xs text-zinc-400">Controle por tecido, cor, modelo e tamanho com reserva automática na confirmação do pedido.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#262626] bg-[#171717] p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 items-end text-xs">
        <div>
          <label className="block text-zinc-400 mb-1">Tecido</label>
          <input value={tecido} onChange={(e) => setTecido(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
        </div>
        <div>
          <label className="block text-zinc-400 mb-1">Cor</label>
          <input value={cor} onChange={(e) => setCor(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
        </div>
        <div>
          <label className="block text-zinc-400 mb-1">Modelo</label>
          <select value={modelo} onChange={(e) => setModelo(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1.5 text-white">
            {MODELOS_GRADE.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-zinc-400 mb-1">Tamanho</label>
          <select value={tamanho} onChange={(e) => setTamanho(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1.5 text-white">
            {TAMANHOS_ADULTOS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-zinc-400 mb-1">Qtd Disp.</label>
          <input type="number" min={0} value={qtd} onChange={(e) => setQtd(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
        </div>
        <div>
          <label className="block text-zinc-400 mb-1">Mínimo</label>
          <input type="number" min={0} value={minimo} onChange={(e) => setMinimo(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
        </div>
        <div>
          <label className="block text-zinc-400 mb-1">Custo (R$)</label>
          <input type="number" step="0.01" value={custo} onChange={(e) => setCusto(e.target.value)} className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-2.5 py-1.5 text-white" />
        </div>
        <button
          type="button"
          onClick={() => salvarMut.mutate()}
          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#FFC400] py-2 px-3 font-bold text-[#080808]"
        >
          <Plus className="w-3.5 h-3.5" /> Salvar
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[650px]">
              <thead className="bg-[#111] text-[10px] uppercase text-zinc-400 border-b border-[#262626]">
                <tr>
                  <th className="px-3.5 py-2.5">Tecido / Cor</th>
                  <th className="px-3.5 py-2.5">Modelo</th>
                  <th className="px-3.5 py-2.5 text-center">Tam.</th>
                  <th className="px-3.5 py-2.5 text-center">Disponível</th>
                  <th className="px-3.5 py-2.5 text-center">Reservado</th>
                  <th className="px-3.5 py-2.5 text-center">Livre</th>
                  <th className="px-3.5 py-2.5 text-right">Custo</th>
                  <th className="px-3.5 py-2.5 text-right">Repor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222]">
                {itens.map((it) => {
                  const baixo = it.saldo_livre <= it.estoque_minimo
                  return (
                    <tr key={it.id}>
                      <td className="px-3.5 py-2.5 font-semibold text-white">{it.tecido} · {it.cor}</td>
                      <td className="px-3.5 py-2.5 text-zinc-300">{it.modelo}</td>
                      <td className="px-3.5 py-2.5 text-center font-bold text-[#FFC400]">{it.tamanho}</td>
                      <td className="px-3.5 py-2.5 text-center">{it.quantidade_disponivel}</td>
                      <td className="px-3.5 py-2.5 text-center text-amber-400">{it.quantidade_reservada}</td>
                      <td className="px-3.5 py-2.5 text-center">
                        <span className={`font-bold ${baixo ? 'text-red-400' : 'text-emerald-400'}`}>
                          {it.saldo_livre}
                        </span>
                        {baixo && <AlertTriangle className="w-3 h-3 text-red-400 inline ml-1" />}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-zinc-300">{it.custo_unitario ? brlMoney(it.custo_unitario) : '—'}</td>
                      <td className="px-3.5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => entradaMut.mutate({ id: it.id, qtd: 10 })}
                          className="px-2 py-1 rounded bg-[#222] text-zinc-200 hover:text-[#FFC400] text-[11px] font-semibold"
                        >
                          +10 un
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-[#262626] bg-[#171717] p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Últimas Movimentações</h3>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {movs.map((m) => (
              <div key={m.id} className="rounded-lg border border-[#242424] bg-[#111] p-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="font-bold text-white uppercase text-[10px]">{m.tipo}</span>
                  <span className="font-bold text-[#FFC400]">{m.quantidade} un</span>
                </div>
                <p className="text-[11px] text-zinc-300">{m.camisa ? `${m.camisa.tecido} ${m.camisa.cor} (${m.camisa.tamanho})` : ''}</p>
                <p className="text-[10px] text-zinc-500">{m.observacao}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
