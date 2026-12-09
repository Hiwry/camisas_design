import { useState } from 'react'
import { PortfolioItem } from '@/services/api'
import { getFundoPadraoStyle } from '@/lib/portfolioConfig'
import { resolveMediaUrl } from '@/lib/url'
import { ImageOff } from 'lucide-react'
import clsx from 'clsx'

interface PortfolioImagemFrameProps {
  item: PortfolioItem
  imageUrl?: string
  alt?: string
  eager?: boolean
  logoSrc?: string
  className?: string
  imgPaddingClass?: string
  showWatermark?: boolean
  onClick?: () => void
  children?: React.ReactNode
}

export default function PortfolioImagemFrame({
  item,
  imageUrl,
  alt,
  eager = false,
  logoSrc = '/logo.svg',
  className = 'aspect-[4/3]',
  imgPaddingClass = 'p-2 sm:p-3',
  showWatermark,
  onClick,
  children,
}: PortfolioImagemFrameProps) {
  const [loaded, setLoaded] = useState(false)
  const [erro, setErro] = useState(false)

  const srcRaw = imageUrl || item.imagem_principal || item.galeria?.[0] || ''
  const src = srcRaw ? resolveMediaUrl(srcRaw) : ''

  const enquadramento = item.enquadramento === 'cover' ? 'cover' : 'contain'
  const posX = item.pos_x ?? 50
  const posY = item.pos_y ?? 50
  const zoom = item.zoom ?? 100
  const bgStyle = getFundoPadraoStyle(item.fundo_padrao)
  const aplicarMarcaDagua = showWatermark ?? Boolean(item.marca_dagua)
  const isFundoClaro = item.fundo_padrao === 'neutro_claro'

  return (
    <div
      onClick={onClick}
      className={clsx(
        'relative w-full overflow-hidden select-none flex items-center justify-center',
        onClick && 'cursor-pointer',
        className
      )}
      style={{ background: bgStyle }}
    >
      {/* Textura discreta de estúdio */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage: isFundoClaro
            ? 'radial-gradient(rgba(0,0,0,0.28) 1px, transparent 1px)'
            : 'radial-gradient(rgba(255,255,255,0.3) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      />

      {src && !erro ? (
        <>
          {!loaded && (
            <div
              className={clsx(
                'absolute inset-0 animate-pulse',
                isFundoClaro ? 'bg-zinc-300/70' : 'bg-zinc-900/70'
              )}
            />
          )}
          <img
            src={src}
            alt={alt || item.titulo}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => {
              setLoaded(true)
              setErro(true)
            }}
            className={clsx(
              'relative z-10 w-full h-full transition-all duration-500',
              enquadramento === 'contain' ? imgPaddingClass : '',
              loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.98]'
            )}
            style={{
              objectFit: enquadramento,
              objectPosition: `${posX}% ${posY}%`,
              transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
            }}
          />
        </>
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center gap-1.5 text-zinc-500 p-4 text-center">
          <ImageOff className="w-7 h-7 opacity-60" />
          <span className="text-[11px] font-medium">Imagem indisponível</span>
        </div>
      )}

      {/* Marca-d'água oficial não-destrutiva quando autorizada no projeto */}
      {aplicarMarcaDagua && src && !erro && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-end justify-end p-2.5 sm:p-3"
        >
          <div
            className={clsx(
              'flex items-center gap-1.5 px-2 py-1 rounded-md backdrop-blur-[2px] border',
              isFundoClaro
                ? 'bg-black/55 border-black/10 text-white'
                : 'bg-black/55 border-white/10 text-white'
            )}
            style={{ opacity: 0.72 }}
          >
            <img
              src={resolveMediaUrl(logoSrc) || '/logo.svg'}
              alt=""
              className="h-3.5 w-auto object-contain"
              onError={(e) => {
                const img = e.currentTarget
                img.onerror = null
                img.src = '/logo.png'
              }}
            />
            <span className="text-[9px] font-display font-bold uppercase tracking-wider">
              Camiseta Design
            </span>
          </div>
        </div>
      )}

      {children}
    </div>
  )
}
