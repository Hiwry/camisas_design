import { LandingConfig, PortfolioItem } from '@/services/api'

export interface CategoriaVisualConfig {
  id: string
  nome: string
  slug: string
  aliases: string[]
  corDestaque: string
  corSecundaria: string
  imagem?: string
  estiloCamisa: 'esportivo' | 'fardamento' | 'abada' | 'anime' | 'personalizado' | 'evento' | 'religioso' | 'outros'
}

export interface ServicoFiltroConfig {
  id: string
  label: string
  aliases: string[]
}

export interface FaixaPrecoSublimacao {
  id: string
  min: number
  max: number | null
  label: string
  precoUnitario: number | null
  textoPreco: string
}

export const CATEGORIAS_VISUAIS: CategoriaVisualConfig[] = [
  {
    id: 'esportivos',
    nome: 'Esportivos',
    slug: 'esportivos',
    aliases: ['esportivos', 'esportivo', 'futebol', 'basquete', 'corrida', 'atletica'],
    corDestaque: '#1D4ED8',
    corSecundaria: '#FFFFFF',
    imagem: '/portfolio/brasiliense_main.jpg',
    estiloCamisa: 'esportivo',
  },
  {
    id: 'fardamentos',
    nome: 'Fardamentos',
    slug: 'fardamentos',
    aliases: ['fardamentos', 'fardamento', 'empresas', 'empresa', 'corporativo', 'uniforme'],
    corDestaque: '#1E293B',
    corSecundaria: '#38BDF8',
    estiloCamisa: 'fardamento',
  },
  {
    id: 'abadas',
    nome: 'Abadás',
    slug: 'abadas',
    aliases: ['abadas', 'abada', 'abadá', 'abadás', 'carnaval', 'micareta'],
    corDestaque: '#EC4899',
    corSecundaria: '#22D3EE',
    estiloCamisa: 'abada',
  },
  {
    id: 'anime-geek',
    nome: 'Anime & Geek',
    slug: 'anime-geek',
    aliases: ['anime-geek', 'anime', 'geek', 'manga', 'mangá', 'nerd'],
    corDestaque: '#7C3AED',
    corSecundaria: '#F43F5E',
    imagem: '/landing/cat-colecao-anime.jpg',
    estiloCamisa: 'anime',
  },
  {
    id: 'personalizados',
    nome: 'Personalizados',
    slug: 'personalizados',
    aliases: ['personalizados', 'personalizado', 'exclusivos'],
    corDestaque: '#059669',
    corSecundaria: '#F8FAFC',
    imagem: '/landing/cat-camisas-personalizadas.jpg',
    estiloCamisa: 'personalizado',
  },
  {
    id: 'eventos',
    nome: 'Eventos',
    slug: 'eventos',
    aliases: ['eventos', 'evento', 'festas', 'congressos', 'terceirao'],
    corDestaque: '#EA580C',
    corSecundaria: '#FEF3C7',
    estiloCamisa: 'evento',
  },
  {
    id: 'religiosos',
    nome: 'Religiosos',
    slug: 'religiosos',
    aliases: ['religiosos', 'religioso', 'igreja', 'retiro', 'gospel', 'catolico'],
    corDestaque: '#E2E8F0',
    corSecundaria: '#0EA5E9',
    estiloCamisa: 'religioso',
  },
  {
    id: 'outros',
    nome: 'Outros modelos',
    slug: 'outros',
    aliases: ['outros', 'outros-modelos', 'diversos', 'promocional'],
    corDestaque: '#DC2626',
    corSecundaria: '#FFFFFF',
    estiloCamisa: 'outros',
  },
]

export const SERVICOS_CATALOGO: ServicoFiltroConfig[] = [
  { id: 'todos', label: 'Todos', aliases: ['todos'] },
  {
    id: 'sublimacao',
    label: 'Sublimação total',
    aliases: ['sublimacao', 'sublimacao-total', 'sublimação total', 'sublimação'],
  },
  {
    id: 'sublimacao-localizada',
    label: 'Sublimação localizada',
    aliases: ['sublimacao-localizada', 'sublimação localizada', 'localizada'],
  },
  {
    id: 'serigrafia',
    label: 'Serigrafia',
    aliases: ['serigrafia', 'silk', 'serigrafia-silk'],
  },
  {
    id: 'dtf',
    label: 'DTF',
    aliases: ['dtf', 'transfer-dtf'],
  },
  {
    id: 'bordado',
    label: 'Bordado',
    aliases: ['bordado', 'bordados'],
  },
  {
    id: 'logos',
    label: 'Logos e mascotes',
    aliases: ['logos', 'logos-mascotes', 'logos e mascotes', 'arte', 'artes'],
  },
]

