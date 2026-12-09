import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  Link2,
  Monitor,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  LandingBanner,
  LandingCategoria,
  LandingConfig,
  LandingDiferencial,
  LandingLinkItem,
  landingPageService,
} from '@/services/api'
import { DEFAULT_LANDING_CONFIG } from '@/lib/landingDefaults'
import { resolveMediaUrl } from '@/lib/url'
import {
  MediaLibraryPanel,
  MediaPickerModal,
} from '@/components/landing/MediaLibraryModal'
import LandingPreviewModal from '@/components/landing/LandingPreviewModal'

type AdminTab = 'capa' | 'links' | 'categorias' | 'geral' | 'midias'

interface PickerTarget {
  categoria: 'banner' | 'categoria' | 'branding' | 'favicon' | 'geral'
  currentUrl?: string
  onSelect: (url: string) => void
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  try {
    return format(new Date(iso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
  } catch {
    return iso
  }
}

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list
  const copy = [...list]
  const [moved] = copy.splice(from, 1)
  copy.splice(to, 0, moved)
  return copy.map((item, idx) => ({ ...(item as object), ordem: idx } as T))
}

export default function AdminLandingPage() {
  const qc = useQueryClient()
  const quickUploadRef = useRef<HTMLInputElement | null>(null)
  const quickUploadTargetRef = useRef<{
    categoria: 'banner' | 'categoria' | 'branding' | 'favicon' | 'geral'
    onDone: (url: string) => void
  } | null>(null)

  const [tab, setTab] = useState<AdminTab>('capa')
  const [config, setConfig] = useState<LandingConfig>(DEFAULT_LANDING_CONFIG)
  const [dirtyLocal, setDirtyLocal] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [revisionsOpen, setRevisionsOpen] = useState(false)
  const [picker, setPicker] = useState<PickerTarget | null>(null)
  const [bannerMode, setBannerMode] = useState<Record<string, 'desktop' | 'mobile'>>({})

  const { data, isLoading } = useQuery({
    queryKey: ['admin-landing-page'],
    queryFn: landingPageService.adminObter,
  })

  useEffect(() => {
    if (data?.draft_config && !dirtyLocal) {
      setConfig(data.draft_config)
    }
  }, [data?.draft_config, dirtyLocal])

  function updateConfig(updater: (prev: LandingConfig) => LandingConfig) {
    setConfig((prev) => updater(prev))
    setDirtyLocal(true)
  }

  const saveDraftMutation = useMutation({
    mutationFn: (cfg: LandingConfig) => landingPageService.salvarRascunho(cfg),
    onSuccess: (res) => {
      toast.success('Rascunho salvo com sucesso!')
      if (res?.draft_config) {
        setConfig(res.draft_config)
      }
      setDirtyLocal(false)
      qc.invalidateQueries({ queryKey: ['admin-landing-page'] })
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao salvar rascunho.'
      toast.error(msg)
    },
  })

  const publishMutation = useMutation({
    mutationFn: (cfg: LandingConfig) => landingPageService.publicar(cfg),
    onSuccess: (res) => {
      toast.success('Alterações publicadas no site ao vivo!')
      if (res?.draft_config) {
        setConfig(res.draft_config)
      }
      setDirtyLocal(false)
      qc.invalidateQueries({ queryKey: ['admin-landing-page'] })
      qc.invalidateQueries({ queryKey: ['publico-landing-page'] })
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao publicar landing page.'
      toast.error(msg)
    },
  })

  const restoreMutation = useMutation({
    mutationFn: (revisionId?: number) => landingPageService.restaurarPublicada(revisionId),
    onSuccess: (res) => {
      toast.success(res.message || 'Versão restaurada para o rascunho!')
      if (res.draft_config) {
        setConfig(res.draft_config)
      }
      setDirtyLocal(false)
      setRevisionsOpen(false)
      qc.invalidateQueries({ queryKey: ['admin-landing-page'] })
    },
    onError: () => toast.error('Não foi possível restaurar a versão.'),
  })

  const quickUploadMutation = useMutation({
    mutationFn: ({
      file,
      categoria,
    }: {
      file: File
      categoria: 'banner' | 'categoria' | 'branding' | 'favicon' | 'geral'
    }) => landingPageService.uploadMidia(file, undefined, categoria),
    onSuccess: (media) => {
      toast.success('Imagem otimizada e aplicada!')
      qc.invalidateQueries({ queryKey: ['landing-midias'] })
      qc.invalidateQueries({ queryKey: ['admin-landing-page'] })
      quickUploadTargetRef.current?.onDone(media.url)
      quickUploadTargetRef.current = null
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao enviar imagem.'
      toast.error(msg)
      quickUploadTargetRef.current = null
    },
  })

  function triggerQuickUpload(
    categoria: 'banner' | 'categoria' | 'branding' | 'favicon' | 'geral',
    onDone: (url: string) => void
  ) {
    quickUploadTargetRef.current = { categoria, onDone }
    quickUploadRef.current?.click()
  }

  function handleQuickFileChange(files: FileList | null) {
    if (!files || files.length === 0 || !quickUploadTargetRef.current) return
    const file = files[0]
    const validMime = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    const validExt = /\.(jpe?g|png|webp)$/i.test(file.name)
    if (!validMime && !validExt) {
      toast.error('Formato inválido. Utilize apenas JPG, PNG ou WebP.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 10 MB.')
      return
    }
    quickUploadMutation.mutate({
      file,
      categoria: quickUploadTargetRef.current.categoria,
    })
  }

  function handleReplacedMediaUrl(oldUrl: string, newUrl: string) {
    const replaceRecursive = (obj: unknown): unknown => {
      if (typeof obj === 'string') return obj === oldUrl ? newUrl : obj
      if (Array.isArray(obj)) return obj.map(replaceRecursive)
      if (obj && typeof obj === 'object') {
        const out: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(obj)) {
          out[k] = replaceRecursive(v)
        }
        return out
      }
      return obj
    }
    setConfig((prev) => replaceRecursive(prev) as LandingConfig)
  }

