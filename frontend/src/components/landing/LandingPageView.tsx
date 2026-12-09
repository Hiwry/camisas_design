import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Link2,
  MapPin,
  Package,
  Palette,
  ShieldCheck,
  Sparkles,
  Truck,
  Zap,
} from 'lucide-react'
import { LandingConfig, LandingLinkItem } from '@/services/api'
import { resolveMediaUrl } from '@/lib/url'
import { useAuthStore } from '@/store/authStore'

interface LandingPageViewProps {
  config: LandingConfig
  isPreview?: boolean
  previewMode?: 'desktop' | 'mobile'
}

/**
 * Converte URLs internas do domínio principal em caminhos relativos do SPA quando aplicável,
 * mantendo URLs externas intactas.
 */
function resolveActionUrl(rawUrl: string): { href: string; isInternal: boolean } {
  const trimmed = (rawUrl || '').trim()
  if (!trimmed) return { href: '', isInternal: false }
  if (trimmed.startsWith('/')) {
    return { href: trimmed, isInternal: true }
  }
  return { href: trimmed, isInternal: false }
}

/**
 * Resolve o link final de um card (tratando WhatsApp automático via número + mensagem).
 */
export function resolveLinkCardUrl(item: LandingLinkItem, config: LandingConfig): string {
  if (item.tipo === 'whatsapp') {
    const manual = (item.url || '').trim()
    if (manual) return manual
    const digits = (config.links_config?.whatsapp_numero || '').replace(/\D+/g, '')
    if (!digits) return ''
    const numero = digits.startsWith('55') || digits.length > 11 ? digits : `55${digits}`
    const msg = (config.links_config?.whatsapp_mensagem || '').trim()
    return msg
      ? `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/${numero}`
  }
  return (item.url || '').trim()
}

function DiferencialIcon({ name, color }: { name: string; color: string }) {
  const cls = 'w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0'
  const style = { color }
  switch (name) {
    case 'award':
      return <Award className={cls} style={style} />
    case 'palette':
      return <Palette className={cls} style={style} />
    case 'package':
      return <Package className={cls} style={style} />
    case 'shield':
      return <ShieldCheck className={cls} style={style} />
    case 'sparkles':
      return <Sparkles className={cls} style={style} />
    case 'clock':
      return <Clock className={cls} style={style} />
    case 'truck':
      return <Truck className={cls} style={style} />
    case 'check':
      return <CheckCircle2 className={cls} style={style} />
    case 'zap':
    default:
      return <Zap className={cls} style={style} fill={color} />
  }
}

/**
 * Ícones monocromáticos fiéis à identidade visual (sem cores verdes/roxas/laranjas).
 */
