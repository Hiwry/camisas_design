import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { FundoPadraoPortfolio, PortfolioItem, portfolioService } from '@/services/api'
import { FUNDOS_PADRONIZADOS, getFundoPadraoStyle } from '@/lib/portfolioConfig'
import { resolveMediaUrl } from '@/lib/url'
import {
  X,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Save,
  Trash2,
  Plus,
  Check,
  Star,
  ArrowLeft,
  ArrowRight,
  Link as LinkIcon,
  Sliders,
  Eye,
  ShoppingBag,
  Layers,
  ShieldCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

export interface FotoGaleria {
  id: string
  url?: string
  file?: File
  preview: string
  legenda: string
  isCapa: boolean
}

interface Props {
  itemParaEditar?: PortfolioItem | null
  onClose: () => void
  onSuccess: () => void
}

export default function ModalGerenciarPortfolio({
  itemParaEditar,
  onClose,
  onSuccess,
}: Props) {
  const qc = useQueryClient()
  const isEditing = Boolean(itemParaEditar)
  const multiFileInputRef = useRef<HTMLInputElement>(null)
  const [salvando, setSalvando] = useState(false)

  const { data: categoriasData } = useQuery({
    queryKey: ['portfolio-categorias'],
    queryFn: () => portfolioService.listarCategorias(true),
  })

  const categorias = categoriasData?.categorias ?? []
  const servicos = categoriasData?.servicos ?? []

  // Campos principais
  const [referencia, setReferencia] = useState(itemParaEditar?.referencia ?? '')
  const [titulo, setTitulo] = useState(itemParaEditar?.titulo ?? '')
  const [categoria, setCategoria] = useState(itemParaEditar?.categoria ?? 'esportivos')
  const [servico, setServico] = useState(itemParaEditar?.servico ?? 'sublimacao')
  const [subtitulo, setSubtitulo] = useState(itemParaEditar?.subtitulo ?? '')
  const [descricao, setDescricao] = useState(itemParaEditar?.descricao ?? '')

  // Galeria
  const [fotos, setFotos] = useState<FotoGaleria[]>(() => {
    const list: FotoGaleria[] = []
    const capa = itemParaEditar?.imagem_principal || ''
    const galeriaDb = Array.isArray(itemParaEditar?.galeria)
      ? itemParaEditar.galeria.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : []
    const legendasDb = Array.isArray(itemParaEditar?.galeria_legendas)
      ? itemParaEditar.galeria_legendas
      : []

    const todasUrls: string[] = []
    if (capa) todasUrls.push(capa)
    galeriaDb.forEach((u) => {
      if (!todasUrls.includes(u)) todasUrls.push(u)
    })

    todasUrls.forEach((url, idx) => {
      list.push({
        id: `existente-${idx}-${Date.now()}`,
        url,
        preview: resolveMediaUrl(url),
        legenda: legendasDb[idx] || (idx === 0 ? 'Frente' : idx === 1 ? 'Costas' : ''),
        isCapa: url === capa || (idx === 0 && !capa),
      })
    })

    if (list.length > 0 && !list.some((f) => f.isCapa)) {
      list[0].isCapa = true
    }

    return list
  })

  const [urlManual, setUrlManual] = useState('')
  const [mostrarInputUrl, setMostrarInputUrl] = useState(false)

  // Criação rápida de categoria inline
  const [criandoCatRapida, setCriandoCatRapida] = useState(false)
  const [novaCatNome, setNovaCatNome] = useState('')
  const [novaCatTipo, setNovaCatTipo] = useState<'segmento' | 'servico'>('segmento')

  // Ficha técnica
  const [cliente, setCliente] = useState(itemParaEditar?.cliente ?? '')
  const [ano, setAno] = useState(itemParaEditar?.ano ?? String(new Date().getFullYear()))
  const [dataProjeto, setDataProjeto] = useState(itemParaEditar?.data_projeto ?? '')
  const [tecido, setTecido] = useState(itemParaEditar?.tecido ?? '')
  const [tecnica, setTecnica] = useState(itemParaEditar?.tecnica ?? '')
  const [coresStr, setCoresStr] = useState(
    itemParaEditar?.cores ? itemParaEditar.cores.join(', ') : '#080808, #FFC400, #FFFFFF'
  )
  const [tagsStr, setTagsStr] = useState(
    itemParaEditar?.tags ? itemParaEditar.tags.join(', ') : ''
  )

  // Visibilidade & Integração Portfólio x Catálogo
  const [destaque, setDestaque] = useState(itemParaEditar?.destaque ?? false)
  const [destaqueCatalogo, setDestaqueCatalogo] = useState(itemParaEditar?.destaque_catalogo ?? false)
  const [ordem, setOrdem] = useState(itemParaEditar?.ordem ?? 0)
  const [ativo, setAtivo] = useState(itemParaEditar?.ativo ?? true)
  const [exibirPortfolio, setExibirPortfolio] = useState(itemParaEditar?.exibir_portfolio ?? true)
  const [exibirCatalogo, setExibirCatalogo] = useState(itemParaEditar?.exibir_catalogo ?? true)
  const [permitirArteSemelhante, setPermitirArteSemelhante] = useState(
    itemParaEditar?.permitir_arte_semelhante ?? true
  )
  const [permitirCamisaPersonalizada, setPermitirCamisaPersonalizada] = useState(
    itemParaEditar?.permitir_camisa_personalizada ?? true
  )
  const [linkOrcamento, setLinkOrcamento] = useState(itemParaEditar?.link_orcamento ?? '')

  // Padronização de imagem & marca-d'água
  const [enquadramento, setEnquadramento] = useState<'contain' | 'cover'>(
    itemParaEditar?.enquadramento === 'cover' ? 'cover' : 'contain'
  )
  const [posX, setPosX] = useState(itemParaEditar?.pos_x ?? 50)
  const [posY, setPosY] = useState(itemParaEditar?.pos_y ?? 50)
  const [zoom, setZoom] = useState(itemParaEditar?.zoom ?? 100)
  const [fundoPadrao, setFundoPadrao] = useState<FundoPadraoPortfolio>(
    itemParaEditar?.fundo_padrao ?? 'studio_escuro'
  )
  const [marcaDagua, setMarcaDagua] = useState(itemParaEditar?.marca_dagua ?? false)

  const criarCatRapidaMutation = useMutation({
    mutationFn: (dados: { nome: string; tipo: 'segmento' | 'servico' }) =>
      portfolioService.adminCriarCategoria(dados),
    onSuccess: (nova) => {
      qc.invalidateQueries({ queryKey: ['portfolio-categorias'] })
      if (nova.tipo === 'segmento') setCategoria(nova.slug)
      else setServico(nova.slug)
      setNovaCatNome('')
      setCriandoCatRapida(false)
      toast.success(`"${nova.nome}" criado com sucesso!`)
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Erro ao criar categoria.'),
  })

  function handleMultiFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return

    const novas: FotoGaleria[] = Array.from(files).map((file, index) => ({
      id: `file-${Date.now()}-${index}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
      legenda: fotos.length === 0 && index === 0 ? 'Frente' : '',
      isCapa: fotos.length === 0 && index === 0,
    }))

    setFotos((prev) => {
      const updated = [...prev, ...novas]
      if (updated.length > 0 && !updated.some((f) => f.isCapa)) updated[0].isCapa = true
      return updated
    })

    if (e.target) e.target.value = ''
    toast.success(`${novas.length} imagem(ns) adicionada(s) preservando qualidade original!`)
  }

  function handleAdicionarUrl() {
    if (!urlManual.trim()) return
    const url = urlManual.trim()
    setFotos((prev) => {
      const updated = [
        ...prev,
        {
          id: `url-${Date.now()}-${Math.random()}`,
          url,
          preview: resolveMediaUrl(url),
          legenda: prev.length === 0 ? 'Frente' : '',
          isCapa: prev.length === 0,
        },
      ]
      return updated
    })
    setUrlManual('')
    setMostrarInputUrl(false)
  }

  function handleDefinirComoCapa(id: string) {
    setFotos((prev) => prev.map((f) => ({ ...f, isCapa: f.id === id })))
  }

  function handleRemoverFoto(id: string) {
    setFotos((prev) => {
      const itemToRemove = prev.find((f) => f.id === id)
      const filtered = prev.filter((f) => f.id !== id)
      if (itemToRemove?.isCapa && filtered.length > 0) filtered[0].isCapa = true
      return filtered
    })
  }

  function handleMoverFoto(index: number, direcao: 'esquerda' | 'direita') {
    setFotos((prev) => {
      const novoArr = [...prev]
      const targetIdx = direcao === 'esquerda' ? index - 1 : index + 1
      if (targetIdx < 0 || targetIdx >= novoArr.length) return prev
      const temp = novoArr[index]
      novoArr[index] = novoArr[targetIdx]
      novoArr[targetIdx] = temp
      return novoArr
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!titulo.trim()) {
      toast.error('Informe o nome do projeto')
      return
    }
    if (fotos.length === 0) {
      toast.error('Adicione pelo menos uma imagem do projeto')
      return
    }

    const fotoCapa = fotos.find((f) => f.isCapa) || fotos[0]
    const fotosOrdenadas = [fotoCapa, ...fotos.filter((f) => f.id !== fotoCapa.id)]

    setSalvando(true)
    try {
      const formData = new FormData()
      formData.append('titulo', titulo.trim())
      if (referencia.trim()) formData.append('referencia', referencia.trim())
      formData.append('categoria', categoria)
      formData.append('servico', servico)
      formData.append('subtitulo', subtitulo.trim())
      formData.append('descricao', descricao.trim())
      formData.append('cliente', cliente.trim())
      formData.append('ano', ano.trim() || String(new Date().getFullYear()))
      formData.append('data_projeto', dataProjeto.trim())
      formData.append('tecido', tecido.trim())
      formData.append('tecnica', tecnica.trim())
      formData.append('ordem', String(ordem))

      formData.append('destaque', destaque ? '1' : '0')
      formData.append('destaque_catalogo', destaqueCatalogo ? '1' : '0')
      formData.append('ativo', ativo ? '1' : '0')
      formData.append('exibir_portfolio', exibirPortfolio ? '1' : '0')
      formData.append('exibir_catalogo', exibirCatalogo ? '1' : '0')
      formData.append('permitir_arte_semelhante', permitirArteSemelhante ? '1' : '0')
      formData.append('permitir_camisa_personalizada', permitirCamisaPersonalizada ? '1' : '0')
      formData.append('link_orcamento', linkOrcamento.trim())

      formData.append('enquadramento', enquadramento)
      formData.append('pos_x', String(posX))
      formData.append('pos_y', String(posY))
      formData.append('zoom', String(zoom))
      formData.append('fundo_padrao', fundoPadrao)
      formData.append('marca_dagua', marcaDagua ? '1' : '0')

      const coresArr = coresStr.split(',').map((c) => c.trim()).filter(Boolean)
      const tagsArr = tagsStr.split(',').map((t) => t.trim()).filter(Boolean)
      formData.append('cores', JSON.stringify(coresArr))
      formData.append('tags', JSON.stringify(tagsArr))
      formData.append(
        'galeria_legendas',
        JSON.stringify(fotosOrdenadas.map((f) => f.legenda.trim()))
      )

      if (fotoCapa.file) {
        formData.append('imagem_arquivo', fotoCapa.file)
      } else if (fotoCapa.url) {
        formData.append('imagem_principal', fotoCapa.url)
      }

      const urlsMantidas: string[] = []
      fotosOrdenadas.forEach((f) => {
        if (f.url) urlsMantidas.push(f.url)
      })
      formData.append('galeria', JSON.stringify(urlsMantidas))

      fotosOrdenadas.forEach((f) => {
        if (f.file && f.id !== fotoCapa.id) {
          formData.append('galeria_arquivos[]', f.file)
        }
      })

      if (isEditing && itemParaEditar) {
        await portfolioService.adminAtualizar(itemParaEditar.id, formData)
        toast.success('Projeto atualizado com sucesso!')
      } else {
        await portfolioService.adminCriar(formData)
        toast.success('Novo projeto cadastrado com sucesso!')
      }

      qc.invalidateQueries({ queryKey: ['portfolio-itens'] })
      qc.invalidateQueries({ queryKey: ['portfolio-itens-publico'] })
      qc.invalidateQueries({ queryKey: ['portfolio-itens-admin'] })
      qc.invalidateQueries({ queryKey: ['catalogo-itens'] })
      qc.invalidateQueries({ queryKey: ['portfolio-categorias'] })

      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Falha ao salvar projeto.')
    } finally {
      setSalvando(false)
    }
  }

  const previewCapa = fotos.find((f) => f.isCapa) || fotos[0]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-4xl max-h-[93vh] flex flex-col rounded-2xl border border-[#262626] bg-[#111113] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/60">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FFC400]" />
              {isEditing ? `Editar Projeto #${itemParaEditar?.id}` : 'Cadastrar Novo Projeto'}
            </h2>
            <p className="text-[11px] sm:text-xs text-zinc-400">
              Gerencie imagens, enquadramento, ficha técnica e visibilidade independente entre Portfólio e Catálogo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mini Criador Rápido de Categoria Inline */}
        {criandoCatRapida && (
          <div className="px-6 py-3 bg-zinc-900/95 border-b border-zinc-800 flex flex-col sm:flex-row items-center gap-2">
            <input
              type="text"
              value={novaCatNome}
              onChange={(e) => setNovaCatNome(e.target.value)}
              placeholder="Nome da nova categoria/serviço..."
              className="input text-xs py-1.5 flex-1 bg-[#181818]"
              autoFocus
            />
            <select
              value={novaCatTipo}
              onChange={(e) => setNovaCatTipo(e.target.value as 'segmento' | 'servico')}
              className="input text-xs py-1.5 bg-[#181818] sm:w-44"
            >
              <option value="segmento">Categoria</option>
              <option value="servico">Serviço / Técnica</option>
            </select>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => novaCatNome.trim() && criarCatRapidaMutation.mutate({ nome: novaCatNome.trim(), tipo: novaCatTipo })}
                disabled={!novaCatNome.trim()}
                className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                Criar
              </button>
              <button
                type="button"
                onClick={() => setCriandoCatRapida(false)}
                className="btn-secondary text-xs py-1.5 px-2.5"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Dados Principais */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Nome do Projeto *
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex: Uniforme Atlético Fênix All-Black Gold"
                className="input text-xs"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Referência (opcional)
              </label>
              <input
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="Auto: CD-0001"
                className="input text-xs font-mono"
              />
            </div>

            <div className="sm:col-span-6">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-zinc-300">Categoria *</label>
                <button
                  type="button"
                  onClick={() => {
                    setNovaCatTipo('segmento')
                    setCriandoCatRapida(true)
                  }}
                  className="text-[11px] text-[#FFC400] hover:underline flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> Nova
                </button>
              </div>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="input text-xs"
              >
                {categorias.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-6">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-zinc-300">Serviço / Técnica *</label>
                <button
                  type="button"
                  onClick={() => {
                    setNovaCatTipo('servico')
                    setCriandoCatRapida(true)
                  }}
                  className="text-[11px] text-[#FFC400] hover:underline flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> Novo
                </button>
              </div>
              <select
                value={servico}
                onChange={(e) => setServico(e.target.value)}
                className="input text-xs"
              >
                {servicos.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-12">
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Resumo / Subtítulo
              </label>
              <input
                type="text"
                value={subtitulo}
                onChange={(e) => setSubtitulo(e.target.value)}
                placeholder="Ex: Criação de estampa em sublimação total com acabamento esportivo"
                className="input text-xs"
              />
            </div>
          </div>

          {/* Galeria em Lote */}
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
              <div>
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#FFC400]" />
                  Galeria do Projeto ({fotos.length})
                </span>
                <p className="text-[11px] text-zinc-400">
                  Envie frente, costas e detalhes em lote. As imagens preservam a qualidade original.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => multiFileInputRef.current?.click()}
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Adicionar em Lote</span>
                </button>
                <input
                  ref={multiFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleMultiFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => setMostrarInputUrl((v) => !v)}
                  className="btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1"
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                  <span>URL</span>
                </button>
              </div>
            </div>

            {mostrarInputUrl && (
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={urlManual}
                  onChange={(e) => setUrlManual(e.target.value)}
                  placeholder="https://..."
                  className="input text-xs flex-1"
                />
                <button
                  type="button"
                  onClick={handleAdicionarUrl}
                  className="btn-primary text-xs py-2 px-3"
                >
                  Inserir
                </button>
              </div>
            )}

            {fotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {fotos.map((foto, index) => (
                  <div
                    key={foto.id}
                    className={clsx(
                      'rounded-xl border overflow-hidden bg-black/60 flex flex-col',
                      foto.isCapa ? 'border-[#FFC400] ring-1 ring-[#FFC400]/40' : 'border-zinc-800'
                    )}
                  >
                    <div className="relative aspect-[4/3] bg-zinc-950 overflow-hidden">
                      <img src={foto.preview} alt="" className="w-full h-full object-contain p-1" />
                      {foto.isCapa && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#FFC400] text-black text-[9px] font-black uppercase">
                          Principal
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoverFoto(foto.id)}
                        className="absolute top-1.5 right-1.5 p-1 rounded bg-black/75 text-zinc-300 hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="p-1.5 bg-zinc-900 space-y-1.5">
                      <input
                        type="text"
                        value={foto.legenda}
                        onChange={(e) =>
                          setFotos((prev) =>
                            prev.map((f) => (f.id === foto.id ? { ...f, legenda: e.target.value } : f))
                          )
                        }
                        placeholder="Vista (ex: Frente, Costas)"
                        className="w-full rounded bg-[#151518] border border-zinc-800 px-2 py-1 text-[10px] text-zinc-200 outline-none focus:border-[#FFC400]"
                      />
                      <div className="flex items-center justify-between text-[10px]">
                        {foto.isCapa ? (
                          <span className="text-[#FFC400] font-bold flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 fill-current" /> Capa
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDefinirComoCapa(foto.id)}
                            className="text-zinc-400 hover:text-white underline"
                          >
                            Definir capa
                          </button>
                        )}
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoverFoto(index, 'esquerda')}
                            disabled={index === 0}
                            className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-25"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoverFoto(index, 'direita')}
                            disabled={index === fotos.length - 1}
                            className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-25"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Padronização Visual, Enquadramento & Marca-d'água */}
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40 space-y-3">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-[#FFC400]" />
              Enquadramento Individual, Fundo Padronizado & Marca-d'água
            </span>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Preview ao vivo do enquadramento */}
              <div className="md:col-span-5">
                <div
                  className="relative aspect-[4/3] rounded-xl border border-zinc-800 overflow-hidden flex items-center justify-center"
                  style={{ background: getFundoPadraoStyle(fundoPadrao) }}
                >
                  {previewCapa ? (
                    <img
                      src={previewCapa.preview}
                      alt="Preview"
                      className={clsx('w-full h-full', enquadramento === 'contain' ? 'p-2' : '')}
                      style={{
                        objectFit: enquadramento,
                        objectPosition: `${posX}% ${posY}%`,
                        transform: `scale(${zoom / 100})`,
                      }}
                    />
                  ) : (
                    <span className="text-xs text-zinc-500">Sem imagem</span>
                  )}
                  {marcaDagua && previewCapa && (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/65 text-[9px] font-bold text-white border border-white/10">
                      Camiseta Design
                    </span>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Fundo Padronizado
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

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Enquadramento
                    </label>
                    <select
                      value={enquadramento}
                      onChange={(e) => setEnquadramento(e.target.value as 'contain' | 'cover')}
                      className="input text-xs"
                    >
                      <option value="contain">Completo (sem cortar camisa)</option>
                      <option value="cover">Preencher card (cover)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-[11px]">
                  <div>
                    <label className="block text-zinc-400 mb-1">Posição X ({posX}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={posX}
                      onChange={(e) => setPosX(Number(e.target.value))}
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1">Posição Y ({posY}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={posY}
                      onChange={(e) => setPosY(Number(e.target.value))}
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 mb-1">Zoom ({zoom}%)</label>
                    <input
                      type="range"
                      min={70}
                      max={160}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-200 pt-1">
                  <input
                    type="checkbox"
                    checked={marcaDagua}
                    onChange={(e) => setMarcaDagua(e.target.checked)}
                    className="rounded text-[#FFC400]"
                  />
                  <ShieldCheck className="w-4 h-4 text-[#FFC400]" />
                  <span>Exibir marca-d'água oficial da Camiseta Design (desmarque para preservar marcas de terceiros)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Descrição e Ficha Técnica */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">
              Descrição do Trabalho
            </label>
            <textarea
              rows={3}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva o conceito criativo, detalhes das estampas, acabamento..."
              className="textarea text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Técnicas Utilizadas
              </label>
              <input
                type="text"
                value={tecnica}
                onChange={(e) => setTecnica(e.target.value)}
                placeholder="Ex: Sublimação Total"
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Tecido Utilizado
              </label>
              <input
                type="text"
                value={tecido}
                onChange={(e) => setTecido(e.target.value)}
                placeholder="Ex: Dry-Fit Colmeia"
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Data do Projeto (opcional)
              </label>
              <input
                type="text"
                value={dataProjeto}
                onChange={(e) => setDataProjeto(e.target.value)}
                placeholder="Ex: Out/2026"
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Cliente / Marca (opcional)
              </label>
              <input
                type="text"
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                placeholder="Nome do cliente"
                className="input text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Tags (separadas por vírgula)
              </label>
              <input
                type="text"
                value={tagsStr}
                onChange={(e) => setTagsStr(e.target.value)}
                placeholder="Esportivo, Black Gold, Mascote"
                className="input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Cores HEX (vírgula)
              </label>
              <input
                type="text"
                value={coresStr}
                onChange={(e) => setCoresStr(e.target.value)}
                className="input text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Link de Orçamento Custom (opcional)
              </label>
              <input
                type="text"
                value={linkOrcamento}
                onChange={(e) => setLinkOrcamento(e.target.value)}
                placeholder="Vazio = WhatsApp automático"
                className="input text-xs"
              />
            </div>
          </div>

          {/* Controles Independentes Portfólio × Catálogo */}
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40 space-y-3">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#FFC400]" />
              Publicação Independente (Portfólio × Catálogo) & Ações
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={exibirPortfolio}
                  onChange={(e) => setExibirPortfolio(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <Eye className="w-3.5 h-3.5 text-[#FFC400]" />
                <span>Exibir no Portfólio</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={exibirCatalogo}
                  onChange={(e) => setExibirCatalogo(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <ShoppingBag className="w-3.5 h-3.5 text-[#FFC400]" />
                <span>Exibir no Catálogo</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <span>Publicado (Ativo)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={destaque}
                  onChange={(e) => setDestaque(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <span>Destacar no Portfólio</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={destaqueCatalogo}
                  onChange={(e) => setDestaqueCatalogo(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <span>Destacar no Catálogo</span>
              </label>

              <div className="flex items-center gap-2">
                <span className="text-zinc-400">Ordem:</span>
                <input
                  type="number"
                  value={ordem}
                  onChange={(e) => setOrdem(Number(e.target.value))}
                  className="input py-1 px-2 text-xs w-20"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={permitirArteSemelhante}
                  onChange={(e) => setPermitirArteSemelhante(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <span>Permitir "Quero arte semelhante"</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={permitirCamisaPersonalizada}
                  onChange={(e) => setPermitirCamisaPersonalizada(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <span>Permitir "Solicitar camisa personalizada"</span>
              </label>
            </div>
          </div>

          {/* Rodapé */}
          <div className="pt-3 border-t border-zinc-800 flex items-center justify-end gap-2.5">
            <button type="button" onClick={onClose} disabled={salvando} className="btn-secondary text-xs py-2 px-4">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary text-xs py-2 px-5 flex items-center gap-2">
              <Save className="w-3.5 h-3.5" />
              <span>{salvando ? 'Salvando...' : isEditing ? 'Atualizar Projeto' : 'Salvar Projeto'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
