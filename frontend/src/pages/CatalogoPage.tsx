import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { catalogoSolicitacoesService, landingPageService, portfolioService, PortfolioItem } from '@/services/api'
import { DEFAULT_LANDING_CONFIG } from '@/lib/landingDefaults'
import { resolveMediaUrl } from '@/lib/url'
import {
  CATALOGO_SHOWCASE_FALLBACK,
  CatalogoModeloMockupMeta,
  CATEGORIAS_VISUAIS,
  CategoriaVisualConfig,
  formatarReferencia,
  getServicoLabelCatalogo,
  isSublimacaoTotal,
  itemPertenceCategoria,
  itemPertenceServico,
  normalizarTexto,
  resolverWhatsappUrl,
  SERVICOS_CATALOGO,
  TECIDOS_CATALOGO,
} from '@/lib/catalogoConfig'
import CatalogoCamisaPreview, { CamisaMockupSvg } from '@/components/portfolio/CatalogoCamisaPreview'
import CatalogoDetalheModal from '@/components/portfolio/CatalogoDetalheModal'
import ModalGerenciarPortfolio from '@/components/portfolio/ModalGerenciarPortfolio'
import ModalPainelGerenciadorPortfolio from '@/components/portfolio/ModalPainelGerenciadorPortfolio'
import ModalExportarPdfPortfolio from '@/components/portfolio/ModalExportarPdfPortfolio'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import {
  ArrowDown,
  Edit2,
  FileText,
  Heart,
  Home,
  Layers,
  LayoutGrid,
  MessageCircle,
  Plus,
  Search,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'

const FAVORITOS_STORAGE_KEY = 'cd_catalogo_favoritos_v1'
const CACHE_ITENS_KEY = 'cd_catalogo_itens_cache_v1'
const CACHE_CATS_KEY = 'cd_catalogo_cats_cache_v1'
const CACHE_LANDING_KEY = 'cd_landing_public_cache_v1'

function lerCacheLocal<T>(chave: string): T | undefined {
  try {
    const raw = localStorage.getItem(chave)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as { ts?: number; data?: T }
    if (!parsed || typeof parsed !== 'object' || !('data' in parsed)) return undefined
    return parsed.data
  } catch {
    return undefined
  }
}

function salvarCacheLocal<T>(chave: string, data: T): void {
  try {
    localStorage.setItem(chave, JSON.stringify({ ts: Date.now(), data }))
  } catch {
    // Ignora limite de quota do localStorage
  }
}

type OrdenacaoCatalogo = 'recentes' | 'populares' | 'menor-preco'
type AbaMobile = 'inicio' | 'catalogo' | 'favoritos' | 'contato'

function getMockupCategoria(cat: CategoriaVisualConfig): CatalogoModeloMockupMeta {
  switch (cat.estiloCamisa) {
    case 'esportivo':
      return { primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', accentColor: '#60A5FA', pattern: 'stripe' }
    case 'fardamento':
      return { primaryColor: '#1E293B', secondaryColor: '#F8FAFC', accentColor: '#38BDF8', pattern: 'polo' }
    case 'abada':
      return { primaryColor: '#DB2777', secondaryColor: '#06B6D4', accentColor: '#FACC15', pattern: 'carnaval' }
    case 'anime':
      return { primaryColor: '#4C1D95', secondaryColor: '#F43F5E', accentColor: '#FACC15', pattern: 'anime' }
    case 'personalizado':
      return { primaryColor: '#059669', secondaryColor: '#FFFFFF', accentColor: '#A7F3D0', pattern: 'chevron' }
    case 'evento':
      return { primaryColor: '#EA580C', secondaryColor: '#FFFBEB', accentColor: '#FDE047', pattern: 'stripe' }
    case 'religioso':
      return { primaryColor: '#F8FAFC', secondaryColor: '#0284C7', accentColor: '#FFC400', pattern: 'classic' }
    default:
      return { primaryColor: '#B91C1C', secondaryColor: '#FFFFFF', accentColor: '#FCA5A5', pattern: 'bull' }
  }
}

interface CatalogoPageProps {
  isPublic?: boolean
}

export default function CatalogoPage({ isPublic = false }: CatalogoPageProps) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, isAdmin } = useAuthStore()
  const isAdm = isAdmin()

  // Estados de filtros e navegação
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>(
    () => searchParams.get('categoria') || 'todos'
  )
  const [servicoAtivo, setServicoAtivo] = useState<string>(
    () => searchParams.get('servico') || 'todos'
  )
  const [busca, setBusca] = useState<string>(() => searchParams.get('busca') || '')
  const [ordenacao, setOrdenacao] = useState<OrdenacaoCatalogo>('recentes')
  const [tecidoFiltro, setTecidoFiltro] = useState<string>('todos')
  const [somenteFavoritos, setSomenteFavoritos] = useState<boolean>(false)
  const [mostrarFiltrosExtras, setMostrarFiltrosExtras] = useState<boolean>(false)
  const [abaMobileAtiva, setAbaMobileAtiva] = useState<AbaMobile>('catalogo')

  // Favoritos persistidos localmente
  const [favoritosIds, setFavoritosIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITOS_STORAGE_KEY)
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'number') : []
    } catch {
      return []
    }
  })

  // Modais
  const [itemVisualizando, setItemVisualizando] = useState<
    (PortfolioItem & { mockupMeta?: CatalogoModeloMockupMeta }) | null
  >(null)
  const [itemParaEditar, setItemParaEditar] = useState<PortfolioItem | null>(null)
  const [showModalGerenciar, setShowModalGerenciar] = useState(false)
  const [showPainelGerenciador, setShowPainelGerenciador] = useState(false)
  const [showModalPdf, setShowModalPdf] = useState(false)
  const [showServicosModal, setShowServicosModal] = useState(false)
  const [showFavOrcModal, setShowFavOrcModal] = useState(false)
  const [favNome, setFavNome] = useState('')
  const [favWhats, setFavWhats] = useState('')
  const [favQtd, setFavQtd] = useState('10')
  const [favObs, setFavObs] = useState('')
  const [enviandoFav, setEnviandoFav] = useState(false)

  // Itens do catálogo (escopo: 'catalogo' respeita exibir_catalogo independente do portfólio)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['catalogo-itens', isAdm],
    queryFn: async () => {
      const res = await portfolioService.listar({
        escopo: 'catalogo',
        incluir_inativos: isAdm,
      })
      if (!isAdm) salvarCacheLocal(CACHE_ITENS_KEY, res)
      return res
    },
    initialData: !isAdm ? () => lerCacheLocal(CACHE_ITENS_KEY) : undefined,
    initialDataUpdatedAt: 0,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  })

  // Configuração da Landing Page (carrega após itens principais para não disputar thread do PHP local)
  const { data: landingData } = useQuery({
    queryKey: ['publico-landing-page'],
    queryFn: async () => {
      const res = await landingPageService.publico()
      salvarCacheLocal(CACHE_LANDING_KEY, res)
      return res
    },
    initialData: () => lerCacheLocal(CACHE_LANDING_KEY),
    initialDataUpdatedAt: 0,
    enabled: !isLoading,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  })

  const landingConfig = landingData?.config ?? DEFAULT_LANDING_CONFIG
  const logoSrc = resolveMediaUrl(landingConfig.geral.logo_url || '/logo.svg') || '/logo.svg'

  // Categorias e serviços do backend (carrega após itens principais)
  const { data: categoriasData } = useQuery({
    queryKey: ['portfolio-categorias'],
    queryFn: async () => {
      const res = await portfolioService.listarCategorias()
      salvarCacheLocal(CACHE_CATS_KEY, res)
      return res
    },
    initialData: !isAdm ? () => lerCacheLocal(CACHE_CATS_KEY) : undefined,
    initialDataUpdatedAt: 0,
    enabled: !isLoading,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  })

  const itensBackend = data?.itens ?? []
  const usandoFallback = !isLoading && (isError || itensBackend.length === 0)
  const baseItens = useMemo<(PortfolioItem & { mockupMeta?: CatalogoModeloMockupMeta })[]>(
    () => (usandoFallback ? CATALOGO_SHOWCASE_FALLBACK : itensBackend),
    [usandoFallback, itensBackend]
  )

  // Abre modal automático se vier `?item=ID` na URL
  useEffect(() => {
    const itemIdParam = searchParams.get('item')
    if (itemIdParam && baseItens.length > 0 && !itemVisualizando) {
      const achado = baseItens.find((i) => i.id === Number(itemIdParam))
      if (achado) setItemVisualizando(achado)
    }
  }, [searchParams, baseItens, itemVisualizando])

  // Categorias visuais (8 oficiais + eventuais categorias extras do backend)
  const categoriasExibicao = useMemo<CategoriaVisualConfig[]>(() => {
    const backendCats = categoriasData?.categorias ?? []
    const extras: CategoriaVisualConfig[] = backendCats
      .filter(
        (bCat) =>
          !CATEGORIAS_VISUAIS.some(
            (v) =>
              normalizarTexto(v.slug) === normalizarTexto(bCat.slug) ||
              v.aliases.includes(normalizarTexto(bCat.slug))
          )
      )
      .map((bCat) => ({
        id: bCat.slug,
        nome: bCat.nome,
        slug: bCat.slug,
        aliases: [bCat.slug, bCat.nome],
        corDestaque: '#2563EB',
        corSecundaria: '#FFFFFF',
        estiloCamisa: 'outros',
      }))

    return [...CATEGORIAS_VISUAIS, ...extras]
  }, [categoriasData?.categorias])

  // Serviços (7 oficiais + eventuais serviços extras do backend)
  const servicosExibicao = useMemo(() => {
    const backendSrvs = categoriasData?.servicos ?? []
    const extras = backendSrvs
      .filter(
        (bSrv) =>
          !SERVICOS_CATALOGO.some(
            (s) =>
              normalizarTexto(s.id) === normalizarTexto(bSrv.slug) ||
              s.aliases.includes(normalizarTexto(bSrv.slug))
          )
      )
      .map((bSrv) => ({
        id: bSrv.slug,
        label: bSrv.nome,
        aliases: [bSrv.slug, bSrv.nome],
      }))

    return [...SERVICOS_CATALOGO, ...extras]
  }, [categoriasData?.servicos])

  // Filtragem e ordenação
  const itensFiltrados = useMemo(() => {
    const termo = normalizarTexto(busca)

    const filtrados = baseItens.filter((item) => {
      if (somenteFavoritos && !favoritosIds.includes(item.id)) return false
      if (categoriaAtiva !== 'todos' && !itemPertenceCategoria(item, categoriaAtiva)) return false
      if (servicoAtivo !== 'todos' && !itemPertenceServico(item, servicoAtivo)) return false
      if (
        tecidoFiltro !== 'todos' &&
        !normalizarTexto(item.tecido).includes(normalizarTexto(tecidoFiltro))
      ) {
        return false
      }
      if (termo) {
        const ref = normalizarTexto(formatarReferencia(item.id))
        const campos = normalizarTexto(
          `${ref} ${item.titulo} ${item.subtitulo || ''} ${item.descricao || ''} ${item.tecido || ''} ${item.tecnica || ''} ${(item.tags || []).join(' ')} ${(item.cores || []).join(' ')}`
        )
        if (!campos.includes(termo)) return false
      }
      return true
    })

    return [...filtrados].sort((a, b) => {
      if (ordenacao === 'populares') {
        return (b.curtidas || 0) - (a.curtidas || 0)
      }
      if (ordenacao === 'menor-preco') {
        const subA = isSublimacaoTotal(a) ? 34 : 999
        const subB = isSublimacaoTotal(b) ? 34 : 999
        if (subA !== subB) return subA - subB
        return (a.ordem || a.id) - (b.ordem || b.id)
      }
      // recentes (prioriza destaque_catalogo no catálogo comercial)
      const destA = Boolean(a.destaque_catalogo ?? a.destaque)
      const destB = Boolean(b.destaque_catalogo ?? b.destaque)
      if (destA !== destB) return destA ? -1 : 1
      return b.id - a.id
    })
  }, [
    baseItens,
    somenteFavoritos,
    favoritosIds,
    categoriaAtiva,
    servicoAtivo,
    tecidoFiltro,
    busca,
    ordenacao,
  ])

  const curtirMutation = useMutation({
    mutationFn: (id: number) => portfolioService.curtir(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['portfolio-itens'] })
    },
  })

  const excluirMutation = useMutation({
    mutationFn: (id: number) => portfolioService.adminExcluir(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['portfolio-itens'] })
      toast.success('Modelo removido com sucesso.')
    },
  })

  function handleToggleFavorito(item: PortfolioItem) {
    setFavoritosIds((prev) => {
      const existe = prev.includes(item.id)
      const next = existe ? prev.filter((id) => id !== item.id) : [...prev, item.id]
      try {
        localStorage.setItem(FAVORITOS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignora erro de storage
      }
      if (!existe) {
        if (!usandoFallback) curtirMutation.mutate(item.id)
        toast.success(`"${item.titulo}" salvo nos favoritos!`)
      } else {
        toast('Removido dos favoritos.', { icon: '♡' })
      }
      return next
    })
  }

  function handleConfirmarExclusao(item: PortfolioItem) {
    if (window.confirm(`Tem certeza que deseja remover o modelo "${item.titulo}"?`)) {
      excluirMutation.mutate(item.id)
    }
  }

  function handleSolicitarOrcamentoGeral() {
    const url = resolverWhatsappUrl(
      landingConfig,
      'Olá! Estava navegando no catálogo online da Camiseta Design e gostaria de solicitar um orçamento.'
    )
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function scrollToVitrine() {
    const el = document.getElementById('catalogo-vitrine')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function limparFiltros() {
    setCategoriaAtiva('todos')
    setServicoAtivo('todos')
    setTecidoFiltro('todos')
    setBusca('')
    setSomenteFavoritos(false)
    setAbaMobileAtiva('catalogo')
  }

  const temFiltroAtivo =
    categoriaAtiva !== 'todos' ||
    servicoAtivo !== 'todos' ||
    tecidoFiltro !== 'todos' ||
    busca.trim() !== '' ||
    somenteFavoritos

  return (
    <div
      className={clsx(
        'text-white flex flex-col font-reading selection:bg-[#FFC400] selection:text-black w-full max-w-full overflow-x-clip',
        isPublic ? 'min-h-screen pb-20 md:pb-0' : 'min-h-full'
      )}
      style={{ backgroundColor: '#080808' }}
    >
      {/* ── 1. CABEÇALHO HORIZONTAL COMPACTO (Versão Pública sem sidebar admin) ── */}
      {isPublic && (
        <header className="sticky top-0 z-30 w-full border-b border-[#1E1E1E] bg-[#080808]/95 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
            {/* Logomarca original CD + Nome */}
            <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <img
                src={logoSrc}
                alt="Camiseta Design"
                className="h-7 sm:h-9 w-auto object-contain flex-shrink-0"
                onError={(e) => {
                  const img = e.currentTarget
                  img.onerror = null
                  img.src = '/logo.png'
                }}
              />
              <div className="leading-none min-w-0">
                <span className="font-display font-black text-xs sm:text-base tracking-tight text-white uppercase block truncate">
                  Camiseta <span className="text-[#FFC400]">Design</span>
                </span>
                <span className="text-[10px] text-zinc-400 font-medium hidden sm:block">
                  Confecção & Estamparia
                </span>
              </div>
            </Link>

            {/* Navegação Central Desktop */}
            <nav className="hidden lg:flex items-center gap-7 text-xs font-semibold">
              <Link to="/" className="text-zinc-300 hover:text-white transition-colors">
                Início
              </Link>
              <Link to="/portfolio" className="text-zinc-300 hover:text-white transition-colors">
                Portfólio
              </Link>
              <button
                type="button"
                onClick={() => {
                  limparFiltros()
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="relative py-1 text-white font-bold"
              >
                Catálogo
                <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-[#FFC400]" />
              </button>
              <button
                type="button"
                onClick={() => setShowServicosModal(true)}
                className="text-zinc-300 hover:text-white transition-colors"
              >
                Nossos serviços
              </button>
            </nav>

            {/* Pesquisa + Favoritos + CTA Orçamento */}
            <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
              <div className="relative hidden md:block w-52 xl:w-64">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Pesquisar modelos..."
                  className="w-full h-9 pl-8 pr-7 rounded-lg bg-[#171717] border border-[#262626] text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#FFC400] transition-colors"
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    aria-label="Limpar pesquisa"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Favoritos com contador */}
              <button
                type="button"
                onClick={() => {
                  setSomenteFavoritos((prev) => !prev)
                  scrollToVitrine()
                }}
                className={clsx(
                  'relative h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border flex items-center justify-center gap-1 sm:gap-1.5 transition-colors flex-shrink-0',
                  somenteFavoritos
                    ? 'bg-[#FFC400]/15 border-[#FFC400] text-[#FFC400]'
                    : 'bg-[#171717] border-[#262626] text-zinc-200 hover:border-zinc-500'
                )}
                title="Meus favoritos"
                aria-label="Favoritos"
              >
                <Heart className={clsx('w-4 h-4', somenteFavoritos && 'fill-[#FFC400]')} />
                <span className="text-[11px] font-bold">{favoritosIds.length}</span>
              </button>

              {favoritosIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowFavOrcModal(true)}
                  className="hidden sm:inline-flex items-center h-9 px-3 rounded-lg border border-[#FFC400]/50 bg-[#FFC400]/10 text-[#FFC400] text-xs font-bold hover:bg-[#FFC400]/20 whitespace-nowrap flex-shrink-0"
                >
                  Orçar Favoritos ({favoritosIds.length})
                </button>
              )}

              {/* Botão amarelo Solicitar orçamento */}
              <button
                type="button"
                onClick={handleSolicitarOrcamentoGeral}
                className="h-8 sm:h-9 px-2.5 sm:px-4 rounded-lg bg-[#FFC400] hover:bg-[#FFD033] text-black text-[11px] sm:text-xs font-extrabold tracking-tight transition-all whitespace-nowrap font-display flex-shrink-0"
              >
                <span className="sm:hidden">Orçamento</span>
                <span className="hidden sm:inline">Solicitar orçamento</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* ── Barra Administrativa (Apenas dentro do painel logado, nunca na versão pública) ── */}
      {!isPublic && isAdm && (
        <div className="border-b border-[#1E1E1E] bg-[#111111] px-4 sm:px-8 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FFC400]">
                Modo Gestão do Catálogo
              </span>
              <span className="text-xs text-zinc-400">
                • {itensBackend.length} modelos cadastrados
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowModalPdf(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#171717] hover:bg-[#222222] text-zinc-200 border border-[#2C2C2C]"
              >
                <FileText className="w-3.5 h-3.5 text-[#FFC400]" />
                <span>Catálogo PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPainelGerenciador(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#171717] hover:bg-[#222222] text-zinc-200 border border-[#2C2C2C]"
              >
                <Layers className="w-3.5 h-3.5 text-[#FFC400]" />
                <span>Gerenciador</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setItemParaEditar(null)
                  setShowModalGerenciar(true)
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#FFC400] hover:bg-[#FFD033] text-black"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo Modelo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-6 sm:space-y-9">
        {/* ── 2. BANNER PRINCIPAL COMPACTO ── */}
        <section className="relative overflow-hidden rounded-2xl border border-[#242424] bg-[#0D0D0D]">
          {/* Elementos gráficos diagonais discretos em amarelo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-1/2 overflow-hidden"
          >
            <div className="absolute -right-12 -top-12 w-32 h-[160%] bg-[#FFC400]/15 -skew-x-12" />
            <div className="absolute right-20 -top-12 w-10 h-[160%] bg-[#FFC400]/90 -skew-x-12 hidden sm:block opacity-85" />
            <div className="absolute right-36 -top-12 w-4 h-[160%] bg-[#FFC400]/40 -skew-x-12 hidden sm:block" />
          </div>

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 sm:gap-6 px-4 py-5 sm:px-8 sm:py-8">
            {/* Texto lateral esquerda */}
            <div className="md:col-span-7 space-y-3.5 min-w-0">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#171717] border border-[#2A2A2A] text-[11px] font-semibold text-zinc-200">
                <span className="w-2 h-2 rounded-full bg-[#FFC400]" />
                <span>Fazemos até 1 unidade.</span>
              </div>

              <h1 className="font-display font-black text-2xl sm:text-4xl lg:text-[42px] leading-[1.05] tracking-tight uppercase">
                <span className="text-white block">SEU ESTILO.</span>
                <span className="text-[#FFC400] block">SUA IDENTIDADE.</span>
              </h1>

              <p className="text-xs sm:text-sm text-zinc-300 max-w-md">
                Escolha seu modelo e personalize do seu jeito. Sublimação total, serigrafia, DTF e fardamentos sob medida.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={scrollToVitrine}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFC400] hover:bg-[#FFD033] text-black text-xs sm:text-sm font-black tracking-tight transition-all shadow-lg shadow-[#FFC400]/15 font-display"
                >
                  <span>Explorar modelos</span>
                  <ArrowDown className="w-4 h-4" />
                </button>
                <span className="text-[11px] text-zinc-400 font-medium hidden sm:inline">
                  Sublimação total a partir de R$ 34,00 (30 a 50 peças)
                </span>
              </div>
            </div>

            {/* Mockups à direita: Esportiva + Fardamento + Estampa Artística */}
            <div className="md:col-span-5 min-w-0 w-full flex items-center justify-center md:justify-end gap-2 sm:gap-3">
              <div className="flex-1 max-w-[96px] sm:flex-none sm:w-32 aspect-[11/12] min-w-0 rounded-xl bg-[#171717]/90 border border-[#2A2A2A] p-1.5 sm:p-2 flex flex-col items-center justify-center shadow-xl">
                <CamisaMockupSvg
                  meta={{
                    primaryColor: '#1D4ED8',
                    secondaryColor: '#FFFFFF',
                    accentColor: '#60A5FA',
                    pattern: 'stripe',
                  }}
                  side="front"
                  className="w-full h-full"
                />
                <span className="text-[9px] font-bold uppercase text-zinc-300 mt-1">Esportiva</span>
              </div>

              <div className="flex-[1.15] max-w-[112px] sm:flex-none sm:w-36 aspect-[11/12] min-w-0 rounded-xl bg-[#171717] border border-[#FFC400]/40 p-1.5 sm:p-2 flex flex-col items-center justify-center shadow-2xl -translate-y-1.5">
                <CamisaMockupSvg
                  meta={{
                    primaryColor: '#1E293B',
                    secondaryColor: '#F8FAFC',
                    accentColor: '#FFC400',
                    pattern: 'polo',
                  }}
                  side="front"
                  className="w-full h-full"
                />
                <span className="text-[9px] font-bold uppercase text-[#FFC400] mt-1">Fardamento</span>
              </div>

              <div className="flex-1 max-w-[96px] sm:flex-none sm:w-32 aspect-[11/12] min-w-0 rounded-xl bg-[#171717]/90 border border-[#2A2A2A] p-1.5 sm:p-2 flex flex-col items-center justify-center shadow-xl">
                <CamisaMockupSvg
                  meta={{
                    primaryColor: '#4C1D95',
                    secondaryColor: '#F43F5E',
                    accentColor: '#FACC15',
                    pattern: 'anime',
                  }}
                  side="front"
                  className="w-full h-full"
                />
                <span className="text-[9px] font-bold uppercase text-zinc-300 mt-1">Artística</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. CATEGORIAS VISUAIS: "Encontre sua categoria" ── */}
        <section className="space-y-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-5 rounded-full bg-[#FFC400]" />
              <h2 className="font-display text-base sm:text-xl font-extrabold text-white tracking-tight">
                Encontre sua categoria
              </h2>
            </div>
            {categoriaAtiva !== 'todos' && (
              <button
                type="button"
                onClick={() => setCategoriaAtiva('todos')}
                className="text-xs font-semibold text-[#FFC400] hover:underline"
              >
                Ver todas
              </button>
            )}
          </div>

          {/* Carrossel horizontal no mobile, grade uniforme no desktop */}
          <div className="flex md:grid md:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3 overflow-x-auto pb-2 md:pb-0 scrollbar-none max-w-full">
            {categoriasExibicao.map((cat) => {
              const selecionada = categoriaAtiva === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoriaAtiva(selecionada ? 'todos' : cat.id)}
                  className={clsx(
                    'group relative flex-shrink-0 w-[132px] md:w-auto rounded-xl border p-2.5 text-left transition-all overflow-hidden bg-[#171717]',
                    selecionada
                      ? 'border-[#FFC400] ring-1 ring-[#FFC400]/40'
                      : 'border-[#262626] hover:border-zinc-500'
                  )}
                >
                  {/* Detalhe diagonal amarelo discreto */}
                  <span
                    aria-hidden="true"
                    className={clsx(
                      'absolute top-0 right-0 w-7 h-1.5 transition-opacity',
                      selecionada ? 'bg-[#FFC400] opacity-100' : 'bg-[#FFC400]/60 opacity-60 group-hover:opacity-100'
                    )}
                  />

                  <div className="w-full h-16 sm:h-20 rounded-lg bg-[#101010] border border-[#242424] overflow-hidden flex items-center justify-center mb-2">
                    {cat.imagem ? (
                      <img
                        src={cat.imagem}
                        alt={cat.nome}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <CamisaMockupSvg
                        meta={getMockupCategoria(cat)}
                        side="front"
                        className="w-14 h-14 group-hover:scale-105 transition-transform duration-300"
                        showShadow={false}
                      />
                    )}
                  </div>

                  <span
                    className={clsx(
                      'block text-xs font-bold truncate',
                      selecionada ? 'text-[#FFC400]' : 'text-white'
                    )}
                  >
                    {cat.nome}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* ── 4. BARRA DE FILTROS E PESQUISA ── */}
        <section id="catalogo-vitrine" className="space-y-3 pt-1 min-w-0">
          <div className="rounded-2xl border border-[#242424] bg-[#171717] p-3.5 sm:p-4 space-y-3 min-w-0">
            {/* Pílulas de filtro por serviço */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none max-w-full">
              {servicosExibicao.map((srv) => {
                const ativo = servicoAtivo === srv.id
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setServicoAtivo(srv.id)}
                    className={clsx(
                      'px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border flex-shrink-0',
                      ativo
                        ? 'bg-[#FFC400] text-black border-[#FFC400]'
                        : 'bg-[#101010] text-zinc-300 border-[#282828] hover:border-zinc-500 hover:text-white'
                    )}
                  >
                    {srv.label}
                  </button>
                )
              })}
            </div>

            {/* Pesquisa + Ordenação + Filtros adicionais + Contador */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Pesquisar modelos, temas e cores..."
                  className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#101010] border border-[#282828] text-xs sm:text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#FFC400] transition-colors"
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    aria-label="Limpar busca"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap min-w-0">
                <select
                  value={ordenacao}
                  onChange={(e) => setOrdenacao(e.target.value as OrdenacaoCatalogo)}
                  aria-label="Ordenar modelos"
                  className="h-10 px-3 rounded-xl bg-[#101010] border border-[#282828] text-xs font-semibold text-zinc-200 outline-none focus:border-[#FFC400] min-w-0 max-w-full"
                >
                  <option value="recentes">Ordenar: Recentes</option>
                  <option value="populares">Ordenar: Populares</option>
                  <option value="menor-preco">Ordenar: Menor preço</option>
                </select>

                <button
                  type="button"
                  onClick={() => setMostrarFiltrosExtras((v) => !v)}
                  className={clsx(
                    'h-10 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors',
                    mostrarFiltrosExtras || tecidoFiltro !== 'todos' || somenteFavoritos
                      ? 'bg-[#FFC400]/15 border-[#FFC400] text-[#FFC400]'
                      : 'bg-[#101010] border-[#282828] text-zinc-200 hover:border-zinc-500'
                  )}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Filtros</span>
                </button>

                {favoritosIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowFavOrcModal(true)}
                    className="sm:hidden h-10 px-3 rounded-xl border border-[#FFC400]/50 bg-[#FFC400]/10 text-[#FFC400] text-xs font-bold hover:bg-[#FFC400]/20 whitespace-nowrap"
                  >
                    Orçar Favoritos ({favoritosIds.length})
                  </button>
                )}

                <span className="text-xs font-semibold text-zinc-400 whitespace-nowrap ml-auto sm:ml-1">
                  <strong className="text-white">{itensFiltrados.length}</strong>{' '}
                  {itensFiltrados.length === 1 ? 'modelo encontrado' : 'modelos encontrados'}
                </span>
              </div>
            </div>

            {/* Painel compacto de filtros adicionais */}
            {mostrarFiltrosExtras && (
              <div className="pt-2.5 border-t border-[#242424] flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0 max-w-full">
                  <span className="text-zinc-400 font-semibold flex-shrink-0">Tecido:</span>
                  <select
                    value={tecidoFiltro}
                    onChange={(e) => setTecidoFiltro(e.target.value)}
                    className="h-8 px-2.5 rounded-lg bg-[#101010] border border-[#282828] text-xs text-zinc-200 outline-none focus:border-[#FFC400] min-w-0 max-w-full"
                  >
                    <option value="todos">Todos os tecidos</option>
                    {TECIDOS_CATALOGO.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setSomenteFavoritos((v) => !v)}
                  className={clsx(
                    'h-8 px-3 rounded-lg border font-semibold flex items-center gap-1.5 transition-colors',
                    somenteFavoritos
                      ? 'bg-[#FFC400] text-black border-[#FFC400]'
                      : 'bg-[#101010] text-zinc-300 border-[#282828] hover:border-zinc-500'
                  )}
                >
                  <Heart className={clsx('w-3.5 h-3.5', somenteFavoritos && 'fill-black')} />
                  <span>Apenas favoritos ({favoritosIds.length})</span>
                </button>

                {temFiltroAtivo && (
                  <button
                    type="button"
                    onClick={limparFiltros}
                    className="text-xs font-semibold text-[#FFC400] hover:underline ml-auto"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ── 5. VITRINE DE PRODUTOS (4 colunas desktop, 2 colunas mobile, dimensões idênticas) ── */}
        <section>
          {isLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="h-[360px] rounded-xl bg-[#171717] border border-[#242424] animate-pulse"
                />
              ))}
            </div>
          ) : itensFiltrados.length === 0 ? (
            <div className="rounded-2xl border border-[#242424] bg-[#171717] p-10 text-center space-y-3">
              <Shirt className="w-10 h-10 text-zinc-500 mx-auto" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Nenhum modelo encontrado com os filtros atuais
              </h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Altere a categoria, serviço ou termo pesquisado para visualizar outros modelos disponíveis.
              </p>
              <button
                type="button"
                onClick={limparFiltros}
                className="inline-flex items-center px-4 py-2 rounded-xl bg-[#FFC400] text-black text-xs font-extrabold hover:bg-[#FFD033] transition-colors"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {itensFiltrados.map((item, idx) => {
                const refCode = formatarReferencia(item.id)
                const isFav = favoritosIds.includes(item.id)
                const subTotal = isSublimacaoTotal(item)
                const servicoLabel = getServicoLabelCatalogo(item.servico, item.tecnica)

                return (
                  <article
                    key={item.id}
                    className="group flex flex-col min-w-0 rounded-xl border border-[#262626] bg-[#171717] overflow-hidden hover:border-[#FFC400]/60 transition-all h-full"
                  >
                    {/* Área da imagem padronizada com fundo neutro claro + frente e costas */}
                    <div
                      onClick={() => setItemVisualizando(item)}
                      className="relative w-full aspect-[4/3] bg-[#EFEFEF] overflow-hidden cursor-pointer flex-shrink-0"
                    >
                      <CatalogoCamisaPreview item={item} eager={idx < 8} />

                      {/* Ícone de coração no canto superior direito */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleToggleFavorito(item)
                        }}
                        aria-label={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                        className={clsx(
                          'absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center transition-all border',
                          isFav
                            ? 'bg-[#080808] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#080808]/75 border-white/15 text-white hover:bg-[#080808]'
                        )}
                      >
                        <Heart className={clsx('w-4 h-4', isFav && 'fill-[#FFC400]')} />
                      </button>

                      {/* Ações rápidas do Admin (apenas quando logado no painel interno) */}
                      {!isPublic && isAdm && (
                        <div
                          className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setItemParaEditar(item)
                              setShowModalGerenciar(true)
                            }}
                            className="p-1.5 rounded-lg bg-black/80 text-white hover:text-[#FFC400] border border-white/15"
                            title="Editar modelo"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmarExclusao(item)}
                            className="p-1.5 rounded-lg bg-black/80 text-white hover:text-red-400 border border-white/15"
                            title="Excluir modelo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Corpo do Card (dimensões uniformes) */}
                    <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between gap-2.5 sm:gap-3 min-w-0">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          <span className="text-[10px] sm:text-[11px] font-mono font-semibold text-zinc-400 flex-shrink-0">
                            {refCode}
                          </span>
                          <span className="text-[10px] font-semibold text-zinc-300 bg-[#222222] px-1.5 sm:px-2 py-0.5 rounded truncate min-w-0">
                            {servicoLabel}
                          </span>
                        </div>

                        <h3
                          onClick={() => setItemVisualizando(item)}
                          className="font-display font-extrabold text-sm sm:text-base text-white hover:text-[#FFC400] transition-colors cursor-pointer line-clamp-1"
                        >
                          {item.titulo}
                        </h3>

                        {/* Bloco de preço / quantidade com altura consistente */}
                        <div className="pt-1 min-h-[54px] flex flex-col justify-center">
                          {subTotal ? (
                            <>
                              <p className="text-xs sm:text-sm font-black text-[#FFC400] font-display">
                                A partir de R$ 34,00
                              </p>
                              <p className="text-[10px] sm:text-[11px] text-zinc-300 leading-tight">
                                Para pedidos de 30 a 50 peças.
                              </p>
                              <p className="text-[10px] text-zinc-500 leading-tight mt-0.5">
                                Unitário a partir de R$ 60,00
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-xs sm:text-sm font-extrabold text-white">
                                Sob orçamento
                              </p>
                              <p className="text-[10px] sm:text-[11px] text-zinc-400 leading-tight">
                                Personalizado conforme arte e quantidade.
                              </p>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setItemVisualizando(item)}
                        className="w-full py-2 sm:py-2.5 px-2 sm:px-3 rounded-lg bg-[#222222] hover:bg-[#FFC400] text-white hover:text-black border border-[#323232] hover:border-[#FFC400] text-[11px] sm:text-xs font-extrabold transition-all font-display"
                      >
                        Personalizar modelo
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>

      {/* ── Rodapé discreto ── */}
      <footer className="border-t border-[#1A1A1A] py-6 px-4 sm:px-6 text-center text-xs text-zinc-500">
        <p>
          © {new Date().getFullYear()} Camiseta Design — Confecção personalizada, sublimação total, serigrafia, DTF e fardamentos.
        </p>
      </footer>

      {/* ── 7. MENU FIXO INFERIOR MOBILE (4 opções monocromáticas, amarelo na selecionada) ── */}
      {isPublic && (
        <nav
          aria-label="Navegação mobile"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[#222222] bg-[#0B0B0B]/95 backdrop-blur-md grid grid-cols-4"
        >
          <Link
            to="/"
            onClick={() => setAbaMobileAtiva('inicio')}
            className={clsx(
              'flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
              abaMobileAtiva === 'inicio' ? 'text-[#FFC400]' : 'text-zinc-400 hover:text-white'
            )}
          >
            <Home className="w-5 h-5" />
            <span>Início</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setAbaMobileAtiva('catalogo')
              setSomenteFavoritos(false)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            className={clsx(
              'flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
              abaMobileAtiva === 'catalogo' && !somenteFavoritos
                ? 'text-[#FFC400]'
                : 'text-zinc-400 hover:text-white'
            )}
          >
            <LayoutGrid className="w-5 h-5" />
            <span>Catálogo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAbaMobileAtiva('favoritos')
              setSomenteFavoritos(true)
              scrollToVitrine()
            }}
            className={clsx(
              'relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
              abaMobileAtiva === 'favoritos' || somenteFavoritos
                ? 'text-[#FFC400]'
                : 'text-zinc-400 hover:text-white'
            )}
          >
            <div className="relative">
              <Heart
                className={clsx(
                  'w-5 h-5',
                  (abaMobileAtiva === 'favoritos' || somenteFavoritos) && 'fill-[#FFC400]'
                )}
              />
              {favoritosIds.length > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FFC400] text-black text-[9px] font-black flex items-center justify-center">
                  {favoritosIds.length}
                </span>
              )}
            </div>
            <span>Favoritos</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAbaMobileAtiva('contato')
              handleSolicitarOrcamentoGeral()
            }}
            className={clsx(
              'flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
              abaMobileAtiva === 'contato' ? 'text-[#FFC400]' : 'text-zinc-400 hover:text-white'
            )}
          >
            <MessageCircle className="w-5 h-5" />
            <span>Contato</span>
          </button>
        </nav>
      )}

      {/* ── 6. TELA DE DETALHES & PERSONALIZAÇÃO DO PRODUTO ── */}
      {itemVisualizando && (
        <CatalogoDetalheModal
          item={itemVisualizando}
          isFavorito={favoritosIds.includes(itemVisualizando.id)}
          onToggleFavorito={handleToggleFavorito}
          landingConfig={landingConfig}
          onClose={() => {
            setItemVisualizando(null)
            if (searchParams.has('item')) {
              searchParams.delete('item')
              setSearchParams(searchParams)
            }
          }}
          onCriarPedidoComEstilo={
            !isPublic && user
              ? (item) => {
                  setItemVisualizando(null)
                  navigate('/pedidos', { state: { modeloReferencia: item.titulo } })
                  toast.success(`Modelo "${item.titulo}" selecionado como referência!`)
                }
              : undefined
          }
        />
      )}

      {/* ── Modal Nossos Serviços ── */}
      {showServicosModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowServicosModal(false)
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#262626] bg-[#111111] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#222222] pb-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FFC400]" />
                <h3 className="font-display font-extrabold text-base text-white">
                  Nossos Serviços — Camiseta Design
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowServicosModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1E1E1E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                {
                  titulo: 'Sublimação total',
                  desc: 'Estampa em toda a peça sem toque, ideal para esportivos e abadás. Fazemos até 1 unidade.',
                },
                {
                  titulo: 'Sublimação localizada',
                  desc: 'Aplicação precisa em frente e costas em tecidos claros.',
                },
                {
                  titulo: 'Serigrafia & DTF',
                  desc: 'Alta durabilidade e fidelidade de cores em algodão, poliéster e fardamentos.',
                },
                {
                  titulo: 'Bordado & Logos/Mascotes',
                  desc: 'Identidade visual profissional, vetorização e fardamentos corporativos.',
                },
              ].map((srv) => (
                <div
                  key={srv.titulo}
                  className="p-3 rounded-xl bg-[#171717] border border-[#262626] space-y-1"
                >
                  <span className="font-bold text-[#FFC400] block">{srv.titulo}</span>
                  <p className="text-zinc-300 leading-relaxed">{srv.desc}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowServicosModal(false)
                handleSolicitarOrcamentoGeral()
              }}
              className="w-full py-3 rounded-xl bg-[#FFC400] hover:bg-[#FFD033] text-black text-xs font-black font-display"
            >
              Solicitar orçamento pelo WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* ── Modais Administrativos (apenas logado) ── */}
      {!isPublic && showModalGerenciar && (
        <ModalGerenciarPortfolio
          itemParaEditar={itemParaEditar}
          onClose={() => {
            setShowModalGerenciar(false)
            setItemParaEditar(null)
          }}
          onSuccess={() => {
            qc.invalidateQueries({ queryKey: ['portfolio-itens'] })
            qc.invalidateQueries({ queryKey: ['portfolio-categorias'] })
          }}
        />
      )}

      {!isPublic && showPainelGerenciador && (
        <ModalPainelGerenciadorPortfolio
          onClose={() => setShowPainelGerenciador(false)}
          onEditarItem={(item) => {
            setShowPainelGerenciador(false)
            setItemParaEditar(item)
            setShowModalGerenciar(true)
          }}
          onNovoItem={() => {
            setShowPainelGerenciador(false)
            setItemParaEditar(null)
            setShowModalGerenciar(true)
          }}
        />
      )}

      {!isPublic && showModalPdf && (
        <ModalExportarPdfPortfolio
          todosItens={itensBackend}
          categoriaAtiva={categoriaAtiva}
          servicoAtivo={servicoAtivo}
          onClose={() => setShowModalPdf(false)}
        />
      )}

      {/* Modal Orçar Vários Modelos Favoritos */}
      {showFavOrcModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowFavOrcModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-[#262626] bg-[#171717] p-5 space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Orçar Modelos Favoritos ({favoritosIds.length})</h3>
              <button type="button" onClick={() => setShowFavOrcModal(false)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1 rounded-lg border border-[#262626] bg-[#111] p-2">
              {baseItens.filter((it) => favoritosIds.includes(it.id)).map((it) => (
                <div key={it.id} className="flex items-center justify-between text-[11px] text-zinc-200">
                  <span className="truncate">{it.titulo}</span>
                  <span className="font-mono text-[#FFC400] ml-2">{formatarReferencia(it.id)}</span>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!favNome.trim() || !favWhats.trim()) return
                setEnviandoFav(true)
                try {
                  const favs = baseItens.filter((it) => favoritosIds.includes(it.id))
                  const fd = new FormData()
                  fd.append('nome_produto', `Seleção de ${favs.length} modelo(s) favoritos`)
                  fd.append('quantidade', favQtd || '10')
                  fd.append('cliente_nome', favNome.trim())
                  fd.append('cliente_whatsapp', favWhats.trim())
                  if (favObs.trim()) fd.append('observacoes', favObs.trim())
                  fd.append('itens_favoritos', JSON.stringify(favs.map((f) => ({
                    id: f.id,
                    referencia: formatarReferencia(f.id),
                    titulo: f.titulo,
                    imagem: f.imagem_principal ? resolveMediaUrl(f.imagem_principal) : null,
                    servico: f.servico,
                    tecido: f.tecido,
                  }))))
                  await catalogoSolicitacoesService.enviarPublico(fd)
                  toast.success('Solicitação com favoritos enviada!')
                  setShowFavOrcModal(false)
                } catch {
                  toast.error('Erro ao enviar solicitação.')
                } finally {
                  setEnviandoFav(false)
                }
              }}
              className="space-y-2.5"
            >
              <input required value={favNome} onChange={(e) => setFavNome(e.target.value)} placeholder="Seu nome / empresa *" className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input required value={favWhats} onChange={(e) => setFavWhats(e.target.value)} placeholder="WhatsApp com DDD *" className="rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-white" />
                <input type="number" min={1} value={favQtd} onChange={(e) => setFavQtd(e.target.value)} placeholder="Qtd total est." className="rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-white" />
              </div>
              <textarea rows={2} value={favObs} onChange={(e) => setFavObs(e.target.value)} placeholder="Observações (tamanhos, tecidos...)" className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] p-2.5 text-white resize-none" />
              <button type="submit" disabled={enviandoFav} className="w-full py-2.5 rounded-lg bg-[#FFC400] text-black font-bold">
                {enviandoFav ? 'Enviando...' : 'Enviar Solicitação'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
