import {
  FundoPadraoPortfolio,
  LandingConfig,
  PortfolioCategoriaItem,
  PortfolioItem,
  PortfolioPageConfig,
} from '@/services/api'
import { normalizarTexto } from '@/lib/catalogoConfig'
import { resolveMediaUrl } from '@/lib/url'

export const DEFAULT_PORTFOLIO_CONFIG: PortfolioPageConfig = {
  geral: {
    titulo_pagina: 'Portfólio — Camiseta Design',
    subtitulo_cabecalho: 'Design & Estamparia',
    seo_titulo: 'Portfólio — Camiseta Design | Criatividade que Veste Identidade',
    seo_descricao:
      'Transformamos ideias em estampas profissionais, prontas para produção. Uniformes esportivos, fardamentos empresariais, abadás, eventos e identidade visual.',
    seo_imagem: '/og-image.png',
    whatsapp_numero: '',
    whatsapp_mensagem_geral:
      'Olá! Estava navegando pelo portfólio da Camiseta Design e gostaria de solicitar um orçamento.',
    link_orcamento_geral: '',
    mostrar_nav_mobile: true,
  },
  hero: {
    badge_texto: 'Estúdio Criativo para Confecções & Marcas',
    titulo_linha_1: 'CRIATIVIDADE QUE',
    titulo_destaque: 'VESTE IDENTIDADE.',
    subtitulo: 'Transformamos ideias em estampas profissionais, prontas para produção.',
    botao_primario_texto: 'Conheça nossos trabalhos',
    botao_primario_link: '#projetos-selecionados',
    botao_secundario_texto: 'Seja uma confecção parceira',
    botao_secundario_link: '#confeccoes-parceiras',
    altura_desktop: 'compacto',
    altura_mobile: 'compacto',
    carrossel_ativo: false,
    carrossel_intervalo_ms: 5000,
    banners: [
      {
        id: 'pbanner-1',
        titulo_interno: 'Mockups Realistas Principal',
        imagem_desktop: '/landing/hero-camisa-destaque.jpg',
        imagem_mobile: '/landing/hero-camisa-destaque.jpg',
        alt: 'Mockups realistas de camisas personalizadas Camiseta Design',
        pos_x: 50,
        pos_y: 50,
        zoom: 100,
        enquadramento: 'cover',
        ordem: 0,
        ativo: true,
      },
    ],
  },
  diferenciais: [
    { id: 'pdif-1', icone: 'palette', texto: 'Design especializado.', ordem: 0, ativo: true },
    { id: 'pdif-2', icone: 'check', texto: 'Artes prontas para produção.', ordem: 1, ativo: true },
    { id: 'pdif-3', icone: 'zap', texto: 'Agilidade na criação.', ordem: 2, ativo: true },
    { id: 'pdif-4', icone: 'message', texto: 'Atendimento personalizado.', ordem: 3, ativo: true },
    { id: 'pdif-5', icone: 'handshake', texto: 'Parceria com confecções.', ordem: 4, ativo: true },
  ],
  galeria: {
    titulo: 'PROJETOS SELECIONADOS.',
    subtitulo: 'Conheça alguns dos trabalhos desenvolvidos pela Camiseta Design.',
    colunas_mobile_padrao: 2,
    permitir_alternar_colunas_mobile: true,
  },
  parceiras: {
    ativo: true,
    badge: 'Parceria B2B para Confecções',
    titulo_linha_1: 'VOCÊ PRODUZ.',
    titulo_destaque: 'A GENTE CRIA.',
    descricao:
      'Terceirize suas artes e tenha mais tempo para focar nas vendas e na produção. Desenvolvemos estampas personalizadas conforme a necessidade da sua confecção.',
    imagem: '/portfolio/brasiliense_estampa.jpg',
    imagem_alt: 'Artes profissionais prontas para produção em confecções parceiras',
    servicos: [
      'Criação de artes para sublimação total.',
      'Desenvolvimento de uniformes esportivos.',
      'Criação de fardamentos.',
      'Desenvolvimento de abadás.',
      'Vetorização de logotipos.',
      'Criação de mascotes.',
      'Adaptação de estampas.',
    ],
    botao_texto: 'QUERO SER UMA CONFECÇÃO PARCEIRA.',
    botao_link: '',
    whatsapp_mensagem:
      'Olá! Represento uma confecção e quero ser uma confecção parceira da Camiseta Design para criação de artes e estampas.',
  },
}

export interface PortfolioFiltroOpcao {
  slug: string
  nome: string
  descricao?: string | null
  aliases: string[]
}

