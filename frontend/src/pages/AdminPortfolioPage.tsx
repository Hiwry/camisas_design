import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  Handshake,
  Image as ImageIcon,
  Layers,
  MonitorSmartphone,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  landingPageService,
  PortfolioBannerConfig,
  PortfolioCategoriaItem,
  PortfolioDiferencialConfig,
  PortfolioFlagCampo,
  PortfolioItem,
  PortfolioPageConfig,
  portfolioService,
} from '@/services/api'
import {
  DEFAULT_PORTFOLIO_CONFIG,
  formatarReferenciaProjeto,
  getCategoriaNomePortfolio,
  getServicoNomePortfolio,
} from '@/lib/portfolioConfig'
import { resolveMediaUrl } from '@/lib/url'
import { MediaPickerModal } from '@/components/landing/MediaLibraryModal'
import ModalGerenciarPortfolio from '@/components/portfolio/ModalGerenciarPortfolio'
import ModalImportarLotePortfolio from '@/components/portfolio/ModalImportarLotePortfolio'
import ModalExportarPdfPortfolio from '@/components/portfolio/ModalExportarPdfPortfolio'
import PortfolioPreviewModal from '@/components/portfolio/PortfolioPreviewModal'

export type AdminPortfolioTab = 'projetos' | 'categorias' | 'banner' | 'parceiras'

interface PickerTarget {
  categoria: 'banner' | 'categoria' | 'branding' | 'favicon' | 'geral'
  currentUrl?: string
  onSelect: (url: string) => void
}

function moveArrayItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list
  const copy = [...list]
  const [moved] = copy.splice(from, 1)
  copy.splice(to, 0, moved)
  return copy.map((item, idx) =>
    typeof item === 'object' && item !== null ? ({ ...(item as object), ordem: idx } as T) : item
  )
}

