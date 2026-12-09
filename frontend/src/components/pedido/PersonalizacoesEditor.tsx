import { useMemo, useRef, useState } from 'react'
import { pedidoModuloService } from '@/services/api'
import { GradeModelo, MODELOS_GRADE, PersonalizacaoRow, TAMANHOS_ADULTOS, TAMANHOS_INFANTIS } from '@/types/pedidoModulo'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'

interface Props {
  rows: PersonalizacaoRow[]
  onChange: (rows: PersonalizacaoRow[]) => void
  gradesReferencia?: GradeModelo[]
}

const TODOS_TAMANHOS = [...TAMANHOS_ADULTOS, ...TAMANHOS_INFANTIS]

export default function PersonalizacoesEditor({ rows, onChange, gradesReferencia = [] }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [modalTexto, setModalTexto] = useState(false)
  const [textoColado, setTextoColado] = useState('')
  const [previa, setPrevia] = useState<PersonalizacaoRow[] | null>(null)
  const [interpretando, setInterpretando] = useState(false)

  function addLinha() {
    onChange([
      ...rows,
      {
        localId: `${Date.now()}_${Math.random()}`,
        nome: '',
        numero: '',
        tamanho: 'M',
        modelo: 'Tradicional',
        quantidade: 1,
        observacoes: '',
      },
    ])
  }

  function patchRow(localId: string, patch: Partial<PersonalizacaoRow>) {
    onChange(rows.map((r) => (r.localId === localId ? { ...r, ...patch } : r)))
  }

  function delRow(localId: string) {
    onChange(rows.filter((r) => r.localId !== localId))
  }

  // Identifica linhas duplicadas (mesmo nome + número, ou mesmo número + modelo quando número preenchido)
  const duplicadosSet = useMemo(() => {
    const vistos = new Map<string, number>()
    const dup = new Set<string>()
    rows.forEach((r) => {
      const n = r.nome.trim().toLowerCase()
      const num = r.numero.trim()
      if (!n && !num) return
      const key = `${n}|${num}|${r.modelo.trim().toLowerCase()}`
      if (vistos.has(key)) {
        dup.add(r.localId)
        dup.add(rows[vistos.get(key)!].localId)
      }
      const idx = rows.indexOf(r)
      vistos.set(key, idx)
    })
    return dup
  }, [rows])

  // Divergências entre grade de tamanhos e lista de personalizações
  const divergencias = useMemo(() => {
    if (rows.length === 0 || gradesReferencia.length === 0) return []
    const mapaGrade: Record<string, number> = {}
    gradesReferencia.forEach((g) => {
      Object.entries(g.tamanhos || {}).forEach(([tam, q]) => {
        const n = Number(q) || 0
        if (n > 0) mapaGrade[tam] = (mapaGrade[tam] || 0) + n
      })
    })
    const totalGrade = Object.values(mapaGrade).reduce((a, b) => a + b, 0)
    if (totalGrade === 0) return []

    const mapaLista: Record<string, number> = {}
    rows.forEach((r) => {
      const t = (r.tamanho || 'M').toUpperCase()
      mapaLista[t] = (mapaLista[t] || 0) + (Number(r.quantidade) || 1)
    })

    const diffs: string[] = []
    const tams = new Set([...Object.keys(mapaGrade), ...Object.keys(mapaLista)])
    tams.forEach((t) => {
      const gQ = mapaGrade[t] || 0
      const lQ = mapaLista[t] || 0
      if (gQ !== lQ) {
        diffs.push(`${t}: grade ${gQ} × lista ${lQ}`)
      }
    })
    return diffs
  }, [rows, gradesReferencia])

  async function interpretarTexto() {
    if (!textoColado.trim()) {
      toast.error('Cole o texto da lista primeiro.')
      return
    }
    setInterpretando(true)
    try {
      const res = await pedidoModuloService.interpretarListaIa(textoColado)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lista: PersonalizacaoRow[] = (res.itens || []).map((it: any, idx: number) => ({
        localId: `prev_${Date.now()}_${idx}`,
        nome: it.nome || '',
        numero: it.numero ? String(it.numero) : '',
        tamanho: (it.tamanho || 'M').toUpperCase(),
        modelo: it.modelo || 'Tradicional',
        quantidade: Number(it.quantidade) || 1,
        observacoes: it.observacoes || '',
      }))
      setPrevia(lista)
      toast.success(
        res.fonte === 'ia'
          ? `IA interpretou ${lista.length} linha(s). Confira antes de confirmar.`
          : `Interpretado ${lista.length} linha(s). Confira a prévia antes de confirmar.`
      )
    } catch {
      toast.error('Erro ao interpretar lista.')
    } finally {
      setInterpretando(false)
    }
  }

  function confirmarPrevia() {
    if (!previa) return
    onChange([...rows, ...previa])
    setPrevia(null)
    setTextoColado('')
    setModalTexto(false)
    toast.success(`${previa.length} linha(s) adicionada(s)!`)
  }

  function handleImportCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '')
      const lines = text.split(/\r?\n/).filter((l) => l.trim())
      const parsed: PersonalizacaoRow[] = []
      lines.forEach((line, idx) => {
        const cols = line.split(/[;,\t]/).map((c) => c.replace(/^"|"$/g, '').trim())
        if (idx === 0 && /nome/i.test(cols[0] || '')) return
        if (!cols.some(Boolean)) return
        parsed.push({
          localId: `csv_${Date.now()}_${idx}`,
          nome: cols[0] || '',
          numero: cols[1] || '',
          tamanho: (cols[2] || 'M').toUpperCase(),
          modelo: cols[3] || 'Tradicional',
          quantidade: Math.max(1, parseInt(cols[4] || '1', 10) || 1),
          observacoes: cols[5] || '',
        })
      })
      if (parsed.length > 0) {
        setPrevia(parsed)
        setModalTexto(true)
        toast.success(`${parsed.length} linha(s) lida(s) do arquivo. Confira a prévia!`)
      } else {
        toast.error('Nenhuma linha válida encontrada no CSV/planilha.')
      }
    }
    reader.readAsText(file, 'UTF-8')
    e.target.value = ''
  }

  function exportarCsvProducao() {
    if (rows.length === 0) {
      toast.error('Nenhuma personalização para exportar.')
      return
    }
    const header = ['Nome', 'Numero', 'Tamanho', 'Modelo', 'Quantidade', 'Observacoes']
    const csv = [
      header,
      ...rows.map((r) => [r.nome, r.numero, r.tamanho, r.modelo, String(r.quantidade), r.observacoes]),
    ]
      .map((row) => row.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(';'))
      .join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `lista_personalizacao_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-zinc-400">
          Total na lista: <strong className="text-white">{rows.reduce((a, r) => a + (Number(r.quantidade) || 1), 0)} peça(s)</strong>
          {duplicadosSet.size > 0 && (
            <span className="ml-2 text-amber-400 font-semibold">· {duplicadosSet.size} linha(s) duplicada(s)</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input ref={fileRef} type="file" accept=".csv,.txt" onChange={handleImportCsv} className="hidden" />
          <button
            type="button"
            onClick={() => { setPrevia(null); setModalTexto(true) }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#FFC400]/35 bg-[#FFC400]/10 text-[#FFC400] text-xs font-semibold hover:bg-[#FFC400]/20"
          >
            <Sparkles className="w-3.5 h-3.5" /> Colar WhatsApp / IA
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-zinc-300 text-xs font-semibold hover:text-white"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Importar CSV
          </button>
          <button
            type="button"
            onClick={exportarCsvProducao}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-zinc-300 text-xs font-semibold hover:text-white"
          >
            <Download className="w-3.5 h-3.5" /> Exportar
          </button>
          <button
            type="button"
            onClick={addLinha}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-bold hover:bg-[#ffd033]"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar
          </button>
        </div>
      </div>

      {divergencias.length > 0 && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-300 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <strong>Divergência entre grade e lista de nomes:</strong> {divergencias.join(' · ')}
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2c2c2c] p-4 text-center text-xs text-zinc-500">
          Nenhuma personalização individual adicionada. Clique em <strong>Colar WhatsApp / IA</strong> ou <strong>Adicionar</strong>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#262626]">
          <table className="w-full text-xs text-left min-w-[640px]">
            <thead className="bg-[#111] text-[10px] uppercase tracking-wider text-zinc-400 border-b border-[#262626]">
              <tr>
                <th className="px-2.5 py-2">Nome</th>
                <th className="px-2.5 py-2 w-20">Número</th>
                <th className="px-2.5 py-2 w-20">Tam.</th>
                <th className="px-2.5 py-2 w-32">Modelo</th>
                <th className="px-2.5 py-2 w-16">Qtd</th>
                <th className="px-2.5 py-2">Observações</th>
                <th className="px-2 py-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222]">
              {rows.map((r) => {
                const isDup = duplicadosSet.has(r.localId)
                return (
                  <tr key={r.localId} className={isDup ? 'bg-amber-950/25' : 'bg-[#171717]'}>
                    <td className="px-2 py-1.5">
                      <input
                        value={r.nome}
                        onChange={(e) => patchRow(r.localId, { nome: e.target.value })}
                        placeholder="Nome na camisa"
                        className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-xs text-white outline-none focus:border-[#FFC400]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        value={r.numero}
                        onChange={(e) => patchRow(r.localId, { numero: e.target.value })}
                        placeholder="10"
                        className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-xs text-white text-center outline-none focus:border-[#FFC400]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <select
                        value={r.tamanho}
                        onChange={(e) => patchRow(r.localId, { tamanho: e.target.value })}
                        className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-1.5 py-1 text-xs text-white outline-none focus:border-[#FFC400]"
                      >
                        {TODOS_TAMANHOS.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-1.5">
                      <select
                        value={r.modelo}
                        onChange={(e) => patchRow(r.localId, { modelo: e.target.value })}
                        className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-1.5 py-1 text-xs text-white outline-none focus:border-[#FFC400]"
                      >
                        {MODELOS_GRADE.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="number"
                        min={1}
                        value={r.quantidade}
                        onChange={(e) => patchRow(r.localId, { quantidade: Math.max(1, parseInt(e.target.value || '1', 10) || 1) })}
                        className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-1.5 py-1 text-xs text-white text-center outline-none focus:border-[#FFC400]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        value={r.observacoes}
                        onChange={(e) => patchRow(r.localId, { observacoes: e.target.value })}
                        placeholder={isDup ? 'Possível duplicado!' : 'Obs...'}
                        className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-xs text-white outline-none focus:border-[#FFC400]"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <button type="button" onClick={() => delRow(r.localId)} className="p-1 text-zinc-500 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Colar WhatsApp / Prévia IA */}
      {modalTexto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-[#262626] bg-[#171717] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#262626]">
              <div className="flex items-center gap-2">
                <ClipboardPaste className="w-4 h-4 text-[#FFC400]" />
                <h4 className="text-sm font-bold text-white">Importar & Interpretar Lista de Nomes/Números</h4>
              </div>
              <button type="button" onClick={() => setModalTexto(false)} className="p-1 text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {!previa ? (
                <>
                  <p className="text-xs text-zinc-400">
                    Cole abaixo a lista copiada do WhatsApp (ex.: <code className="text-zinc-200">1. João Silva #10 G Baby Look</code>) e clique em <strong>Interpretar Lista</strong> para conferir a prévia antes de salvar.
                  </p>
                  <textarea
                    rows={8}
                    value={textoColado}
                    onChange={(e) => setTextoColado(e.target.value)}
                    placeholder={"1 - CARLOS HENRIQUE Nº 10 G\n2 - MARCOS PAULO #07 M\n3 - ANA CLARA P BABY LOOK"}
                    className="w-full rounded-xl border border-[#2c2c2c] bg-[#0e0e0e] p-3 text-xs text-white outline-none focus:border-[#FFC400]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setModalTexto(false)}
                      className="px-4 py-2 rounded-lg border border-[#2c2c2c] bg-[#1f1f1f] text-xs font-semibold text-zinc-300"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={interpretarTexto}
                      disabled={interpretando}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-bold hover:bg-[#ffd033] disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {interpretando ? 'Interpretando...' : 'Interpretar Lista'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-emerald-400 font-semibold">
                      Prévia para conferência humana ({previa.length} item(ns))
                    </p>
                    <button type="button" onClick={() => setPrevia(null)} className="text-xs text-zinc-400 hover:text-white underline">
                      Voltar ao texto
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto rounded-lg border border-[#262626]">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#111] text-zinc-400 text-[10px] uppercase">
                        <tr>
                          <th className="px-2.5 py-2">Nome</th>
                          <th className="px-2.5 py-2">Nº</th>
                          <th className="px-2.5 py-2">Tam.</th>
                          <th className="px-2.5 py-2">Modelo</th>
                          <th className="px-2.5 py-2">Qtd</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#222]">
                        {previa.map((p, idx) => (
                          <tr key={p.localId}>
                            <td className="px-2 py-1.5">
                              <input
                                value={p.nome}
                                onChange={(e) => setPrevia((arr) => arr!.map((x, i) => i === idx ? { ...x, nome: e.target.value } : x))}
                                className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-xs text-white"
                              />
                            </td>
                            <td className="px-2 py-1.5 w-16">
                              <input
                                value={p.numero}
                                onChange={(e) => setPrevia((arr) => arr!.map((x, i) => i === idx ? { ...x, numero: e.target.value } : x))}
                                className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-xs text-white text-center"
                              />
                            </td>
                            <td className="px-2 py-1.5 w-16">
                              <input
                                value={p.tamanho}
                                onChange={(e) => setPrevia((arr) => arr!.map((x, i) => i === idx ? { ...x, tamanho: e.target.value.toUpperCase() } : x))}
                                className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-xs text-white text-center"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                value={p.modelo}
                                onChange={(e) => setPrevia((arr) => arr!.map((x, i) => i === idx ? { ...x, modelo: e.target.value } : x))}
                                className="w-full rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-xs text-white"
                              />
                            </td>
                            <td className="px-2 py-1.5 w-14 text-center text-white">{p.quantidade}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setModalTexto(false)}
                      className="px-4 py-2 rounded-lg border border-[#2c2c2c] bg-[#1f1f1f] text-xs font-semibold text-zinc-300"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={confirmarPrevia}
                      className="px-4 py-2 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-bold hover:bg-[#ffd033]"
                    >
                      Confirmar e Adicionar à Lista
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