export const PORTFOLIO_CATEGORIAS_PADRAO: PortfolioFiltroOpcao[] = [
  {
    slug: 'esportivos',
    nome: 'Esportivos',
    aliases: ['esportivos', 'esportivo', 'futebol', 'basquete', 'ciclismo', 'interclasses', 'esports', 'atletica'],
  },
  {
    slug: 'empresas',
    nome: 'Fardamentos empresariais',
    aliases: ['empresas', 'empresa', 'fardamentos-empresariais', 'fardamentos', 'fardamento', 'corporativo', 'uniforme'],
  },
  {
    slug: 'abadas',
    nome: 'Abadás',
    aliases: ['abadas', 'abada', 'carnaval', 'micareta'],
  },
  {
    slug: 'eventos',
    nome: 'Eventos',
    aliases: ['eventos', 'evento', 'festas', 'congressos', 'terceirao'],
  },
  {
    slug: 'religiosos',
    nome: 'Religiosos',
    aliases: ['religiosos', 'religioso', 'igreja', 'retiro', 'gospel', 'catolico'],
  },
  {
    slug: 'anime-geek',
    nome: 'Anime & Geek',
    aliases: ['anime-geek', 'anime', 'geek', 'manga', 'nerd'],
  },
  {
    slug: 'personalizados',
    nome: 'Personalizados',
    aliases: ['personalizados', 'personalizado', 'exclusivos'],
  },
  {
    slug: 'identidade-visual',
    nome: 'Identidade visual',
    aliases: ['identidade-visual', 'identidade', 'branding'],
  },
  {
    slug: 'logos-e-mascotes',
    nome: 'Logos e mascotes',
    aliases: ['logos-e-mascotes', 'logos-mascotes', 'logos', 'mascote', 'escudo'],
  },
]

export const PORTFOLIO_SERVICOS_PADRAO: PortfolioFiltroOpcao[] = [
  {
    slug: 'sublimacao',
    nome: 'Sublimação total',
    aliases: ['sublimacao', 'sublimacao-total', 'sublimacao digital total'],
  },
  {
    slug: 'sublimacao-localizada',
    nome: 'Sublimação localizada',
    aliases: ['sublimacao-localizada', 'localizada'],
  },
  {
    slug: 'serigrafia',
    nome: 'Serigrafia',
    aliases: ['serigrafia', 'silk', 'serigrafia-silk', 'silk-screen'],
  },
  {
    slug: 'dtf',
    nome: 'DTF',
    aliases: ['dtf', 'transfer-dtf'],
  },
  {
    slug: 'bordado',
    nome: 'Bordado',
    aliases: ['bordado', 'bordados'],
  },
  {
    slug: 'design-estampas',
    nome: 'Design de estampas',
    aliases: ['design-estampas', 'estampas', 'design de estampas'],
  },
  {
    slug: 'logos',
    nome: 'Criação de logotipos',
    aliases: ['logos', 'criacao-logotipos', 'logos-mascotes', 'logotipos'],
  },
]

export const FUNDOS_PADRONIZADOS: Array<{
  id: FundoPadraoPortfolio
  label: string
  className: string
  styleBg: string
}> = [
  {
    id: 'studio_escuro',
    label: 'Estúdio Escuro (#111113)',
    className: 'bg-[#111113]',
    styleBg: 'radial-gradient(circle at 50% 35%, #232329 0%, #111113 72%)',
  },
  {
    id: 'studio_grafite',
    label: 'Grafite Neutro (#1D1D22)',
    className: 'bg-[#1D1D22]',
    styleBg: 'radial-gradient(circle at 50% 40%, #2C2C34 0%, #16161A 80%)',
  },
  {
    id: 'neutro_claro',
    label: 'Estúdio Claro (#EFEFEF)',
    className: 'bg-[#EFEFEF]',
    styleBg: 'radial-gradient(circle at 50% 40%, #F7F7F7 0%, #E5E5E5 85%)',
  },
  {
    id: 'gradiente_dourado',
    label: 'Dark Gold Accent',
    className: 'bg-[#12100B]',
    styleBg: 'radial-gradient(circle at 50% 40%, rgba(255,196,0,0.16) 0%, #101012 72%)',
  },
  {
    id: 'preto_puro',
    label: 'Preto Puro (#080808)',
    className: 'bg-[#080808]',
    styleBg: '#080808',
  },
]

export function getFundoPadraoStyle(fundo?: FundoPadraoPortfolio | string | null): string {
  return (
    FUNDOS_PADRONIZADOS.find((f) => f.id === fundo)?.styleBg ??
    FUNDOS_PADRONIZADOS[0].styleBg
  )
}

export function formatarReferenciaProjeto(item: Pick<PortfolioItem, 'id' | 'referencia'>): string {
  const custom = (item.referencia || '').trim()
  if (custom) return custom
  return `CD-${String(item.id).padStart(4, '0')}`
}

