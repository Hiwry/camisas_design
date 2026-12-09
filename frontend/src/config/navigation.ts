import {
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  ClipboardList,
  Columns,
  Factory,
  Globe,
  Layers,
  LayoutDashboard,
  Package,
  Palette,
  Scissors,
  ScissorsLineDashed,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Target,
  Users2,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  id: string
  label: string
  to: string
  icon: LucideIcon
  adminOnly?: boolean
  /** Função opcional para determinar estado ativo considerando pathname e search */
  isActive?: (pathname: string, search: string) => boolean
}

export interface NavSector {
  id: string
  label: string
  icon: LucideIcon
  adminOnly?: boolean
  items: NavItem[]
}

const getAbaParam = (search: string) => new URLSearchParams(search).get('aba')

export function getNavSectors(isAdmin: boolean): NavSector[] {
  const sectors: NavSector[] = [
    {
      id: 'comercial',
      label: 'Comercial',
      icon: Briefcase,
      items: [
        {
          id: 'pedidos',
          label: 'Pedidos e Orçamentos',
          to: '/pedidos',
          icon: ClipboardList,
          isActive: (p) =>
            (p === '/pedidos' ||
              (p.startsWith('/pedidos/') && p !== '/pedidos/novo') ||
              p === '/orcamentos'),
        },
        ...(isAdmin
          ? [
              {
                id: 'tabela-precos',
                label: 'Tabela de Preços',
                to: '/tabela-precos',
                icon: Tag,
                adminOnly: true,
              },
              {
                id: 'clientes',
                label: 'Clientes e Confecções Parceiras',
                to: '/clientes',
                icon: Factory,
                adminOnly: true,
                isActive: (p: string) => p.startsWith('/clientes') || p.startsWith('/confeccoes'),
              },
              {
                id: 'prospeccao',
                label: 'Prospecção',
                to: '/prospeccao',
                icon: Target,
                adminOnly: true,
              },
              {
                id: 'whatsapp',
                label: 'WhatsApp',
                to: '/whatsapp',
                icon: Smartphone,
                adminOnly: true,
              },
            ]
          : []),
      ],
    },
    {
      id: 'producao',
      label: 'Produção',
      icon: Layers,
      items: [
        ...(isAdmin
          ? [
              {
                id: 'kanban',
                label: 'Kanban de Produção',
                to: '/kanban',
                icon: Columns,
                adminOnly: true,
              },
              {
                id: 'costureiras',
                label: 'Costureiras',
                to: '/costureiras',
                icon: Scissors,
                adminOnly: true,
              },
            ]
          : []),
        {
          id: 'grupos',
          label: 'Grupos de Camisas',
          to: '/grupos',
          icon: Users2,
          isActive: (p) => p.startsWith('/grupos'),
        },
        ...(isAdmin
          ? [
              {
                id: 'otimizador-corte',
                label: 'Otimizador de Corte',
                to: '/otimizador-corte',
                icon: ScissorsLineDashed,
                adminOnly: true,
              },
            ]
          : []),
        {
          id: 'revisar-arte',
          label: 'Revisar Arte IA',
          to: '/revisar-arte',
          icon: Sparkles,
        },
      ],
    },
    ...(isAdmin
      ? [
          {
            id: 'estoque',
            label: 'Estoque',
            icon: Package,
            adminOnly: true,
            items: [
              {
                id: 'estoque-camisas',
                label: 'Estoque de Camisas',
                to: '/estoque',
                icon: Package,
                adminOnly: true,
              },
            ],
          },
          {
            id: 'financeiro',
            label: 'Financeiro',
            icon: Wallet,
            adminOnly: true,
            items: [
              {
                id: 'fin-visao',
                label: 'Visão Financeira',
                to: '/financeiro?aba=visao',
                icon: LayoutDashboard,
                adminOnly: true,
                isActive: (p: string, s: string) => {
                  if (p !== '/financeiro') return false
                  const aba = getAbaParam(s)
                  return !aba || aba === 'visao' || aba === 'pedidos' || aba === 'orcamentos'
                },
              },
              {
                id: 'fin-receber',
                label: 'Contas a receber',
                to: '/financeiro?aba=receber',
                icon: ArrowDownLeft,
                adminOnly: true,
                isActive: (p: string, s: string) =>
                  p === '/financeiro' && (getAbaParam(s) === 'receber' || getAbaParam(s) === 'clientes'),
              },
              {
                id: 'fin-pagar',
                label: 'Contas a pagar',
                to: '/financeiro?aba=pagar',
                icon: ArrowUpRight,
                adminOnly: true,
                isActive: (p: string, s: string) =>
                  p === '/financeiro' && (getAbaParam(s) === 'pagar' || getAbaParam(s) === 'saidas'),
              },
              {
                id: 'fin-fluxo',
                label: 'Fluxo de caixa',
                to: '/financeiro?aba=fluxo',
                icon: ArrowLeftRight,
                adminOnly: true,
                isActive: (p: string, s: string) =>
                  p === '/financeiro' && getAbaParam(s) === 'fluxo',
              },
            ],
          },
        ]
      : []),
    {
      id: 'site_loja',
      label: 'Site e Loja Virtual',
      icon: Store,
      items: [
        ...(isAdmin
          ? [
              {
                id: 'landing-page',
                label: 'Landing Page',
                to: '/admin/landing-page',
                icon: Globe,
                adminOnly: true,
              },
              {
                id: 'portfolio-catalogo',
                label: 'Portfólio e Catálogo',
                to: '/admin/portfolio',
                icon: Palette,
                adminOnly: true,
                isActive: (p: string) =>
                  p.startsWith('/admin/portfolio') || p.startsWith('/admin/catalogo'),
              },
              {
                id: 'gerenciar-shop',
                label: 'Gerenciar Shop',
                to: '/admin/shop/produtos',
                icon: Store,
                adminOnly: true,
                isActive: (p: string) => p.startsWith('/admin/shop'),
              },
            ]
          : [
              {
                id: 'portfolio-publico',
                label: 'Portfólio Público',
                to: '/portfolio',
                icon: Palette,
              },
              {
                id: 'catalogo-comercial',
                label: 'Catálogo Comercial',
                to: '/catalogo',
                icon: ShoppingBag,
              },
            ]),
        {
          id: 'shop-avulso',
          label: 'Shop Avulso',
          to: '/shop',
          icon: ShoppingBag,
          isActive: (p: string) => p === '/shop',
        },
      ],
    },
  ]

  return sectors.filter((s) => s.items.length > 0)
}

export function isNavItemActive(item: NavItem, pathname: string, search: string): boolean {
  if (item.isActive) return item.isActive(pathname, search)
  const cleanTo = item.to.split('?')[0]
  return pathname === cleanTo || pathname.startsWith(`${cleanTo}/`)
}

export function findActiveSectorId(sectors: NavSector[], pathname: string, search: string): string | null {
  for (const sector of sectors) {
    if (sector.items.some((item) => isNavItemActive(item, pathname, search))) {
      return sector.id
    }
  }
  return null
}