  const hasUnpublished = dirtyLocal || Boolean(data?.has_unpublished_changes)
  const revisions = data?.revisions ?? []

  if (isLoading && !data) {
    return (
      <div className="p-8 text-center text-sm text-zinc-400">
        Carregando painel da Landing Page...
      </div>
    )
  }

  return (
    <div className="min-h-full p-3.5 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Input global oculto para upload rápido em qualquer seção */}
      <input
        ref={quickUploadRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          handleQuickFileChange(e.target.files)
          e.target.value = ''
        }}
      />

      {/* ── Cabeçalho & Barra de Publicação ── */}
      <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#FFC400]/15 border border-[#FFC400]/30 text-[#FFC400]">
                <Globe className="w-5 h-5" />
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight">
                Gerenciar Landing Page
              </h1>

              {hasUnpublished ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/35">
                  <Clock className="w-3 h-3" />
                  Rascunho com alterações não publicadas
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-800 text-zinc-200 border border-zinc-700">
                  <CheckCircle2 className="w-3 h-3 text-[#FFC400]" />
                  Versão publicada atualizada
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-zinc-400">
              <span>
                Última publicação:{' '}
                <strong className="text-zinc-200">{formatDateTime(data?.published_at)}</strong>
              </span>
              <span>
                Último rascunho:{' '}
                <strong className="text-zinc-200">{formatDateTime(data?.draft_updated_at)}</strong>
              </span>
              <Link
                to="/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#FFC400] hover:underline font-semibold"
              >
                <span>Abrir página pública</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              <Eye className="w-4 h-4 text-[#FFC400]" />
              <span>Pré-visualizar</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setRevisionsOpen((v) => !v)}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restaurar versão</span>
              </button>