function LinkCardIcon({
  icon,
  primaryColor,
}: {
  icon: LandingLinkItem['icone']
  primaryColor: string
}) {
  if (icon === 'whatsapp') {
    return (
      <svg
        viewBox="0 0 32 32"
        className="w-8 h-8 sm:w-10 sm:h-10 flex-shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M16 3C8.82 3 3 8.82 3 16c0 2.46.69 4.76 1.88 6.72L3.3 28.7l6.15-1.54A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Z"
          stroke={primaryColor}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 10.9c-.3-.65-.6-.66-.88-.67h-.75c-.26 0-.68.1-1.04.48-.36.38-1.36 1.33-1.36 3.24 0 1.91 1.39 3.76 1.58 4.02.2.26 2.68 4.3 6.62 5.85 3.27 1.29 3.94 1.03 4.65.97.71-.06 2.3-.94 2.62-1.85.32-.9.32-1.68.22-1.84-.1-.16-.36-.26-.75-.45-.39-.2-2.3-1.13-2.66-1.26-.36-.13-.62-.2-.88.2-.26.39-1 1.26-1.23 1.52-.23.26-.45.29-.84.1-.39-.2-1.65-.61-3.14-1.94-1.16-1.03-1.94-2.31-2.17-2.7-.23-.39-.02-.6.17-.79.18-.17.39-.45.58-.68.2-.23.26-.39.39-.65.13-.26.06-.49-.03-.68-.1-.2-.85-2.11-1.18-2.85Z"
          fill={primaryColor}
        />
      </svg>
    )
  }

  if (icon === 'instagram') {
    return (
      <svg
        viewBox="0 0 32 32"
        className="w-8 h-8 sm:w-10 sm:h-10 flex-shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="4.5"
          y="4.5"
          width="23"
          height="23"
          rx="6.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
        />
        <circle cx="16" cy="16" r="5.3" stroke="#FFFFFF" strokeWidth="2.4" />
        <circle cx="22.8" cy="9.2" r="1.6" fill="#FFFFFF" />
      </svg>
    )
  }

  if (icon === 'book') {
    return (
      <svg
        viewBox="0 0 32 32"
        className="w-8 h-8 sm:w-10 sm:h-10 flex-shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M16 7.5C13.8 5.9 10.6 5.2 6 5.5v18.5c4.6-.3 7.8.4 10 2 2.2-1.6 5.4-2.3 10-2V5.5c-4.6-.3-7.8.4-10 2Z"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M16 7.5V26" stroke="#FFFFFF" strokeWidth="2.2" />
      </svg>
    )
  }

  if (icon === 'bag') {
    return (
      <svg
        viewBox="0 0 32 32"
        className="w-8 h-8 sm:w-10 sm:h-10 flex-shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M11.5 10V8.2a4.5 4.5 0 0 1 9 0V10"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M6.5 10.5h19l1.2 15.2a2 2 0 0 1-2 2.15H7.3a2 2 0 0 1-2-2.15l1.2-15.2Z"
          fill="#FFFFFF"
        />
        <text
          x="16"
          y="23"
          textAnchor="middle"
          fill="#080808"
          fontSize="12"
          fontWeight="900"
          fontFamily="Montserrat, sans-serif"
        >
          S
        </text>
      </svg>
    )
  }

  if (icon === 'sparkles') {
    return <Sparkles className="w-8 h-8 sm:w-10 sm:h-10 text-white flex-shrink-0" />
  }

  return <Link2 className="w-8 h-8 sm:w-10 sm:h-10 text-white flex-shrink-0" />
}

