import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  LandingConfig,
  PortfolioCategoriaItem,
  PortfolioItem,
  PortfolioPageConfig,
} from '@/services/api'
import {
  formatarReferenciaProjeto,
  getCategoriaNomePortfolio,
  getServicoNomePortfolio,
  itemPertenceCategoriaPortfolio,
  itemPertenceServicoPortfolio,
  PORTFOLIO_CATEGORIAS_PADRAO,
  PORTFOLIO_SERVICOS_PADRAO,
  resolverWhatsappPortfolioUrl,
} from '@/lib/portfolioConfig'
import { normalizarTexto } from '@/lib/catalogoConfig'
import { resolveMediaUrl } from '@/lib/url'
import { useAuthStore } from '@/store/authStore'
import PortfolioImagemFrame from './PortfolioImagemFrame'
import PortfolioProjetoModal from './PortfolioProjetoModal'
import clsx from 'clsx'
import {
  ArrowDown,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Handshake,
  Home,
  Layers,
  LayoutGrid,
  Lock,
  Menu,
  MessageCircle,
  Palette,
  RectangleVertical,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  X,
  Zap,
} from 'lucide-react'

export type OrdenacaoPortfolio = 'recentes' | 'destaques' | 'visualizacoes'

interface PortfolioViewProps {
  config: PortfolioPageConfig
  brandGeral?: LandingConfig['geral']
  linksConfig?: LandingConfig['links_config']
  itens: PortfolioItem[]
  categoriasBackend?: PortfolioCategoriaItem[]
  servicosBackend?: PortfolioCategoriaItem[]
  isLoading?: boolean
  isPreview?: boolean
  previewMode?: 'desktop' | 'mobile'
  initialCategoria?: string
  initialServico?: string
  initialBusca?: string
  initialProjetoId?: number | null
  onProjetoOpenChange?: (item: PortfolioItem | null) => void
}

function DiferencialIcon({ name }: { name: string }) {
  const cls = 'w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 text-[#FFC400]'
  switch (name) {
    case 'check':
      return <CheckCircle2 className={cls} />
    case 'zap':
      return <Zap className={cls} />
    case 'message':
      return <MessageCircle className={cls} />
    case 'handshake':
      return <Handshake className={cls} />
    case 'award':
      return <Award className={cls} />
    case 'shield':
      return <ShieldCheck className={cls} />
    case 'sparkles':
      return <Sparkles className={cls} />
    case 'clock':
      return <Clock className={cls} />
    case 'layers':
      return <Layers className={cls} />
    case 'palette':
    default:
      return <Palette className={cls} />
  }
}

function WhatsappMonocromaticoIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      <path
        d="M16 3C8.82 3 3 8.82 3 16c0 2.46.69 4.76 1.88 6.72L3.3 28.7l6.15-1.54A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 10.9c-.3-.65-.6-.66-.88-.67h-.75c-.26 0-.68.1-1.04.48-.36.38-1.36 1.33-1.36 3.24 0 1.91 1.39 3.76 1.58 4.02.2.26 2.68 4.3 6.62 5.85 3.27 1.29 3.94 1.03 4.65.97.71-.06 2.3-.94 2.62-1.85.32-.9.32-1.68.22-1.84-.1-.16-.36-.26-.75-.45-.39-.2-2.3-1.13-2.66-1.26-.36-.13-.62-.2-.88.2-.26.39-1 1.26-1.23 1.52-.23.26-.45.29-.84.1-.39-.2-1.65-.61-3.14-1.94-1.16-1.03-1.94-2.31-2.17-2.7-.23-.39-.02-.6.17-.79.18-.17.39-.45.58-.68.2-.23.26-.39.39-.65.13-.26.06-.49-.03-.68-.1-.2-.85-2.11-1.18-2.85Z"
        fill="currentColor"
      />
    </svg>
  )
}

function getHeroHeightClasses(alturaDesktop: string, alturaMobile: string, forceMobile: boolean): string {
  const mobileCls =
    alturaMobile === 'amplo'
      ? 'min-h-[380px]'
      : alturaMobile === 'medio'
      ? 'min-h-[320px]'
      : 'min-h-[260px]'
  if (forceMobile) return mobileCls

  const desktopCls =
    alturaDesktop === 'amplo'
      ? 'lg:min-h-[470px] sm:min-h-[410px]'
      : alturaDesktop === 'medio'
      ? 'lg:min-h-[390px] sm:min-h-[350px]'
      : 'lg:min-h-[330px] sm:min-h-[300px]'

  return `${mobileCls} ${desktopCls}`
}

