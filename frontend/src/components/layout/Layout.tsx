import { useState, useEffect, useMemo } from 'react'
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { authService, creditoService } from '@/services/api'
import ModalComprarCreditos from '@/components/ModalComprarCreditos'
import WhatsAppAlerta from '@/components/layout/WhatsAppAlerta'
import {
  findActiveSectorId,
  getNavSectors,
  isNavItemActive,
  type NavSector,
} from '@/config/navigation'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Coins,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Plus,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react'
import clsx from 'clsx'

const NAV_PREFS_KEY = 'cd_nav_prefs_v1'

interface NavPrefs {
  collapsed: boolean
  openSectors: string[]
}

function loadNavPrefs(defaultSector: string | null): NavPrefs {
  try {
    const raw = localStorage.getItem(NAV_PREFS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NavPrefs>
      const open = Array.isArray(parsed.openSectors) ? parsed.openSectors : []
      return {
        collapsed: Boolean(parsed.collapsed),
        openSectors: defaultSector && !open.includes(defaultSector) ? [...open, defaultSector] : open,
      }
    }
  } catch {
    // Ignora erro de localStorage
  }
  return {
    collapsed: false,
    openSectors: defaultSector ? [defaultSector] : [],
  }
}

const PLANO_CFG: Record<string, { label: string; cor: string; sla: string }> = {
  avulso:       { label: 'AVULSO', cor: '#71717a', sla: '48h' },
  basico:       { label: 'START',  cor: '#6366f1', sla: '48h' },
  profissional: { label: 'PRO',    cor: '#FFC400', sla: '24h' },
  premium:      { label: 'VIP',    cor: '#8b5cf6', sla: '12h' },
}

