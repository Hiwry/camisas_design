import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { portfolioService } from '@/services/api'
import { DEFAULT_PORTFOLIO_CONFIG } from '@/lib/portfolioConfig'
import { resolveMediaUrl } from '@/lib/url'
import { PortfolioProjetoConteudo } from '@/components/portfolio/PortfolioProjetoModal'
import { ArrowLeft, Layers } from 'lucide-react'

export default function PortfolioProjetoPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const projetoId = Number(id)

  const { data: configData } = useQuery({
    queryKey: ['publico-portfolio-config'],
    queryFn: portfolioService.publicoConfig,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const { data: categoriasData } = useQuery({
    queryKey: ['portfolio-categorias'],
    queryFn: () => portfolioService.listarCategorias(),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const { data: item, isLoading, isError } = useQuery({
    queryKey: ['portfolio-projeto-individual', projetoId],
    queryFn: () => portfolioService.buscar(projetoId),
    enabled: Number.isFinite(projetoId) && projetoId > 0,
    retry: 1,
  })

  const config = useMemo(
    () => configData?.config ?? DEFAULT_PORTFOLIO_CONFIG,
    [configData?.config]
  )
  const logoSrc = resolveMediaUrl(configData?.brand_geral?.logo_url || '/logo.svg') || '/logo.svg'

  return (
    <div className="min-h-screen flex flex-col bg-[#080808] text-white font-reading">
      {/* Cabeçalho Compacto */}
      <header className="sticky top-0 z-30 border-b border-[#1E1E1E] bg-[#080808]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/portfolio" className="flex items-center gap-2.5">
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
            <span className="font-display font-black italic uppercase text-sm sm:text-base text-white">
              Camiseta <span className="text-[#FFC400]">Design</span>
            </span>
          </Link>

          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link to="/portfolio" className="text-[#FFC400] hover:underline flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Portfólio</span>
            </Link>
            <Link to="/catalogo" className="text-zinc-300 hover:text-white">
              Catálogo
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {isLoading ? (
          <div className="rounded-2xl border border-[#242424] bg-[#111113] h-[540px] animate-pulse" />
        ) : isError || !item ? (
          <div className="rounded-2xl border border-[#242424] bg-[#171717] p-10 text-center space-y-4">
            <h1 className="font-display font-black text-xl text-white">Projeto não encontrado</h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              Este projeto pode ter sido removido ou estar temporariamente oculto.
            </p>
            <button
              type="button"
              onClick={() => navigate('/portfolio')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFC400] text-black text-xs font-black font-display"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar ao portfólio</span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#262626] bg-[#0B0B0B] overflow-hidden shadow-2xl">
            <PortfolioProjetoConteudo
              item={item}
              portfolioConfig={config}
              linksConfig={configData?.links_config}
              categorias={categoriasData?.categorias}
              servicos={categoriasData?.servicos}
              logoSrc={logoSrc}
              onVoltar={() => navigate('/portfolio')}
            />
          </div>
        )}
      </main>
    </div>
  )
}