export default function LandingPageView({
  config,
  isPreview = false,
  previewMode,
}: LandingPageViewProps) {
  const { token, isAdmin } = useAuthStore()
  const { geral, hero } = config

  const bg = geral.cor_fundo || '#080808'
  const primary = geral.cor_primaria || '#FFC400'
  const textColor = geral.cor_texto || '#FFFFFF'
  const cardBg = geral.cor_card || '#111113'

  const activeBanners = useMemo(
    () =>
      [...(hero.banners || [])]
        .filter((b) => b.ativo !== false && (b.imagem_desktop || b.imagem_mobile))
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
    [hero.banners]
  )

  const [slideIdx, setSlideIdx] = useState(0)
  const [carouselPaused, setCarouselPaused] = useState(false)

  useEffect(() => {
    if (slideIdx >= activeBanners.length) {
      setSlideIdx(0)
    }
  }, [activeBanners.length, slideIdx])

  useEffect(() => {
    if (!hero.carrossel_ativo || activeBanners.length <= 1 || carouselPaused) {
      return
    }
    const interval = Math.max(2000, hero.carrossel_intervalo_ms || 5000)
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % activeBanners.length)
    }, interval)
    return () => window.clearInterval(timer)
  }, [hero.carrossel_ativo, hero.carrossel_intervalo_ms, activeBanners.length, carouselPaused])

  const activeDiferenciais = useMemo(
    () =>
      [...(config.diferenciais || [])]
        .filter((d) => d.ativo !== false && d.texto.trim() !== '')
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
    [config.diferenciais]
  )

  const visibleLinks = useMemo(() => {
    return [...(config.links || [])]
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
      .filter((l) => l.visivel !== false)
      .map((l) => ({
        item: l,
        resolvedUrl: resolveLinkCardUrl(l, config),
      }))
      .filter(({ item, resolvedUrl }) => {
        if (resolvedUrl) return true
        return item.comportamento_sem_link !== 'ocultar'
      })
  }, [config])

  const activeCategorias = useMemo(
    () =>
      [...(config.categorias || [])]
        .filter((c) => c.ativo !== false)
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
    [config.categorias]
  )

  const logoSrc = resolveMediaUrl(geral.logo_url || '/logo.svg') || '/logo.svg'
  const desktopLogoH = Math.max(32, Math.min(180, geral.logo_tamanho_desktop || 76))
  const mobileLogoH = Math.max(28, Math.min(140, geral.logo_tamanho_mobile || 56))
  const effectiveLogoH = previewMode === 'mobile' ? mobileLogoH : desktopLogoH

  const whatsappFooterUrl = useMemo(() => {
    const waCard = config.links?.find((l) => l.tipo === 'whatsapp')
    if (waCard) return resolveLinkCardUrl(waCard, config)
    const digits = (config.links_config?.whatsapp_numero || '').replace(/\D+/g, '')
    return digits ? `https://wa.me/${digits}` : ''
  }, [config])

  const instagramFooterUrl = useMemo(() => {
    const igCard = config.links?.find((l) => l.tipo === 'instagram')
    return (igCard?.url || '').trim()
  }, [config.links])

  const isForceMobile = previewMode === 'mobile'

  return (
    <div
      className="min-h-screen relative overflow-x-hidden font-reading selection:text-black"
      style={{
        backgroundColor: bg,
        color: textColor,
      }}
    >
      {/* ── Fundo Texturizado Discreto abaixo do Hero ── */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
      </div>

      {/* ── 1 & 2. TOPO INTEGRADO: BANNER EM TELA CHEIA + CABEÇALHO + TEXTO HERO ── */}
      <section
        className={`relative z-10 w-full overflow-hidden flex flex-col justify-between ${
          isForceMobile
            ? 'min-h-[340px] pb-7'
            : 'min-h-[340px] min-[420px]:min-h-[390px] sm:min-h-[460px] lg:min-h-[540px] pb-7 sm:pb-12'
        }`}
        onMouseEnter={() => setCarouselPaused(true)}
        onMouseLeave={() => setCarouselPaused(false)}
      >
        {/* Camada de Imagem(ns) de Capa ocupando todo o espaço do topo */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          {activeBanners.length > 0 ? (
            activeBanners.map((banner, idx) => {
              const isActive = idx === slideIdx
              const desktopImg = resolveMediaUrl(banner.imagem_desktop || banner.imagem_mobile)
              const mobileImg = resolveMediaUrl(banner.imagem_mobile || banner.imagem_desktop)
              const desktopStyle = {
                objectFit: (banner.enquadramento === 'contain' ? 'contain' : 'cover') as 'contain' | 'cover',
                objectPosition: `${banner.pos_x ?? 50}% ${banner.pos_y ?? 50}%`,
                transform: `scale(${(banner.zoom ?? 100) / 100})`,
              }
              const mobileEnq = banner.enquadramento_mobile ?? banner.enquadramento
              const mobileStyle = {
                objectFit: (mobileEnq === 'contain' ? 'contain' : 'cover') as 'contain' | 'cover',
                objectPosition: `${banner.pos_x_mobile ?? banner.pos_x ?? 50}% ${banner.pos_y_mobile ?? banner.pos_y ?? 50}%`,
                transform: `scale(${(banner.zoom_mobile ?? banner.zoom ?? 100) / 100})`,
              }
              const altText = banner.alt || hero.titulo_destaque

              return (
                <div
                  key={banner.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 transition-opacity duration-700 ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0'
                  }`}
                >
                  {previewMode === 'mobile' ? (
                    <img
                      src={mobileImg}
                      alt={altText}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="w-full h-full transition-transform duration-500"
                      style={mobileStyle}
                    />
                  ) : previewMode === 'desktop' ? (
                    <img
                      src={desktopImg}
                      alt={altText}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="w-full h-full transition-transform duration-500"
                      style={desktopStyle}
                    />
                  ) : (
                    <>
                      <img
                        src={desktopImg}
                        alt={altText}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="hidden sm:block w-full h-full transition-transform duration-500"
                        style={desktopStyle}
                      />
                      <img
                        src={mobileImg}
                        alt={altText}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="block sm:hidden w-full h-full transition-transform duration-500"
                        style={mobileStyle}
                      />
                    </>
                  )}
                </div>
              )
            })
          ) : (
            <div className="w-full h-full bg-[#080808]" />
          )}

          {/* Transição suave inferior para o restante da página */}
          <div
            className="absolute inset-x-0 bottom-0 h-14 z-20"
            style={{
              background: `linear-gradient(to top, ${bg} 0%, transparent 100%)`,
            }}
          />
        </div>

        {/* 1. CABEÇALHO (Logomarca centralizada sobre o banner) */}
        <header className="relative z-20 pt-4 sm:pt-7 pb-3 sm:pb-6 px-4">
          <div className="max-w-5xl mx-auto flex flex-col items-center justify-center text-center">
            <Link
              to="/"
              onClick={(e) => {
                if (isPreview) e.preventDefault()
              }}
              className="inline-flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400] rounded-xl px-2 py-1"
              aria-label={geral.empresa_nome || 'Camiseta Design'}
            >
              <img
                src={logoSrc}
                alt={geral.empresa_nome || 'Camiseta Design'}
                className="w-auto object-contain max-w-[82vw] transition-all duration-200"
                style={{
                  height: `clamp(${Math.min(mobileLogoH, 48)}px, 6.5vw, ${effectiveLogoH}px)`,
                }}
                onError={(e) => {
                  const img = e.currentTarget
                  if (!img.src.endsWith('/logo.png')) {
                    img.src = '/logo.png'
                  }
                }}
              />
              {geral.mostrar_texto_logo && (
                <div className="flex flex-col items-center sm:items-start leading-none">
                  <span className="font-display font-black italic uppercase tracking-tight text-base sm:text-2xl">
                    <span style={{ color: textColor }}>
                      {geral.empresa_nome.split(' ')[0] || 'CAMISETA'}{' '}
                    </span>
                    <span style={{ color: primary }}>
                      {geral.empresa_nome.split(' ').slice(1).join(' ') || 'DESIGN'}
                    </span>
                  </span>
                  {geral.empresa_subtitulo && (
                    <span className="text-[9px] sm:text-[11px] font-semibold tracking-[0.32em] uppercase text-zinc-400 mt-0.5">
                      {geral.empresa_subtitulo}
                    </span>
                  )}
                </div>
              )}
            </Link>
          </div>
        </header>

        {/* 2. TEXTOS DO BANNER PRINCIPAL (Independentes sobre a esquerda) */}
        {(hero.titulo_linha_1 || hero.titulo_destaque || hero.subtitulo) ? (
          <div className="relative z-20 flex-1 flex items-center px-3 sm:px-6 pt-2 sm:pt-4">
            <div className="max-w-5xl mx-auto w-full">
              <div className="max-w-[58%] sm:max-w-lg text-left space-y-2.5 sm:space-y-4">
                {(hero.titulo_linha_1 || hero.titulo_destaque) && (
                  <h1 className="font-display font-black italic tracking-tight leading-[1.03] text-[22px] min-[375px]:text-[26px] min-[440px]:text-[32px] sm:text-5xl lg:text-[60px] drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
                    {hero.titulo_linha_1 && (
                      <span className="block" style={{ color: textColor }}>
                        {hero.titulo_linha_1}
                      </span>
                    )}
                    {hero.titulo_destaque && (
                      <span className="inline-block relative mt-0.5" style={{ color: primary }}>
                        {hero.titulo_destaque}
                        {/* Traço esportivo sublinhado */}
                        <span
                          className="block h-[3px] sm:h-[5px] w-[96%] mt-1 rounded-full -skew-x-12"
                          style={{
                            background: `linear-gradient(90deg, ${primary} 0%, ${primary}CC 70%, transparent 100%)`,
                          }}
                        />
                      </span>
                    )}
                  </h1>
                )}

                {hero.subtitulo && (
                  <p className="text-[11px] min-[375px]:text-[13px] sm:text-lg lg:text-xl font-medium text-zinc-100 max-w-[220px] sm:max-w-md leading-snug drop-shadow-[0_1px_8px_rgba(0,0,0,0.8)]">
                    {hero.subtitulo}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Controles do Carrossel quando houver mais de 1 banner ativo */}
        {activeBanners.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setSlideIdx((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
              }
              aria-label="Banner anterior"
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/65 border border-white/15 text-white hover:border-[#FFC400] hover:text-[#FFC400] flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 1) % activeBanners.length)}
              aria-label="Próximo banner"
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/65 border border-white/15 text-white hover:border-[#FFC400] hover:text-[#FFC400] flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-black/65 backdrop-blur-sm px-3 py-1.5 rounded-full border border-white/10">
              {activeBanners.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Ir para banner ${idx + 1}`}
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: idx === slideIdx ? '20px' : '8px',
                    backgroundColor: idx === slideIdx ? primary : 'rgba(255,255,255,0.35)',
                  }}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* ── 3. DIFERENCIAIS (4 itens com ícones amarelos, faixa limpa sem caixa) ── */}
      {activeDiferenciais.length > 0 && (
        <section className="relative z-10 px-3 sm:px-6 pb-5 sm:pb-7" aria-label="Diferenciais">
          <div className="max-w-5xl mx-auto">
            <div
              className={
                isForceMobile
                  ? 'grid grid-cols-2 gap-x-2 gap-y-2.5 py-2'
                  : 'grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-3 sm:gap-0 py-2 sm:divide-x sm:divide-white/15'
              }
            >
              {activeDiferenciais.map((dif) => (
                <div
                  key={dif.id}
                  className="flex items-center justify-start sm:justify-center gap-2 sm:gap-2.5 px-1 sm:px-3"
                >
                  <DiferencialIcon name={dif.icone} color={primary} />
                  <span className="text-[11px] min-[375px]:text-xs sm:text-[13px] font-semibold leading-tight text-white">
                    {dif.texto}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 4. LINKS PRINCIPAIS (Grade de 2 colunas, uniformes, inteiramente clicáveis) ── */}
      {visibleLinks.length > 0 && (
        <section className="relative z-10 px-3 sm:px-6 pb-6 sm:pb-9" aria-label="Links principais">
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:gap-5">
              {visibleLinks.map(({ item, resolvedUrl }) => {
                const { href, isInternal } = resolveActionUrl(resolvedUrl)
                const isComingSoon = !href

                const cardContent = (
                  <div
                    className={`group relative h-full min-h-[104px] sm:min-h-[112px] rounded-2xl p-3 sm:p-5 flex flex-col min-[430px]:flex-row min-[430px]:items-center justify-between gap-2.5 sm:gap-4 transition-all duration-200 ${
                      isComingSoon
                        ? 'opacity-80 cursor-default'
                        : 'cursor-pointer hover:-translate-y-0.5'
                    }`}
                    style={{
                      backgroundColor: cardBg,
                      border: `1.5px solid ${primary}`,
                      boxShadow: isComingSoon
                        ? 'none'
                        : '0 4px 20px rgba(0, 0, 0, 0.55), inset 0 0 18px rgba(255, 196, 0, 0.05)',
                    }}
                  >
                    {/* Topo mobile: ícone + seta | Desktop: ícone à esquerda */}
                    <div className="flex items-center justify-between min-[430px]:justify-start gap-3 sm:gap-4 min-w-0 flex-1">
                      <div className="flex-shrink-0 transition-transform duration-200 group-hover:scale-105">
                        <LinkCardIcon icon={item.icone} primaryColor={primary} />
                      </div>

                      {/* Seta visível no topo somente em telas <430px */}
                      <div className="min-[430px]:hidden flex-shrink-0">
                        {isComingSoon ? (
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border"
                            style={{
                              color: primary,
                              borderColor: primary,
                              backgroundColor: 'rgba(255,196,0,0.1)',
                            }}
                          >
                            Em breve
                          </span>
                        ) : (
                          <span
                            className="w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5"
                            style={{ backgroundColor: primary, color: '#080808' }}
                          >
                            <ArrowRight className="w-4 h-4 stroke-[2.6]" />
                          </span>
                        )}
                      </div>

                      {/* Título e descrição em >=430px */}
                      <div className="hidden min-[430px]:block min-w-0">
                        <h2 className="font-display font-extrabold text-sm sm:text-lg lg:text-xl leading-tight tracking-tight text-white">
                          {item.titulo}
                        </h2>
                        {item.descricao && (
                          <p className="text-[11px] sm:text-xs lg:text-sm text-zinc-300 mt-1 leading-snug line-clamp-2">
                            {item.descricao}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Título e descrição em <430px */}
                    <div className="min-[430px]:hidden">
                      <h2 className="font-display font-extrabold text-[13px] leading-tight text-white">
                        {item.titulo}
                      </h2>
                      {item.descricao && (
                        <p className="text-[11px] text-zinc-300 mt-1 leading-snug">
                          {item.descricao}
                        </p>
                      )}
                    </div>

                    {/* Seta / Badge "Em breve" em >=430px */}
                    <div className="hidden min-[430px]:flex flex-shrink-0 items-center">
                      {isComingSoon ? (
                        <span
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border whitespace-nowrap"
                          style={{
                            color: primary,
                            borderColor: primary,
                            backgroundColor: 'rgba(255,196,0,0.1)',
                          }}
                        >
                          Em breve
                        </span>
                      ) : (
                        <span
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:translate-x-1"
                          style={{ backgroundColor: primary, color: '#080808' }}
                        >
                          <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.6]" />
                        </span>
                      )}
                    </div>
                  </div>
                )

                if (isComingSoon) {
                  return (
                    <div key={item.id} aria-disabled="true">
                      {cardContent}
                    </div>
                  )
                }

                if (isPreview) {
                  return (
                    <a
                      key={item.id}
                      href={href}
                      onClick={(e) => e.preventDefault()}
                      className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400]"
                    >
                      {cardContent}
                    </a>
                  )
                }

                if (isInternal) {
                  return (
                    <Link
                      key={item.id}
                      to={href}
                      className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400]"
                    >
                      {cardContent}
                    </Link>
                  )
                }

                return (
                  <a
                    key={item.id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400]"
                  >
                    {cardContent}
                  </a>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Divisor Diagonal Amarelo (fiel à faixa esportiva da referência) ── */}
      <div className="relative z-10 w-full overflow-hidden py-1" aria-hidden="true">
        <svg
          viewBox="0 0 1200 32"
          preserveAspectRatio="none"
          className="w-full h-4 sm:h-6 block"
        >
          <polygon
            points="0,12 310,12 330,2 720,2 740,14 1030,14 1050,4 1200,4 1200,18 1060,18 1040,28 730,28 710,16 320,16 300,26 0,26"
            fill={primary}
          />
        </svg>
      </div>

      {/* ── 5. CATEGORIAS DE PRODUTOS E SERVIÇOS (2 cols mobile / 4 cols desktop) ── */}
      {activeCategorias.length > 0 && (
        <section
          className="relative z-10 pt-5 pb-10 sm:pt-7 sm:pb-14 px-3 sm:px-6"
          aria-label="Categorias de produtos e serviços"
        >
          <div className="max-w-5xl mx-auto">
            <div
              className={
                isForceMobile
                  ? 'grid grid-cols-2 gap-3'
                  : 'grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5'
              }
            >
              {activeCategorias.map((cat) => {
                const { href, isInternal } = resolveActionUrl(cat.link || '')
                const imgSrc = resolveMediaUrl(cat.imagem || '')

                const inner = (
                  <article
                    className="group relative h-full flex flex-col rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-1"
                    style={{
                      backgroundColor: cardBg,
                      border: `1.5px solid rgba(255, 196, 0, 0.72)`,
                      boxShadow: '0 8px 24px rgba(0,0,0,0.65)',
                    }}
                  >
                    {/* Imagem independente da categoria */}
                    <div className="relative w-full aspect-[4/3] sm:aspect-square bg-[#0a0a0c] overflow-hidden">
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={cat.titulo}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs">
                          Sem imagem
                        </div>
                      )}
                      {/* Gradiente inferior discreto para transição suave */}
                      <div
                        className="absolute inset-x-0 bottom-0 h-14 pointer-events-none"
                        style={{
                          background: `linear-gradient(to top, ${cardBg} 10%, transparent 100%)`,
                        }}
                      />
                    </div>

                    {/* Textos em HTML independentes da imagem */}
                    <div className="p-3 sm:p-4 pt-1 flex-1 flex flex-col justify-between text-center">
                      <div>
                        <h3 className="font-display font-extrabold text-xs min-[380px]:text-sm sm:text-base leading-snug text-white group-hover:text-[#FFC400] transition-colors">
                          {cat.titulo}
                        </h3>
                        {cat.descricao && (
                          <p className="text-[11px] sm:text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                            {cat.descricao}
                          </p>
                        )}
                      </div>

                      {href && (
                        <span
                          className="inline-flex items-center justify-center gap-1 mt-2.5 text-[11px] font-bold uppercase tracking-wider opacity-90 group-hover:opacity-100"
                          style={{ color: primary }}
                        >
                          <span>Explorar</span>
                          <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      )}
                    </div>
                  </article>
                )

                if (!href) {
                  return <div key={cat.id}>{inner}</div>
                }

                if (isPreview) {
                  return (
                    <a
                      key={cat.id}
                      href={href}
                      onClick={(e) => e.preventDefault()}
                      className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400]"
                    >
                      {inner}
                    </a>
                  )
                }

                if (isInternal) {
                  return (
                    <Link
                      key={cat.id}
                      to={href}
                      className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400]"
                    >
                      {inner}
                    </Link>
                  )
                }

                return (
                  <a
                    key={cat.id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400]"
                  >
                    {inner}
                  </a>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── 6. RODAPÉ ── */}
      <footer className="relative z-10 border-t border-white/10 bg-[#050506] pt-10 pb-8 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto space-y-8">
          <div
            className={
              isForceMobile
                ? 'grid grid-cols-1 gap-6 text-center'
                : 'grid grid-cols-1 md:grid-cols-3 gap-8 items-start text-center md:text-left'
            }
          >
            {/* Coluna 1: Marca e Descrição */}
            <div className="space-y-2.5 flex flex-col items-center md:items-start">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoSrc}
                  alt={geral.empresa_nome}
                  className="h-8 w-auto object-contain"
                  onError={(e) => {
                    const img = e.currentTarget
                    if (!img.src.endsWith('/logo.png')) img.src = '/logo.png'
                  }}
                />
                <span className="font-display font-black italic uppercase tracking-tight text-base">
                  <span style={{ color: textColor }}>
                    {geral.empresa_nome.split(' ')[0] || 'CAMISETA'}{' '}
                  </span>
                  <span style={{ color: primary }}>
                    {geral.empresa_nome.split(' ').slice(1).join(' ') || 'DESIGN'}
                  </span>
                </span>
              </div>
              {geral.rodape_texto && (
                <p className="text-xs text-zinc-400 leading-relaxed max-w-xs">
                  {geral.rodape_texto}
                </p>
              )}
            </div>

            {/* Coluna 2: Localização e Horário de Atendimento */}
            <div className="space-y-2.5 flex flex-col items-center md:items-start">
              <p
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: primary }}
              >
                Atendimento & Localização
              </p>
              {geral.endereco_comercial && (
                <div className="flex items-center gap-2 text-xs text-zinc-200">
                  <MapPin className="w-4 h-4 flex-shrink-0" style={{ color: primary }} />
                  <span>{geral.endereco_comercial}</span>
                </div>
              )}
              {geral.horario_atendimento && (
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  <Clock className="w-4 h-4 flex-shrink-0" style={{ color: primary }} />
                  <span>{geral.horario_atendimento}</span>
                </div>
              )}
            </div>

            {/* Coluna 3: Canais Oficiais (Instagram & WhatsApp) e Acesso Rápido */}
            <div className="space-y-3 flex flex-col items-center md:items-end">
              <p
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: primary }}
              >
                Canais & Acesso
              </p>

              <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5">
                {instagramFooterUrl && (
                  <a
                    href={instagramFooterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={isPreview ? (e) => e.preventDefault() : undefined}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors hover:bg-white/5"
                    style={{ borderColor: 'rgba(255,196,0,0.45)', color: textColor }}
                  >
                    <span>Instagram</span>
                    <ExternalLink className="w-3.5 h-3.5" style={{ color: primary }} />
                  </a>
                )}

                {whatsappFooterUrl && (
                  <a
                    href={whatsappFooterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={isPreview ? (e) => e.preventDefault() : undefined}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors hover:bg-white/5"
                    style={{ borderColor: 'rgba(255,196,0,0.45)', color: textColor }}
                  >
                    <span>WhatsApp</span>
                    <ExternalLink className="w-3.5 h-3.5" style={{ color: primary }} />
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center md:justify-end gap-4 text-xs text-zinc-400 pt-1">
                <Link
                  to="/portfolio"
                  onClick={isPreview ? (e) => e.preventDefault() : undefined}
                  className="hover:text-white transition-colors py-1"
                >
                  Portfólio
                </Link>
                <Link
                  to="/rastreio"
                  onClick={isPreview ? (e) => e.preventDefault() : undefined}
                  className="hover:text-white transition-colors py-1"
                >
                  Acompanhar Pedido
                </Link>
                <Link
                  to={token ? (isAdmin() ? '/dashboard' : '/pedidos') : '/login'}
                  onClick={isPreview ? (e) => e.preventDefault() : undefined}
                  className="hover:text-[#FFC400] transition-colors py-1"
                >
                  {token ? 'Painel' : 'Área do Cliente'}
                </Link>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500 text-center">
            <span>{geral.rodape_direitos}</span>
            <span>{geral.empresa_nome} · {geral.endereco_comercial}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