export default function Layout({ children }: { children?: React.ReactNode } = {}) {
  const { user, logout, isAdmin } = useAuthStore()
  const admin = isAdmin()
  const navigate = useNavigate()
  const location = useLocation()
  const conf = user?.confeccao

  const sectors = useMemo(() => getNavSectors(admin), [admin])
  const activeSectorId = useMemo(
    () => findActiveSectorId(sectors, location.pathname, location.search),
    [sectors, location.pathname, location.search]
  )

  const [prefs, setPrefs] = useState<NavPrefs>(() => loadNavPrefs(activeSectorId))
  const [maisOpen, setMaisOpen] = useState(false)
  const [maisExpandedSectors, setMaisExpandedSectors] = useState<Record<string, boolean>>({})
  const [showComprarModal, setShowComprarModal] = useState(false)
  const [tooltip, setTooltip] = useState<{ label: string; top: number; left: number } | null>(null)

  const collapsed = prefs.collapsed
  const openSectors = prefs.openSectors

  // Persiste preferências de navegação do usuário
  useEffect(() => {
    try {
      localStorage.setItem(NAV_PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // Ignora erro de quota
    }
  }, [prefs])

  // Ao mudar de rota, garante que o setor da página atual esteja aberto e fecha o menu mobile "Mais"
  useEffect(() => {
    setMaisOpen(false)
    setTooltip(null)
    if (activeSectorId) {
      setPrefs((prev) =>
        prev.openSectors.includes(activeSectorId)
          ? prev
          : { ...prev, openSectors: [...prev.openSectors, activeSectorId] }
      )
    }
  }, [activeSectorId, location.pathname, location.search])

  // Ao abrir "Mais" no mobile, expande por padrão apenas o setor ativo
  useEffect(() => {
    if (maisOpen) {
      setMaisExpandedSectors(activeSectorId ? { [activeSectorId]: true } : {})
    }
  }, [maisOpen, activeSectorId])

  const { data: saldoData } = useQuery({
    queryKey: ['creditos-saldo'],
    queryFn: creditoService.saldo,
    enabled: !!user,
  })

  async function handleLogout() {
    try { await authService.logout() } catch { /* ignora */ }
    logout()
    navigate('/login')
  }

  function toggleCollapsed() {
    setTooltip(null)
    setPrefs((prev) => ({ ...prev, collapsed: !prev.collapsed }))
  }

  function toggleSector(sectorId: string) {
    setPrefs((prev) => {
      const exists = prev.openSectors.includes(sectorId)
      return {
        ...prev,
        openSectors: exists
          ? prev.openSectors.filter((id) => id !== sectorId)
          : [...prev.openSectors, sectorId],
      }
    })
  }

  function showHoverTooltip(e: React.MouseEvent<HTMLElement>, label: string) {
    if (!collapsed) return
    const rect = e.currentTarget.getBoundingClientRect()
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    })
  }

  const isNovoPedidoActive = location.pathname === '/pedidos/novo'
  const isDashboardActive = location.pathname === '/dashboard'

  // Itens da barra inferior mobile (5 opções compactas)
  const mobileBottomItems = useMemo(() => {
    if (admin) {
      return [
        {
          id: 'inicio',
          label: 'Início',
          to: '/dashboard',
          icon: Home,
          active: location.pathname === '/dashboard',
        },
        {
          id: 'pedidos',
          label: 'Pedidos',
          to: '/pedidos',
          icon: ClipboardList,
          active:
            location.pathname === '/pedidos' ||
            (location.pathname.startsWith('/pedidos/') && location.pathname !== '/pedidos/novo') ||
            location.pathname === '/orcamentos',
        },
        {
          id: 'producao',
          label: 'Produção',
          to: '/kanban',
          icon: Layers,
          active:
            location.pathname === '/kanban' ||
            location.pathname === '/costureiras' ||
            location.pathname.startsWith('/grupos') ||
            location.pathname === '/otimizador-corte' ||
            location.pathname === '/revisar-arte',
        },
        {
          id: 'financeiro',
          label: 'Financeiro',
          to: '/financeiro',
          icon: Wallet,
          active: location.pathname.startsWith('/financeiro'),
        },
      ]
    }
    return [
      {
        id: 'inicio',
        label: 'Início',
        to: '/pedidos',
        icon: Home,
        active: location.pathname === '/pedidos',
      },
      {
        id: 'pedidos',
        label: 'Novo',
        to: '/pedidos/novo',
        icon: Plus,
        active: location.pathname === '/pedidos/novo',
      },
      {
        id: 'producao',
        label: 'Grupos',
        to: '/grupos',
        icon: Layers,
        active: location.pathname.startsWith('/grupos'),
      },
      {
        id: 'shop',
        label: 'Shop',
        to: '/shop',
        icon: ShoppingBag,
        active: location.pathname === '/shop',
      },
    ]
  }, [admin, location.pathname])

  return (
    <div className="flex flex-col md:flex-row h-screen w-screen overflow-hidden bg-[#080808] text-zinc-100">

      {/* ── Topbar Mobile Compacta (< md) ── */}
      <header className="md:hidden flex items-center justify-between px-3.5 h-14 border-b border-[#222226] bg-[#111113] flex-shrink-0 z-30">
        <Link to={admin ? '/dashboard' : '/pedidos'} className="flex items-center gap-2 min-w-0">
          <img
            src="/logo.svg"
            alt="Camiseta Design"
            className="h-7 w-auto"
            onError={(e) => {
              const img = e.currentTarget
              img.onerror = null
              img.src = '/logo.png'
            }}
          />
          <span className="font-bold text-sm tracking-tight text-white truncate">
            Camiseta<span className="text-[#FFC400]">Design</span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/pedidos/novo"
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold bg-[#FFC400] text-[#080808] active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Novo pedido</span>
          </Link>

          <button
            type="button"
            onClick={() => setMaisOpen(true)}
            className="rounded-full focus:outline-none"
            aria-label="Perfil e opções"
          >
            {conf?.logo_url ? (
              <img
                src={conf.logo_url}
                alt={user?.name || 'Avatar'}
                className="w-8 h-8 rounded-full object-cover border border-white/10"
              />
            ) : (
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-[#1f1f23] text-[#FFC400] border border-[#2c2c30]">
                {user?.name?.[0]?.toUpperCase() || 'A'}
              </div>
            )}
          </button>
        </div>
      </header>

      {/* ── Sidebar Desktop (Visível em >= md, retrátil com tooltips) ── */}
      <aside
        className={clsx(
          'hidden md:flex flex-col border-r border-[#222226] bg-[#111113] transition-all duration-200 flex-shrink-0 overflow-x-hidden select-none',
          collapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {/* Logo + Botão Retrair */}
        <div
          className={clsx(
            'flex items-center h-14 border-b border-[#222226] flex-shrink-0',
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          )}
        >
          {!collapsed && (
            <Link to={admin ? '/dashboard' : '/pedidos'} className="flex items-center gap-2 min-w-0">
              <img
                src="/logo.svg"
                alt="Camiseta Design"
                className="h-7 w-auto flex-shrink-0"
                onError={(e) => {
                  const img = e.currentTarget
                  img.onerror = null
                  img.src = '/logo.png'
                }}
              />
              <span className="font-bold text-sm tracking-tight text-white truncate">
                Camiseta<span className="text-[#FFC400]">Design</span>
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleCollapsed}
            onMouseEnter={(e) => showHoverTooltip(e, collapsed ? 'Expandir menu' : 'Recolher menu')}
            onMouseLeave={() => setTooltip(null)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1c1c20] transition-colors flex-shrink-0"
            aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Acesso Rápido (Fixo acima dos setores para manter Novo Pedido sempre acessível) */}
        <div className={clsx('pt-3 pb-2 border-b border-[#1d1d21] flex-shrink-0', collapsed ? 'px-2 space-y-2' : 'px-3 space-y-1.5')}>
          {!collapsed && (
            <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Acesso rápido
            </p>
          )}

          <Link
            to="/pedidos/novo"
            onMouseEnter={(e) => showHoverTooltip(e, 'Novo pedido')}
            onMouseLeave={() => setTooltip(null)}
            className={clsx(
              'flex items-center justify-center gap-2 rounded-lg font-bold text-xs transition-all bg-[#FFC400] text-[#080808] hover:bg-[#ffd033]',
              collapsed ? 'w-11 h-10 mx-auto' : 'w-full px-3 py-2.5',
              isNovoPedidoActive && 'ring-2 ring-white/25'
            )}
          >
            <Plus className="w-4 h-4 stroke-[2.5] flex-shrink-0" />
            {!collapsed && <span>Novo pedido</span>}
          </Link>

          {admin && (
            <Link
              to="/dashboard"
              onMouseEnter={(e) => showHoverTooltip(e, 'Dashboard')}
              onMouseLeave={() => setTooltip(null)}
              className={clsx(
                'flex items-center gap-2.5 rounded-lg text-xs font-medium transition-colors',
                collapsed ? 'w-11 h-9 mx-auto justify-center' : 'px-3 py-2',
                isDashboardActive
                  ? 'bg-[#FFC400] text-[#080808] font-bold'
                  : 'text-zinc-300 hover:text-white hover:bg-[#1b1b1f]'
              )}
            >
              <LayoutDashboard className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">Dashboard</span>}
            </Link>
          )}
        </div>

        {/* Navegação por Setores */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-2.5 px-2 space-y-1">
          {collapsed ? (
            /* Modo recolhido: somente ícones agrupados por setor com separadores discretos */
            <div className="space-y-2">
              {sectors.map((sector, sIdx) => (
                <div key={sector.id} className={clsx(sIdx > 0 && 'pt-2 border-t border-[#1e1e22]', 'space-y-1')}>
                  {sector.items.map((item) => {
                    const Icon = item.icon
                    const active = isNavItemActive(item, location.pathname, location.search)
                    return (
                      <Link
                        key={item.id}
                        to={item.to}
                        onMouseEnter={(e) => showHoverTooltip(e, `${sector.label} · ${item.label}`)}
                        onMouseLeave={() => setTooltip(null)}
                        className={clsx(
                          'flex items-center justify-center w-11 h-9 mx-auto rounded-lg transition-colors',
                          active
                            ? 'bg-[#FFC400] text-[#080808]'
                            : 'text-zinc-400 hover:text-white hover:bg-[#1c1c20]'
                        )}
                      >
                        <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                      </Link>
                    )
                  })}
                </div>
              ))}
            </div>
          ) : (
            /* Modo expandido: setores expansíveis e recolhíveis */
            sectors.map((sector: NavSector) => {
              const SectorIcon = sector.icon
              const isOpen = openSectors.includes(sector.id)
              const hasActiveChild = sector.id === activeSectorId

              return (
                <div key={sector.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleSector(sector.id)}
                    aria-expanded={isOpen}
                    className={clsx(
                      'w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors',
                      hasActiveChild
                        ? 'bg-[#1a1a1e] text-[#FFC400]'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#18181b]'
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <SectorIcon className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{sector.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5 flex-shrink-0">
                      {hasActiveChild && !isOpen && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FFC400]" />
                      )}
                      <ChevronDown
                        className={clsx(
                          'w-3.5 h-3.5 transition-transform duration-150',
                          isOpen ? 'rotate-0' : '-rotate-90'
                        )}
                      />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="pl-3 ml-3 border-l border-[#242428] space-y-0.5 py-0.5">
                      {sector.items.map((item) => {
                        const Icon = item.icon
                        const active = isNavItemActive(item, location.pathname, location.search)
                        return (
                          <Link
                            key={item.id}
                            to={item.to}
                            className={clsx(
                              'flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors',
                              active
                                ? 'bg-[#FFC400] text-[#080808] font-bold'
                                : 'text-zinc-400 hover:text-white hover:bg-[#1a1a1f] font-medium'
                            )}
                          >
                            <Icon className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </nav>

        {/* Card de Plano (exclusivo Confecção) */}
        {!admin && conf && !collapsed && (() => {
          const plano = PLANO_CFG[conf.plano] ?? PLANO_CFG.basico
          const pct = conf.limite_mensal > 0 ? conf.artes_usadas_mes / conf.limite_mensal : 0
          const barCor = pct >= 0.9 ? '#ef4444' : pct >= 0.7 ? '#f59e0b' : '#10b981'
          return (
            <div className="mx-2.5 mb-2 rounded-xl border border-[#252529] bg-[#0b0b0d] overflow-hidden flex-shrink-0">
              <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
                <span
                  className="text-[10px] font-black px-2 py-0.5 rounded-full tracking-widest"
                  style={{ background: `${plano.cor}18`, color: plano.cor, border: `1px solid ${plano.cor}35` }}
                >
                  {plano.label}
                </span>
                <span className="text-[10px] text-zinc-500">SLA {plano.sla}</span>
              </div>

              <div className="px-3 pb-2">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[11px] text-zinc-500">Artes este mês</span>
                  <span className="text-[11px] font-bold" style={{ color: barCor }}>
                    {conf.artes_usadas_mes}/{conf.limite_mensal}
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden bg-[#222226]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, pct * 100)}%`, background: barCor }}
                  />
                </div>
                {Boolean(conf.artes_extras && conf.artes_extras > 0) && (
                  <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-[#222226]">
                    <span className="text-[10px] text-[#FFC400] font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Extras
                    </span>
                    <span className="text-[10px] font-bold text-[#FFC400]">+{conf.artes_extras}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between px-3 py-2 border-t border-[#202024] bg-[#121215]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Coins className="w-3.5 h-3.5 text-[#FFC400] flex-shrink-0" />
                  <span className="text-[11px] font-bold text-white truncate">
                    {saldoData?.creditos ?? conf.creditos_ia ?? 0} IA
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowComprarModal(true)}
                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30 hover:bg-[#FFC400]/25"
                >
                  + Créditos
                </button>
              </div>
            </div>
          )
        })()}

        {/* Perfil do Administrador / Usuário (sempre na parte inferior) */}
        <div className="p-2.5 border-t border-[#222226] flex-shrink-0">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-[#171717] border border-[#242428]">
              {conf?.logo_url ? (
                <img
                  src={conf.logo_url}
                  alt={user?.name || 'Avatar'}
                  className="w-8 h-8 rounded-full object-cover border border-white/10 flex-shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 bg-[#FFC400] text-[#080808]">
                  {user?.name?.[0]?.toUpperCase() || 'A'}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate leading-tight">{user?.name}</p>
                <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                  {admin ? 'Administrador' : 'Confecção'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sair do sistema"
                className="p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-red-950/30 transition-colors flex-shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div
                onMouseEnter={(e) => showHoverTooltip(e, `${user?.name || 'Usuário'} (${admin ? 'Admin' : 'Confecção'})`)}
                onMouseLeave={() => setTooltip(null)}
              >
                {conf?.logo_url ? (
                  <img
                    src={conf.logo_url}
                    alt={user?.name || 'Avatar'}
                    className="w-8 h-8 rounded-full object-cover border border-white/10"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-[#FFC400] text-[#080808]">
                    {user?.name?.[0]?.toUpperCase() || 'A'}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                onMouseEnter={(e) => showHoverTooltip(e, 'Sair')}
                onMouseLeave={() => setTooltip(null)}
                className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-950/30 rounded-lg transition-colors"
                aria-label="Sair"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Tooltip flutuante para modo recolhido */}
      {collapsed && tooltip && (
        <div
          className="hidden md:block fixed z-[100] pointer-events-none px-2.5 py-1.5 rounded-md bg-[#171717] border border-[#303034] text-xs font-semibold text-white shadow-xl whitespace-nowrap -translate-y-1/2"
          style={{ top: tooltip.top, left: tooltip.left }}
        >
          {tooltip.label}
        </div>
      )}

      {/* ── Conteúdo Principal ── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto overflow-x-hidden bg-[#080808] pb-20 md:pb-0">
        {admin && <WhatsAppAlerta />}
        {children ?? <Outlet />}
      </main>

      {/* ── Navegação Mobile Inferior Compacta (< md) ── */}
      <nav
        aria-label="Navegação mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-[#222226] bg-[#111113]/95 backdrop-blur-md grid grid-cols-5 px-1"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.id}
              to={item.to}
              className={clsx(
                'flex flex-col items-center justify-center gap-1 rounded-lg my-1 transition-colors',
                item.active ? 'text-[#FFC400]' : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              <Icon className="w-5 h-5" strokeWidth={item.active ? 2.2 : 1.75} />
              <span className="text-[10px] font-semibold leading-none">{item.label}</span>
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setMaisOpen(true)}
          className={clsx(
            'flex flex-col items-center justify-center gap-1 rounded-lg my-1 transition-colors',
            maisOpen ? 'text-[#FFC400]' : 'text-zinc-400 hover:text-zinc-200'
          )}
        >
          <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />
          <span className="text-[10px] font-semibold leading-none">Mais</span>
        </button>
      </nav>

      {/* ── Bottom Sheet "Mais" (Mobile) com os demais setores ── */}
      {maisOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setMaisOpen(false)}
        >
          <div className="bg-[#111113] border-t border-[#26262a] rounded-t-2xl max-h-[85vh] flex flex-col overflow-hidden animate-[slideUp_0.18s_ease-out]">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#222226]">
              <div>
                <h2 className="text-sm font-bold text-white">Menu do Sistema</h2>
                <p className="text-[11px] text-zinc-400">Setores e acessos rápidos</p>
              </div>
              <button
                type="button"
                onClick={() => setMaisOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white bg-[#1a1a1e]"
                aria-label="Fechar menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {/* Atalho Novo Pedido no topo do sheet */}
              <Link
                to="/pedidos/novo"
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[#FFC400] text-[#080808] font-bold text-xs"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                Novo pedido
              </Link>

              {sectors.map((sector) => {
                const SectorIcon = sector.icon
                const open = Boolean(maisExpandedSectors[sector.id])
                const isActiveSec = sector.id === activeSectorId
                return (
                  <div
                    key={sector.id}
                    className="rounded-xl border border-[#222226] bg-[#171717] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setMaisExpandedSectors((prev) => ({ ...prev, [sector.id]: !prev[sector.id] }))
                      }
                      className={clsx(
                        'w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold',
                        isActiveSec ? 'text-[#FFC400]' : 'text-zinc-200'
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <SectorIcon className="w-4 h-4" strokeWidth={1.75} />
                        {sector.label}
                      </span>
                      <ChevronDown
                        className={clsx('w-4 h-4 transition-transform', open ? 'rotate-0' : '-rotate-90')}
                      />
                    </button>

                    {open && (
                      <div className="px-2 pb-2 space-y-1 border-t border-[#222226] pt-1.5">
                        {sector.items.map((item) => {
                          const Icon = item.icon
                          const active = isNavItemActive(item, location.pathname, location.search)
                          return (
                            <Link
                              key={item.id}
                              to={item.to}
                              className={clsx(
                                'flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs',
                                active
                                  ? 'bg-[#FFC400] text-[#080808] font-bold'
                                  : 'text-zinc-300 hover:bg-[#202024]'
                              )}
                            >
                              <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
                              <span>{item.label}</span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Usuário e Logout no rodapé do sheet */}
            <div className="p-3 border-t border-[#222226] bg-[#0c0c0e] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-[#FFC400] text-[#080808] flex-shrink-0">
                  {user?.name?.[0]?.toUpperCase() || 'A'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
                  <p className="text-[10px] text-zinc-400">
                    {admin ? 'Administrador' : 'Confecção'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-400 bg-red-950/30 border border-red-900/40"
              >
                <LogOut className="w-3.5 h-3.5" /> Sair
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Compra de Créditos */}
      {showComprarModal && (
        <ModalComprarCreditos onClose={() => setShowComprarModal(false)} />
      )}
    </div>
  )
}
