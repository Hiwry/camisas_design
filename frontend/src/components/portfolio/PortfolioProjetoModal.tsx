import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LandingConfig,
  PortfolioCategoriaItem,
  PortfolioItem,
  PortfolioPageConfig,
  portfolioService,
} from '@/services/api'
import {
  aplicarMetaSeo,
  formatarReferenciaProjeto,
  getCategoriaNomePortfolio,
  getServicoNomePortfolio,
  resolverWhatsappPortfolioUrl,
} from '@/lib/portfolioConfig'
import { resolveMediaUrl } from '@/lib/url'
import PortfolioImagemFrame from './PortfolioImagemFrame'
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  Maximize2,
  Minimize2,
  Palette,
  Share2,
  Shirt,
  Sparkles,
  Tag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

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

interface SlideProjeto {
  url: string
  label: string
}

interface PortfolioProjetoConteudoProps {
  item: PortfolioItem
  portfolioConfig?: PortfolioPageConfig
  linksConfig?: LandingConfig['links_config']
  categorias?: PortfolioCategoriaItem[]
  servicos?: PortfolioCategoriaItem[]
  logoSrc?: string
  isModal?: boolean
  onVoltar: () => void
}

export function PortfolioProjetoConteudo({
  item,
  portfolioConfig,
  linksConfig,
  categorias,
  servicos,
  logoSrc = '/logo.svg',
  isModal = false,
  onVoltar,
}: PortfolioProjetoConteudoProps) {
  const navigate = useNavigate()
  const referencia = formatarReferenciaProjeto(item)
  const categoriaLabel = getCategoriaNomePortfolio(item.categoria, categorias)
  const servicoLabel = getServicoNomePortfolio(item.servico, item.tecnica, servicos)

  const slides = useMemo<SlideProjeto[]>(() => {
    const urls: string[] = []
    if (item.imagem_principal) urls.push(item.imagem_principal)
    if (Array.isArray(item.galeria)) {
      item.galeria.forEach((u) => {
        if (typeof u === 'string' && u.trim() && !urls.includes(u)) {
          urls.push(u)
        }
      })
    }

    const legendasCustom = Array.isArray(item.galeria_legendas) ? item.galeria_legendas : []
    return urls.map((url, idx) => ({
      url,
      label:
        (legendasCustom[idx] || '').trim() ||
        (idx === 0 ? 'Frente / Principal' : idx === 1 ? 'Costas / Verso' : `Detalhe da estampa ${idx - 1}`),
    }))
  }, [item.imagem_principal, item.galeria, item.galeria_legendas])

  const [slideIdx, setSlideIdx] = useState(0)
  const [telaCheia, setTelaCheia] = useState(false)
  const [zoomDetalhe, setZoomDetalhe] = useState(false)
  const [copiouLink, setCopiouLink] = useState(false)

  useEffect(() => {
    setSlideIdx(0)
    setZoomDetalhe(false)
  }, [item.id])

  // Registra visualização real do projeto uma única vez por abertura
  useEffect(() => {
    const key = `cd_viewed_proj_${item.id}`
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1')
      portfolioService.visualizar(item.id).catch(() => {})
    }
  }, [item.id])

  // Atualiza SEO dinâmico enquanto o projeto está aberto
  useEffect(() => {
    aplicarMetaSeo({
      title: `${item.titulo} (${referencia}) — Portfólio Camiseta Design`,
      description:
        item.subtitulo ||
        item.descricao ||
        `Projeto ${item.titulo} (${categoriaLabel} · ${servicoLabel}) desenvolvido pela Camiseta Design.`,
      image: item.imagem_principal,
    })
  }, [item, referencia, categoriaLabel, servicoLabel])

  // Navegação por teclado
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (telaCheia) {
          setTelaCheia(false)
          setZoomDetalhe(false)
        } else {
          onVoltar()
        }
      } else if (e.key === 'ArrowLeft' && slides.length > 1) {
        setSlideIdx((p) => (p > 0 ? p - 1 : slides.length - 1))
      } else if (e.key === 'ArrowRight' && slides.length > 1) {
        setSlideIdx((p) => (p < slides.length - 1 ? p + 1 : 0))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [slides.length, telaCheia, onVoltar])

  const projectUrl = `${window.location.origin}/portfolio/projeto/${item.id}`

  function handleArteSemelhante() {
    if (item.link_orcamento && item.link_orcamento.trim()) {
      const target = item.link_orcamento.trim()
      if (target.startsWith('/')) {
        navigate(target)
      } else {
        window.open(target, '_blank', 'noopener,noreferrer')
      }
      return
    }
    const msg = [
      `Olá! Vi o projeto "${item.titulo}" no portfólio da Camiseta Design e quero uma arte semelhante.`,
      `Referência: ${referencia}`,
      `Link do projeto: ${projectUrl}`,
    ].join('\n')

    const url = resolverWhatsappPortfolioUrl(portfolioConfig, linksConfig, msg)
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function handleSolicitarCamisa() {
    navigate(`/catalogo?item=${item.id}`)
  }

  async function handleCompartilhar() {
    const shareData = {
      title: `${item.titulo} (${referencia}) — Camiseta Design`,
      text: item.subtitulo || `Confira este projeto do portfólio da Camiseta Design: ${item.titulo}`,
      url: projectUrl,
    }

    if (navigator.share) {
      try {
        await navigator.share(shareData)
        return
      } catch {
        // Fallback para copiar link
      }
    }

    try {
      await navigator.clipboard.writeText(projectUrl)
      setCopiouLink(true)
      toast.success('Link do projeto copiado com prévia!')
      setTimeout(() => setCopiouLink(false), 2500)
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }

  const slideAtual = slides[slideIdx] || { url: item.imagem_principal, label: 'Principal' }
  const dataExibicao = item.data_projeto || item.ano
  const permitirArte = item.permitir_arte_semelhante !== false
  const permitirCamisa = item.permitir_camisa_personalizada !== false

  return (
    <>
      {/* Barra Superior */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#222222] bg-[#111111]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onVoltar}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1A1A1A] hover:bg-[#242424] text-zinc-200 hover:text-white border border-[#2C2C2C] text-xs font-semibold transition-colors flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#FFC400]" />
            <span>Voltar ao portfólio</span>
          </button>

          <span className="hidden sm:inline-flex text-[11px] font-mono font-bold px-2.5 py-1 rounded bg-[#1B1B1B] text-[#FFC400] border border-[#2E2E2E] flex-shrink-0">
            {referencia}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={handleCompartilhar}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171717] hover:bg-[#232323] text-zinc-200 hover:text-white border border-[#2A2A2A] text-xs font-semibold transition-colors"
            title="Compartilhar projeto"
          >
            {copiouLink ? (
              <Check className="w-3.5 h-3.5 text-[#FFC400]" />
            ) : (
              <Share2 className="w-3.5 h-3.5 text-[#FFC400]" />
            )}
            <span className="hidden sm:inline">{copiouLink ? 'Link copiado' : 'Compartilhar projeto'}</span>
          </button>

          {isModal && (
            <button
              type="button"
              onClick={onVoltar}
              className="p-1.5 rounded-lg bg-[#171717] hover:bg-[#232323] text-zinc-400 hover:text-white border border-[#2A2A2A] transition-colors"
              title="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Corpo Principal (Galeria à Esquerda + Ficha Criativa à Direita) */}
      <div
        className={clsx(
          'grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#1F1F1F]',
          isModal && 'flex-1 overflow-y-auto'
        )}
      >
        {/* Coluna Esquerda: Galeria HD */}
        <div className="lg:col-span-7 p-4 sm:p-6 space-y-4 bg-[#0B0B0B]">
          <div className="relative rounded-2xl overflow-hidden border border-[#262626] group">
            <PortfolioImagemFrame
              item={item}
              imageUrl={slideAtual.url}
              alt={`${item.titulo} - ${slideAtual.label}`}
              eager
              logoSrc={logoSrc}
              className="aspect-[4/3] sm:aspect-[16/12]"
              imgPaddingClass={zoomDetalhe ? 'p-0 scale-125' : 'p-3 sm:p-5'}
            />

            {/* Badge da vista atual (Frente / Costas / Detalhes) */}
            <span className="absolute top-3 left-3 z-20 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-black/80 text-white border border-white/10">
              {slideAtual.label}
            </span>

            {/* Controles Zoom / Tela Cheia */}
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoomDetalhe((z) => !z)}
                className="p-2 rounded-lg bg-black/75 hover:bg-black text-zinc-200 hover:text-[#FFC400] border border-white/15 transition-colors"
                title={zoomDetalhe ? 'Reduzir zoom' : 'Ampliar detalhe da estampa'}
              >
                {zoomDetalhe ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setTelaCheia(true)}
                className="p-2 rounded-lg bg-black/75 hover:bg-black text-zinc-200 hover:text-[#FFC400] border border-white/15 transition-colors"
                title="Ampliar em tela cheia"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            {/* Navegação de Slides */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setSlideIdx((p) => (p > 0 ? p - 1 : slides.length - 1))}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#FFC400] border border-white/15 flex items-center justify-center transition-colors"
                  aria-label="Imagem anterior"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((p) => (p < slides.length - 1 ? p + 1 : 0))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/75 hover:bg-black text-white hover:text-[#FFC400] border border-white/15 flex items-center justify-center transition-colors"
                  aria-label="Próxima imagem"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {/* Miniaturas da Galeria */}
          {slides.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
              {slides.map((sl, idx) => (
                <button
                  key={`${sl.url}-${idx}`}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className={clsx(
                    'flex-shrink-0 w-24 sm:w-28 rounded-xl border p-1.5 transition-all bg-[#171717] text-left',
                    slideIdx === idx
                      ? 'border-[#FFC400] ring-1 ring-[#FFC400]/40'
                      : 'border-[#262626] opacity-75 hover:opacity-100'
                  )}
                >
                  <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-[#101010]">
                    <img
                      src={resolveMediaUrl(sl.url)}
                      alt={sl.label}
                      className="w-full h-full object-contain p-1"
                    />
                  </div>
                  <span
                    className={clsx(
                      'block text-[10px] font-semibold truncate mt-1 px-0.5',
                      slideIdx === idx ? 'text-[#FFC400]' : 'text-zinc-400'
                    )}
                  >
                    {sl.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Coluna Direita: Apresentação Criativa do Projeto (Sem formulário de compra) */}
        <div className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between gap-6 bg-[#0E0E10]">
          <div className="space-y-5">
            {/* Cabeçalho do Projeto */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded bg-[#171717] text-[#FFC400] border border-[#2C2C2C]">
                  {referencia}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30">
                  {categoriaLabel}
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-[#171717] text-zinc-200 border border-[#2A2A2A]">
                  {servicoLabel}
                </span>
                {item.destaque && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-white">
                    <Sparkles className="w-3 h-3 text-[#FFC400]" />
                    Destaque
                  </span>
                )}
              </div>

              <h1 className="font-display font-black text-xl sm:text-2xl lg:text-[26px] text-white leading-tight tracking-tight uppercase">
                {item.titulo}
              </h1>

              {item.subtitulo && (
                <p className="text-xs sm:text-sm font-medium text-zinc-300 leading-relaxed">
                  {item.subtitulo}
                </p>
              )}
            </div>

            {/* Descrição do Trabalho */}
            {item.descricao && (
              <div className="rounded-xl border border-[#242424] bg-[#171717] p-4 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#FFC400] block">
                  Sobre o Projeto
                </span>
                <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed whitespace-pre-line">
                  {item.descricao}
                </p>
              </div>
            )}

            {/* Especificações Técnicas (somente quando cadastradas) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#242424] bg-[#171717] p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Tag className="w-3 h-3 text-[#FFC400]" /> Categoria
                </span>
                <p className="text-xs font-bold text-white mt-1">{categoriaLabel}</p>
              </div>

              <div className="rounded-xl border border-[#242424] bg-[#171717] p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Layers className="w-3 h-3 text-[#FFC400]" /> Tipo de Serviço
                </span>
                <p className="text-xs font-bold text-white mt-1">{servicoLabel}</p>
              </div>

              {item.tecnica && (
                <div className="rounded-xl border border-[#242424] bg-[#171717] p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#FFC400]" /> Técnicas Utilizadas
                  </span>
                  <p className="text-xs font-bold text-white mt-1">{item.tecnica}</p>
                </div>
              )}

              {item.tecido && (
                <div className="rounded-xl border border-[#242424] bg-[#171717] p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Shirt className="w-3 h-3 text-[#FFC400]" /> Tecido Utilizado
                  </span>
                  <p className="text-xs font-bold text-white mt-1">{item.tecido}</p>
                </div>
              )}

              {dataExibicao && (
                <div className="rounded-xl border border-[#242424] bg-[#171717] p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-[#FFC400]" /> Data do Projeto
                  </span>
                  <p className="text-xs font-bold text-white mt-1">{dataExibicao}</p>
                </div>
              )}
            </div>

            {/* Paleta de Cores & Tags */}
            {((item.cores && item.cores.length > 0) || (item.tags && item.tags.length > 0)) && (
              <div className="space-y-3 pt-1">
                {item.cores && item.cores.length > 0 && (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1">
                      <Palette className="w-3.5 h-3.5 text-[#FFC400]" /> Paleta:
                    </span>
                    <div className="flex items-center gap-1.5">
                      {item.cores.slice(0, 6).map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          title={hex}
                          className="w-5 h-5 rounded-full border border-white/25 shadow-sm"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {item.tags && item.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.tags.map((tag, idx) => (
                      <span
                        key={`${tag}-${idx}`}
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#171717] border border-[#262626] text-zinc-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Botões de Ação */}
          <div className="space-y-2.5 pt-4 border-t border-[#1F1F1F]">
            {permitirArte && (
              <button
                type="button"
                onClick={handleArteSemelhante}
                className="w-full py-3.5 px-4 rounded-xl bg-[#FFC400] hover:bg-[#FFD033] text-black text-xs sm:text-sm font-black uppercase tracking-tight transition-all shadow-lg shadow-[#FFC400]/15 flex items-center justify-center gap-2 font-display"
              >
                <WhatsappMonocromaticoIcon className="w-4 h-4" />
                <span>Quero uma arte semelhante</span>
              </button>
            )}

            {permitirCamisa && (
              <button
                type="button"
                onClick={handleSolicitarCamisa}
                className="w-full py-3 px-4 rounded-xl bg-[#171717] hover:bg-[#222222] text-white border border-[#FFC400]/50 hover:border-[#FFC400] text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2"
              >
                <Shirt className="w-4 h-4 text-[#FFC400]" />
                <span>Solicitar camisa personalizada</span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCompartilhar}
                className="py-2.5 px-3 rounded-xl bg-[#171717] hover:bg-[#222222] text-zinc-200 border border-[#282828] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                {copiouLink ? <Check className="w-3.5 h-3.5 text-[#FFC400]" /> : <Share2 className="w-3.5 h-3.5 text-[#FFC400]" />}
                <span>{copiouLink ? 'Copiado!' : 'Compartilhar'}</span>
              </button>

              <button
                type="button"
                onClick={onVoltar}
                className="py-2.5 px-3 rounded-xl bg-[#171717] hover:bg-[#222222] text-zinc-300 hover:text-white border border-[#282828] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar ao portfólio</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Tela Cheia para inspeção em alta definição */}
      {telaCheia && (
        <div
          className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-md flex flex-col animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setTelaCheia(false)
              setZoomDetalhe(false)
            }
          }}
        >
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-mono font-bold text-[#FFC400]">{referencia}</span>
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                {item.titulo} — {slideAtual.label}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomDetalhe((z) => !z)}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                title={zoomDetalhe ? 'Zoom normal' : 'Ampliar estampa'}
              >
                {zoomDetalhe ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTelaCheia(false)
                  setZoomDetalhe(false)
                }}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Sair da tela cheia"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 flex items-center justify-center p-4 sm:p-8 overflow-auto">
            <img
              src={resolveMediaUrl(slideAtual.url)}
              alt={`${item.titulo} - ${slideAtual.label}`}
              className={clsx(
                'max-h-[84vh] max-w-full object-contain transition-transform duration-300 select-none',
                zoomDetalhe ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'
              )}
              onClick={() => setZoomDetalhe((z) => !z)}
            />

            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setSlideIdx((p) => (p > 0 ? p - 1 : slides.length - 1))}
                  className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/80 hover:bg-[#FFC400] text-white hover:text-black border border-white/20 flex items-center justify-center transition-colors"
                  aria-label="Anterior"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((p) => (p < slides.length - 1 ? p + 1 : 0))}
                  className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/80 hover:bg-[#FFC400] text-white hover:text-black border border-white/20 flex items-center justify-center transition-colors"
                  aria-label="Próxima"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}

interface PortfolioProjetoModalProps extends PortfolioProjetoConteudoProps {}

export default function PortfolioProjetoModal(props: PortfolioProjetoModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onVoltar()
      }}
    >
      <div className="relative w-full sm:max-w-5xl h-[94vh] sm:h-auto sm:max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#262626] bg-[#0B0B0B] overflow-hidden shadow-2xl">
        <PortfolioProjetoConteudo {...props} isModal />
      </div>
    </div>
  )
}