export const TABELA_SUBLIMACAO_TOTAL: FaixaPrecoSublimacao[] = [
  {
    id: '1-9',
    min: 1,
    max: 9,
    label: '1 a 9 peças',
    precoUnitario: 60,
    textoPreco: 'R$ 60,00/un.',
  },
  {
    id: '10-29',
    min: 10,
    max: 29,
    label: '10 a 29 peças',
    precoUnitario: 35,
    textoPreco: 'R$ 35,00/un.',
  },
  {
    id: '30-50',
    min: 30,
    max: 50,
    label: '30 a 50 peças',
    precoUnitario: 34,
    textoPreco: 'R$ 34,00/un.',
  },
  {
    id: '51-plus',
    min: 51,
    max: null,
    label: 'Acima de 50 peças',
    precoUnitario: null,
    textoPreco: 'sob consulta',
  },
]

export const TECIDOS_CATALOGO = [
  'Dry Fit UV50+',
  'Dry Fit Colmeia',
  'Poliéster Light',
  'Algodão Penteado 30.1',
  'Helanca Light (Abadá)',
  'Piquet (Polo)',
]

export const TAMANHOS_CATALOGO = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'Infantil']

export function normalizarTexto(valor?: string | null): string {
  return (valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function isSublimacaoTotal(item: Pick<PortfolioItem, 'servico' | 'tecnica'>): boolean {
  const srv = normalizarTexto(item.servico)
  const tec = normalizarTexto(item.tecnica)
  if (srv === 'sublimacao-localizada' || tec.includes('localizada')) {
    return false
  }
  return (
    srv === 'sublimacao' ||
    srv === 'sublimacao-total' ||
    tec.includes('sublimacao total') ||
    tec.includes('sublimacao digital total') ||
    (!srv && !tec)
  )
}

export function getServicoLabelCatalogo(servico?: string, tecnica?: string): string {
  const srv = normalizarTexto(servico)
  switch (srv) {
    case 'sublimacao':
    case 'sublimacao-total':
      return 'Sublimação total'
    case 'sublimacao-localizada':
      return 'Sublimação localizada'
    case 'serigrafia':
      return 'Serigrafia'
    case 'dtf':
      return 'DTF'
    case 'bordado':
      return 'Bordado'
    case 'logos':
      return 'Logos e mascotes'
    default:
      return tecnica || servico || 'Sublimação total'
  }
}

export function formatarReferencia(id: number): string {
  return `CD-${String(id).padStart(4, '0')}`
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export function calcularFaixaSublimacao(quantidade: number): FaixaPrecoSublimacao {
  const qtd = Math.max(1, Math.floor(quantidade || 1))
  return (
    TABELA_SUBLIMACAO_TOTAL.find(
      (f) => qtd >= f.min && (f.max === null || qtd <= f.max)
    ) ?? TABELA_SUBLIMACAO_TOTAL[0]
  )
}

export function itemPertenceCategoria(item: PortfolioItem, categoriaId: string): boolean {
  if (categoriaId === 'todos') return true
  const catCfg = CATEGORIAS_VISUAIS.find((c) => c.id === categoriaId || c.slug === categoriaId)
  const itemCat = normalizarTexto(item.categoria)
  const itemTags = (item.tags || []).map((t) => normalizarTexto(t))
  const itemTexto = normalizarTexto(`${item.titulo} ${item.subtitulo || ''} ${item.descricao || ''}`)

  if (!catCfg) {
    return itemCat === normalizarTexto(categoriaId)
  }

  return catCfg.aliases.some((alias) => {
    const a = normalizarTexto(alias)
    return itemCat === a || itemTags.some((t) => t.includes(a)) || itemTexto.includes(a)
  })
}

export function itemPertenceServico(item: PortfolioItem, servicoId: string): boolean {
  if (servicoId === 'todos') return true
  const srvCfg = SERVICOS_CATALOGO.find((s) => s.id === servicoId)
  const itemSrv = normalizarTexto(item.servico)
  const itemTec = normalizarTexto(item.tecnica)

  if (servicoId === 'sublimacao') {
    return isSublimacaoTotal(item)
  }

  if (!srvCfg) {
    return itemSrv === normalizarTexto(servicoId)
  }

  return srvCfg.aliases.some((alias) => {
    const a = normalizarTexto(alias)
    return itemSrv === a || itemTec.includes(a)
  })
}

export function resolverWhatsappUrl(config: LandingConfig | undefined, mensagem: string): string {
  const digits = (config?.links_config?.whatsapp_numero || '').replace(/\D+/g, '')
  const numero = digits
    ? digits.startsWith('55') || digits.length > 11
      ? digits
      : `55${digits}`
    : ''
  const encoded = encodeURIComponent(mensagem)
  return numero ? `https://wa.me/${numero}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}

export interface CatalogoModeloMockupMeta {
  primaryColor: string
  secondaryColor: string
  accentColor: string
  pattern: 'stripe' | 'bull' | 'gold' | 'chevron' | 'polo' | 'anime' | 'carnaval' | 'classic'
  backNumber?: string
}

/**
 * Modelos de vitrine padrão utilizados apenas caso a base ainda não possua itens cadastrados.
 */
export const CATALOGO_SHOWCASE_FALLBACK: (PortfolioItem & { mockupMeta?: CatalogoModeloMockupMeta })[] = [
  {
    id: 1,
    titulo: 'Royal Blue',
    categoria: 'esportivos',
    servico: 'sublimacao',
    subtitulo: 'Camisa esportiva azul royal e branca com recorte anatômico',
    descricao:
      'Camisa esportiva desenvolvida em sublimação total com tecido leve e respirável, estampa frente e costas em alta definição e acabamento reforçado para treinos, campeonatos e atléticas.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Linha Esportiva Camiseta Design',
    ano: '2026',
    tecido: 'Dry Fit UV50+',
    tecnica: 'Sublimação Total',
    cores: ['#1D4ED8', '#FFFFFF', '#0F172A'],
    tags: ['Esportivos', 'Futebol', 'Sublimação Total'],
    destaque: true,
    curtidas: 48,
    ordem: 1,
    ativo: true,
    mockupMeta: {
      primaryColor: '#1D4ED8',
      secondaryColor: '#FFFFFF',
      accentColor: '#60A5FA',
      pattern: 'stripe',
      backNumber: '10',
    },
  },
  {
    id: 2,
    titulo: 'Red Bull',
    categoria: 'esportivos',
    servico: 'sublimacao',
    subtitulo: 'Camisa vermelha de alto impacto com ilustração de touro',
    descricao:
      'Modelo esportivo com arte exclusiva em tons de vermelho intenso, grafismos dinâmicos e ilustração central de touro em alta definição frente e costas.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Atlética & Times',
    ano: '2026',
    tecido: 'Dry Fit Colmeia',
    tecnica: 'Sublimação Total',
    cores: ['#DC2626', '#7F1D1D', '#FFFFFF'],
    tags: ['Esportivos', 'Touro', 'Interclasses'],
    destaque: true,
    curtidas: 39,
    ordem: 2,
    ativo: true,
    mockupMeta: {
      primaryColor: '#DC2626',
      secondaryColor: '#18181B',
      accentColor: '#FACC15',
      pattern: 'bull',
      backNumber: '09',
    },
  },
  {
    id: 3,
    titulo: 'Black Gold',
    categoria: 'esportivos',
    servico: 'sublimacao',
    subtitulo: 'Camisa preta com detalhes geométricos em dourado',
    descricao:
      'Edição especial Black Gold com grafismos geométricos sutis, gola careca anatômica, filetes dourados nas mangas e numeração estilizada nas costas.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Coleção Premium',
    ano: '2026',
    tecido: 'Dry Fit UV50+',
    tecnica: 'Sublimação Total',
    cores: ['#111111', '#FFC400', '#FFFFFF'],
    tags: ['Esportivos', 'Black Gold', 'Premium'],
    destaque: true,
    curtidas: 64,
    ordem: 3,
    ativo: true,
    mockupMeta: {
      primaryColor: '#111111',
      secondaryColor: '#FFC400',
      accentColor: '#F59E0B',
      pattern: 'gold',
      backNumber: '07',
    },
  },
  {
    id: 4,
    titulo: 'Green Elite',
    categoria: 'esportivos',
    servico: 'sublimacao',
    subtitulo: 'Camisa esportiva verde esmeralda e branca',
    descricao:
      'Uniforme esportivo verde esmeralda com faixas diagonais em branco, ideal para times de futebol, vôlei e corridas de rua.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Linha Elite',
    ano: '2026',
    tecido: 'Dry Fit Colmeia',
    tecnica: 'Sublimação Total',
    cores: ['#15803D', '#FFFFFF', '#052E16'],
    tags: ['Esportivos', 'Verde', 'Time'],
    destaque: false,
    curtidas: 31,
    ordem: 4,
    ativo: true,
    mockupMeta: {
      primaryColor: '#15803D',
      secondaryColor: '#FFFFFF',
      accentColor: '#4ADE80',
      pattern: 'chevron',
      backNumber: '11',
    },
  },
  {
    id: 5,
    titulo: 'Corporate',
    categoria: 'fardamentos',
    servico: 'bordado',
    subtitulo: 'Fardamento empresarial elegante com aplicação discreta',
    descricao:
      'Fardamento corporativo desenvolvido para equipes comerciais, eventos empresariais e atendimento, com opção de bordado computadorizado ou DTF de alta durabilidade.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Empresas & Equipes',
    ano: '2026',
    tecido: 'Piquet (Polo)',
    tecnica: 'Bordado / DTF',
    cores: ['#1E293B', '#38BDF8', '#FFFFFF'],
    tags: ['Fardamentos', 'Empresas', 'Corporativo'],
    destaque: false,
    curtidas: 27,
    ordem: 5,
    ativo: true,
    mockupMeta: {
      primaryColor: '#1E293B',
      secondaryColor: '#F8FAFC',
      accentColor: '#FFC400',
      pattern: 'polo',
    },
  },
  {
    id: 6,
    titulo: 'Anime Edition',
    categoria: 'anime-geek',
    servico: 'sublimacao',
    subtitulo: 'Camisa com arte autoral vibrante em estilo mangá',
    descricao:
      'Estampa autoral inspirada na cultura anime e mangá, impressa em sublimação total sem toque com cores intensas e alta durabilidade nas lavagens.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Coleção Geek',
    ano: '2026',
    tecido: 'Poliéster Light',
    tecnica: 'Sublimação Total',
    cores: ['#6D28D9', '#F43F5E', '#FACC15'],
    tags: ['Anime & Geek', 'Mangá', 'Personalizados'],
    destaque: true,
    curtidas: 52,
    ordem: 6,
    ativo: true,
    mockupMeta: {
      primaryColor: '#4C1D95',
      secondaryColor: '#F43F5E',
      accentColor: '#FACC15',
      pattern: 'anime',
    },
  },
  {
    id: 7,
    titulo: 'Carnaval',
    categoria: 'abadas',
    servico: 'sublimacao',
    subtitulo: 'Abadá colorido com grafismos tropicais vibrantes',
    descricao:
      'Abadá leve e confortável em Helanca Light ou Dry Elastic, com espaço planejado para logos de blocos, camarotes e patrocinadores.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Blocos & Eventos',
    ano: '2026',
    tecido: 'Helanca Light (Abadá)',
    tecnica: 'Sublimação Total',
    cores: ['#EC4899', '#06B6D4', '#FACC15'],
    tags: ['Abadás', 'Eventos', 'Carnaval'],
    destaque: false,
    curtidas: 44,
    ordem: 7,
    ativo: true,
    mockupMeta: {
      primaryColor: '#DB2777',
      secondaryColor: '#06B6D4',
      accentColor: '#FACC15',
      pattern: 'carnaval',
    },
  },
  {
    id: 8,
    titulo: 'Classic',
    categoria: 'personalizados',
    servico: 'sublimacao-localizada',
    subtitulo: 'Camisa branca com sublimação localizada frente e costas',
    descricao:
      'Camisa branca clássica com aplicação em sublimação localizada de toque zero no peito e costas, ideal para eventos, igrejas e ações promocionais.',
    imagem_principal: '',
    galeria: [],
    cliente: 'Eventos & Personalizados',
    ano: '2026',
    tecido: 'Poliéster Light',
    tecnica: 'Sublimação Localizada',
    cores: ['#FFFFFF', '#18181B', '#FFC400'],
    tags: ['Personalizados', 'Eventos', 'Religiosos'],
    destaque: false,
    curtidas: 23,
    ordem: 8,
    ativo: true,
    mockupMeta: {
      primaryColor: '#F8FAFC',
      secondaryColor: '#18181B',
      accentColor: '#FFC400',
      pattern: 'classic',
    },
  },
]