              {revisionsOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-zinc-800 bg-[#16161a] shadow-2xl z-40 p-3 space-y-2">
                  <button
                    type="button"
                    disabled={restoreMutation.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Descartar as alterações não publicadas e restaurar o rascunho para a versão atualmente publicada?'
                        )
                      ) {
                        restoreMutation.mutate(undefined)
                      }
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg bg-[#FFC400]/10 border border-[#FFC400]/30 hover:bg-[#FFC400]/20 text-xs font-semibold text-[#FFC400]"
                  >
                    Restaurar última versão publicada atual
                    <span className="block text-[10px] text-zinc-400 font-normal mt-0.5">
                      Descarta edições do rascunho não publicadas
                    </span>
                  </button>

                  <div className="pt-2 border-t border-zinc-800">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5 flex items-center gap-1">
                      <History className="w-3 h-3" />
                      Histórico de publicações
                    </p>
                    {revisions.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-2">
                        Nenhuma publicação anterior registrada ainda.
                      </p>
                    ) : (
                      <div className="max-h-52 overflow-y-auto space-y-1">
                        {revisions.map((rev) => (
                          <button
                            key={rev.id}
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Carregar a versão "${rev.note || formatDateTime(rev.created_at)}" no rascunho?`
                                )
                              ) {
                                restoreMutation.mutate(rev.id)
                              }
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-zinc-800/80 text-xs transition-colors"
                          >
                            <span className="font-semibold text-zinc-200 block truncate">
                              {rev.note || 'Publicação'}
                            </span>
                            <span className="text-[10px] text-zinc-500">
                              {formatDateTime(rev.created_at)} · {rev.creator}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={saveDraftMutation.isPending}
              onClick={() => saveDraftMutation.mutate(config)}
              className="btn-secondary text-xs py-2 px-3.5 border-[#FFC400]/40 text-white"
            >
              <Save className="w-4 h-4 text-[#FFC400]" />
              <span>{saveDraftMutation.isPending ? 'Salvando...' : 'Salvar rascunho'}</span>
            </button>

            <button
              type="button"
              disabled={publishMutation.isPending}
              onClick={() => publishMutation.mutate(config)}
              className="btn-primary text-xs py-2 px-4 font-bold"
              style={{ background: '#FFC400', color: '#080808' }}
            >
              <Send className="w-4 h-4" />
              <span>{publishMutation.isPending ? 'Publicando...' : 'Publicar alterações'}</span>
            </button>
          </div>
        </div>

        {/* Abas */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-zinc-800/80">
          {[
            { id: 'capa', label: 'Capa & Banners', icon: Layers },
            { id: 'links', label: 'Links & Diferenciais', icon: Link2 },
            { id: 'categorias', label: 'Categorias', icon: Sparkles },
            { id: 'geral', label: 'Configurações Gerais & SEO', icon: Settings },
            { id: 'midias', label: 'Biblioteca de Imagens', icon: FolderOpen },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                  active
                    ? 'bg-[#FFC400] text-[#080808] border-[#FFC400]'
                    : 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          TAB 1: CAPA & BANNERS
      ══════════════════════════════════════════════════════════════════ */}
      {tab === 'capa' && (
        <div className="space-y-6">
          {/* Textos e Carrossel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#FFC400]" />
                  Textos do Banner Principal
                </h2>
                {(config.hero.titulo_linha_1 || config.hero.titulo_destaque || config.hero.subtitulo) && (
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((p) => ({
                        ...p,
                        hero: {
                          ...p.hero,
                          titulo_linha_1: '',
                          titulo_destaque: '',
                          subtitulo: '',
                        },
                      }))
                    }
                    className="text-[11px] font-semibold text-zinc-400 hover:text-red-400 transition-colors"
                  >
                    Remover textos
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Título (Linha 1 — Branco)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Deixe vazio para ocultar"
                    value={config.hero.titulo_linha_1 ?? ''}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        hero: { ...p.hero, titulo_linha_1: e.target.value },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="label">Título Destaque (Amarelo)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Deixe vazio para ocultar"
                    value={config.hero.titulo_destaque ?? ''}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        hero: { ...p.hero, titulo_destaque: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>

              <div>
                <label className="label">Subtítulo</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Deixe vazio para ocultar"
                  value={config.hero.subtitulo ?? ''}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      hero: { ...p.hero, subtitulo: e.target.value },
                    }))
                  }
                />
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Configuração do Carrossel
              </h2>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-white block">
                    Ativar carrossel automático
                  </span>
                  <span className="text-xs text-zinc-400">
                    Alterna automaticamente quando houver 2 ou mais banners ativos
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.hero.carrossel_ativo}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      hero: { ...p.hero, carrossel_ativo: e.target.checked },
                    }))
                  }
                  className="w-5 h-5 accent-[#FFC400]"
                />
              </label>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="label mb-0">Intervalo de troca</label>
                  <span className="text-xs font-bold text-[#FFC400]">
                    {(config.hero.carrossel_intervalo_ms / 1000).toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={2000}
                  max={12000}
                  step={500}
                  value={config.hero.carrossel_intervalo_ms}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      hero: { ...p.hero, carrossel_intervalo_ms: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#FFC400]"
                />
              </div>
            </div>
          </div>

          {/* Lista de Banners */}
          <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  Imagens de Capa & Enquadramento ({config.hero.banners.length})
                </h2>
                <p className="text-xs text-zinc-400">
                  Cadastre imagens independentes para desktop e mobile, ajuste o posicionamento e reordene os slides.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const novo: LandingBanner = {
                    id: `banner-${Date.now()}`,
                    titulo_interno: `Banner ${config.hero.banners.length + 1}`,
                    imagem_desktop: '',
                    imagem_mobile: '',
                    alt: 'Camisa personalizada Camiseta Design',
                    pos_x: 50,
                    pos_y: 50,
                    zoom: 100,
                    enquadramento: 'cover',
                    pos_x_mobile: 50,
                    pos_y_mobile: 50,
                    zoom_mobile: 100,
                    enquadramento_mobile: 'cover',
                    ordem: config.hero.banners.length,
                    ativo: true,
                  }
                  updateConfig((p) => ({
                    ...p,
                    hero: { ...p.hero, banners: [...p.hero.banners, novo] },
                  }))
                }}
                className="btn-primary text-xs py-2 px-3.5"
                style={{ background: '#FFC400', color: '#080808' }}
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar banner</span>
              </button>
            </div>

            <div className="space-y-4">
              {config.hero.banners.map((banner, idx) => {
                const activeMode = bannerMode[banner.id] ?? 'desktop'
                const isMobileEdit = activeMode === 'mobile'
                const desktopSrc = resolveMediaUrl(banner.imagem_desktop || banner.imagem_mobile)
                const mobileSrc = resolveMediaUrl(banner.imagem_mobile || banner.imagem_desktop)
                const previewSrc = isMobileEdit ? mobileSrc : desktopSrc
                const activeEnq = isMobileEdit
                  ? (banner.enquadramento_mobile ?? banner.enquadramento)
                  : banner.enquadramento
                const activePosX = isMobileEdit
                  ? (banner.pos_x_mobile ?? banner.pos_x)
                  : banner.pos_x
                const activePosY = isMobileEdit
                  ? (banner.pos_y_mobile ?? banner.pos_y)
                  : banner.pos_y
                const activeZoom = isMobileEdit
                  ? (banner.zoom_mobile ?? banner.zoom)
                  : banner.zoom

                return (
                  <div
                    key={banner.id}
                    className={`rounded-xl border p-4 grid grid-cols-1 lg:grid-cols-12 gap-5 ${
                      banner.ativo
                        ? 'border-zinc-800 bg-[#0d0d10]'
                        : 'border-zinc-800/60 bg-zinc-950/60 opacity-75'
                    }`}
                  >
                    {/* Preview do enquadramento (Desktop / Mobile) */}
                    <div className="lg:col-span-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
                        <button
                          type="button"
                          onClick={() =>
                            setBannerMode((m) => ({ ...m, [banner.id]: 'desktop' }))
                          }
                          className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                            !isMobileEdit
                              ? 'bg-[#FFC400] text-black'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Monitor className="w-3.5 h-3.5" />
                          <span>Desktop</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBannerMode((m) => ({ ...m, [banner.id]: 'mobile' }))
                          }
                          className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                            isMobileEdit
                              ? 'bg-[#FFC400] text-black'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Mobile</span>
                        </button>
                      </div>

                      <div
                        className={`relative rounded-xl bg-[#080808] border border-zinc-800 overflow-hidden flex items-center justify-center mx-auto transition-all ${
                          isMobileEdit ? 'w-full max-w-[190px] aspect-[10/9]' : 'w-full aspect-[16/10]'
                        }`}
                      >
                        {previewSrc ? (
                          <img
                            src={previewSrc}
                            alt={banner.alt || 'Preview banner'}
                            className="w-full h-full transition-all"
                            style={{
                              objectFit: activeEnq,
                              objectPosition: `${activePosX}% ${activePosY}%`,
                              transform: `scale(${activeZoom / 100})`,
                            }}
                          />
                        ) : (
                          <span className="text-xs text-zinc-600 text-center px-3">
                            Sem imagem definida
                          </span>
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-bold text-[#FFC400] border border-[#FFC400]/30">
                          Slide #{idx + 1} · {isMobileEdit ? 'Mobile' : 'Desktop'}
                        </span>
                      </div>

                      {isMobileEdit && !banner.imagem_mobile && banner.imagem_desktop && (
                        <p className="text-[10px] text-zinc-500 text-center">
                          Usando imagem desktop no mobile (enquadramento próprio abaixo).
                        </p>
                      )}
                    </div>

                    {/* Controles */}
                    <div className="lg:col-span-9 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
                        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                          <input
                            type="text"
                            className="input py-1.5 text-xs font-semibold"
                            placeholder="Nome interno do banner"
                            value={banner.titulo_interno}
                            onChange={(e) => {
                              const val = e.target.value
                              updateConfig((p) => ({
                                ...p,
                                hero: {
                                  ...p.hero,
                                  banners: p.hero.banners.map((b, i) =>
                                    i === idx ? { ...b, titulo_interno: val } : b
                                  ),
                                },
                              }))
                            }}
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                hero: {
                                  ...p.hero,
                                  banners: moveItem(p.hero.banners, idx, idx - 1),
                                },
                              }))
                            }
                            title="Mover para cima"
                            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-35"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === config.hero.banners.length - 1}
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                hero: {
                                  ...p.hero,
                                  banners: moveItem(p.hero.banners, idx, idx + 1),
                                },
                              }))
                            }
                            title="Mover para baixo"
                            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-35"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                hero: {
                                  ...p.hero,
                                  banners: p.hero.banners.map((b, i) =>
                                    i === idx ? { ...b, ativo: !b.ativo } : b
                                  ),
                                },
                              }))
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1 ${
                              banner.ativo
                                ? 'bg-[#FFC400]/15 border-[#FFC400]/40 text-[#FFC400]'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                            }`}
                          >
                            {banner.ativo ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            <span>{banner.ativo ? 'Ativo' : 'Oculto'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Excluir este banner?')) {
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.filter((_, i) => i !== idx),
                                  },
                                }))
                              }
                            }}
                            title="Excluir banner"
                            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Imagens Desktop & Mobile */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="label">Imagem Desktop (Principal)</label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              className="input py-2 text-xs flex-1"
                              placeholder="/storage/... ou URL"
                              value={banner.imagem_desktop}
                              onChange={(e) => {
                                const val = e.target.value
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.map((b, i) =>
                                      i === idx ? { ...b, imagem_desktop: val } : b
                                    ),
                                  },
                                }))
                              }}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                triggerQuickUpload('banner', (url) =>
                                  updateConfig((p) => ({
                                    ...p,
                                    hero: {
                                      ...p.hero,
                                      banners: p.hero.banners.map((b, i) =>
                                        i === idx ? { ...b, imagem_desktop: url } : b
                                      ),
                                    },
                                  }))
                                )
                              }
                              title="Enviar nova imagem"
                              className="btn-secondary px-2.5 py-2 text-xs"
                            >
                              <Upload className="w-3.5 h-3.5 text-[#FFC400]" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPicker({
                                  categoria: 'banner',
                                  currentUrl: banner.imagem_desktop,
                                  onSelect: (url) =>
                                    updateConfig((p) => ({
                                      ...p,
                                      hero: {
                                        ...p.hero,
                                        banners: p.hero.banners.map((b, i) =>
                                          i === idx ? { ...b, imagem_desktop: url } : b
                                        ),
                                      },
                                    })),
                                })
                              }
                              title="Escolher da biblioteca"
                              className="btn-secondary px-2.5 py-2 text-xs"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="label">Imagem Mobile (Opcional)</label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              className="input py-2 text-xs flex-1"
                              placeholder="Opcional: usa a desktop se vazio"
                              value={banner.imagem_mobile}
                              onChange={(e) => {
                                const val = e.target.value
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.map((b, i) =>
                                      i === idx ? { ...b, imagem_mobile: val } : b
                                    ),
                                  },
                                }))
                              }}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                triggerQuickUpload('banner', (url) =>
                                  updateConfig((p) => ({
                                    ...p,
                                    hero: {
                                      ...p.hero,
                                      banners: p.hero.banners.map((b, i) =>
                                        i === idx ? { ...b, imagem_mobile: url } : b
                                      ),
                                    },
                                  }))
                                )
                              }
                              title="Enviar imagem mobile"
                              className="btn-secondary px-2.5 py-2 text-xs"
                            >
                              <Upload className="w-3.5 h-3.5 text-[#FFC400]" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPicker({
                                  categoria: 'banner',
                                  currentUrl: banner.imagem_mobile,
                                  onSelect: (url) =>
                                    updateConfig((p) => ({
                                      ...p,
                                      hero: {
                                        ...p.hero,
                                        banners: p.hero.banners.map((b, i) =>
                                          i === idx ? { ...b, imagem_mobile: url } : b
                                        ),
                                      },
                                    })),
                                })
                              }
                              title="Escolher da biblioteca"
                              className="btn-secondary px-2.5 py-2 text-xs"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Posicionamento e Enquadramento (separado por Desktop e Mobile) */}
                      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                              Ajustes — {isMobileEdit ? 'Versão Mobile' : 'Versão Desktop'}
                            </span>
                            <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setBannerMode((m) => ({ ...m, [banner.id]: 'desktop' }))
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                                  !isMobileEdit
                                    ? 'bg-[#FFC400] text-black'
                                    : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                <Monitor className="w-3 h-3" />
                                <span>Desktop</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setBannerMode((m) => ({ ...m, [banner.id]: 'mobile' }))
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                                  isMobileEdit
                                    ? 'bg-[#FFC400] text-black'
                                    : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                <Smartphone className="w-3 h-3" />
                                <span>Mobile</span>
                              </button>
                            </div>
                          </div>

                          {isMobileEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.map((b, i) =>
                                      i === idx
                                        ? {
                                            ...b,
                                            enquadramento_mobile: b.enquadramento,
                                            pos_x_mobile: b.pos_x,
                                            pos_y_mobile: b.pos_y,
                                            zoom_mobile: b.zoom,
                                          }
                                        : b
                                    ),
                                  },
                                }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-[#FFC400] transition-colors"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copiar do Desktop</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="label">Enquadramento</label>
                            <select
                              className="input py-1.5 text-xs"
                              value={activeEnq}
                              onChange={(e) => {
                                const val = e.target.value as 'contain' | 'cover'
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.map((b, i) =>
                                      i === idx
                                        ? isMobileEdit
                                          ? { ...b, enquadramento_mobile: val }
                                          : { ...b, enquadramento: val }
                                        : b
                                    ),
                                  },
                                }))
                              }}
                            >
                              <option value="contain">Inteira (contain)</option>
                              <option value="cover">Preencher (cover)</option>
                            </select>
                          </div>

                          <div>
                            <label className="label">Posição X ({activePosX}%)</label>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={activePosX}
                              onChange={(e) => {
                                const val = Number(e.target.value)
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.map((b, i) =>
                                      i === idx
                                        ? isMobileEdit
                                          ? { ...b, pos_x_mobile: val }
                                          : { ...b, pos_x: val }
                                        : b
                                    ),
                                  },
                                }))
                              }}
                              className="w-full accent-[#FFC400] mt-2"
                            />
                          </div>

                          <div>
                            <label className="label">Posição Y ({activePosY}%)</label>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={activePosY}
                              onChange={(e) => {
                                const val = Number(e.target.value)
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.map((b, i) =>
                                      i === idx
                                        ? isMobileEdit
                                          ? { ...b, pos_y_mobile: val }
                                          : { ...b, pos_y: val }
                                        : b
                                    ),
                                  },
                                }))
                              }}
                              className="w-full accent-[#FFC400] mt-2"
                            />
                          </div>

                          <div>
                            <label className="label">Zoom ({activeZoom}%)</label>
                            <input
                              type="range"
                              min={60}
                              max={180}
                              step={5}
                              value={activeZoom}
                              onChange={(e) => {
                                const val = Number(e.target.value)
                                updateConfig((p) => ({
                                  ...p,
                                  hero: {
                                    ...p.hero,
                                    banners: p.hero.banners.map((b, i) =>
                                      i === idx
                                        ? isMobileEdit
                                          ? { ...b, zoom_mobile: val }
                                          : { ...b, zoom: val }
                                        : b
                                    ),
                                  },
                                }))
                              }}
                              className="w-full accent-[#FFC400] mt-2"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="label">Texto alternativo (acessibilidade / SEO)</label>
                        <input
                          type="text"
                          className="input py-1.5 text-xs"
                          value={banner.alt}
                          onChange={(e) => {
                            const val = e.target.value
                            updateConfig((p) => ({
                              ...p,
                              hero: {
                                ...p.hero,
                                banners: p.hero.banners.map((b, i) =>
                                  i === idx ? { ...b, alt: val } : b
                                ),
                              },
                            }))
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 2: LINKS PRINCIPAIS & DIFERENCIAIS
      ══════════════════════════════════════════════════════════════════ */}
      {tab === 'links' && (
        <div className="space-y-6">
          {/* Configuração rápida de WhatsApp */}
          <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Configuração do WhatsApp
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label">Número do WhatsApp (DDI + DDD + Número)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Ex: 5582999999999"
                  value={config.links_config.whatsapp_numero}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      links_config: { ...p.links_config, whatsapp_numero: e.target.value },
                    }))
                  }
                />
                <p className="text-[11px] text-zinc-500 mt-1">
                  Deixe em branco se ainda não quiser ativar o botão de WhatsApp (seguirá a regra "Em breve" ou "Ocultar").
                </p>
              </div>
              <div>
                <label className="label">Mensagem automática do WhatsApp</label>
                <input
                  type="text"
                  className="input"
                  value={config.links_config.whatsapp_mensagem}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      links_config: { ...p.links_config, whatsapp_mensagem: e.target.value },
                    }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Cards de Links Principais */}
          <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  Cards de Links Principais ({config.links.length})
                </h2>
                <p className="text-xs text-zinc-400">
                  Edite URLs, títulos, descrições, visibilidade, comportamento sem link e ordem dos cards.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const novo: LandingLinkItem = {
                    id: `link-${Date.now()}`,
                    tipo: 'custom',
                    titulo: 'Novo Link',
                    descricao: 'Descrição do link.',
                    url: '',
                    icone: 'link',
                    visivel: true,
                    comportamento_sem_link: 'em_breve',
                    ordem: config.links.length,
                  }
                  updateConfig((p) => ({ ...p, links: [...p.links, novo] }))
                }}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Plus className="w-4 h-4 text-[#FFC400]" />
                <span>Adicionar card de link</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {config.links.map((linkItem, idx) => (
                <div
                  key={linkItem.id}
                  className={`rounded-xl border p-4 space-y-3 ${
                    linkItem.visivel
                      ? 'border-zinc-800 bg-[#0d0d10]'
                      : 'border-zinc-800/60 bg-zinc-950/60 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#FFC400]">
                      #{idx + 1} · {linkItem.tipo}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          updateConfig((p) => ({ ...p, links: moveItem(p.links, idx, idx - 1) }))
                        }
                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-35"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === config.links.length - 1}
                        onClick={() =>
                          updateConfig((p) => ({ ...p, links: moveItem(p.links, idx, idx + 1) }))
                        }
                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-35"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((p) => ({
                            ...p,
                            links: p.links.map((l, i) =>
                              i === idx ? { ...l, visivel: !l.visivel } : l
                            ),
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 ${
                          linkItem.visivel
                            ? 'bg-[#FFC400]/15 border-[#FFC400]/40 text-[#FFC400]'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                        }`}
                      >
                        {linkItem.visivel ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{linkItem.visivel ? 'Visível' : 'Oculto'}</span>
                      </button>
                      {linkItem.tipo === 'custom' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateConfig((p) => ({
                              ...p,
                              links: p.links.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label">Título do Card</label>
                      <input
                        type="text"
                        className="input py-2 text-xs"
                        value={linkItem.titulo}
                        onChange={(e) => {
                          const val = e.target.value
                          updateConfig((p) => ({
                            ...p,
                            links: p.links.map((l, i) => (i === idx ? { ...l, titulo: val } : l)),
                          }))
                        }}
                      />
                    </div>
                    <div>
                      <label className="label">Ícone Monocromático</label>
                      <select
                        className="input py-2 text-xs"
                        value={linkItem.icone}
                        onChange={(e) => {
                          const val = e.target.value as LandingLinkItem['icone']
                          updateConfig((p) => ({
                            ...p,
                            links: p.links.map((l, i) => (i === idx ? { ...l, icone: val } : l)),
                          }))
                        }}
                      >
                        <option value="whatsapp">WhatsApp</option>
                        <option value="instagram">Instagram</option>
                        <option value="book">Catálogo (Livro)</option>
                        <option value="bag">Shopee (Sacola)</option>
                        <option value="sparkles">Destaque</option>
                        <option value="link">Link Padrão</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="label">Descrição</label>
                    <input
                      type="text"
                      className="input py-2 text-xs"
                      value={linkItem.descricao}
                      onChange={(e) => {
                        const val = e.target.value
                        updateConfig((p) => ({
                          ...p,
                          links: p.links.map((l, i) => (i === idx ? { ...l, descricao: val } : l)),
                        }))
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label">
                        {linkItem.tipo === 'whatsapp'
                          ? 'URL personalizada (opcional — usa número acima se vazio)'
                          : 'URL de destino'}
                      </label>
                      <input
                        type="text"
                        className="input py-2 text-xs"
                        placeholder={
                          linkItem.tipo === 'whatsapp'
                            ? 'Automático pelo número acima'
                            : 'https://... ou /portfolio'
                        }
                        value={linkItem.url}
                        onChange={(e) => {
                          const val = e.target.value
                          updateConfig((p) => ({
                            ...p,
                            links: p.links.map((l, i) => (i === idx ? { ...l, url: val } : l)),
                          }))
                        }}
                      />
                    </div>

                    <div>
                      <label className="label">Quando não houver link cadastrado</label>
                      <select
                        className="input py-2 text-xs"
                        value={linkItem.comportamento_sem_link}
                        onChange={(e) => {
                          const val = e.target.value as 'em_breve' | 'ocultar'
                          updateConfig((p) => ({
                            ...p,
                            links: p.links.map((l, i) =>
                              i === idx ? { ...l, comportamento_sem_link: val } : l
                            ),
                          }))
                        }}
                      >
                        <option value="em_breve">Exibir card com selo "Em breve"</option>
                        <option value="ocultar">Ocultar card automaticamente</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Diferenciais */}
          <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Diferenciais ({config.diferenciais.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  const novo: LandingDiferencial = {
                    id: `dif-${Date.now()}`,
                    icone: 'check',
                    texto: 'Novo diferencial.',
                    ordem: config.diferenciais.length,
                    ativo: true,
                  }
                  updateConfig((p) => ({
                    ...p,
                    diferenciais: [...p.diferenciais, novo],
                  }))
                }}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                <Plus className="w-3.5 h-3.5 text-[#FFC400]" />
                <span>Adicionar</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {config.diferenciais.map((dif, idx) => (
                <div
                  key={dif.id}
                  className="rounded-xl border border-zinc-800 bg-[#0d0d10] p-3 flex items-center gap-2.5"
                >
                  <select
                    className="input py-2 text-xs w-28"
                    value={dif.icone}
                    onChange={(e) => {
                      const val = e.target.value
                      updateConfig((p) => ({
                        ...p,
                        diferenciais: p.diferenciais.map((d, i) =>
                          i === idx ? { ...d, icone: val } : d
                        ),
                      }))
                    }}
                  >
                    <option value="zap">Raio</option>
                    <option value="award">Selo</option>
                    <option value="palette">Paleta</option>
                    <option value="package">Envio</option>
                    <option value="truck">Entrega</option>
                    <option value="clock">Prazo</option>
                    <option value="shield">Garantia</option>
                    <option value="sparkles">Brilho</option>
                    <option value="check">Check</option>
                  </select>

                  <input
                    type="text"
                    className="input py-2 text-xs flex-1"
                    value={dif.texto}
                    onChange={(e) => {
                      const val = e.target.value
                      updateConfig((p) => ({
                        ...p,
                        diferenciais: p.diferenciais.map((d, i) =>
                          i === idx ? { ...d, texto: val } : d
                        ),
                      }))
                    }}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((p) => ({
                        ...p,
                        diferenciais: p.diferenciais.map((d, i) =>
                          i === idx ? { ...d, ativo: !d.ativo } : d
                        ),
                      }))
                    }
                    className={`p-2 rounded-lg border text-xs ${
                      dif.ativo
                        ? 'bg-[#FFC400]/15 border-[#FFC400]/40 text-[#FFC400]'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {dif.ativo ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((p) => ({
                        ...p,
                        diferenciais: p.diferenciais.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 3: CATEGORIAS DE PRODUTOS E SERVIÇOS
      ══════════════════════════════════════════════════════════════════ */}
      {tab === 'categorias' && (
        <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">
                Categorias de Produtos e Serviços ({config.categorias.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Exibidas em 2 colunas no celular e 4 colunas no desktop. Edite imagens, títulos, descrições, links e ordem.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const nova: LandingCategoria = {
                  id: `cat-${Date.now()}`,
                  titulo: 'Nova Categoria',
                  descricao: 'Descrição breve da categoria.',
                  imagem: '',
                  link: '/portfolio',
                  ordem: config.categorias.length,
                  ativo: true,
                }
                updateConfig((p) => ({ ...p, categorias: [...p.categorias, nova] }))
              }}
              className="btn-primary text-xs py-2 px-3.5"
              style={{ background: '#FFC400', color: '#080808' }}
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar categoria</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.categorias.map((cat, idx) => (
              <div
                key={cat.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  cat.ativo
                    ? 'border-zinc-800 bg-[#0d0d10]'
                    : 'border-zinc-800/60 bg-zinc-950/60 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
                  <span className="text-xs font-bold text-[#FFC400] uppercase">
                    Categoria #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        updateConfig((p) => ({
                          ...p,
                          categorias: moveItem(p.categorias, idx, idx - 1),
                        }))
                      }
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === config.categorias.length - 1}
                      onClick={() =>
                        updateConfig((p) => ({
                          ...p,
                          categorias: moveItem(p.categorias, idx, idx + 1),
                        }))
                      }
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig((p) => ({
                          ...p,
                          categorias: p.categorias.map((c, i) =>
                            i === idx ? { ...c, ativo: !c.ativo } : c
                          ),
                        }))
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 ${
                        cat.ativo
                          ? 'bg-[#FFC400]/15 border-[#FFC400]/40 text-[#FFC400]'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                      }`}
                    >
                      {cat.ativo ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{cat.ativo ? 'Ativa' : 'Oculta'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Excluir a categoria "${cat.titulo}"?`)) {
                          updateConfig((p) => ({
                            ...p,
                            categorias: p.categorias.filter((_, i) => i !== idx),
                          }))
                        }
                      }}
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex gap-3.5 items-start">
                  <div className="w-24 h-24 rounded-xl bg-[#080808] border border-zinc-800 overflow-hidden flex-shrink-0 flex items-center justify-center">
                    {cat.imagem ? (
                      <img
                        src={resolveMediaUrl(cat.imagem)}
                        alt={cat.titulo}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-zinc-700" />
                    )}
                  </div>

                  <div className="flex-1 space-y-2 min-w-0">
                    <label className="label mb-0">Imagem da categoria</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        className="input py-1.5 text-xs flex-1"
                        placeholder="/storage/... ou URL"
                        value={cat.imagem}
                        onChange={(e) => {
                          const val = e.target.value
                          updateConfig((p) => ({
                            ...p,
                            categorias: p.categorias.map((c, i) =>
                              i === idx ? { ...c, imagem: val } : c
                            ),
                          }))
                        }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          triggerQuickUpload('categoria', (url) =>
                            updateConfig((p) => ({
                              ...p,
                              categorias: p.categorias.map((c, i) =>
                                i === idx ? { ...c, imagem: url } : c
                              ),
                            }))
                          )
                        }
                        title="Enviar imagem"
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#FFC400]" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPicker({
                            categoria: 'categoria',
                            currentUrl: cat.imagem,
                            onSelect: (url) =>
                              updateConfig((p) => ({
                                ...p,
                                categorias: p.categorias.map((c, i) =>
                                  i === idx ? { ...c, imagem: url } : c
                                ),
                              })),
                          })
                        }
                        title="Escolher da biblioteca"
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label">Título</label>
                    <input
                      type="text"
                      className="input py-2 text-xs"
                      value={cat.titulo}
                      onChange={(e) => {
                        const val = e.target.value
                        updateConfig((p) => ({
                          ...p,
                          categorias: p.categorias.map((c, i) =>
                            i === idx ? { ...c, titulo: val } : c
                          ),
                        }))
                      }}
                    />
                  </div>
                  <div>
                    <label className="label">Link de destino</label>
                    <input
                      type="text"
                      className="input py-2 text-xs"
                      placeholder="/portfolio?categoria=..."
                      value={cat.link}
                      onChange={(e) => {
                        const val = e.target.value
                        updateConfig((p) => ({
                          ...p,
                          categorias: p.categorias.map((c, i) =>
                            i === idx ? { ...c, link: val } : c
                          ),
                        }))
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Descrição</label>
                  <input
                    type="text"
                    className="input py-2 text-xs"
                    value={cat.descricao}
                    onChange={(e) => {
                      const val = e.target.value
                      updateConfig((p) => ({
                        ...p,
                        categorias: p.categorias.map((c, i) =>
                          i === idx ? { ...c, descricao: val } : c
                        ),
                      }))
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 4: CONFIGURAÇÕES GERAIS & SEO
      ══════════════════════════════════════════════════════════════════ */}
      {tab === 'geral' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Marca & Logomarca */}
          <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Identidade, Logomarca & Favicon
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Nome da empresa</label>
                <input
                  type="text"
                  className="input"
                  value={config.geral.empresa_nome}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, empresa_nome: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className="label">Subtítulo da marca</label>
                <input
                  type="text"
                  className="input"
                  value={config.geral.empresa_subtitulo}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, empresa_subtitulo: e.target.value },
                    }))
                  }
                />
              </div>
            </div>

            {/* Logomarca */}
            <div className="p-3.5 rounded-xl bg-[#080808] border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-zinc-300">Logomarca</span>
                <button
                  type="button"
                  onClick={() =>
                    updateConfig((p) => ({
                      ...p,
                      geral: {
                        ...p.geral,
                        logo_url: '/logo.svg',
                        mostrar_texto_logo: true,
                      },
                    }))
                  }
                  className="text-[11px] font-semibold text-[#FFC400] hover:underline"
                >
                  Restaurar logo oficial
                </button>
              </div>

              <div className="flex items-center gap-4">
                <div className="h-16 px-4 rounded-xl bg-[#111113] border border-zinc-800 flex items-center justify-center">
                  <img
                    src={resolveMediaUrl(config.geral.logo_url || '/logo.svg')}
                    alt="Logo atual"
                    className="h-11 w-auto object-contain"
                  />
                </div>
                <div className="flex-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      triggerQuickUpload('branding', (url) =>
                        updateConfig((p) => ({
                          ...p,
                          geral: { ...p.geral, logo_url: url },
                        }))
                      )
                    }
                    className="btn-secondary text-xs py-2 px-3"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#FFC400]" />
                    <span>Enviar nova logo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPicker({
                        categoria: 'branding',
                        currentUrl: config.geral.logo_url,
                        onSelect: (url) =>
                          updateConfig((p) => ({
                            ...p,
                            geral: { ...p.geral, logo_url: url },
                          })),
                      })
                    }
                    className="btn-secondary text-xs py-2 px-3"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Biblioteca</span>
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.geral.mostrar_texto_logo}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, mostrar_texto_logo: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-[#FFC400]"
                />
                <span>Exibir nome da marca ao lado do símbolo oficial</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="label">
                    Tamanho Logo Desktop ({config.geral.logo_tamanho_desktop}px)
                  </label>
                  <input
                    type="range"
                    min={36}
                    max={150}
                    value={config.geral.logo_tamanho_desktop}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        geral: { ...p.geral, logo_tamanho_desktop: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#FFC400]"
                  />
                </div>
                <div>
                  <label className="label">
                    Tamanho Logo Celular ({config.geral.logo_tamanho_mobile}px)
                  </label>
                  <input
                    type="range"
                    min={28}
                    max={120}
                    value={config.geral.logo_tamanho_mobile}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        geral: { ...p.geral, logo_tamanho_mobile: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#FFC400]"
                  />
                </div>
              </div>
            </div>

            {/* Favicon */}
            <div className="space-y-1.5">
              <label className="label">Favicon do Site</label>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-lg bg-[#080808] border border-zinc-800 flex items-center justify-center p-1.5">
                  <img
                    src={resolveMediaUrl(config.geral.favicon_url || '/favicon.png')}
                    alt="Favicon"
                    className="w-full h-full object-contain"
                  />
                </div>
                <input
                  type="text"
                  className="input py-2 text-xs flex-1"
                  value={config.geral.favicon_url}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, favicon_url: e.target.value },
                    }))
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    triggerQuickUpload('favicon', (url) =>
                      updateConfig((p) => ({
                        ...p,
                        geral: { ...p.geral, favicon_url: url },
                      }))
                    )
                  }
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <Upload className="w-3.5 h-3.5 text-[#FFC400]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPicker({
                      categoria: 'favicon',
                      currentUrl: config.geral.favicon_url,
                      onSelect: (url) =>
                        updateConfig((p) => ({
                          ...p,
                          geral: { ...p.geral, favicon_url: url },
                        })),
                    })
                  }
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Cores principais */}
            <div className="pt-2 border-t border-zinc-800 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#FFC400]" />
                Cores Principais
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ['cor_fundo', 'Fundo'],
                    ['cor_primaria', 'Amarelo'],
                    ['cor_texto', 'Textos'],
                    ['cor_card', 'Cards'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="label">{label}</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={config.geral[field]}
                        onChange={(e) =>
                          updateConfig((p) => ({
                            ...p,
                            geral: { ...p.geral, [field]: e.target.value.toUpperCase() },
                          }))
                        }
                        className="w-9 h-9 rounded-lg border border-zinc-700 bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        className="input py-1.5 px-2 text-xs font-mono"
                        value={config.geral[field]}
                        onChange={(e) =>
                          updateConfig((p) => ({
                            ...p,
                            geral: { ...p.geral, [field]: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Rodapé, Endereço & SEO */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Rodapé, Endereço & Atendimento
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Endereço comercial</label>
                  <input
                    type="text"
                    className="input"
                    value={config.geral.endereco_comercial}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        geral: { ...p.geral, endereco_comercial: e.target.value },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="label">Horário de atendimento</label>
                  <input
                    type="text"
                    className="input"
                    value={config.geral.horario_atendimento}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        geral: { ...p.geral, horario_atendimento: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>

              <div>
                <label className="label">Descrição institucional do rodapé</label>
                <textarea
                  className="textarea"
                  value={config.geral.rodape_texto}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, rodape_texto: e.target.value },
                    }))
                  }
                />
              </div>

              <div>
                <label className="label">Texto de direitos reservados</label>
                <input
                  type="text"
                  className="input"
                  value={config.geral.rodape_direitos}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, rodape_direitos: e.target.value },
                    }))
                  }
                />
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                SEO & Compartilhamento Social
              </h2>

              <div>
                <label className="label">Título SEO (aba do navegador e Google)</label>
                <input
                  type="text"
                  className="input"
                  value={config.geral.seo_titulo}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, seo_titulo: e.target.value },
                    }))
                  }
                />
              </div>

              <div>
                <label className="label">Descrição SEO</label>
                <textarea
                  className="textarea"
                  value={config.geral.seo_descricao}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      geral: { ...p.geral, seo_descricao: e.target.value },
                    }))
                  }
                />
              </div>

              <div>
                <label className="label">Imagem de compartilhamento (og:image)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    className="input py-2 text-xs flex-1"
                    value={config.geral.seo_imagem}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        geral: { ...p.geral, seo_imagem: e.target.value },
                      }))
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      triggerQuickUpload('branding', (url) =>
                        updateConfig((p) => ({
                          ...p,
                          geral: { ...p.geral, seo_imagem: url },
                        }))
                      )
                    }
                    className="btn-secondary px-3 py-2 text-xs"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#FFC400]" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPicker({
                        categoria: 'branding',
                        currentUrl: config.geral.seo_imagem,
                        onSelect: (url) =>
                          updateConfig((p) => ({
                            ...p,
                            geral: { ...p.geral, seo_imagem: url },
                          })),
                      })
                    }
                    className="btn-secondary px-3 py-2 text-xs"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
                {config.geral.seo_imagem && (
                  <div className="mt-2 w-48 aspect-video rounded-lg overflow-hidden border border-zinc-800 bg-[#080808]">
                    <img
                      src={resolveMediaUrl(config.geral.seo_imagem)}
                      alt="Preview og:image"
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          TAB 5: BIBLIOTECA DE IMAGENS
      ══════════════════════════════════════════════════════════════════ */}
      {tab === 'midias' && (
        <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5">
          <MediaLibraryPanel onReplacedUrl={handleReplacedMediaUrl} />
        </div>
      )}

      {/* Modal Picker da Biblioteca */}
      <MediaPickerModal
        open={Boolean(picker)}
        onClose={() => setPicker(null)}
        currentUrl={picker?.currentUrl}
        defaultCategoria={picker?.categoria ?? 'geral'}
        onReplacedUrl={handleReplacedMediaUrl}
        onSelect={(url) => {
          picker?.onSelect(url)
          setPicker(null)
        }}
      />

      {/* Modal Pré-visualização Desktop / Celular / 320px */}
      <LandingPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        config={config}
      />
    </div>
  )
}

