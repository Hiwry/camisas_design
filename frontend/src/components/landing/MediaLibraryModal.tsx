import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  Check,
  Copy,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { landingPageService, LandingMediaItem } from '@/services/api'
import { resolveMediaUrl } from '@/lib/url'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 KB'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

interface MediaLibraryPanelProps {
  onSelect?: (media: LandingMediaItem) => void
  selectedUrl?: string
  defaultCategoria?: 'banner' | 'categoria' | 'branding' | 'favicon' | 'geral'
  onReplacedUrl?: (oldUrl: string, newUrl: string) => void
}

export function MediaLibraryPanel({
  onSelect,
  selectedUrl,
  defaultCategoria = 'geral',
  onReplacedUrl,
}: MediaLibraryPanelProps) {
  const qc = useQueryClient()
  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const replaceInputRef = useRef<HTMLInputElement | null>(null)

  const [filtroCat, setFiltroCat] = useState<string>('todas')
  const [uploadCat, setUploadCat] = useState<string>(defaultCategoria)
  const [replacingItem, setReplacingItem] = useState<LandingMediaItem | null>(null)

  const { data: midias = [], isLoading } = useQuery({
    queryKey: ['landing-midias', filtroCat],
    queryFn: () => landingPageService.listarMidias(filtroCat === 'todas' ? undefined : filtroCat),
  })

  const uploadMutation = useMutation({
    mutationFn: ({ file, categoria }: { file: File; categoria: string }) =>
      landingPageService.uploadMidia(file, undefined, categoria),
    onSuccess: (media) => {
      toast.success('Imagem otimizada e adicionada à biblioteca!')
      qc.invalidateQueries({ queryKey: ['landing-midias'] })
      qc.invalidateQueries({ queryKey: ['admin-landing-page'] })
      if (onSelect) {
        onSelect(media)
      }
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao enviar imagem.'
      toast.error(msg)
    },
  })

  const replaceMutation = useMutation({
    mutationFn: ({ id, file, oldUrl }: { id: number; file: File; oldUrl: string }) =>
      landingPageService.substituirMidia(id, file).then((res) => ({ res, oldUrl })),
    onSuccess: ({ res, oldUrl }) => {
      toast.success('Imagem substituída em toda a landing page!')
      qc.invalidateQueries({ queryKey: ['landing-midias'] })
      qc.invalidateQueries({ queryKey: ['admin-landing-page'] })
      qc.invalidateQueries({ queryKey: ['publico-landing-page'] })
      if (onReplacedUrl && oldUrl !== res.url) {
        onReplacedUrl(oldUrl, res.url)
      }
      setReplacingItem(null)
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao substituir imagem.'
      toast.error(msg)
      setReplacingItem(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => landingPageService.excluirMidia(id),
    onSuccess: () => {
      toast.success('Imagem removida da biblioteca.')
      qc.invalidateQueries({ queryKey: ['landing-midias'] })
      qc.invalidateQueries({ queryKey: ['admin-landing-page'] })
    },
    onError: () => toast.error('Não foi possível excluir a imagem.'),
  })

  function validateFile(file: File): boolean {
    const validMime = ACCEPTED_TYPES.includes(file.type)
    const validExt = /\.(jpe?g|png|webp)$/i.test(file.name)
    if (!validMime && !validExt) {
      toast.error('Formato inválido. Envie apenas JPG, PNG ou WebP.')
      return false
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 10 MB.')
      return false
    }
    return true
  }

  function handleUploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const file = files[0]
    if (!validateFile(file)) return
    uploadMutation.mutate({ file, categoria: uploadCat })
  }

  function handleReplaceFile(files: FileList | null) {
    if (!files || files.length === 0 || !replacingItem) return
    const file = files[0]
    if (!validateFile(file)) return
    replaceMutation.mutate({ id: replacingItem.id, file, oldUrl: replacingItem.url })
  }

  return (
    <div className="space-y-4">
      {/* Zona de Upload */}
      <div className="rounded-xl border border-dashed border-[#FFC400]/45 bg-[#121215] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-bold text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#FFC400]" />
            Enviar nova imagem (JPG, PNG ou WebP)
          </p>
          <p className="text-xs text-zinc-400">
            Otimização e redimensionamento automáticos preservando transparência PNG/WebP (máx. 10 MB).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={uploadCat}
            onChange={(e) => setUploadCat(e.target.value)}
            className="input py-2 text-xs w-36"
            aria-label="Categoria do upload"
          >
            <option value="banner">Capa / Banner</option>
            <option value="categoria">Categoria</option>
            <option value="branding">Logo / SEO</option>
            <option value="favicon">Favicon</option>
            <option value="geral">Geral</option>
          </select>

          <input
            ref={uploadInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              handleUploadFiles(e.target.files)
              e.target.value = ''
            }}
          />

          <button
            type="button"
            disabled={uploadMutation.isPending}
            onClick={() => uploadInputRef.current?.click()}
            className="btn-primary text-xs py-2 px-4"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploadMutation.isPending ? 'Otimizando...' : 'Selecionar arquivo'}</span>
          </button>
        </div>
      </div>

      {/* Filtro por categoria */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'todas', label: 'Todas' },
            { id: 'banner', label: 'Banners' },
            { id: 'categoria', label: 'Categorias' },
            { id: 'branding', label: 'Logo & SEO' },
            { id: 'favicon', label: 'Favicon' },
            { id: 'geral', label: 'Geral' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFiltroCat(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                filtroCat === cat.id
                  ? 'bg-[#FFC400] text-black border-[#FFC400]'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-zinc-500">{midias.length} arquivo(s)</span>
      </div>

      {/* Input oculto para substituição */}
      <input
        ref={replaceInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          handleReplaceFile(e.target.files)
          e.target.value = ''
        }}
      />

      {/* Grade de Imagens */}
      {isLoading ? (
        <div className="py-10 text-center text-xs text-zinc-500">Carregando biblioteca...</div>
      ) : midias.length === 0 ? (
        <div className="py-12 rounded-xl border border-zinc-800 bg-zinc-900/40 text-center space-y-2">
          <ImageIcon className="w-8 h-8 text-zinc-600 mx-auto" />
          <p className="text-sm font-semibold text-zinc-300">Nenhuma imagem nesta categoria</p>
          <p className="text-xs text-zinc-500">
            Envie imagens JPG, PNG ou WebP acima para reutilizá-las em qualquer seção.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {midias.map((m) => {
            const isSelected = selectedUrl && selectedUrl === m.url
            const savedPct =
              m.original_size_bytes && m.original_size_bytes > m.size_bytes
                ? Math.round(((m.original_size_bytes - m.size_bytes) / m.original_size_bytes) * 100)
                : 0

            return (
              <div
                key={m.id}
                className={`rounded-xl border overflow-hidden bg-[#0e0e11] flex flex-col transition-all ${
                  isSelected
                    ? 'border-[#FFC400] ring-2 ring-[#FFC400]/30'
                    : 'border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div
                  onClick={() => onSelect?.(m)}
                  className={`relative aspect-square bg-[#080808] flex items-center justify-center overflow-hidden ${
                    onSelect ? 'cursor-pointer' : ''
                  }`}
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)',
                    backgroundSize: '12px 12px',
                  }}
                >
                  <img
                    src={resolveMediaUrl(m.url)}
                    alt={m.titulo}
                    className="w-full h-full object-contain p-2"
                    loading="lazy"
                  />
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 border border-white/10 text-[10px] font-bold uppercase text-zinc-200">
                    {m.extension}
                  </span>
                  {isSelected && (
                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#FFC400] text-black flex items-center justify-center shadow">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>

                <div className="p-2.5 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold text-white truncate" title={m.titulo}>
                      {m.titulo}
                    </p>
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      {m.width && m.height ? `${m.width}×${m.height}px · ` : ''}
                      {formatBytes(m.size_bytes)}
                      {savedPct > 5 && (
                        <span className="text-[#FFC400] ml-1">(-{savedPct}%)</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 pt-1 border-t border-zinc-800/80">
                    {onSelect && (
                      <button
                        type="button"
                        onClick={() => onSelect(m)}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-[#FFC400] text-black font-bold text-[11px] hover:opacity-90 transition-opacity"
                      >
                        Usar
                      </button>
                    )}

                    <button
                      type="button"
                      title="Substituir imagem mantendo onde está em uso"
                      disabled={replaceMutation.isPending}
                      onClick={() => {
                        setReplacingItem(m)
                        replaceInputRef.current?.click()
                      }}
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-[#FFC400] hover:border-[#FFC400]/50 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      title="Copiar URL"
                      onClick={() => {
                        navigator.clipboard?.writeText(m.url)
                        toast.success('URL copiada!')
                      }}
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      title="Excluir imagem"
                      onClick={() => {
                        if (window.confirm(`Excluir "${m.titulo}" da biblioteca?`)) {
                          deleteMutation.mutate(m.id)
                        }
                      }}
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

interface MediaPickerModalProps {
  open: boolean
  onClose: () => void
  onSelect: (url: string) => void
  currentUrl?: string
  defaultCategoria?: 'banner' | 'categoria' | 'branding' | 'favicon' | 'geral'
  onReplacedUrl?: (oldUrl: string, newUrl: string) => void
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  currentUrl,
  defaultCategoria = 'geral',
  onReplacedUrl,
}: MediaPickerModalProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-zinc-800 bg-[#111114] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div>
            <h3 className="text-base font-bold text-white">Biblioteca de Imagens</h3>
            <p className="text-xs text-zinc-400">
              Escolha uma imagem existente ou envie um novo arquivo JPG, PNG ou WebP.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
            aria-label="Fechar biblioteca"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <MediaLibraryPanel
            selectedUrl={currentUrl}
            defaultCategoria={defaultCategoria}
            onReplacedUrl={onReplacedUrl}
            onSelect={(media) => {
              onSelect(media.url)
              onClose()
            }}
          />
        </div>
      </div>
    </div>
  )
}