export default function AdminPortfolioPage({
  embedded = false,
  externalTab,
}: {
  embedded?: boolean
  externalTab?: AdminPortfolioTab
} = {}) {
  const qc = useQueryClient()
  const quickUploadRef = useRef<HTMLInputElement | null>(null)
  const quickUploadCbRef = useRef<((url: string) => void) | null>(null)

  const [tab, setTab] = useState<AdminPortfolioTab>(externalTab ?? 'projetos')

  useEffect(() => {
    if (externalTab) setTab(externalTab)
  }, [externalTab])
  const [config, setConfig] = useState<PortfolioPageConfig>(DEFAULT_PORTFOLIO_CONFIG)
  const [dirtyLocal, setDirtyLocal] = useState(false)
  const [picker, setPicker] = useState<PickerTarget | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)

  // Filtros da aba Projetos
  const [busca, setBusca] = useState('')
  const [filtroCat, setFiltroCat] = useState('todos')
  const [filtroSrv, setFiltroSrv] = useState('todos')
  const [filtroEscopo, setFiltroEscopo] = useState<'todos' | 'so_portfolio' | 'so_catalogo' | 'ambos' | 'ocultos'>('todos')

  // Modais de Projetos
  const [itemEditando, setItemEditando] = useState<PortfolioItem | null>(null)
  const [modalGerenciarOpen, setModalGerenciarOpen] = useState(false)
  const [modalLoteOpen, setModalLoteOpen] = useState(false)
  const [modalPdfOpen, setModalPdfOpen] = useState(false)

  // Categorias
  const [novoNomeCat, setNovoNomeCat] = useState('')
  const [novaDescCat, setNovaDescCat] = useState('')
  const [novoTipoCat, setNovoTipoCat] = useState<'segmento' | 'servico'>('segmento')
  const [catEditandoId, setCatEditandoId] = useState<number | null>(null)
  const [catEditNome, setCatEditNome] = useState('')
  const [catEditDesc, setCatEditDesc] = useState('')

  // Serviço novo na seção parceiras
  const [novoSrvParceira, setNovoSrvParceira] = useState('')

  const { data: configAdminData } = useQuery({
    queryKey: ['admin-portfolio-config'],
    queryFn: portfolioService.adminObterConfig,
  })

  const { data: itensData, isLoading: loadingItens } = useQuery({
    queryKey: ['portfolio-itens-admin'],
    queryFn: () => portfolioService.listar({ incluir_inativos: true }),
  })

  const { data: categoriasData } = useQuery({
    queryKey: ['portfolio-categorias'],
    queryFn: () => portfolioService.listarCategorias(true),
  })

  useEffect(() => {
    if (configAdminData?.draft_config && !dirtyLocal) {
      setConfig(configAdminData.draft_config)
    }
  }, [configAdminData?.draft_config, dirtyLocal])

  const itens = itensData?.itens ?? []
  const categorias = categoriasData?.categorias ?? []
  const servicos = categoriasData?.servicos ?? []

  function updateConfig(updater: (prev: PortfolioPageConfig) => PortfolioPageConfig) {
    setConfig((prev) => updater(prev))
    setDirtyLocal(true)
  }

  function invalidarTudo() {
    qc.invalidateQueries({ queryKey: ['portfolio-itens'] })
    qc.invalidateQueries({ queryKey: ['portfolio-itens-publico'] })
    qc.invalidateQueries({ queryKey: ['portfolio-itens-admin'] })
    qc.invalidateQueries({ queryKey: ['catalogo-itens'] })
    qc.invalidateQueries({ queryKey: ['portfolio-categorias'] })
    qc.invalidateQueries({ queryKey: ['publico-portfolio-config'] })
  }

  // Mutations de Configuração da Página
  const saveDraftMut = useMutation({
    mutationFn: (cfg: PortfolioPageConfig) => portfolioService.adminSalvarConfigRascunho(cfg),
    onSuccess: () => {
      toast.success('Rascunho salvo com sucesso!')
      setDirtyLocal(false)
      qc.invalidateQueries({ queryKey: ['admin-portfolio-config'] })
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Erro ao salvar rascunho.'),
  })

  const publishMut = useMutation({
    mutationFn: (cfg: PortfolioPageConfig) => portfolioService.adminPublicarConfig(cfg),
    onSuccess: () => {
      toast.success('Página de portfólio publicada no ar!')
      setDirtyLocal(false)
      qc.invalidateQueries({ queryKey: ['admin-portfolio-config'] })
      qc.invalidateQueries({ queryKey: ['publico-portfolio-config'] })
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Erro ao publicar página.'),
  })

  const restoreMut = useMutation({
    mutationFn: () => portfolioService.adminRestaurarConfig(),
    onSuccess: (res) => {
      setConfig(res.draft_config)
      setDirtyLocal(false)
      toast.success('Rascunho restaurado para a versão publicada.')
    },
  })

  // Mutations de Projetos
  const toggleFlagMut = useMutation({
    mutationFn: ({ id, campo }: { id: number; campo: PortfolioFlagCampo }) =>
      portfolioService.adminToggleFlag(id, campo),
    onSuccess: () => {
      invalidarTudo()
    },
    onError: () => toast.error('Falha ao atualizar opção.'),
  })

  const duplicarMut = useMutation({
    mutationFn: (id: number) => portfolioService.adminDuplicar(id),
    onSuccess: () => {
      invalidarTudo()
      toast.success('Projeto duplicado com sucesso!')
    },
    onError: () => toast.error('Erro ao duplicar projeto.'),
  })

  const excluirMut = useMutation({
    mutationFn: (id: number) => portfolioService.adminExcluir(id),
    onSuccess: () => {
      invalidarTudo()
      toast.success('Projeto removido.')
    },
    onError: () => toast.error('Erro ao excluir projeto.'),
  })

  const reordenarMut = useMutation({
    mutationFn: (lista: Array<{ id: number; ordem: number }>) =>
      portfolioService.adminReordenar(lista),
    onSuccess: () => {
      invalidarTudo()
    },
  })

  // Mutations de Categorias
  const criarCatMut = useMutation({
    mutationFn: (d: { nome: string; descricao?: string; tipo: 'segmento' | 'servico' }) =>
      portfolioService.adminCriarCategoria(d),
    onSuccess: () => {
      invalidarTudo()
      setNovoNomeCat('')
      setNovaDescCat('')
      toast.success('Categoria cadastrada!')
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Erro ao criar categoria.'),
  })

  const atualizarCatMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<PortfolioCategoriaItem> }) =>
      portfolioService.adminAtualizarCategoria(id, data),
    onSuccess: () => {
      invalidarTudo()
      setCatEditandoId(null)
      toast.success('Categoria atualizada!')
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Erro ao atualizar.'),
  })

  const excluirCatMut = useMutation({
    mutationFn: ({ id, forcar }: { id: number; forcar?: boolean }) =>
      portfolioService.adminExcluirCategoria(id, forcar),
    onSuccess: () => {
      invalidarTudo()
      toast.success('Categoria removida.')
    },
    onError: (err: any) => {
      if (err?.response?.status === 409) {
        const id = Number(err.config?.url?.split('/')?.pop())
        if (window.confirm(`${err.response.data.message}\n\nForçar exclusão mesmo assim?`)) {
          excluirCatMut.mutate({ id, forcar: true })
        }
      } else {
        toast.error(err?.response?.data?.message || 'Erro ao remover categoria.')
      }
    },
  })

  function handleQuickUploadTrigger(cb: (url: string) => void) {
    quickUploadCbRef.current = cb
    quickUploadRef.current?.click()
  }

  async function handleQuickFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !quickUploadCbRef.current) return
    try {
      toast.loading('Enviando imagem para biblioteca...', { id: 'pf-upload' })
      const media = await landingPageService.uploadMidia(file, undefined, 'banner')
      quickUploadCbRef.current(media.url)
      toast.success('Imagem enviada!', { id: 'pf-upload' })
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro no upload.', { id: 'pf-upload' })
    }
  }

  const itensFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return itens.filter((item) => {
      if (filtroCat !== 'todos' && item.categoria !== filtroCat) return false
      if (filtroSrv !== 'todos' && item.servico !== filtroSrv) return false

      const inPort = item.exibir_portfolio !== false
      const inCat = item.exibir_catalogo !== false
      if (filtroEscopo === 'so_portfolio' && !(inPort && !inCat && item.ativo)) return false
      if (filtroEscopo === 'so_catalogo' && !(!inPort && inCat && item.ativo)) return false
      if (filtroEscopo === 'ambos' && !(inPort && inCat && item.ativo)) return false
      if (filtroEscopo === 'ocultos' && item.ativo) return false

      if (q) {
        const hay = `${formatarReferenciaProjeto(item)} ${item.titulo} ${item.subtitulo || ''} ${item.cliente || ''} ${(item.tags || []).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [itens, busca, filtroCat, filtroSrv, filtroEscopo])

  function handleMoverOrdemProjeto(idxAtual: number, direcao: -1 | 1) {
    const target = idxAtual + direcao
    if (target < 0 || target >= itensFiltrados.length) return
    const copy = [...itensFiltrados]
    const [moved] = copy.splice(idxAtual, 1)
    copy.splice(target, 0, moved)
    reordenarMut.mutate(copy.map((it, idx) => ({ id: it.id, ordem: idx })))
  }

  const hasPendingChanges = dirtyLocal || Boolean(configAdminData?.has_unpublished_changes)

  return (
    <div className="min-h-full flex flex-col bg-[#0B0B0C] text-white">
      {/* Input oculto para upload rápido */}
      <input
        ref={quickUploadRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleQuickFileChange}
        className="hidden"
      />

      {/* Cabeçalho Administrativo */}
      <header className={embedded ? 'border-b border-[#1E1E22] bg-[#111114] px-4 py-3 rounded-xl border mb-2' : 'border-b border-[#1E1E22] bg-[#111114] px-4 sm:px-6 py-4'}>
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {!embedded ? (
            <div className="space-y-0.5">
              <div className="flex items-center gap-2.5">
                <Palette className="w-5 h-5 text-[#FFC400]" />
                <h1 className="font-display font-black text-lg sm:text-xl text-white">
                  Gerenciamento do Portfólio
                </h1>
                {hasPendingChanges ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Alterações não publicadas
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                    Publicado
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                Gerencie projetos, integração com o catálogo, banner, diferenciais, seção B2B de confecções e PDF.
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {hasPendingChanges ? (
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Alterações não publicadas
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                  Publicado
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/portfolio"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#FFC400]" />
              <span>Abrir Público</span>
            </a>

            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <MonitorSmartphone className="w-3.5 h-3.5 text-[#FFC400]" />
              <span>Pré-visualizar</span>
            </button>

            <button
              type="button"
              onClick={() => setModalPdfOpen(true)}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-[#FFC400]" />
              <span>Portfólio PDF</span>
            </button>

            <button
              type="button"
              onClick={() => setModalLoteOpen(true)}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-[#FFC400]" />
              <span>Importar Lote</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setItemEditando(null)
                setModalGerenciarOpen(true)
              }}
              className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Projeto</span>
            </button>
          </div>
        </div>

        {/* Barra de Abas + Salvar/Publicar Config */}
        {(!embedded || tab === 'banner' || tab === 'parceiras' || hasPendingChanges) && (
          <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-[#1E1E22] flex flex-wrap items-center justify-between gap-3">
            {!embedded ? (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {[
                  { id: 'projetos', label: `Projetos (${itens.length})`, icon: Layers },
                  { id: 'categorias', label: `Categorias & Serviços (${categorias.length + servicos.length})`, icon: Tag },
                  { id: 'banner', label: 'Banner & Diferenciais', icon: ImageIcon },
                  { id: 'parceiras', label: 'Confecções Parceiras & Geral', icon: Handshake },
                ].map((t) => {
                  const Icon = t.icon
                  const active = tab === t.id
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id as AdminPortfolioTab)}
                      className={clsx(
                        'flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border',
                        active
                          ? 'bg-[#FFC400] text-black border-[#FFC400]'
                          : 'bg-[#17171B] text-zinc-300 border-[#25252B] hover:text-white'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  )
                })}
              </div>
            ) : <div />}

            {(tab === 'banner' || tab === 'parceiras' || hasPendingChanges) && (
              <div className="flex items-center gap-2">
                {hasPendingChanges && (
                  <button
                    type="button"
                    onClick={() => restoreMut.mutate()}
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Descartar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => saveDraftMut.mutate(config)}
                  disabled={saveDraftMut.isPending}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5 text-[#FFC400]" />
                  <span>{saveDraftMut.isPending ? 'Salvando...' : 'Salvar Rascunho'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => publishMut.mutate(config)}
                  disabled={publishMut.isPending}
                  className="btn-primary text-xs py-1.5 px-4 flex items-center gap-1.5 font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{publishMut.isPending ? 'Publicando...' : 'Publicar Página'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {/* ══════════════ ABA 1: PROJETOS ══════════════ */}
        {tab === 'projetos' && (
          <div className="space-y-4">
            {/* Barra de Pesquisa e Filtros Admin */}
            <div className="p-3.5 rounded-2xl border border-[#24242A] bg-[#141418] flex flex-col lg:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por nome, referência (CD-0001), cliente ou tag..."
                  className="input pl-9 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={filtroCat}
                  onChange={(e) => setFiltroCat(e.target.value)}
                  className="input text-xs w-auto min-w-[160px]"
                >
                  <option value="todos">Todas categorias</option>
                  {categorias.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nome}
                    </option>
                  ))}
                </select>

                <select
                  value={filtroSrv}
                  onChange={(e) => setFiltroSrv(e.target.value)}
                  className="input text-xs w-auto min-w-[150px]"
                >
                  <option value="todos">Todos serviços</option>
                  {servicos.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.nome}
                    </option>
                  ))}
                </select>

                <select
                  value={filtroEscopo}
                  onChange={(e) => setFiltroEscopo(e.target.value as typeof filtroEscopo)}
                  className="input text-xs w-auto min-w-[160px]"
                >
                  <option value="todos">Exibição: Todos</option>
                  <option value="ambos">Portfólio + Catálogo</option>
                  <option value="so_portfolio">Somente Portfólio</option>
                  <option value="so_catalogo">Somente Catálogo</option>
                  <option value="ocultos">Ocultos</option>
                </select>
              </div>
            </div>

            {/* Tabela de Projetos */}
            <div className="rounded-2xl border border-[#24242A] bg-[#141418] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-zinc-300">
                  <thead className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 bg-[#1A1A20] border-b border-[#24242A]">
                    <tr>
                      <th className="py-3 px-3 w-16">Ordem</th>
                      <th className="py-3 px-3 w-20">Projeto</th>
                      <th className="py-3 px-3">Nome / Referência</th>
                      <th className="py-3 px-3">Categoria / Serviço</th>
                      <th className="py-3 px-3 text-center">Portfólio</th>
                      <th className="py-3 px-3 text-center">Catálogo</th>
                      <th className="py-3 px-3 text-center">Destaque</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222228]">
                    {loadingItens ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-zinc-500">
                          Carregando projetos...
                        </td>
                      </tr>
                    ) : itensFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-zinc-500">
                          Nenhum projeto encontrado com os filtros atuais.
                        </td>
                      </tr>
                    ) : (
                      itensFiltrados.map((item, idx) => {
                        const refCode = formatarReferenciaProjeto(item)
                        return (
                          <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleMoverOrdemProjeto(idx, -1)}
                                  disabled={idx === 0}
                                  className="p-1 rounded hover:bg-zinc-800 disabled:opacity-25"
                                  title="Subir na ordem"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoverOrdemProjeto(idx, 1)}
                                  disabled={idx === itensFiltrados.length - 1}
                                  className="p-1 rounded hover:bg-zinc-800 disabled:opacity-25"
                                  title="Descer na ordem"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="w-14 h-11 rounded-lg overflow-hidden bg-black border border-zinc-800">
                                <img
                                  src={resolveMediaUrl(item.imagem_principal)}
                                  alt={item.titulo}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <span className="font-bold text-white block line-clamp-1">
                                {item.titulo}
                              </span>
                              <div className="flex items-center gap-2 mt-0.5 text-[10px] text-zinc-400">
                                <span className="font-mono text-[#FFC400]">{refCode}</span>
                                {(item.visualizacoes ?? 0) > 0 && (
                                  <span>• {item.visualizacoes} views</span>
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <span className="block text-[11px] font-semibold text-zinc-200">
                                {getCategoriaNomePortfolio(item.categoria, categorias)}
                              </span>
                              <span className="block text-[10px] text-[#FFC400]">
                                {getServicoNomePortfolio(item.servico, item.tecnica, servicos)}
                              </span>
                            </td>

                            {/* Toggle Portfólio */}
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleFlagMut.mutate({ id: item.id, campo: 'exibir_portfolio' })
                                }
                                className={clsx(
                                  'px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors',
                                  item.exibir_portfolio !== false
                                    ? 'bg-[#FFC400]/15 text-[#FFC400] border-[#FFC400]/40'
                                    : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                                )}
                              >
                                {item.exibir_portfolio !== false ? 'Sim' : 'Não'}
                              </button>
                            </td>

                            {/* Toggle Catálogo */}
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleFlagMut.mutate({ id: item.id, campo: 'exibir_catalogo' })
                                }
                                className={clsx(
                                  'px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors',
                                  item.exibir_catalogo !== false
                                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                                    : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                                )}
                              >
                                {item.exibir_catalogo !== false ? 'Sim' : 'Não'}
                              </button>
                            </td>

                            {/* Destaques Independentes */}
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleFlagMut.mutate({ id: item.id, campo: 'destaque' })
                                  }
                                  title="Destacar no Portfólio"
                                  className={clsx(
                                    'p-1.5 rounded-lg border transition-colors',
                                    item.destaque
                                      ? 'bg-[#FFC400]/15 text-[#FFC400] border-[#FFC400]/40'
                                      : 'bg-zinc-900 text-zinc-600 border-zinc-800 hover:text-zinc-300'
                                  )}
                                >
                                  <Star className={clsx('w-3.5 h-3.5', item.destaque && 'fill-current')} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleFlagMut.mutate({ id: item.id, campo: 'destaque_catalogo' })
                                  }
                                  title="Destacar no Catálogo"
                                  className={clsx(
                                    'p-1.5 rounded-lg border transition-colors',
                                    item.destaque_catalogo
                                      ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                                      : 'bg-zinc-900 text-zinc-600 border-zinc-800 hover:text-zinc-300'
                                  )}
                                >
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>

                            {/* Publicado / Oculto */}
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleFlagMut.mutate({ id: item.id, campo: 'ativo' })
                                }
                                title={item.ativo ? 'Publicado (clique para ocultar)' : 'Oculto (clique para publicar)'}
                                className={clsx(
                                  'p-1.5 rounded-lg transition-colors',
                                  item.ativo
                                    ? 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                                    : 'text-zinc-500 bg-zinc-800 hover:bg-zinc-700'
                                )}
                              >
                                {item.ativo ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                              </button>
                            </td>

                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setItemEditando(item)
                                    setModalGerenciarOpen(true)
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-[#FFC400] hover:text-black text-zinc-200 font-semibold flex items-center gap-1 transition-colors"
                                >
                                  <Edit2 className="w-3 h-3" />
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicarMut.mutate(item.id)}
                                  title="Duplicar projeto"
                                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-[#FFC400] border border-zinc-800"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={`/portfolio/projeto/${item.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Abrir página individual"
                                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Excluir o projeto "${item.titulo}"?`)) {
                                      excluirMut.mutate(item.id)
                                    }
                                  }}
                                  title="Excluir projeto"
                                  className="p-1.5 rounded-lg hover:bg-red-950/40 text-zinc-500 hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════ ABA 2: CATEGORIAS & SERVIÇOS ══════════════ */}
        {tab === 'categorias' && (
          <div className="space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!novoNomeCat.trim()) return
                criarCatMut.mutate({
                  nome: novoNomeCat.trim(),
                  descricao: novaDescCat.trim() || undefined,
                  tipo: novoTipoCat,
                })
              }}
              className="p-4 rounded-2xl border border-[#24242A] bg-[#141418] space-y-3"
            >
              <div className="flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-[#FFC400]" />
                <h2 className="text-sm font-bold text-white">Cadastrar Nova Categoria ou Serviço</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Nome *</label>
                  <input
                    type="text"
                    required
                    value={novoNomeCat}
                    onChange={(e) => setNovoNomeCat(e.target.value)}
                    placeholder="Ex: Escolar, DTF Têxtil..."
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Descrição</label>
                  <input
                    type="text"
                    value={novaDescCat}
                    onChange={(e) => setNovaDescCat(e.target.value)}
                    placeholder="Descrição opcional da categoria"
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Tipo</label>
                  <select
                    value={novoTipoCat}
                    onChange={(e) => setNovoTipoCat(e.target.value as 'segmento' | 'servico')}
                    className="input text-xs"
                  >
                    <option value="segmento">Categoria</option>
                    <option value="servico">Serviço</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={criarCatMut.isPending} className="btn-primary w-full text-xs py-2.5">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar</span>
                  </button>
                </div>
              </div>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[
                { titulo: 'Categorias do Portfólio', lista: categorias },
                { titulo: 'Serviços & Técnicas', lista: servicos },
              ].map((grupo) => (
                <div key={grupo.titulo} className="rounded-2xl border border-[#24242A] bg-[#141418] overflow-hidden">
                  <div className="px-4 py-3 bg-[#1A1A20] border-b border-[#24242A] flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      {grupo.titulo} ({grupo.lista.length})
                    </span>
                  </div>
                  <div className="p-3 divide-y divide-[#222228]">
                    {grupo.lista.map((cat) => {
                      const editando = catEditandoId === cat.id
                      return (
                        <div key={cat.id} className="py-2.5 px-2 flex items-center justify-between gap-3">
                          {editando ? (
                            <div className="flex-1 space-y-2">
                              <input
                                type="text"
                                value={catEditNome}
                                onChange={(e) => setCatEditNome(e.target.value)}
                                className="input text-xs py-1.5"
                                placeholder="Nome"
                              />
                              <input
                                type="text"
                                value={catEditDesc}
                                onChange={(e) => setCatEditDesc(e.target.value)}
                                className="input text-xs py-1.5"
                                placeholder="Descrição"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    atualizarCatMut.mutate({
                                      id: cat.id,
                                      data: { nome: catEditNome.trim(), descricao: catEditDesc.trim() },
                                    })
                                  }
                                  className="btn-primary text-xs py-1 px-3"
                                >
                                  <Check className="w-3.5 h-3.5" /> Salvar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCatEditandoId(null)}
                                  className="btn-secondary text-xs py-1 px-3"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-white">{cat.nome}</span>
                                  {!cat.ativo && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                                      Oculta
                                    </span>
                                  )}
                                </div>
                                {cat.descricao && (
                                  <p className="text-[11px] text-zinc-400 truncate">{cat.descricao}</p>
                                )}
                                <span className="text-[10px] font-mono text-zinc-500">
                                  {cat.slug} · {cat.total_itens ?? 0} projeto(s)
                                </span>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    atualizarCatMut.mutate({
                                      id: cat.id,
                                      data: { ativo: !cat.ativo },
                                    })
                                  }
                                  className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400"
                                  title={cat.ativo ? 'Ocultar' : 'Ativar'}
                                >
                                  {cat.ativo ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCatEditandoId(cat.id)
                                    setCatEditNome(cat.nome)
                                    setCatEditDesc(cat.descricao || '')
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => excluirCatMut.mutate({ id: cat.id })}
                                  className="p-1.5 rounded-lg hover:bg-red-950/40 text-zinc-500 hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══════════════ ABA 3: BANNER & DIFERENCIAIS ══════════════ */}
        {tab === 'banner' && (
          <div className="space-y-6">
            {/* Textos, Botões, Altura e Carrossel do Banner */}
            <div className="p-5 rounded-2xl border border-[#24242A] bg-[#141418] space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FFC400]" />
                Configurações do Banner Principal
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Selo / Badge</label>
                  <input
                    type="text"
                    value={config.hero.badge_texto}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, badge_texto: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Título Linha 1</label>
                  <input
                    type="text"
                    value={config.hero.titulo_linha_1}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, titulo_linha_1: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Título Linha 2 (Amarelo)</label>
                  <input
                    type="text"
                    value={config.hero.titulo_destaque}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, titulo_destaque: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Subtítulo</label>
                  <input
                    type="text"
                    value={config.hero.subtitulo}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, subtitulo: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Botão Primário</label>
                  <input
                    type="text"
                    value={config.hero.botao_primario_texto}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, botao_primario_texto: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Link Botão Primário</label>
                  <input
                    type="text"
                    value={config.hero.botao_primario_link}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, botao_primario_link: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Altura Desktop</label>
                    <select
                      value={config.hero.altura_desktop}
                      onChange={(e) =>
                        updateConfig((c) => ({
                          ...c,
                          hero: { ...c.hero, altura_desktop: e.target.value as any },
                        }))
                      }
                      className="input text-xs"
                    >
                      <option value="compacto">Compacta</option>
                      <option value="medio">Média</option>
                      <option value="amplo">Ampla</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Altura Mobile</label>
                    <select
                      value={config.hero.altura_mobile}
                      onChange={(e) =>
                        updateConfig((c) => ({
                          ...c,
                          hero: { ...c.hero, altura_mobile: e.target.value as any },
                        }))
                      }
                      className="input text-xs"
                    >
                      <option value="compacto">Compacta</option>
                      <option value="medio">Média</option>
                      <option value="amplo">Ampla</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Botão Secundário</label>
                  <input
                    type="text"
                    value={config.hero.botao_secundario_texto}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, botao_secundario_texto: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Link Botão Secundário</label>
                  <input
                    type="text"
                    value={config.hero.botao_secundario_link}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, hero: { ...c.hero, botao_secundario_link: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div className="flex items-center gap-4 pt-4">
                  <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.hero.carrossel_ativo}
                      onChange={(e) =>
                        updateConfig((c) => ({ ...c, hero: { ...c.hero, carrossel_ativo: e.target.checked } }))
                      }
                      className="rounded text-[#FFC400]"
                    />
                    <span>Carrossel automático</span>
                  </label>
                </div>
              </div>

              {/* Banners / Capas Desktop & Mobile */}
              <div className="pt-4 border-t border-[#222228] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    Imagens de Capa (Desktop & Mobile)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((c) => ({
                        ...c,
                        hero: {
                          ...c.hero,
                          banners: [
                            ...c.hero.banners,
                            {
                              id: `pbanner-${Date.now()}`,
                              titulo_interno: `Capa ${c.hero.banners.length + 1}`,
                              imagem_desktop: '',
                              imagem_mobile: '',
                              alt: 'Mockup Camiseta Design',
                              pos_x: 50,
                              pos_y: 50,
                              zoom: 100,
                              enquadramento: 'cover',
                              ordem: c.hero.banners.length,
                              ativo: true,
                            },
                          ],
                        },
                      }))
                    }
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#FFC400]" />
                    <span>Adicionar Slide</span>
                  </button>
                </div>

                {config.hero.banners.map((banner, idx) => (
                  <div key={banner.id} className="p-3.5 rounded-xl border border-[#282830] bg-[#101013] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={banner.titulo_interno}
                        onChange={(e) =>
                          updateConfig((c) => ({
                            ...c,
                            hero: {
                              ...c.hero,
                              banners: c.hero.banners.map((b, i) =>
                                i === idx ? { ...b, titulo_interno: e.target.value } : b
                              ),
                            },
                          }))
                        }
                        className="input text-xs py-1 max-w-xs"
                      />
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                          <input
                            type="checkbox"
                            checked={banner.ativo}
                            onChange={(e) =>
                              updateConfig((c) => ({
                                ...c,
                                hero: {
                                  ...c.hero,
                                  banners: c.hero.banners.map((b, i) =>
                                    i === idx ? { ...b, ativo: e.target.checked } : b
                                  ),
                                },
                              }))
                            }
                          />
                          <span>Ativo</span>
                        </label>
                        {config.hero.banners.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig((c) => ({
                                ...c,
                                hero: {
                                  ...c.hero,
                                  banners: c.hero.banners.filter((_, i) => i !== idx),
                                },
                              }))
                            }
                            className="p-1.5 text-zinc-500 hover:text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(['imagem_desktop', 'imagem_mobile'] as const).map((campo) => (
                        <div key={campo} className="space-y-1.5">
                          <label className="block text-[11px] font-semibold text-zinc-400">
                            {campo === 'imagem_desktop' ? 'Imagem Desktop' : 'Imagem Mobile'}
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={banner[campo]}
                              onChange={(e) =>
                                updateConfig((c) => ({
                                  ...c,
                                  hero: {
                                    ...c.hero,
                                    banners: c.hero.banners.map((b, i) =>
                                      i === idx ? { ...b, [campo]: e.target.value } : b
                                    ),
                                  },
                                }))
                              }
                              placeholder="/landing/... ou URL"
                              className="input text-xs flex-1"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPicker({
                                  categoria: 'banner',
                                  currentUrl: banner[campo],
                                  onSelect: (url) =>
                                    updateConfig((c) => ({
                                      ...c,
                                      hero: {
                                        ...c.hero,
                                        banners: c.hero.banners.map((b, i) =>
                                          i === idx ? { ...b, [campo]: url } : b
                                        ),
                                      },
                                    })),
                                })
                              }
                              className="btn-secondary text-xs py-2 px-2.5"
                            >
                              Biblioteca
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickUploadTrigger((url) =>
                                  updateConfig((c) => ({
                                    ...c,
                                    hero: {
                                      ...c.hero,
                                      banners: c.hero.banners.map((b, i) =>
                                        i === idx ? { ...b, [campo]: url } : b
                                      ),
                                    },
                                  }))
                                )
                              }
                              className="btn-secondary text-xs py-2 px-2.5"
                            >
                              Upload
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                      <div>
                        <label className="block text-zinc-400 mb-1">Enquadramento</label>
                        <select
                          value={banner.enquadramento}
                          onChange={(e) =>
                            updateConfig((c) => ({
                              ...c,
                              hero: {
                                ...c.hero,
                                banners: c.hero.banners.map((b, i) =>
                                  i === idx ? { ...b, enquadramento: e.target.value as 'cover' | 'contain' } : b
                                ),
                              },
                            }))
                          }
                          className="input text-xs py-1.5"
                        >
                          <option value="cover">Preencher (cover)</option>
                          <option value="contain">Completo (contain)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">Posição X ({banner.pos_x}%)</label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={banner.pos_x}
                          onChange={(e) =>
                            updateConfig((c) => ({
                              ...c,
                              hero: {
                                ...c.hero,
                                banners: c.hero.banners.map((b, i) =>
                                  i === idx ? { ...b, pos_x: Number(e.target.value) } : b
                                ),
                              },
                            }))
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">Posição Y ({banner.pos_y}%)</label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={banner.pos_y}
                          onChange={(e) =>
                            updateConfig((c) => ({
                              ...c,
                              hero: {
                                ...c.hero,
                                banners: c.hero.banners.map((b, i) =>
                                  i === idx ? { ...b, pos_y: Number(e.target.value) } : b
                                ),
                              },
                            }))
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">Zoom ({banner.zoom}%)</label>
                        <input
                          type="range"
                          min={60}
                          max={180}
                          value={banner.zoom}
                          onChange={(e) =>
                            updateConfig((c) => ({
                              ...c,
                              hero: {
                                ...c.hero,
                                banners: c.hero.banners.map((b, i) =>
                                  i === idx ? { ...b, zoom: Number(e.target.value) } : b
                                ),
                              },
                            }))
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Diferenciais Editáveis */}
            <div className="p-5 rounded-2xl border border-[#24242A] bg-[#141418] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Faixa de Diferenciais</h2>
                <button
                  type="button"
                  onClick={() =>
                    updateConfig((c) => ({
                      ...c,
                      diferenciais: [
                        ...c.diferenciais,
                        {
                          id: `pdif-${Date.now()}`,
                          icone: 'check',
                          texto: 'Novo diferencial.',
                          ordem: c.diferenciais.length,
                          ativo: true,
                        },
                      ],
                    }))
                  }
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 text-[#FFC400]" />
                  <span>Adicionar Diferencial</span>
                </button>
              </div>

              <div className="space-y-2">
                {config.diferenciais.map((dif, idx) => (
                  <div key={dif.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl bg-[#101013] border border-[#24242A]">
                    <select
                      value={dif.icone}
                      onChange={(e) =>
                        updateConfig((c) => ({
                          ...c,
                          diferenciais: c.diferenciais.map((d, i) =>
                            i === idx ? { ...d, icone: e.target.value } : d
                          ),
                        }))
                      }
                      className="input text-xs py-1.5 w-36"
                    >
                      <option value="palette">Paleta / Design</option>
                      <option value="check">Check / Produção</option>
                      <option value="zap">Raio / Agilidade</option>
                      <option value="message">Atendimento</option>
                      <option value="handshake">Parceria</option>
                      <option value="award">Qualidade</option>
                      <option value="shield">Garantia</option>
                      <option value="sparkles">Destaque</option>
                    </select>
                    <input
                      type="text"
                      value={dif.texto}
                      onChange={(e) =>
                        updateConfig((c) => ({
                          ...c,
                          diferenciais: c.diferenciais.map((d, i) =>
                            i === idx ? { ...d, texto: e.target.value } : d
                          ),
                        }))
                      }
                      className="input text-xs py-1.5 flex-1"
                    />
                    <label className="flex items-center gap-1 text-xs text-zinc-300 px-1">
                      <input
                        type="checkbox"
                        checked={dif.ativo}
                        onChange={(e) =>
                          updateConfig((c) => ({
                            ...c,
                            diferenciais: c.diferenciais.map((d, i) =>
                              i === idx ? { ...d, ativo: e.target.checked } : d
                            ),
                          }))
                        }
                      />
                      <span>Ativo</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((c) => ({
                          ...c,
                          diferenciais: moveArrayItem(c.diferenciais, idx, idx - 1),
                        }))
                      }
                      disabled={idx === 0}
                      className="p-1 text-zinc-400 disabled:opacity-25"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((c) => ({
                          ...c,
                          diferenciais: moveArrayItem(c.diferenciais, idx, idx + 1),
                        }))
                      }
                      disabled={idx === config.diferenciais.length - 1}
                      className="p-1 text-zinc-400 disabled:opacity-25"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((c) => ({
                          ...c,
                          diferenciais: c.diferenciais.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1 text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ══════════════ ABA 4: CONFECÇÕES PARCEIRAS & GERAL ══════════════ */}
        {tab === 'parceiras' && (
          <div className="space-y-6">
            {/* Seção Confecções Parceiras */}
            <div className="p-5 rounded-2xl border border-[#24242A] bg-[#141418] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Handshake className="w-4 h-4 text-[#FFC400]" />
                  Seção Confecções Parceiras ("VOCÊ PRODUZ. A GENTE CRIA.")
                </h2>
                <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.parceiras.ativo}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, parceiras: { ...c.parceiras, ativo: e.target.checked } }))
                    }
                    className="rounded text-[#FFC400]"
                  />
                  <span>Exibir seção</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Badge</label>
                  <input
                    type="text"
                    value={config.parceiras.badge}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, parceiras: { ...c.parceiras, badge: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Título Linha 1</label>
                  <input
                    type="text"
                    value={config.parceiras.titulo_linha_1}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        parceiras: { ...c.parceiras, titulo_linha_1: e.target.value },
                      }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Título Destaque (Amarelo)</label>
                  <input
                    type="text"
                    value={config.parceiras.titulo_destaque}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        parceiras: { ...c.parceiras, titulo_destaque: e.target.value },
                      }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Descrição</label>
                  <textarea
                    rows={2}
                    value={config.parceiras.descricao}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        parceiras: { ...c.parceiras, descricao: e.target.value },
                      }))
                    }
                    className="textarea text-xs min-h-[64px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Imagem da Seção</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={config.parceiras.imagem}
                      onChange={(e) =>
                        updateConfig((c) => ({ ...c, parceiras: { ...c.parceiras, imagem: e.target.value } }))
                      }
                      className="input text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPicker({
                          categoria: 'geral',
                          currentUrl: config.parceiras.imagem,
                          onSelect: (url) =>
                            updateConfig((c) => ({ ...c, parceiras: { ...c.parceiras, imagem: url } })),
                        })
                      }
                      className="btn-secondary text-xs py-2 px-3"
                    >
                      Biblioteca
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickUploadTrigger((url) =>
                          updateConfig((c) => ({ ...c, parceiras: { ...c.parceiras, imagem: url } }))
                        )
                      }
                      className="btn-secondary text-xs py-2 px-3"
                    >
                      Upload
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Texto do Botão</label>
                  <input
                    type="text"
                    value={config.parceiras.botao_texto}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        parceiras: { ...c.parceiras, botao_texto: e.target.value },
                      }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Link Customizado (vazio = WhatsApp)
                  </label>
                  <input
                    type="text"
                    value={config.parceiras.botao_link}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        parceiras: { ...c.parceiras, botao_link: e.target.value },
                      }))
                    }
                    placeholder="Opcional"
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Mensagem Automática do WhatsApp (Parceria)
                  </label>
                  <input
                    type="text"
                    value={config.parceiras.whatsapp_mensagem}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        parceiras: { ...c.parceiras, whatsapp_mensagem: e.target.value },
                      }))
                    }
                    className="input text-xs"
                  />
                </div>
              </div>

              {/* Lista de serviços da seção parceiras */}
              <div className="pt-3 border-t border-[#222228] space-y-2">
                <span className="text-xs font-bold text-zinc-200 block">
                  Serviços Apresentados na Seção
                </span>
                <div className="space-y-1.5">
                  {config.parceiras.servicos.map((srv, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={srv}
                        onChange={(e) =>
                          updateConfig((c) => ({
                            ...c,
                            parceiras: {
                              ...c.parceiras,
                              servicos: c.parceiras.servicos.map((s, i) =>
                                i === idx ? e.target.value : s
                              ),
                            },
                          }))
                        }
                        className="input text-xs py-1.5 flex-1"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((c) => ({
                            ...c,
                            parceiras: {
                              ...c.parceiras,
                              servicos: c.parceiras.servicos.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        className="p-1.5 text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={novoSrvParceira}
                    onChange={(e) => setNovoSrvParceira(e.target.value)}
                    placeholder="Adicionar novo item de serviço..."
                    className="input text-xs py-1.5 flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!novoSrvParceira.trim()) return
                      updateConfig((c) => ({
                        ...c,
                        parceiras: {
                          ...c.parceiras,
                          servicos: [...c.parceiras.servicos, novoSrvParceira.trim()],
                        },
                      }))
                      setNovoSrvParceira('')
                    }}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar
                  </button>
                </div>
              </div>
            </div>

            {/* Galeria, Mobile, WhatsApp & SEO */}
            <div className="p-5 rounded-2xl border border-[#24242A] bg-[#141418] space-y-4">
              <h2 className="text-sm font-bold text-white">Galeria, Mobile, Contato & SEO</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Título da Galeria
                  </label>
                  <input
                    type="text"
                    value={config.galeria.titulo}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, galeria: { ...c.galeria, titulo: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Subtítulo da Galeria
                  </label>
                  <input
                    type="text"
                    value={config.galeria.subtitulo}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        galeria: { ...c.galeria, subtitulo: e.target.value },
                      }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Colunas Padrão no Mobile
                  </label>
                  <select
                    value={config.galeria.colunas_mobile_padrao}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        galeria: { ...c.galeria, colunas_mobile_padrao: Number(e.target.value) as 1 | 2 },
                      }))
                    }
                    className="input text-xs"
                  >
                    <option value={2}>2 colunas por linha</option>
                    <option value={1}>1 coluna (imagens maiores)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    WhatsApp do Portfólio (opcional)
                  </label>
                  <input
                    type="text"
                    value={config.geral.whatsapp_numero}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        geral: { ...c.geral, whatsapp_numero: e.target.value },
                      }))
                    }
                    placeholder="Vazio = usa da Landing Page"
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Link Botão "Solicitar orçamento" (opcional)
                  </label>
                  <input
                    type="text"
                    value={config.geral.link_orcamento_geral}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        geral: { ...c.geral, link_orcamento_geral: e.target.value },
                      }))
                    }
                    placeholder="Vazio = WhatsApp automático"
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Título SEO (Compartilhamento)
                  </label>
                  <input
                    type="text"
                    value={config.geral.seo_titulo}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, geral: { ...c.geral, seo_titulo: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Imagem SEO (OG Image)
                  </label>
                  <input
                    type="text"
                    value={config.geral.seo_imagem}
                    onChange={(e) =>
                      updateConfig((c) => ({ ...c, geral: { ...c.geral, seo_imagem: e.target.value } }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Descrição SEO
                  </label>
                  <input
                    type="text"
                    value={config.geral.seo_descricao}
                    onChange={(e) =>
                      updateConfig((c) => ({
                        ...c,
                        geral: { ...c.geral, seo_descricao: e.target.value },
                      }))
                    }
                    className="input text-xs"
                  />
                </div>
                <div className="sm:col-span-3 flex flex-wrap gap-6 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                    <input
                      type="checkbox"
                      checked={config.galeria.permitir_alternar_colunas_mobile}
                      onChange={(e) =>
                        updateConfig((c) => ({
                          ...c,
                          galeria: {
                            ...c.galeria,
                            permitir_alternar_colunas_mobile: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span>Permitir visitante alternar 1/2 colunas no mobile</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                    <input
                      type="checkbox"
                      checked={config.geral.mostrar_nav_mobile}
                      onChange={(e) =>
                        updateConfig((c) => ({
                          ...c,
                          geral: { ...c.geral, mostrar_nav_mobile: e.target.checked },
                        }))
                      }
                    />
                    <span>Exibir barra inferior mobile (Início, Catálogo, Portfólio, Contato)</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modais */}
      {modalGerenciarOpen && (
        <ModalGerenciarPortfolio
          itemParaEditar={itemEditando}
          onClose={() => {
            setModalGerenciarOpen(false)
            setItemEditando(null)
          }}
          onSuccess={invalidarTudo}
        />
      )}

      {modalLoteOpen && (
        <ModalImportarLotePortfolio
          categorias={categorias}
          servicos={servicos}
          onClose={() => setModalLoteOpen(false)}
          onSuccess={invalidarTudo}
        />
      )}

      {modalPdfOpen && (
        <ModalExportarPdfPortfolio
          todosItens={itens}
          categorias={categorias}
          logoUrl={configAdminData?.brand_geral?.logo_url || '/logo.svg'}
          whatsappPadrao={
            config.geral.whatsapp_numero || configAdminData?.links_config?.whatsapp_numero || ''
          }
          onClose={() => setModalPdfOpen(false)}
        />
      )}

      {previewOpen && (
        <PortfolioPreviewModal
          config={config}
          brandGeral={configAdminData?.brand_geral}
          linksConfig={configAdminData?.links_config}
          itens={itens.filter((i) => i.ativo && i.exibir_portfolio !== false)}
          categorias={categorias}
          servicos={servicos}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {picker && (
        <MediaPickerModal
          open
          defaultCategoria={picker.categoria}
          currentUrl={picker.currentUrl}
          onSelect={(url) => {
            picker.onSelect(url)
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  )
}
