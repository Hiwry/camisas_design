import { useState } from 'react'
import { GradeModelo, MODELOS_GRADE, TAMANHOS_ADULTOS, TAMANHOS_INFANTIS } from '@/types/pedidoModulo'
import { Plus, Trash2 } from 'lucide-react'

interface Props {
  grades: GradeModelo[]
  onChange: (novasGrades: GradeModelo[], totalPecas: number) => void
}

export function somarGrades(grades: GradeModelo[]): number {
  return grades.reduce(
    (acc, g) => acc + Object.values(g.tamanhos || {}).reduce((s, q) => s + (Number(q) || 0), 0),
    0
  )
}

export default function GradeTamanhosEditor({ grades, onChange }: Props) {
  const [mostrarInfantil, setMostrarInfantil] = useState(() =>
    grades.some((g) => TAMANHOS_INFANTIS.some((t) => (g.tamanhos?.[t] ?? 0) > 0))
  )
  const [novoTamanho, setNovoTamanho] = useState('')
  const [tamanhosExtras, setTamanhosExtras] = useState<string[]>(() => {
    const padrao = new Set([...TAMANHOS_ADULTOS, ...TAMANHOS_INFANTIS])
    const extras: string[] = []
    grades.forEach((g) => {
      Object.keys(g.tamanhos || {}).forEach((t) => {
        if (!padrao.has(t) && !extras.includes(t)) extras.push(t)
      })
    })
    return extras
  })

  const listaGrades: GradeModelo[] = grades.length > 0 ? grades : [{ modelo: 'Tradicional', tamanhos: {} }]
  const totalGeral = somarGrades(listaGrades)

  function emitir(novas: GradeModelo[]) {
    onChange(novas, somarGrades(novas))
  }

  function atualizarQtd(gradeIdx: number, tam: string, val: string) {
    const num = Math.max(0, parseInt(val || '0', 10) || 0)
    const novas = listaGrades.map((g, i) =>
      i === gradeIdx
        ? { ...g, tamanhos: { ...g.tamanhos, [tam]: num } }
        : g
    )
    emitir(novas)
  }

  function atualizarModelo(gradeIdx: number, modelo: string) {
    const novas = listaGrades.map((g, i) => (i === gradeIdx ? { ...g, modelo } : g))
    emitir(novas)
  }

  function adicionarModeloGrade() {
    const usados = new Set(listaGrades.map((g) => g.modelo))
    const proximo = MODELOS_GRADE.find((m) => !usados.has(m)) || `Modelo ${listaGrades.length + 1}`
    emitir([...listaGrades, { modelo: proximo, tamanhos: {} }])
  }

  function removerModeloGrade(idx: number) {
    if (listaGrades.length <= 1) return
    emitir(listaGrades.filter((_, i) => i !== idx))
  }

  function adicionarTamanhoCustom() {
    const t = novoTamanho.trim().toUpperCase()
    if (!t) return
    if (!TAMANHOS_ADULTOS.includes(t) && !TAMANHOS_INFANTIS.includes(t) && !tamanhosExtras.includes(t)) {
      setTamanhosExtras((prev) => [...prev, t])
    }
    setNovoTamanho('')
  }

  const colunas = [
    ...TAMANHOS_ADULTOS,
    ...(mostrarInfantil ? TAMANHOS_INFANTIS : []),
    ...tamanhosExtras,
  ]

  return (
    <div className="rounded-xl border border-[#262626] bg-[#111111] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
            Grade de Tamanhos
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30">
            Total: {totalGeral} peça{totalGeral !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMostrarInfantil((v) => !v)}
            className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
              mostrarInfantil
                ? 'bg-[#FFC400]/15 border-[#FFC400]/40 text-[#FFC400]'
                : 'bg-[#171717] border-[#2c2c2c] text-zinc-400 hover:text-white'
            }`}
          >
            {mostrarInfantil ? 'Ocultar infantil (2-16)' : '+ Infantil (2-16)'}
          </button>

          <button
            type="button"
            onClick={adicionarModeloGrade}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-[#2c2c2c] bg-[#171717] text-zinc-300 hover:text-white hover:border-[#444]"
          >
            <Plus className="w-3 h-3" /> Outro modelo
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {listaGrades.map((grade, idx) => {
          const totalModelo = Object.values(grade.tamanhos || {}).reduce((s, q) => s + (Number(q) || 0), 0)
          return (
            <div key={idx} className="rounded-lg border border-[#242424] bg-[#171717] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    value={grade.modelo}
                    onChange={(e) => atualizarModelo(idx, e.target.value)}
                    className="rounded-md border border-[#2c2c2c] bg-[#0f0f0f] px-2 py-1 text-xs font-semibold text-white outline-none focus:border-[#FFC400]"
                  >
                    {MODELOS_GRADE.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                    {!MODELOS_GRADE.includes(grade.modelo) && (
                      <option value={grade.modelo}>{grade.modelo}</option>
                    )}
                  </select>
                  <span className="text-[11px] text-zinc-400">
                    {totalModelo} un
                  </span>
                </div>

                {listaGrades.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removerModeloGrade(idx)}
                    className="p-1 text-zinc-500 hover:text-red-400"
                    title="Remover grade deste modelo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 md:grid-cols-8 gap-1.5">
                {colunas.map((tam) => {
                  const val = grade.tamanhos?.[tam] ?? 0
                  return (
                    <div key={tam} className="flex flex-col">
                      <label className="text-[10px] font-bold text-center text-zinc-400 mb-0.5">
                        {tam}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={val === 0 ? '' : val}
                        placeholder="0"
                        onChange={(e) => atualizarQtd(idx, tam, e.target.value)}
                        className={`w-full rounded-md border px-1 py-1.5 text-center text-xs font-semibold outline-none transition-colors ${
                          val > 0
                            ? 'border-[#FFC400]/50 bg-[#FFC400]/10 text-[#FFC400]'
                            : 'border-[#2c2c2c] bg-[#0d0d0d] text-zinc-200 focus:border-[#FFC400]'
                        }`}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Cadastrar tamanho extra */}
      <div className="flex items-center gap-2 pt-1">
        <input
          value={novoTamanho}
          onChange={(e) => setNovoTamanho(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), adicionarTamanhoCustom())}
          placeholder="Outro tamanho (ex: G1, EXG)"
          className="w-44 rounded-md border border-[#2c2c2c] bg-[#0f0f0f] px-2.5 py-1 text-[11px] text-white outline-none focus:border-[#FFC400]"
        />
        <button
          type="button"
          onClick={adicionarTamanhoCustom}
          className="px-2.5 py-1 rounded-md border border-[#2c2c2c] bg-[#1a1a1a] text-[11px] font-semibold text-zinc-300 hover:text-white"
        >
          + Tamanho
        </button>
      </div>
    </div>
  )
}
