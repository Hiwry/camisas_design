import { useState } from 'react'
import { Monitor, Smartphone, Tablet, X } from 'lucide-react'
import { LandingConfig } from '@/services/api'
import LandingPageView from '@/components/landing/LandingPageView'

interface LandingPreviewModalProps {
  open: boolean
  onClose: () => void
  config: LandingConfig
}

type ViewportPreset = 'desktop' | 'mobile' | 'compact'

export default function LandingPreviewModal({
  open,
  onClose,
  config,
}: LandingPreviewModalProps) {
  const [viewport, setViewport] = useState<ViewportPreset>('desktop')

  if (!open) return null

  const frameWidth =
    viewport === 'compact' ? '320px' : viewport === 'mobile' ? '390px' : '100%'

  return (
    <div className="fixed inset-0 z-[75] bg-black/90 backdrop-blur-sm flex flex-col">
      {/* Barra superior do preview */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-zinc-800 bg-[#111114]">
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30">
            Pré-visualização do Rascunho
          </span>
          <span className="hidden sm:inline text-xs text-zinc-400">
            Confira o layout antes de publicar no site ao vivo.
          </span>
        </div>

        {/* Seletor Desktop / Celular / 320px */}
        <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewport === 'desktop'
                ? 'bg-[#FFC400] text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Desktop</span>
          </button>

          <button
            type="button"
            onClick={() => setViewport('mobile')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewport === 'mobile'
                ? 'bg-[#FFC400] text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Celular (390px)</span>
          </button>

          <button
            type="button"
            onClick={() => setViewport('compact')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewport === 'compact'
                ? 'bg-[#FFC400] text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Tablet className="w-3.5 h-3.5" />
            <span>320px</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-xs font-semibold"
        >
          <X className="w-4 h-4" />
          <span>Fechar</span>
        </button>
      </div>

      {/* Área do viewport */}
      <div className="flex-1 overflow-auto p-3 sm:p-6 flex justify-center items-start bg-[#050506]">
        <div
          className="transition-all duration-300 overflow-x-hidden shadow-2xl"
          style={{
            width: frameWidth,
            maxWidth: '100%',
            border: viewport === 'desktop' ? '1px solid #27272a' : '4px solid #27272a',
            borderRadius: viewport === 'desktop' ? '12px' : '28px',
          }}
        >
          <LandingPageView
            config={config}
            isPreview
            previewMode={viewport === 'desktop' ? 'desktop' : 'mobile'}
          />
        </div>
      </div>
    </div>
  )
}