export default function PortfolioView({
  config,
  brandGeral,
  linksConfig,
  itens,
  categoriasBackend,
  servicosBackend,
  isLoading = false,
  isPreview = false,
  previewMode,
  initialCategoria = 'todos',
  initialServico = 'todos',
  initialBusca = '',
  initialProjetoId = null,
  onProjetoOpenChange,
}: PortfolioViewProps) {
  const { token, isAdmin } = useAuthStore()
  const isAdm = isAdmin()
  const isForceMobile = previewMode === 'mobile'

  const [categoriaAtiva, setCategoriaAtiva] = useState(initialCategoria)
  const [servicoAtivo, setServicoAtivo] = useState(initialServico)
  const [busca, setBusca] = useState(initialBusca)
  const [ordenacao, setOrdenacao] = useState<OrdenacaoPortfolio>('recentes')
  const [colunasMobile, setColunasMobile] = useState<1 | 2>(config.galeria?.colunas_mobile_padrao ?? 2)
  const [menuMobileAberto, setMenuMobileAberto] = useState(false)
  const [showServicosModal, setShowServicosModal] = useState(false)
  const [projetoAberto, setProjetoAberto] = useState<PortfolioItem | null>(null)
  const [slideIdx, setSlideIdx] = useState(0)
  const [carouselPaused, setCarouselPaused] = useState(false)

  useEffect(() => {
    setColunasMobile(config.galeria?.colunas_mobile_padrao ?? 2)
  }, [config.galeria?.colunas_mobile_padrao])

  useEffect(() => {
    if (initialProjetoId && itens.length > 0 && !projetoAberto) {
      const found = itens.find((i) => i.id === initialProjetoId)
      if (found) setProjetoAberto(found)
    }
  }, [initialProjetoId, itens, projetoAberto])

  const logoSrc = resolveMediaUrl(brandGeral?.logo_url || '/logo.svg') || '/logo.svg'

  const activeBanners = useMemo(
    () =>
      [...(config.hero?.banners || [])]
        .filter((b) => b.ativo !== false && (b.imagem_desktop || b.imagem_mobile))
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
    [config.hero?.banners]
  )

  useEffect(() => {
    if (slideIdx >= activeBanners.length) setSlideIdx(0)
  }, [activeBanners.length, slideIdx])

  useEffect(() => {
    if (!config.hero?.carrossel_ativo || activeBanners.length <= 1 || carouselPaused) return
    const ms = Math.max(2000, config.hero.carrossel_intervalo_ms || 5000)
    const timer = window.setInterval(() => {
      setSlideIdx((p) => (p + 1) % activeBanners.length)
    }, ms)
    return () => window.clearInterval(timer)
  }, [config.hero?.carrossel_ativo, config.hero?.carrossel_intervalo_ms, activeBanners.length, carouselPaused])

  const activeDiferenciais = useMemo(
    () =>
      [...(config.diferenciais || [])]
        .filter((d) => d.ativo !== false && d.texto.trim() !== '')
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
    [config.diferenciais]
  )

  // Categorias dinâmicas do backend mescladas com ordem oficial
  const categoriasFiltro = useMemo(() => {
    if (categoriasBackend && categoriasBackend.length > 0) {
      return categoriasBackend
        .filter((c) => c.ativo !== false)
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
        .map((c) => ({ slug: c.slug, nome: c.nome }))
    }
    return PORTFOLIO_CATEGORIAS_PADRAO.map((c) => ({ slug: c.slug, nome: c.nome }))
  }, [categoriasBackend])

  const servicosFiltro = useMemo(() => {
    if (servicosBackend && servicosBackend.length > 0) {
      return servicosBackend
        .filter((s) => s.ativo !== false)
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
        .map((s) => ({ slug: s.slug, nome: s.nome }))
    }
    return PORTFOLIO_SERVICOS_PADRAO.map((s) => ({ slug: s.slug, nome: s.nome }))
  }, [servicosBackend])

  // Verifica se existem dados reais de visualização para habilitar ordenação "Mais visualizados"
  const temDadosReaisVisualizacao = useMemo(
    () => itens.some((it) => (it.visualizacoes ?? 0) > 0),
    [itens]
  )

  useEffect(() => {
    if (ordenacao === 'visualizacoes' && !temDadosReaisVisualizacao) {
      setOrdenacao('recentes')
    }
  }, [ordenacao, temDadosReaisVisualizacao])

  const itensFiltrados = useMemo(() => {
    const termo = normalizarTexto(busca)

    const filtrados = itens.filter((item) => {
      if (categoriaAtiva !== 'todos' && !itemPertenceCategoriaPortfolio(item, categoriaAtiva, categoriasBackend)) {
        return false
      }
      if (servicoAtivo !== 'todos' && !itemPertenceServicoPortfolio(item, servicoAtivo)) {
        return false
      }
      if (termo) {
        const ref = normalizarTexto(formatarReferenciaProjeto(item))
        const catNome = normalizarTexto(getCategoriaNomePortfolio(item.categoria, categoriasBackend))
        const srvNome = normalizarTexto(getServicoNomePortfolio(item.servico, item.tecnica, servicosBackend))
        const campos = normalizarTexto(
          `${ref} ${item.titulo} ${item.subtitulo || ''} ${item.descricao || ''} ${item.tecido || ''} ${item.tecnica || ''} ${catNome} ${srvNome} ${(item.tags || []).join(' ')}`
        )
        if (!campos.includes(termo)) return false
      }
      return true
    })

    return [...filtrados].sort((a, b) => {
      if (ordenacao === 'visualizacoes' && temDadosReaisVisualizacao) {
        const diff = (b.visualizacoes ?? 0) - (a.visualizacoes ?? 0)
        if (diff !== 0) return diff
        return b.id - a.id
      }
      if (ordenacao === 'destaques') {
        if (a.destaque !== b.destaque) return a.destaque ? -1 : 1
        return (a.ordem ?? 0) - (b.ordem ?? 0) || b.id - a.id
      }
      // Mais recentes
      if (a.destaque !== b.destaque) return a.destaque ? -1 : 1
      return (a.ordem ?? 0) - (b.ordem ?? 0) || b.id - a.id
    })
  }, [
    itens,
    categoriaAtiva,
    servicoAtivo,
    busca,
    ordenacao,
    temDadosReaisVisualizacao,
    categoriasBackend,
    servicosBackend,
  ])

  function handleNavegarLink(rawLink: string) {
    if (isPreview) return
    const target = (rawLink || '').trim()
    if (!target) return
    if (target.startsWith('#')) {
      const el = document.getElementById(target.slice(1))
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    if (target.startsWith('/')) {
      window.location.href = target
      return
    }
    window.open(target, '_blank', 'noopener,noreferrer')
  }

  function handleOrcamentoGeral() {
    if (isPreview) return
    if (config.geral?.link_orcamento_geral) {
      handleNavegarLink(config.geral.link_orcamento_geral)
      return
    }
    const url = resolverWhatsappPortfolioUrl(
      config,
      linksConfig,
      config.geral?.whatsapp_mensagem_geral ||
        'Olá! Vim pelo portfólio da Camiseta Design e gostaria de solicitar um orçamento.'
    )
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function handleParceiraCta() {
    if (isPreview) return
    if (config.parceiras?.botao_link) {
      handleNavegarLink(config.parceiras.botao_link)
      return
    }
    const url = resolverWhatsappPortfolioUrl(
      config,
      linksConfig,
      config.parceiras?.whatsapp_mensagem ||
        'Olá! Represento uma confecção e quero ser uma confecção parceira da Camiseta Design.'
    )
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function abrirProjeto(item: PortfolioItem) {
    if (isPreview) return
    setProjetoAberto(item)
    onProjetoOpenChange?.(item)
  }

  function fecharProjeto() {
    setProjetoAberto(null)
    onProjetoOpenChange?.(null)
  }

  function limparFiltros() {
    setCategoriaAtiva('todos')
    setServicoAtivo('todos')
    setBusca('')
  }

  const temFiltroAtivo = categoriaAtiva !== 'todos' || servicoAtivo !== 'todos' || busca.trim() !== ''
  const showMobileNav = config.geral?.mostrar_nav_mobile !== false

  return (
    <div
      className={clsx(
        'min-h-screen flex flex-col bg-[#080808] text-white font-reading selection:bg-[#FFC400] selection:text-black',
        showMobileNav && !isPreview && 'pb-16 md:pb-0'
      )}
    >
      {/* ── 2. CABEÇALHO COMPACTO (Sem menus administrativos) ── */}
      <header className="sticky top-0 z-30 border-b border-[#1E1E1E] bg-[#080808]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Logomarca Original Camiseta Design */}
          <Link
            to="/"
            onClick={(e) => isPreview && e.preventDefault()}
            className="flex items-center gap-2.5 flex-shrink-0"
          >
            <img
              src={logoSrc}
              alt="Camiseta Design"
              className="h-8 sm:h-9 w-auto object-contain"
              onError={(e) => {
                const img = e.currentTarget
                img.onerror = null
                img.src = '/logo.png'
              }}
            />
            <div className="leading-none">
              <span className="font-display font-black italic uppercase tracking-tight text-sm sm:text-base text-white block">
                Camiseta <span className="text-[#FFC400]">Design</span>
              </span>
              <span className="text-[10px] text-zinc-400 font-medium hidden sm:block">
                {config.geral?.subtitulo_cabecalho || 'Design & Estamparia'}
              </span>
            </div>
          </Link>

          {/* Links Centrais Desktop */}
          {!isForceMobile && (
            <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-xs font-semibold">
              <Link
                to="/"
                onClick={(e) => isPreview && e.preventDefault()}
                className="text-zinc-300 hover:text-white transition-colors"
              >
                Início
              </Link>
              <button
                type="button"
                onClick={() => {
                  if (!isPreview) window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="relative py-1 text-white font-bold"
              >
                Portfólio
                <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-[#FFC400]" />
              </button>
              <Link
                to="/catalogo"
                onClick={(e) => isPreview && e.preventDefault()}
                className="text-zinc-300 hover:text-white transition-colors"
              >
                Catálogo
              </Link>
              <button
                type="button"
                onClick={() => !isPreview && setShowServicosModal(true)}
                className="text-zinc-300 hover:text-white transition-colors"
              >
                Serviços
              </button>
            </nav>
          )}

          {/* Ações à Direita: Solicitar Orçamento + Acesso Administrativo Discreto */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleOrcamentoGeral}
              className="h-9 px-3 sm:px-4 rounded-lg bg-[#FFC400] hover:bg-[#FFD033] text-black text-xs font-black tracking-tight transition-all whitespace-nowrap font-display"
            >
              Solicitar orçamento
            </button>

            {/* Acesso Administrativo Discreto */}
            <Link
              to={token && isAdm ? '/admin/portfolio' : '/login'}
              onClick={(e) => isPreview && e.preventDefault()}
              title={token && isAdm ? 'Gerenciar portfólio' : 'Acesso administrativo'}
              aria-label={token && isAdm ? 'Gerenciar portfólio' : 'Acesso administrativo'}
              className="w-9 h-9 rounded-lg border border-[#242424] bg-[#121214] hover:border-zinc-600 text-zinc-500 hover:text-[#FFC400] flex items-center justify-center transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
            </Link>

            {!isForceMobile && (
              <button
                type="button"
                onClick={() => setMenuMobileAberto((v) => !v)}
                className="md:hidden w-9 h-9 rounded-lg border border-[#242424] bg-[#121214] text-zinc-300 flex items-center justify-center"
                aria-label="Abrir menu"
              >
                {menuMobileAberto ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Drawer Compacto Mobile */}
        {menuMobileAberto && !isForceMobile && (
          <div className="md:hidden border-t border-[#1E1E1E] bg-[#0D0D0F] px-4 py-3 space-y-1.5 text-xs font-semibold">
            <Link
              to="/"
              onClick={() => setMenuMobileAberto(false)}
              className="flex items-center justify-between py-2 text-zinc-300 hover:text-white"
            >
              <span>Início</span>
              <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenuMobileAberto(false)
                handleNavegarLink('#projetos-selecionados')
              }}
              className="w-full flex items-center justify-between py-2 text-[#FFC400] font-bold"
            >
              <span>Portfólio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <Link
              to="/catalogo"
              onClick={() => setMenuMobileAberto(false)}
              className="flex items-center justify-between py-2 text-zinc-300 hover:text-white"
            >
              <span>Catálogo Comercial</span>
              <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenuMobileAberto(false)
                setShowServicosModal(true)
              }}
              className="w-full flex items-center justify-between py-2 text-zinc-300 hover:text-white"
            >
              <span>Serviços</span>
              <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
            </button>
          </div>
        )}
      </header>

      {/* ── 3. BANNER PRINCIPAL COMPACTO COM MOCKUPS REALISTAS HD ── */}
      <section
        className={clsx(
          'relative w-full overflow-hidden border-b border-[#1A1A1A] flex items-center',
          getHeroHeightClasses(
            config.hero?.altura_desktop || 'compacto',
            config.hero?.altura_mobile || 'compacto',
            isForceMobile
          )
        )}
        onMouseEnter={() => setCarouselPaused(true)}
        onMouseLeave={() => setCarouselPaused(false)}
      >
        {/* Camada de Imagens Realistas HD / Carrossel Opcional */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#080808]">
          {activeBanners.length > 0 &&
            activeBanners.map((banner, idx) => {
              const isActive = idx === slideIdx
              const desktopImg = resolveMediaUrl(banner.imagem_desktop || banner.imagem_mobile)
              const mobileImg = resolveMediaUrl(banner.imagem_mobile || banner.imagem_desktop)
              const chosenSrc = isForceMobile ? mobileImg : desktopImg

              return (
                <div
                  key={banner.id}
                  aria-hidden={!isActive}
                  className={clsx(
                    'absolute inset-0 transition-opacity duration-700',
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0'
                  )}
                >
                  <picture className="w-full h-full block">
                    {banner.imagem_mobile && !isForceMobile && (
                      <source media="(max-width: 639px)" srcSet={mobileImg} />
                    )}
                    <img
                      src={chosenSrc}
                      alt={banner.alt || config.hero?.titulo_destaque}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="w-full h-full transition-transform duration-500"
                      style={{
                        objectFit: banner.enquadramento === 'contain' ? 'contain' : 'cover',
                        objectPosition: `${banner.pos_x ?? 50}% ${banner.pos_y ?? 50}%`,
                        transform: `scale(${(banner.zoom ?? 100) / 100})`,
                      }}
                    />
                  </picture>
                </div>
              )
            })}

          {/* Gradiente escuro para leitura perfeita dos textos sobre os mockups */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-20"
            style={{
              background:
                'linear-gradient(95deg, rgba(8,8,8,0.95) 0%, rgba(8,8,8,0.82) 48%, rgba(8,8,8,0.38) 100%)',
            }}
          />

          {/* Elementos geométricos amarelos discretos */}
          <div aria-hidden="true" className="absolute inset-y-0 right-0 w-1/2 z-20 overflow-hidden opacity-80">
            <div className="absolute right-12 -top-10 w-6 h-[160%] bg-[#FFC400]/20 -skew-x-12 hidden sm:block" />
            <div className="absolute right-24 -top-10 w-2 h-[160%] bg-[#FFC400]/65 -skew-x-12 hidden sm:block" />
          </div>
        </div>

        {/* Conteúdo Hero */}
        <div className="relative z-30 max-w-7xl mx-auto w-full px-4 sm:px-6 py-7 sm:py-10">
          <div className="max-w-2xl space-y-3 sm:space-y-4">
            {config.hero?.badge_texto && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#171717]/90 border border-[#2C2C2C] text-[11px] font-semibold text-zinc-200">
                <span className="w-2 h-2 rounded-full bg-[#FFC400]" />
                <span>{config.hero.badge_texto}</span>
              </div>
            )}

            <h1
              className={clsx(
                'font-display font-black italic uppercase tracking-tight leading-[1.03] drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]',
                isForceMobile ? 'text-[26px]' : 'text-[26px] sm:text-4xl lg:text-[46px]'
              )}
            >
              <span className="block text-white">{config.hero?.titulo_linha_1 || 'CRIATIVIDADE QUE'}</span>
              <span className="inline-block relative text-[#FFC400] mt-0.5">
                {config.hero?.titulo_destaque || 'VESTE IDENTIDADE.'}
                <span className="block h-[3px] sm:h-[4px] w-[94%] mt-1.5 rounded-full -skew-x-12 bg-gradient-to-r from-[#FFC400] via-[#FFC400]/80 to-transparent" />
              </span>
            </h1>

            {config.hero?.subtitulo && (
              <p className="text-xs sm:text-sm lg:text-base text-zinc-200 max-w-xl leading-relaxed drop-shadow">
                {config.hero.subtitulo}
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-2.5 sm:gap-3">
              {config.hero?.botao_primario_texto && (
                <button
                  type="button"
                  onClick={() => handleNavegarLink(config.hero.botao_primario_link || '#projetos-selecionados')}
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#FFC400] hover:bg-[#FFD033] text-black text-xs sm:text-sm font-black tracking-tight transition-all shadow-lg shadow-[#FFC400]/20 font-display"
                >
                  <span>{config.hero.botao_primario_texto}</span>
                  <ArrowDown className="w-4 h-4" />
                </button>
              )}

              {config.hero?.botao_secundario_texto && (
                <button
                  type="button"
                  onClick={() => handleNavegarLink(config.hero.botao_secundario_link || '#confeccoes-parceiras')}
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#171717]/90 hover:bg-[#222226] text-white border border-white/20 hover:border-[#FFC400]/70 text-xs sm:text-sm font-bold transition-all"
                >
                  <Handshake className="w-4 h-4 text-[#FFC400]" />
                  <span>{config.hero.botao_secundario_texto}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Controles do Carrossel Opcional */}
        {activeBanners.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setSlideIdx((p) => (p - 1 + activeBanners.length) % activeBanners.length)}
              aria-label="Banner anterior"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-black/65 border border-white/15 text-white hover:text-[#FFC400] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSlideIdx((p) => (p + 1) % activeBanners.length)}
              aria-label="Próximo banner"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-black/65 border border-white/15 text-white hover:text-[#FFC400] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-black/65 px-2.5 py-1 rounded-full border border-white/10">
              {activeBanners.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === slideIdx ? '18px' : '6px',
                    backgroundColor: idx === slideIdx ? '#FFC400' : 'rgba(255,255,255,0.35)',
                  }}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* ── 4. DIFERENCIAIS (Faixa compacta com ícones monocromáticos) ── */}
      {activeDiferenciais.length > 0 && (
        <section className="border-b border-[#191919] bg-[#0B0B0C]" aria-label="Diferenciais">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5">
            <div
              className={clsx(
                'grid gap-2.5 sm:gap-0',
                isForceMobile
                  ? 'grid-cols-2'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-white/10'
              )}
            >
              {activeDiferenciais.map((dif) => (
                <div
                  key={dif.id}
                  className="flex items-center justify-start lg:justify-center gap-2 px-1 sm:px-3"
                >
                  <DiferencialIcon name={dif.icone} />
                  <span className="text-[11px] sm:text-xs font-semibold text-zinc-100 leading-tight">
                    {dif.texto}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 5 & 6. PROJETOS SELECIONADOS + CATEGORIAS E FILTROS ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-6">
        <section id="projetos-selecionados" className="space-y-4">
          {/* Título da Seção + Alternador 1/2 colunas no mobile */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="w-1.5 h-6 rounded-full bg-[#FFC400] -skew-x-12" />
                <h2 className="font-display font-black italic uppercase text-xl sm:text-2xl lg:text-[28px] tracking-tight text-white">
                  {config.galeria?.titulo || 'PROJETOS SELECIONADOS.'}
                </h2>
              </div>
              {config.galeria?.subtitulo && (
                <p className="text-xs sm:text-sm text-zinc-400 pl-4">
                  {config.galeria.subtitulo}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {/* Toggle 1 ou 2 colunas no mobile */}
              {config.galeria?.permitir_alternar_colunas_mobile !== false && (
                <div className="flex lg:hidden items-center rounded-xl border border-[#262626] bg-[#171717] p-0.5">
                  <button
                    type="button"
                    onClick={() => setColunasMobile(2)}
                    className={clsx(
                      'flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors',
                      colunasMobile === 2 ? 'bg-[#FFC400] text-black' : 'text-zinc-400 hover:text-white'
                    )}
                    title="2 projetos por linha"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>2 col</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setColunasMobile(1)}
                    className={clsx(
                      'flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors',
                      colunasMobile === 1 ? 'bg-[#FFC400] text-black' : 'text-zinc-400 hover:text-white'
                    )}
                    title="1 projeto por linha (imagens maiores)"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>1 col</span>
                  </button>
                </div>
              )}

              <span className="text-xs font-semibold text-zinc-400 px-3 py-1.5 rounded-xl bg-[#171717] border border-[#242424]">
                <strong className="text-white">{itensFiltrados.length}</strong>{' '}
                {itensFiltrados.length === 1 ? 'projeto' : 'projetos'}
              </span>
            </div>
          </div>

          {/* Barra de Categorias (rolagem horizontal no mobile) + Serviços + Pesquisa + Ordenação */}
          <div className="rounded-2xl border border-[#242424] bg-[#111113] p-3.5 sm:p-4 space-y-3">
            {/* Categorias (Segmentos) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setCategoriaAtiva('todos')}
                className={clsx(
                  'px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all border flex-shrink-0 font-display uppercase tracking-wide',
                  categoriaAtiva === 'todos'
                    ? 'bg-[#FFC400] text-black border-[#FFC400]'
                    : 'bg-[#171717] text-zinc-300 border-[#282828] hover:border-zinc-500 hover:text-white'
                )}
              >
                Todos
              </button>
              {categoriasFiltro.map((cat) => {
                const ativo = categoriaAtiva === cat.slug
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setCategoriaAtiva(ativo ? 'todos' : cat.slug)}
                    className={clsx(
                      'px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border flex-shrink-0',
                      ativo
                        ? 'bg-[#FFC400] text-black border-[#FFC400]'
                        : 'bg-[#171717] text-zinc-300 border-[#282828] hover:border-zinc-500 hover:text-white'
                    )}
                  >
                    {cat.nome}
                  </button>
                )
              })}
            </div>

            {/* Serviços (Técnicas) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-t border-[#1E1E22] pt-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mr-1 flex-shrink-0">
                Serviço:
              </span>
              <button
                type="button"
                onClick={() => setServicoAtivo('todos')}
                className={clsx(
                  'px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors border flex-shrink-0',
                  servicoAtivo === 'todos'
                    ? 'bg-white text-black border-white font-bold'
                    : 'bg-[#171717] text-zinc-400 border-[#262626] hover:text-white'
                )}
              >
                Todos
              </button>
              {servicosFiltro.map((srv) => {
                const ativo = servicoAtivo === srv.slug
                return (
                  <button
                    key={srv.slug}
                    type="button"
                    onClick={() => setServicoAtivo(ativo ? 'todos' : srv.slug)}
                    className={clsx(
                      'px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors border flex-shrink-0',
                      ativo
                        ? 'bg-white text-black border-white font-bold'
                        : 'bg-[#171717] text-zinc-400 border-[#262626] hover:text-white'
                    )}
                  >
                    {srv.nome}
                  </button>
                )
              })}
            </div>

            {/* Pesquisa + Ordenação */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Pesquisar por nome, referência (CD-0001), tema ou palavra-chave..."
                  className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#0B0B0D] border border-[#282828] text-xs sm:text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#FFC400] transition-colors"
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    aria-label="Limpar pesquisa"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={ordenacao}
                  onChange={(e) => setOrdenacao(e.target.value as OrdenacaoPortfolio)}
                  aria-label="Ordenar projetos"
                  className="h-10 px-3 rounded-xl bg-[#0B0B0D] border border-[#282828] text-xs font-semibold text-zinc-200 outline-none focus:border-[#FFC400]"
                >
                  <option value="recentes">Mais recentes</option>
                  <option value="destaques">Projetos em destaque</option>
                  {temDadosReaisVisualizacao && (
                    <option value="visualizacoes">Mais visualizados</option>
                  )}
                </select>

                {temFiltroAtivo && (
                  <button
                    type="button"
                    onClick={limparFiltros}
                    className="h-10 px-3 rounded-xl border border-[#FFC400]/40 bg-[#FFC400]/10 text-[#FFC400] text-xs font-bold hover:bg-[#FFC400]/20 whitespace-nowrap"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Grade Uniforme de Projetos: Desktop 3/linha, Tablet 2/linha, Mobile 2 ou 1/linha */}
          {isLoading ? (
            <div
              className={clsx(
                'grid gap-3.5 sm:gap-5',
                isForceMobile
                  ? colunasMobile === 1
                    ? 'grid-cols-1'
                    : 'grid-cols-2'
                  : colunasMobile === 1
                  ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-2 md:grid-cols-2 lg:grid-cols-3'
              )}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="aspect-[4/4.2] rounded-2xl bg-[#171717] border border-[#242424] animate-pulse"
                />
              ))}
            </div>
          ) : itensFiltrados.length === 0 ? (
            <div className="rounded-2xl border border-[#242424] bg-[#171717] p-10 text-center space-y-3">
              <RectangleVertical className="w-10 h-10 text-zinc-500 mx-auto" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Nenhum projeto encontrado com os filtros selecionados
              </h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Experimente limpar a busca ou selecionar outra categoria para visualizar mais trabalhos.
              </p>
              {temFiltroAtivo && (
                <button
                  type="button"
                  onClick={limparFiltros}
                  className="inline-flex items-center px-4 py-2 rounded-xl bg-[#FFC400] text-black text-xs font-extrabold hover:bg-[#FFD033] transition-colors"
                >
                  Mostrar todos os projetos
                </button>
              )}
            </div>
          ) : (
            <div
              className={clsx(
                'grid gap-3.5 sm:gap-6',
                isForceMobile
                  ? colunasMobile === 1
                    ? 'grid-cols-1'
                    : 'grid-cols-2'
                  : colunasMobile === 1
                  ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-2 md:grid-cols-2 lg:grid-cols-3'
              )}
            >
              {itensFiltrados.map((item, idx) => {
                const refCode = formatarReferenciaProjeto(item)
                const catLabel = getCategoriaNomePortfolio(item.categoria, categoriasBackend)
                const srvLabel = getServicoNomePortfolio(item.servico, item.tecnica, servicosBackend)

                return (
                  <article
                    key={item.id}
                    className="group flex flex-col rounded-2xl border border-[#242424] bg-[#171717] overflow-hidden hover:border-[#FFC400]/75 transition-all duration-200 h-full shadow-lg shadow-black/30"
                  >
                    {/* Imagem Principal Grande (Proporção consistente sem cortar/distorcer) */}
                    <PortfolioImagemFrame
                      item={item}
                      eager={idx < 6}
                      logoSrc={logoSrc}
                      onClick={() => abrirProjeto(item)}
                      className="aspect-[4/3] border-b border-[#222226] flex-shrink-0"
                    >
                      {/* Selo discreto de destaque ou quantidade de fotos */}
                      {item.destaque && (
                        <span className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFC400] text-black text-[10px] font-black uppercase tracking-wider shadow">
                          <Sparkles className="w-2.5 h-2.5" />
                          Destaque
                        </span>
                      )}

                      {Array.isArray(item.galeria) && item.galeria.length > 1 && (
                        <span className="absolute bottom-2.5 left-2.5 z-20 text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/75 text-white border border-white/10">
                          +{item.galeria.length - 1} fotos
                        </span>
                      )}
                    </PortfolioImagemFrame>

                    {/* Corpo Enxuto do Card (Sem preços, sem quantidade mínima, sem calculadora) */}
                    <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#FFC400]">
                            {refCode}
                          </span>
                          <span className="text-[10px] font-semibold text-zinc-300 bg-[#222225] border border-[#2E2E32] px-2 py-0.5 rounded truncate max-w-[68%]">
                            {catLabel}
                          </span>
                        </div>

                        <h3
                          onClick={() => abrirProjeto(item)}
                          className="font-display font-extrabold text-sm sm:text-base text-white group-hover:text-[#FFC400] transition-colors cursor-pointer line-clamp-2 leading-snug"
                        >
                          {item.titulo}
                        </h3>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <span className="truncate">{srvLabel}</span>
                          {temDadosReaisVisualizacao && (item.visualizacoes ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500 flex-shrink-0">
                              <Eye className="w-3 h-3" />
                              {item.visualizacoes}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => abrirProjeto(item)}
                        className="w-full py-2.5 px-3 rounded-xl bg-[#202024] group-hover:bg-[#FFC400] text-white group-hover:text-black border border-[#2F2F35] group-hover:border-[#FFC400] text-xs font-extrabold uppercase tracking-wide transition-all font-display flex items-center justify-center gap-1.5"
                      >
                        <span>Ver projeto</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {/* ── 8. SEÇÃO PARA CONFECÇÕES PARCEIRAS ── */}
        {config.parceiras?.ativo !== false && (
          <section
            id="confeccoes-parceiras"
            className="relative overflow-hidden rounded-2xl border border-[#FFC400]/35 bg-[#121215] shadow-2xl"
          >
            {/* Detalhes geométricos amarelos discretos */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-[#FFC400]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#FFC400]/5 blur-2xl"
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center p-5 sm:p-8 lg:p-10">
              {/* Texto + Lista de Serviços + Botão CTA */}
              <div className="lg:col-span-7 space-y-4">
                {config.parceiras?.badge && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFC400]/15 border border-[#FFC400]/30 text-[11px] font-bold text-[#FFC400]">
                    <Handshake className="w-3.5 h-3.5" />
                    <span>{config.parceiras.badge}</span>
                  </div>
                )}

                <h2 className="font-display font-black italic uppercase tracking-tight leading-[1.05] text-2xl sm:text-3xl lg:text-4xl">
                  <span className="block text-white">{config.parceiras?.titulo_linha_1 || 'VOCÊ PRODUZ.'}</span>
                  <span className="block text-[#FFC400]">{config.parceiras?.titulo_destaque || 'A GENTE CRIA.'}</span>
                </h2>

                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-2xl">
                  {config.parceiras?.descricao ||
                    'Terceirize suas artes e tenha mais tempo para focar nas vendas e na produção. Desenvolvemos estampas personalizadas conforme a necessidade da sua confecção.'}
                </p>

                {config.parceiras?.servicos && config.parceiras.servicos.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {config.parceiras.servicos.map((srv, idx) => (
                      <div
                        key={`${srv}-${idx}`}
                        className="flex items-start gap-2 rounded-xl bg-[#17171B] border border-[#242429] px-3 py-2"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#FFC400] flex-shrink-0 mt-0.5" />
                        <span className="text-xs font-semibold text-zinc-100 leading-snug">{srv}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleParceiraCta}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#FFC400] hover:bg-[#FFD033] text-black text-xs sm:text-sm font-black uppercase tracking-tight transition-all shadow-lg shadow-[#FFC400]/20 font-display"
                  >
                    <WhatsappMonocromaticoIcon className="w-4 h-4" />
                    <span>{config.parceiras?.botao_texto || 'QUERO SER UMA CONFECÇÃO PARCEIRA.'}</span>
                  </button>
                </div>
              </div>

              {/* Imagem / Mockup da Seção Confecções Parceiras */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden border border-[#28282E] bg-[#0B0B0D] aspect-[4/3] shadow-xl">
                  {config.parceiras?.imagem ? (
                    <img
                      src={resolveMediaUrl(config.parceiras.imagem)}
                      alt={config.parceiras.imagem_alt || 'Parceria para confecções'}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-500 text-xs">
                      Estúdio Camiseta Design
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold text-zinc-200">
                    <span>Arquivos em curvas · CMYK · Prontos para produção</span>
                    <span className="px-2 py-0.5 rounded bg-[#FFC400] text-black font-black text-[10px]">
                      B2B
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* ── RODAPÉ DISCRETO ── */}
      <footer className="border-t border-[#1A1A1A] bg-[#050506] py-6 px-4 sm:px-6 text-xs text-zinc-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img
              src={logoSrc}
              alt="Camiseta Design"
              className="h-6 w-auto object-contain"
              onError={(e) => {
                const img = e.currentTarget
                img.onerror = null
                img.src = '/logo.png'
              }}
            />
            <span>
              © {new Date().getFullYear()} {brandGeral?.empresa_nome || 'Camiseta Design'} — Portfólio Criativo
            </span>
          </div>

          <div className="flex items-center gap-5">
            <Link to="/" onClick={(e) => isPreview && e.preventDefault()} className="hover:text-white transition-colors">
              Início
            </Link>
            <Link to="/catalogo" onClick={(e) => isPreview && e.preventDefault()} className="hover:text-white transition-colors">
              Catálogo
            </Link>
            <Link
              to={token && isAdm ? '/admin/portfolio' : '/login'}
              onClick={(e) => isPreview && e.preventDefault()}
              className="hover:text-[#FFC400] transition-colors"
            >
              {token && isAdm ? 'Gerenciar Portfólio' : 'Área Restrita'}
            </Link>
          </div>
        </div>
      </footer>

      {/* ── 12. NAVEGAÇÃO INFERIOR MOBILE OPCIONAL (Início, Catálogo, Portfólio, Contato) ── */}
      {showMobileNav && !isPreview && (
        <nav
          aria-label="Navegação mobile"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[#222222] bg-[#0B0B0B]/95 backdrop-blur-md grid grid-cols-4"
        >
          <Link
            to="/"
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-white transition-colors"
          >
            <Home className="w-5 h-5" />
            <span>Início</span>
          </Link>

          <Link
            to="/catalogo"
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-white transition-colors"
          >
            <ShoppingBag className="w-5 h-5" />
            <span>Catálogo</span>
          </Link>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-[#FFC400]"
          >
            <Layers className="w-5 h-5" />
            <span>Portfólio</span>
          </button>

          <button
            type="button"
            onClick={handleOrcamentoGeral}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-white transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Contato</span>
          </button>
        </nav>
      )}

      {/* ── 7. MODAL RESPONSIVO DO PROJETO INDIVIDUAL ── */}
      {projetoAberto && !isPreview && (
        <PortfolioProjetoModal
          item={projetoAberto}
          portfolioConfig={config}
          linksConfig={linksConfig}
          categorias={categoriasBackend}
          servicos={servicosBackend}
          logoSrc={logoSrc}
          onVoltar={fecharProjeto}
        />
      )}

      {/* ── MODAL DE SERVIÇOS ── */}
      {showServicosModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowServicosModal(false)
          }}
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#262626] bg-[#111113] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#222226] pb-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FFC400]" />
                <h3 className="font-display font-extrabold text-base text-white uppercase">
                  Serviços Criativos & Estamparia
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowServicosModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1E1E22]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                { titulo: 'Sublimação Total & Localizada', desc: 'Artes completas com encaixe de modelagem, cores calibradas e alta definição.' },
                { titulo: 'Serigrafia & DTF', desc: 'Separação de cores, traço vetorial limpo e arquivos prontos para gravação de telas ou filme.' },
                { titulo: 'Bordado & Fardamentos', desc: 'Identidade corporativa elegante e aplicação otimizada para matrizes de bordado.' },
                { titulo: 'Criação de Logos & Mascotes', desc: 'Desenvolvimento exclusivo de escudos esportivos, mascotes e identidade visual em curvas.' },
              ].map((s) => (
                <div key={s.titulo} className="p-3.5 rounded-xl bg-[#17171B] border border-[#25252A] space-y-1">
                  <span className="font-bold text-[#FFC400] block">{s.titulo}</span>
                  <p className="text-zinc-300 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowServicosModal(false)
                  handleOrcamentoGeral()
                }}
                className="flex-1 py-3 rounded-xl bg-[#FFC400] hover:bg-[#FFD033] text-black text-xs font-black font-display"
              >
                Solicitar orçamento
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowServicosModal(false)
                  handleNavegarLink('#confeccoes-parceiras')
                }}
                className="flex-1 py-3 rounded-xl bg-[#1A1A1E] hover:bg-[#24242A] text-white border border-[#2E2E34] text-xs font-bold"
              >
                Parceria para confecções
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
