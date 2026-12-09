import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import {
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Layers,
  Palette,
  Settings,
  ShoppingBag,
  Tag,
} from 'lucide-react'
import AdminPortfolioPage from '@/pages/AdminPortfolioPage'
import PortfolioPage from '@/pages/PortfolioPage'
import CatalogoPage from '@/pages/CatalogoPage'

export type PortfolioCentralTab =
  | 'projetos'
  | 'portfolio_publico'
  | 'catalogo_comercial'
  | 'categorias'
  | 'banners'
  | 'configuracoes'

const VALID_TABS: PortfolioCentralTab[] = [
  'projetos',
  'portfolio_publico',
  'catalogo_comercial',
  'categorias',
  'banners',
  'configuracoes',
]

export default function PortfolioCentralPage({
  defaultTab = 'projetos',
}: {
  defaultTab?: PortfolioCentralTab
} = {}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const abaParam = searchParams.get('aba') as PortfolioCentralTab | null
  const [tab, setTab] = useState<PortfolioCentralTab>(
    abaParam && VALID_TABS.includes(abaParam) ? abaParam : defaultTab
  )

  useEffect(() => {
    if (abaParam && VALID_TABS.includes(abaParam)) {
      setTab(abaParam)
    } else if (!abaParam) {
      setTab(defaultTab)
    }
  }, [abaParam, defaultTab])

  function selectTab(next: PortfolioCentralTab) {
    setTab(next)
    const nextParams = new URLSearchParams(searchParams)
    if (next === 'projetos') nextParams.delete('aba')
    else nextParams.set('aba', next)
    setSearchParams(nextParams, { replace: true })
  }

  const tabs: Array<{ id: PortfolioCentralTab; label: string; icon: typeof Layers }> = [
    { id: 'projetos', label: 'Projetos cadastrados', icon: Layers },
    { id: 'portfolio_publico', label: 'Portfólio público', icon: Eye },
    { id: 'catalogo_comercial', label: 'Catálogo comercial', icon: ShoppingBag },
    { id: 'categorias', label: 'Categorias', icon: Tag },
    { id: 'banners', label: 'Banners e imagens', icon: ImageIcon },
    { id: 'configuracoes', label: 'Configurações', icon: Settings },
  ]

  return (
    <div className="min-h-screen min-w-0 overflow-x-clip bg-[#080808] text-white p-4 sm:p-6 space-y-4">
      {/* Cabeçalho Unificado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#171717] border border-[#262626] flex-shrink-0">
            <Palette className="w-4 h-4 text-[#FFC400]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Portfólio e Catálogo
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Central de projetos, vitrine pública, catálogo comercial, categorias e banners.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/portfolio"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#262626] bg-[#171717] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]/50"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#FFC400]" />
            Portfólio Público
          </a>
          <a
            href="/catalogo"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#262626] bg-[#171717] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]/50"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#FFC400]" />
            Catálogo Público
          </a>
        </div>
      </div>

      {/* Abas Internas */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#222226] scrollbar-none max-w-full">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className={clsx(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors mb-1',
                active
                  ? 'bg-[#FFC400] text-[#080808] font-bold'
                  : 'bg-[#171717] text-zinc-400 border border-[#262626] hover:text-white'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* Conteúdo */}
      {tab === 'projetos' && <AdminPortfolioPage embedded externalTab="projetos" />}
      {tab === 'categorias' && <AdminPortfolioPage embedded externalTab="categorias" />}
      {tab === 'banners' && <AdminPortfolioPage embedded externalTab="banner" />}
      {tab === 'configuracoes' && <AdminPortfolioPage embedded externalTab="parceiras" />}

      {tab === 'portfolio_publico' && (
        <div className="rounded-2xl border border-[#262626] overflow-hidden bg-[#080808]">
          <PortfolioPage />
        </div>
      )}

      {tab === 'catalogo_comercial' && (
        <div className="rounded-2xl border border-[#262626] overflow-hidden bg-[#080808]">
          <CatalogoPage />
        </div>
      )}
    </div>
  )
}
