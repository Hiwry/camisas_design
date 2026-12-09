import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { useAuthStore } from '@/store/authStore'
import ShopPage from '@/pages/ShopPage'
import GerenciarShopPage from '@/pages/GerenciarShopPage'
import { History, Package, ShieldCheck, ShoppingBag, Store } from 'lucide-react'

export type ShopCentralTab = 'catalogo' | 'historico' | 'pedidos_admin' | 'produtos'

const VALID_TABS: ShopCentralTab[] = ['catalogo', 'historico', 'pedidos_admin', 'produtos']

export default function ShopCentralPage({
  defaultTab = 'catalogo',
}: {
  defaultTab?: ShopCentralTab
} = {}) {
  const { isAdmin } = useAuthStore()
  const admin = isAdmin()
  const [searchParams, setSearchParams] = useSearchParams()

  const abaParam = searchParams.get('aba') as ShopCentralTab | null
  const [tab, setTab] = useState<ShopCentralTab>(
    abaParam && VALID_TABS.includes(abaParam) ? abaParam : defaultTab
  )

  useEffect(() => {
    if (abaParam && VALID_TABS.includes(abaParam)) {
      if (!admin && (abaParam === 'pedidos_admin' || abaParam === 'produtos')) return
      setTab(abaParam)
    } else if (!abaParam) {
      setTab(defaultTab)
    }
  }, [abaParam, defaultTab, admin])

  if (!admin) {
    return <ShopPage />
  }

  function selectTab(next: ShopCentralTab) {
    setTab(next)
    const nextParams = new URLSearchParams(searchParams)
    if (next === defaultTab) nextParams.delete('aba')
    else nextParams.set('aba', next)
    setSearchParams(nextParams, { replace: true })
  }

  const tabs: Array<{ id: ShopCentralTab; label: string; icon: typeof ShoppingBag }> = [
    { id: 'catalogo', label: 'Shop Avulso', icon: ShoppingBag },
    { id: 'historico', label: 'Minhas Compras', icon: History },
    { id: 'pedidos_admin', label: 'Pedidos Recebidos', icon: ShieldCheck },
    { id: 'produtos', label: 'Gerenciar Produtos', icon: Package },
  ]

  return (
    <div className="min-h-screen bg-[#080808] text-white p-4 sm:p-6 space-y-5 max-w-7xl mx-auto w-full">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#171717] border border-[#262626] flex-shrink-0">
          <Store className="w-4 h-4 text-[#FFC400]" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Loja Virtual & Shop Avulso
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Vitrine de itens e serviços avulsos, pedidos recebidos e gestão de produtos.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#222226]">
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

      {tab === 'produtos' ? (
        <GerenciarShopPage embedded />
      ) : (
        <ShopPage
          embedded
          externalTab={tab === 'pedidos_admin' ? 'admin' : tab === 'historico' ? 'historico' : 'catalogo'}
        />
      )}
    </div>
  )
}
