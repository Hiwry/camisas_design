import { useState } from 'react'
import { Monitor, Smartphone, X } from 'lucide-react'
import {
  LandingConfig,
  PortfolioCategoriaItem,
  PortfolioItem,
  PortfolioPageConfig,
} from '@/services/api'
import PortfolioView from './PortfolioView'

interface PortfolioPreviewModalProps {
  config: PortfolioPageConfig
  brandGeral?: LandingConfig['geral']
  linksConfig?: LandingConfig['links_config']
  itens: PortfolioItem[]
  categorias?: PortfolioCategoriaItem[]
  servicos?: PortfolioCategoriaItem[]
  onClose: () => void
}

export default function PortfolioPreviewModal({
  config,
  brandGeral,
  linksConfig,
  itens,
  categorias,
  servicos,
  onClose,
}: PortfolioPreviewModalProps) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0d0d0f]">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#FFC400]">
            Pré-visualização do Portfólio
          </span>
          <span className="text-[11px] text-zinc-400 hidden sm:inline">
            Simulação visual em Desktop e Mobile com as configurações atuais
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-zinc-900 border border-white/10 p-1">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                device === 'desktop'
                  ? 'bg-[#FFC400] text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                device === 'mobile'
                  ? 'bg-[#FFC400] text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white"
            aria-label="Fechar pré-visualização"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3 sm:p-6 flex justify-center bg-[#040405]">
        {device === 'mobile' ? (
          <div className="w-[390px] max-w-full rounded-[28px] border-[6px] border-zinc-800 shadow-2xl overflow-hidden bg-[#080808] h-fit">
            <PortfolioView
              config={config}
              brandGeral={brandGeral}
              linksConfig={linksConfig}
              itens={itens}
              categoriasBackend={categorias}
              servicosBackend={servicos}
              isPreview
              previewMode="mobile"
            />
          </div>
        ) : (
          <div className="w-full max-w-[1280px] rounded-2xl border border-white/10 shadow-2xl overflow-hidden bg-[#080808] h-fit">
            <PortfolioView
              config={config}
              brandGeral={brandGeral}
              linksConfig={linksConfig}
              itens={itens}
              categoriasBackend={categorias}
              servicosBackend={servicos}
              isPreview
              previewMode="desktop"
            />
          </div>
        )}
      </div>
    </div>
  )
}
