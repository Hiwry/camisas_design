import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FundoPadraoPortfolio, PortfolioCategoriaItem, portfolioService } from '@/services/api'
import { FUNDOS_PADRONIZADOS } from '@/lib/portfolioConfig'
import { Check, Layers, Trash2, Upload, X } from 'lucide-react'
import toast from 'react-hot-toast'

interface DraftLoteItem {
  id: string
  file: File
  preview: string
  titulo: string
  categoria: string
  servico: string
  exibir_portfolio: boolean
  exibir_catalogo: boolean
}

interface Props {
  categorias: PortfolioCategoriaItem[]
  servicos: PortfolioCategoriaItem[]
  onClose: () => void
  onSuccess: () => void
}

function nomeArquivoParaTitulo(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Novo Projeto'
}

export default function ModalImportarLotePortfolio({
  categorias,
  servicos,
  onClose,
  onSuccess,
}: Props) {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [itens, setItens] = useState<DraftLoteItem[]>([])
  const [catPadrao, setCatPadrao] = useState(categorias[0]?.slug || 'esportivos')
  const [srvPadrao, setSrvPadrao] = useState(servicos[0]?.slug || 'sublimacao')
  const [fundoPadrao, setFundoPadrao] = useState<FundoPadraoPortfolio>('studio_escuro')
  const [marcaDaguaPadrao, setMarcaDaguaPadrao] = useState(false)
  const [enviando, setEnviando] = useState(false)

  function handleSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return

    const novos: DraftLoteItem[] = Array.from(files).map((file, i) => ({
      id: `lote-${Date.now()}-${i}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
      titulo: nomeArquivoParaTitulo(file.name),
      categoria: catPadrao,
      servico: srvPadrao,
      exibir_portfolio: true,
      exibir_catalogo: true,
    }))
    setItens((prev) => [...prev, ...novos])
    e.target.value = ''
  }

  async function handleImportar() {
    if (itens.length === 0) {
      toast.error('Selecione pelo menos uma imagem para importar.')
      return
    }
    setEnviando(true)
    try {
      const fd = new FormData()
      const meta = itens.map((it, idx) => ({
        titulo: it.titulo.trim() || `Projeto ${idx + 1}`,
        categoria: it.categoria,
        servico: it.servico,
        exibir_portfolio: it.exibir_portfolio,
        exibir_catalogo: it.exibir_catalogo,
        fundo_padrao: fundoPadrao,
        marca_dagua: marcaDaguaPadrao,
        ordem: idx,
        ativo: true,
      }))
      fd.append('itens', JSON.stringify(meta))
      itens.forEach((it) => {
        fd.append('arquivos[]', it.file)
      })

      const res = await portfolioService.adminImportarLote(fd)
      toast.success(res.message || 'Projetos importados com sucesso!')
      qc.invalidateQueries({ queryKey: ['portfolio-itens'] })
      qc.invalidateQueries({ queryKey: ['portfolio-itens-publico'] })
      qc.invalidateQueries({ queryKey: ['portfolio-itens-admin'] })
      qc.invalidateQueries({ queryKey: ['catalogo-itens'] })
      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao importar projetos em lote.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (!enviando && e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#262626] bg-[#111113] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                Importar Vários Projetos em Lote
              </h2>
              <p className="text-xs text-zinc-400">
                Selecione múltiplas imagens de mockups para criar vários projetos simultaneamente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={enviando}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Configurações padrão para novos arquivos */}
          <div className="p-3.5 rounded-xl border border-zinc-800 bg-zinc-900/40 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Categoria padrão
              </label>
              <select value={catPadrao} onChange={(e) => setCatPadrao(e.target.value)} className="input text-xs">
                {categorias.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Serviço padrão
              </label>
              <select value={srvPadrao} onChange={(e) => setSrvPadrao(e.target.value)} className="input text-xs">
                {servicos.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Fundo padronizado
              </label>
              <select
                value={fundoPadrao}
                onChange={(e) => setFundoPadrao(e.target.value as FundoPadraoPortfolio)}
                className="input text-xs"
              >
                {FUNDOS_PADRONIZADOS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marcaDaguaPadrao}
                  onChange={(e) => setMarcaDaguaPadrao(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <span>Marca-d'água</span>
              </label>

              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Selecionar</span>
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleSelectFiles}
                className="hidden"
              />
            </div>
          </div>

          {itens.length === 0 ? (
            <div
              onClick={() => inputRef.current?.click()}
              className="py-12 border-2 border-dashed border-zinc-700 hover:border-[#FFC400]/60 rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer bg-zinc-950/50 text-center"
            >
              <Upload className="w-8 h-8 text-[#FFC400]" />
              <p className="text-sm font-bold text-white">Clique para selecionar imagens em lote</p>
              <p className="text-xs text-zinc-400">
                Cada arquivo selecionado gera um projeto editável antes de publicar.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {itens.map((it) => (
                <div
                  key={it.id}
                  className="p-2.5 rounded-xl border border-zinc-800 bg-zinc-900/50 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-1">
                    <img
                      src={it.preview}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover bg-black border border-zinc-800"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      value={it.titulo}
                      onChange={(e) =>
                        setItens((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, titulo: e.target.value } : x))
                        )
                      }
                      className="input text-xs py-1.5"
                      placeholder="Nome do projeto"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <select
                      value={it.categoria}
                      onChange={(e) =>
                        setItens((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, categoria: e.target.value } : x))
                        )
                      }
                      className="input text-xs py-1.5"
                    >
                      {categorias.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <select
                      value={it.servico}
                      onChange={(e) =>
                        setItens((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, servico: e.target.value } : x))
                        )
                      }
                      className="input text-xs py-1.5"
                    >
                      {servicos.map((s) => (
                        <option key={s.slug} value={s.slug}>
                          {s.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-2 text-[11px]">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={it.exibir_portfolio}
                        onChange={(e) =>
                          setItens((prev) =>
                            prev.map((x) =>
                              x.id === it.id ? { ...x, exibir_portfolio: e.target.checked } : x
                            )
                          )
                        }
                      />
                      <span>Portf.</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={it.exibir_catalogo}
                        onChange={(e) =>
                          setItens((prev) =>
                            prev.map((x) =>
                              x.id === it.id ? { ...x, exibir_catalogo: e.target.checked } : x
                            )
                          )
                        }
                      />
                      <span>Catál.</span>
                    </label>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setItens((prev) => prev.filter((x) => x.id !== it.id))}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-zinc-800 bg-zinc-900/60">
          <span className="text-xs text-zinc-400">
            <strong className="text-white">{itens.length}</strong> projeto(s) pronto(s) para importar
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} disabled={enviando} className="btn-secondary text-xs py-2 px-4">
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleImportar}
              disabled={enviando || itens.length === 0}
              className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{enviando ? 'Importando...' : 'Importar Todos'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
