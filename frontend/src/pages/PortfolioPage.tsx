import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { PortfolioItem, portfolioService } from '@/services/api'
import { aplicarMetaSeo, DEFAULT_PORTFOLIO_CONFIG } from '@/lib/portfolioConfig'
import PortfolioView from '@/components/portfolio/PortfolioView'

export default function PortfolioPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const { data: configData } = useQuery({
    queryKey: ['publico-portfolio-config'],
    queryFn: portfolioService.publicoConfig,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const { data: portfolioData, isLoading } = useQuery({
    queryKey: ['portfolio-itens-publico'],
    queryFn: () => portfolioService.listar({ escopo: 'portfolio' }),
    staleTime: 1000 * 60 * 3,
    retry: 1,
  })

  const { data: categoriasData } = useQuery({
    queryKey: ['portfolio-categorias'],
    queryFn: () => portfolioService.listarCategorias(),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const config = useMemo(
    () => configData?.config ?? DEFAULT_PORTFOLIO_CONFIG,
    [configData?.config]
  )

  const initialProjetoId = useMemo(() => {
    const raw = searchParams.get('projeto') || searchParams.get('item')
    return raw ? Number(raw) : null
  }, [searchParams])

  // Restaura SEO da página principal do Portfólio quando nenhum projeto individual está aberto
  useEffect(() => {
    if (!initialProjetoId) {
      aplicarMetaSeo({
        title: config.geral?.seo_titulo || 'Portfólio — Camiseta Design',
        description:
          config.geral?.seo_descricao ||
          'Transformamos ideias em estampas profissionais, prontas para produção.',
        image: config.geral?.seo_imagem || '/og-image.png',
      })
    }
  }, [config, initialProjetoId])

  function handleProjetoOpenChange(item: PortfolioItem | null) {
    const next = new URLSearchParams(searchParams)
    if (item) {
      next.set('projeto', String(item.id))
      next.delete('item')
    } else {
      next.delete('projeto')
      next.delete('item')
    }
    setSearchParams(next, { replace: true })
  }

  return (
    <PortfolioView
      config={config}
      brandGeral={configData?.brand_geral}
      linksConfig={configData?.links_config}
      itens={portfolioData?.itens ?? []}
      categoriasBackend={categoriasData?.categorias}
      servicosBackend={categoriasData?.servicos}
      isLoading={isLoading}
      initialCategoria={searchParams.get('categoria') || 'todos'}
      initialServico={searchParams.get('servico') || 'todos'}
      initialBusca={searchParams.get('busca') || ''}
      initialProjetoId={initialProjetoId}
      onProjetoOpenChange={handleProjetoOpenChange}
    />
  )
}
