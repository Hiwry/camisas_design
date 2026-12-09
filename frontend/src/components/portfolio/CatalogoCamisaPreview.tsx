import { useState } from 'react'
import { PortfolioItem } from '@/services/api'
import { CatalogoModeloMockupMeta } from '@/lib/catalogoConfig'
import { resolveMediaUrl } from '@/lib/url'

interface ShirtSvgProps {
  meta: CatalogoModeloMockupMeta
  side: 'front' | 'back'
  className?: string
  showShadow?: boolean
}

export function CamisaMockupSvg({ meta, side, className = 'w-full h-full', showShadow = true }: ShirtSvgProps) {
  const { primaryColor, secondaryColor, accentColor, pattern, backNumber } = meta
  const isLightBody = primaryColor.toUpperCase() === '#F8FAFC' || primaryColor.toUpperCase() === '#FFFFFF'
  const isPolo = pattern === 'polo'
  const isAbada = pattern === 'carnaval'

  return (
    <svg
      viewBox="0 0 220 240"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={showShadow ? { filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.22))' } : undefined}
    >
      <defs>
        <linearGradient id={`shade-${pattern}-${side}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isLightBody ? '0.0' : '0.14'} />
          <stop offset="50%" stopColor="#000000" stopOpacity="0.0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>
        <clipPath id={`clip-${pattern}-${side}`}>
          {isAbada ? (
            <path d="M74 28 C86 42, 134 42, 146 28 L162 34 C156 64, 158 92, 168 106 L166 216 C140 222, 80 222, 54 216 L52 106 C62 92, 64 64, 58 34 Z" />
          ) : (
            <path d="M76 26 C92 40, 128 40, 144 26 L186 46 L206 98 L174 114 L164 88 L164 216 C135 222, 85 222, 56 216 L56 88 L46 114 L14 98 L34 46 Z" />
          )}
        </clipPath>
      </defs>

      {/* Silhueta da peça */}
      <g clipPath={`url(#clip-${pattern}-${side})`}>
        <rect x="0" y="0" width="220" height="240" fill={primaryColor} />

        {/* Padrões específicos por modelo */}
        {pattern === 'stripe' && (
          <>
            <path d="M126 16 L170 230 L144 230 L100 16 Z" fill={secondaryColor} opacity="0.92" />
            <path d="M150 16 L182 230 L172 230 L140 16 Z" fill={accentColor} opacity="0.85" />
            <rect x="14" y="88" width="20" height="10" fill={secondaryColor} />
            <rect x="186" y="88" width="20" height="10" fill={secondaryColor} />
          </>
        )}

        {pattern === 'bull' && (
          <>
            <path d="M10 170 L210 110 L210 230 L10 230 Z" fill={secondaryColor} opacity="0.28" />
            <path d="M55 24 L110 120 L165 24" stroke={secondaryColor} strokeWidth="6" opacity="0.35" />
            {side === 'front' && (
              <g transform="translate(82, 72)">
                <path
                  d="M8 8 C12 2, 22 4, 28 14 C34 4, 44 2, 48 8 C46 16, 40 20, 36 22 L40 36 L28 46 L16 36 L20 22 C16 20, 10 16, 8 8 Z"
                  fill={secondaryColor}
                />
                <path d="M18 24 L28 30 L38 24" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
              </g>
            )}
          </>
        )}

        {pattern === 'gold' && (
          <>
            <path d="M40 140 L180 50 L200 76 L60 166 Z" fill={secondaryColor} opacity="0.18" />
            <path d="M56 172 L180 94 L188 108 L64 186 Z" fill={secondaryColor} opacity="0.9" />
            <path d="M56 192 L180 114 L184 120 L60 198 Z" fill={accentColor} opacity="0.6" />
          </>
        )}

        {pattern === 'chevron' && (
          <>
            <path d="M50 76 L110 116 L170 76 L170 96 L110 136 L50 96 Z" fill={secondaryColor} opacity="0.95" />
            <path d="M50 108 L110 148 L170 108 L170 120 L110 160 L50 120 Z" fill={accentColor} opacity="0.7" />
          </>
        )}

        {pattern === 'polo' && (
          <>
            <rect x="52" y="20" width="116" height="205" fill={primaryColor} />
            {side === 'front' && (
              <>
                <rect x="106" y="34" width="8" height="38" rx="2" fill="#0F172A" />
                <circle cx="110" cy="46" r="1.6" fill="#CBD5E1" />
                <circle cx="110" cy="58" r="1.6" fill="#CBD5E1" />
                <circle cx="136" cy="84" r="7" fill={accentColor} opacity="0.9" />
              </>
            )}
          </>
        )}

        {pattern === 'anime' && (
          <>
            <circle cx="110" cy="116" r="56" fill={secondaryColor} opacity="0.32" />
            <path d="M40 40 L110 115 L185 45 L130 125 L195 190 L110 142 L35 205 L90 128 Z" fill={accentColor} opacity="0.35" />
            <path d="M78 84 L142 84 L132 146 L88 146 Z" fill="#0F172A" opacity="0.75" />
            <path d="M88 98 L104 104 L94 114 Z" fill={accentColor} />
            <path d="M132 98 L116 104 L126 114 Z" fill={accentColor} />
          </>
        )}

        {pattern === 'carnaval' && (
          <>
            <circle cx="72" cy="86" r="34" fill={secondaryColor} opacity="0.7" />
            <circle cx="146" cy="112" r="38" fill={accentColor} opacity="0.75" />
            <circle cx="96" cy="176" r="42" fill="#22C55E" opacity="0.55" />
            <path d="M46 132 Q110 92 174 138" stroke="#FFFFFF" strokeWidth="8" opacity="0.8" />
          </>
        )}

        {pattern === 'classic' && (
          <>
            {side === 'front' ? (
              <g transform="translate(124, 68)">
                <rect x="0" y="0" width="24" height="24" rx="4" fill={secondaryColor} />
                <path d="M6 12 L18 12 M12 6 L12 18" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
              </g>
            ) : (
              <g transform="translate(80, 62)">
                <rect x="0" y="0" width="60" height="44" rx="6" fill={secondaryColor} opacity="0.92" />
                <rect x="8" y="8" width="44" height="8" rx="2" fill={accentColor} />
                <rect x="12" y="22" width="36" height="4" rx="2" fill="#FFFFFF" opacity="0.8" />
                <rect x="16" y="30" width="28" height="4" rx="2" fill="#FFFFFF" opacity="0.6" />
              </g>
            )}
          </>
        )}

        {/* Costuras dos ombros e mangas */}
        {!isAbada && (
          <>
            <path d="M56 88 C62 66, 66 46, 72 30" stroke="#000000" strokeOpacity="0.16" strokeWidth="1.5" />
            <path d="M164 88 C158 66, 154 46, 148 30" stroke="#000000" strokeOpacity="0.16" strokeWidth="1.5" />
          </>
        )}

        {/* Numeração nas costas */}
        {side === 'back' && backNumber && (
          <g>
            <text
              x="110"
              y="78"
              textAnchor="middle"
              fill={secondaryColor}
              fontSize="11"
              fontWeight="800"
              fontFamily="Montserrat, sans-serif"
              letterSpacing="1.5"
            >
              DESIGN
            </text>
            <text
              x="110"
              y="148"
              textAnchor="middle"
              fill={secondaryColor}
              fontSize="64"
              fontWeight="900"
              fontFamily="Montserrat, sans-serif"
            >
              {backNumber}
            </text>
          </g>
        )}

        {/* Sombreamento 3D realista do tecido */}
        <rect x="0" y="0" width="220" height="240" fill={`url(#shade-${pattern}-${side})`} />
      </g>

      {/* Contorno externo suave */}
      {isAbada ? (
        <path
          d="M74 28 C86 42, 134 42, 146 28 L162 34 C156 64, 158 92, 168 106 L166 216 C140 222, 80 222, 54 216 L52 106 C62 92, 64 64, 58 34 Z"
          stroke={isLightBody ? '#CBD5E1' : '#000000'}
          strokeOpacity={isLightBody ? '0.9' : '0.25'}
          strokeWidth="1.5"
        />
      ) : (
        <path
          d="M76 26 C92 40, 128 40, 144 26 L186 46 L206 98 L174 114 L164 88 L164 216 C135 222, 85 222, 56 216 L56 88 L46 114 L14 98 L34 46 Z"
          stroke={isLightBody ? '#CBD5E1' : '#000000'}
          strokeOpacity={isLightBody ? '0.9' : '0.25'}
          strokeWidth="1.5"
        />
      )}

      {/* Gola */}
      {isPolo ? (
        <path
          d="M76 26 L94 44 L110 34 L126 44 L144 26 C128 36, 92 36, 76 26 Z"
          fill={secondaryColor}
          stroke="#0F172A"
          strokeOpacity="0.25"
          strokeWidth="1.2"
        />
      ) : (
        <path
          d={
            side === 'front'
              ? 'M76 26 C92 46, 128 46, 144 26 C132 34, 88 34, 76 26 Z'
              : 'M76 26 C92 34, 128 34, 144 26 C130 22, 90 22, 76 26 Z'
          }
          fill={pattern === 'gold' || pattern === 'stripe' ? secondaryColor : '#18181B'}
          fillOpacity="0.88"
        />
      )}
    </svg>
  )
}

interface CatalogoCamisaPreviewProps {
  item: PortfolioItem & { mockupMeta?: CatalogoModeloMockupMeta }
  eager?: boolean
}

function otimizarThumbUrl(url: string): string {
  if (!url) return ''
  if (url.includes('images.unsplash.com') && url.includes('w=1000')) {
    return url.replace('w=1000', 'w=600').replace('q=80', 'q=75')
  }
  return url
}

function inferirMetaPorItem(item: PortfolioItem): CatalogoModeloMockupMeta {
  const colors = Array.isArray(item.cores) && item.cores.length > 0 ? item.cores : []
  return {
    primaryColor: colors[0] || '#1D4ED8',
    secondaryColor: colors[1] || '#FFFFFF',
    accentColor: colors[2] || '#FFC400',
    pattern: item.categoria.includes('abada')
      ? 'carnaval'
      : item.categoria.includes('empresa') || item.categoria.includes('fardamento')
      ? 'polo'
      : item.categoria.includes('anime')
      ? 'anime'
      : 'stripe',
    backNumber: '10',
  }
}

/**
 * Renderiza o visual padronizado do card do catálogo em fundo neutro claro:
 * - Se houver fotos reais, exibe a imagem principal completa em alta definição.
 * - Caso seja um modelo de demonstração ou a URL falhar, renderiza o mockup frente & costas vetorial.
 */
export default function CatalogoCamisaPreview({ item, eager = false }: CatalogoCamisaPreviewProps) {
  const [erroPrincipal, setErroPrincipal] = useState(false)
  const [carregandoImg, setCarregandoImg] = useState(true)

  const principalUrl = item.imagem_principal ? resolveMediaUrl(item.imagem_principal) : ''
  const galeriaUrls = Array.isArray(item.galeria)
    ? item.galeria
        .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        .map((u) => resolveMediaUrl(u))
    : []

  const fotoFrente = otimizarThumbUrl(principalUrl || galeriaUrls[0] || '')
  const meta = item.mockupMeta ?? inferirMetaPorItem(item)

  if (!fotoFrente || erroPrincipal) {
    return (
      <div className="w-full h-full flex items-center justify-center gap-1 sm:gap-2 px-2 py-3 bg-[#EFEFEF]">
        <div className="w-1/2 h-full flex items-center justify-center">
          <CamisaMockupSvg meta={meta} side="front" className="w-full h-full max-h-[175px]" />
        </div>
        <div className="w-1/2 h-full flex items-center justify-center">
          <CamisaMockupSvg meta={meta} side="back" className="w-full h-full max-h-[175px]" />
        </div>
      </div>
    )
  }

  return (
    <div className="w-full h-full relative bg-[#EFEFEF] flex items-center justify-center overflow-hidden p-1.5">
      {carregandoImg && (
        <div className="absolute inset-0 bg-gradient-to-r from-[#E5E5E5] via-[#F2F2F2] to-[#E5E5E5] animate-pulse" />
      )}
      <img
        src={fotoFrente}
        alt={item.titulo}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setCarregandoImg(false)}
        onError={() => {
          setCarregandoImg(false)
          setErroPrincipal(true)
        }}
        className={`relative z-10 w-full h-full object-contain rounded-lg transition-all duration-300 group-hover:scale-[1.03] ${
          carregandoImg ? 'opacity-0' : 'opacity-100'
        }`}
      />
      {galeriaUrls.length > 1 && (
        <span className="absolute z-10 bottom-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/75 text-white">
          +{galeriaUrls.length - 1} fotos
        </span>
      )}
    </div>
  )
}