export function getCategoriaNomePortfolio(
  slug: string,
  backendCategorias?: PortfolioCategoriaItem[]
): string {
  const norm = normalizarTexto(slug)
  const fromBackend = backendCategorias?.find(
    (c) => normalizarTexto(c.slug) === norm || normalizarTexto(c.nome) === norm
  )
  if (fromBackend) return fromBackend.nome

  const fromDefault = PORTFOLIO_CATEGORIAS_PADRAO.find(
    (c) => normalizarTexto(c.slug) === norm || c.aliases.some((a) => normalizarTexto(a) === norm)
  )
  return fromDefault?.nome || slug
}

export function getServicoNomePortfolio(
  servico?: string,
  tecnica?: string,
  backendServicos?: PortfolioCategoriaItem[]
): string {
  const norm = normalizarTexto(servico)
  if (norm) {
    const fromBackend = backendServicos?.find((s) => normalizarTexto(s.slug) === norm)
    if (fromBackend) return fromBackend.nome

    const fromDefault = PORTFOLIO_SERVICOS_PADRAO.find(
      (s) => normalizarTexto(s.slug) === norm || s.aliases.some((a) => normalizarTexto(a) === norm)
    )
    if (fromDefault) return fromDefault.nome
  }
  return tecnica || servico || 'Design personalizado'
}

export function itemPertenceCategoriaPortfolio(
  item: PortfolioItem,
  categoriaSlug: string,
  backendCategorias?: PortfolioCategoriaItem[]
): boolean {
  if (categoriaSlug === 'todos') return true
  const normTarget = normalizarTexto(categoriaSlug)
  const itemCat = normalizarTexto(item.categoria)
  const itemTags = (item.tags || []).map((t) => normalizarTexto(t))

  if (itemCat === normTarget) return true

  const defaultCfg = PORTFOLIO_CATEGORIAS_PADRAO.find(
    (c) => normalizarTexto(c.slug) === normTarget || c.aliases.some((a) => normalizarTexto(a) === normTarget)
  )
  if (defaultCfg) {
    if (defaultCfg.aliases.some((a) => normalizarTexto(a) === itemCat)) return true
    if (defaultCfg.aliases.some((a) => itemTags.some((t) => t === normalizarTexto(a)))) return true
  }

  const backendCfg = backendCategorias?.find((c) => normalizarTexto(c.slug) === normTarget)
  if (backendCfg && normalizarTexto(backendCfg.nome) === itemCat) return true

  return false
}

export function itemPertenceServicoPortfolio(item: PortfolioItem, servicoSlug: string): boolean {
  if (servicoSlug === 'todos') return true
  const normTarget = normalizarTexto(servicoSlug)
  const itemSrv = normalizarTexto(item.servico)
  const itemTec = normalizarTexto(item.tecnica)

  if (itemSrv === normTarget) return true

  const cfg = PORTFOLIO_SERVICOS_PADRAO.find(
    (s) => normalizarTexto(s.slug) === normTarget || s.aliases.some((a) => normalizarTexto(a) === normTarget)
  )
  if (cfg) {
    return cfg.aliases.some((a) => {
      const na = normalizarTexto(a)
      return itemSrv === na || (na.length > 2 && itemTec.includes(na))
    })
  }

  return itemTec.includes(normTarget)
}

export function resolverWhatsappPortfolioUrl(
  portfolioConfig: PortfolioPageConfig | undefined,
  linksConfig: LandingConfig['links_config'] | undefined,
  mensagem: string
): string {
  const raw = portfolioConfig?.geral?.whatsapp_numero || linksConfig?.whatsapp_numero || ''
  const digits = raw.replace(/\D+/g, '')
  const numero = digits
    ? digits.startsWith('55') || digits.length > 11
      ? digits
      : `55${digits}`
    : ''
  const encoded = encodeURIComponent(mensagem)
  return numero ? `https://wa.me/${numero}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}

export function aplicarMetaSeo(params: {
  title: string
  description: string
  image?: string
}): void {
  if (params.title) {
    document.title = params.title
  }
  const setMeta = (selector: string, attrName: string, attrValue: string, content: string) => {
    if (!content) return
    let el = document.querySelector(selector) as HTMLMetaElement | null
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute(attrName, attrValue)
      document.head.appendChild(el)
    }
    el.setAttribute('content', content)
  }

  setMeta('meta[name="description"]', 'name', 'description', params.description)
  setMeta('meta[property="og:title"]', 'property', 'og:title', params.title)
  setMeta('meta[property="og:description"]', 'property', 'og:description', params.description)
  if (params.image) {
    setMeta('meta[property="og:image"]', 'property', 'og:image', resolveMediaUrl(params.image))
  }
}
