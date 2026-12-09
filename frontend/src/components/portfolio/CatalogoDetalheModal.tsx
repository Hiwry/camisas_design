import { useEffect, useMemo, useRef, useState } from 'react'
import { catalogoSolicitacoesService, LandingConfig, PortfolioItem } from '@/services/api'
import {
  calcularFaixaSublimacao,
  CatalogoModeloMockupMeta,
  formatarMoeda,
  formatarReferencia,
  getServicoLabelCatalogo,
  isSublimacaoTotal,
  resolverWhatsappUrl,
  TABELA_SUBLIMACAO_TOTAL,
  TAMANHOS_CATALOGO,
  TECIDOS_CATALOGO,
} from '@/lib/catalogoConfig'
import { CamisaMockupSvg } from './CatalogoCamisaPreview'
import { resolveMediaUrl } from '@/lib/url'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  Share2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

interface CatalogoDetalheModalProps {
  item: PortfolioItem & { mockupMeta?: CatalogoModeloMockupMeta }
  isFavorito: boolean
  onToggleFavorito: (item: PortfolioItem) => void
  onClose: () => void
  landingConfig?: LandingConfig
  onCriarPedidoComEstilo?: (item: PortfolioItem) => void
}

function WhatsappMonocromaticoIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      <path
        d="M16 3C8.82 3 3 8.82 3 16c0 2.46.69 4.76 1.88 6.72L3.3 28.7l6.15-1.54A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 10.9c-.3-.65-.6-.66-.88-.67h-.75c-.26 0-.68.1-1.04.48-.36.38-1.36 1.33-1.36 3.24 0 1.91 1.39 3.76 1.58 4.02.2.26 2.68 4.3 6.62 5.85 3.27 1.29 3.94 1.03 4.65.97.71-.06 2.3-.94 2.62-1.85.32-.9.32-1.68.22-1.84-.1-.16-.36-.26-.75-.45-.39-.2-2.3-1.13-2.66-1.26-.36-.13-.62-.2-.88.2-.26.39-1 1.26-1.23 1.52-.23.26-.45.29-.84.1-.39-.2-1.65-.61-3.14-1.94-1.16-1.03-1.94-2.31-2.17-2.7-.23-.39-.02-.6.17-.79.18-.17.39-.45.58-.68.2-.23.26-.39.39-.65.13-.26.06-.49-.03-.68-.1-.2-.85-2.11-1.18-2.85Z"
        fill="currentColor"
      />
    </svg>
  )
}

interface SlideGaleria {
  label: string
  url?: string
  side?: 'front' | 'back' | 'detail'
}

export default function CatalogoDetalheModal({
  item,
  isFavorito,
  onToggleFavorito,
  onClose,
  landingConfig,
  onCriarPedidoComEstilo,
}: CatalogoDetalheModalProps) {
  const logoInputRef = useRef<HTMLInputElement>(null)
  const referencia = formatarReferencia(item.id)
  const sublimacaoTotal = isSublimacaoTotal(item)
  const servicoLabel = getServicoLabelCatalogo(item.servico, item.tecnica)

  // Galeria com Frente, Costas e Detalhes
  const slides = useMemo<SlideGaleria[]>(() => {
    const urlsRaw: string[] = []
    if (item.imagem_principal) urlsRaw.push(resolveMediaUrl(item.imagem_principal))
    if (Array.isArray(item.galeria)) {
      item.galeria.forEach((u) => {
        if (typeof u === 'string' && u.trim()) {
          const resolved = resolveMediaUrl(u)
          if (!urlsRaw.includes(resolved)) urlsRaw.push(resolved)
        }
      })
    }

    if (urlsRaw.length >= 3) {
      return urlsRaw.map((url, idx) => ({
        label: idx === 0 ? 'Frente' : idx === 1 ? 'Costas' : `Detalhes ${idx > 2 ? idx - 1 : ''}`.trim(),
        url,
      }))
    }
    if (urlsRaw.length === 2) {
      return [
        { label: 'Frente', url: urlsRaw[0] },
        { label: 'Costas', url: urlsRaw[1] },
        { label: 'Detalhes', url: urlsRaw[0], side: 'detail' },
      ]
    }
    if (urlsRaw.length === 1) {
      return [
        { label: 'Frente', url: urlsRaw[0] },
        { label: 'Detalhes', url: urlsRaw[0], side: 'detail' },
      ]
    }
    return [
      { label: 'Frente', side: 'front' },
      { label: 'Costas', side: 'back' },
      { label: 'Detalhes', side: 'detail' },
    ]
  }, [item])

  const [slideIdx, setSlideIdx] = useState(0)
  const [quantidade, setQuantidade] = useState<number>(30)
  const [tecidoSelecionado, setTecidoSelecionado] = useState<string>(() => {
    const base = item.tecido || ''
    return base || TECIDOS_CATALOGO[0]
  })
  const [tamanhosSelecionados, setTamanhosSelecionados] = useState<string[]>(['M', 'G'])
  const [nomePersonalizado, setNomePersonalizado] = useState('')
  const [numeroPersonalizado, setNumeroPersonalizado] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [logoNome, setLogoNome] = useState<string>('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string>('')
  const [copiouLink, setCopiouLink] = useState(false)
  const [abrirEnvioSistema, setAbrirEnvioSistema] = useState(false)
  const [cliNome, setCliNome] = useState('')
  const [cliWhats, setCliWhats] = useState('')
  const [cliEmail, setCliEmail] = useState('')
  const [enviandoSolicitacao, setEnviandoSolicitacao] = useState(false)

  const tecidosDisponiveis = useMemo(() => {
    const list = [...TECIDOS_CATALOGO]
    if (item.tecido && !list.some((t) => t.toLowerCase() === item.tecido!.toLowerCase())) {
      list.unshift(item.tecido)
    }
    return list
  }, [item.tecido])

  const faixaAtual = useMemo(() => calcularFaixaSublimacao(quantidade), [quantidade])
  const valorUnitario = sublimacaoTotal ? faixaAtual.precoUnitario : null
  const valorTotal = valorUnitario !== null ? valorUnitario * Math.max(1, quantidade) : null

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && slides.length > 1) {
        setSlideIdx((p) => (p > 0 ? p - 1 : slides.length - 1))
      }
      if (e.key === 'ArrowRight' && slides.length > 1) {
        setSlideIdx((p) => (p < slides.length - 1 ? p + 1 : 0))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [slides.length, onClose])

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview)
    }
  }, [logoPreview])

  function handleToggleTamanho(tam: string) {
    setTamanhosSelecionados((prev) =>
      prev.includes(tam) ? (prev.length > 1 ? prev.filter((t) => t !== tam) : prev) : [...prev, tam]
    )
  }

  function handleSelecionarLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (logoPreview) URL.revokeObjectURL(logoPreview)
    setLogoNome(file.name)
    setLogoFile(file)
    if (file.type.startsWith('image/')) {
      setLogoPreview(URL.createObjectURL(file))
    } else {
      setLogoPreview('')
    }
    toast.success(`Logomarca "${file.name}" anexada à solicitação!`)
  }

  function handleCopiarLink() {
    const url = `${window.location.origin}/catalogo?item=${item.id}`
    navigator.clipboard.writeText(url)
    setCopiouLink(true)
    toast.success('Link do modelo copiado!')
    setTimeout(() => setCopiouLink(false), 2000)
  }

  async function handleEnviarSolicitacaoSistema(e: React.FormEvent) {
    e.preventDefault()
    if (!cliNome.trim() || !cliWhats.trim()) {
      toast.error('Informe seu nome e WhatsApp para enviar a solicitação.')
      return
    }
    setEnviandoSolicitacao(true)
    try {
      const fd = new FormData()
      fd.append('referencia_modelo', referencia)
      fd.append('portfolio_item_id', String(item.id))
      fd.append('nome_produto', item.titulo)
      if (item.imagem_principal) fd.append('imagem_url', resolveMediaUrl(item.imagem_principal))
      fd.append('servico', sublimacaoTotal ? 'sublimacao_total' : (item.servico || 'sublimacao_total'))
      fd.append('tecido', tecidoSelecionado)
      fd.append('quantidade', String(quantidade))
      fd.append('tamanhos', JSON.stringify(tamanhosSelecionados))
      if (nomePersonalizado.trim() || numeroPersonalizado.trim()) {
        fd.append('personalizacoes', JSON.stringify([{ nome: nomePersonalizado.trim(), numero: numeroPersonalizado.trim(), tamanho: tamanhosSelecionados[0] || 'M' }]))
      }
      if (observacoes.trim()) fd.append('observacoes', observacoes.trim())
      fd.append('cliente_nome', cliNome.trim())
      fd.append('cliente_whatsapp', cliWhats.trim())
      if (cliEmail.trim()) fd.append('cliente_email', cliEmail.trim())
      if (logoFile) fd.append('arquivos[]', logoFile)

      await catalogoSolicitacoesService.enviarPublico(fd)
      toast.success('Solicitação registrada! Nossa equipe vai preparar seu orçamento.')
      setAbrirEnvioSistema(false)
    } catch {
      toast.error('Não foi possível registrar no momento. Tente via WhatsApp.')
    } finally {
      setEnviandoSolicitacao(false)
    }
  }

  function handleSolicitarOrcamentoWhatsApp() {
    const linhas = [
      `Olá! Gostaria de solicitar um orçamento para o modelo abaixo:`,
      ``,
      `*Modelo:* ${item.titulo} (${referencia})`,
      `*Serviço:* ${servicoLabel}`,
      `*Quantidade:* ${quantidade} ${quantidade === 1 ? 'peça' : 'peças'}`,
      `*Tecido:* ${tecidoSelecionado}`,
      `*Tamanhos:* ${tamanhosSelecionados.join(', ')}`,
    ]

    if (nomePersonalizado.trim()) {
      linhas.push(`*Nome personalizado:* ${nomePersonalizado.trim()}`)
    }
    if (numeroPersonalizado.trim()) {
      linhas.push(`*Número:* ${numeroPersonalizado.trim()}`)
    }
    if (logoNome) {
      linhas.push(`*Logomarca selecionada:* ${logoNome} (enviarei o arquivo aqui na conversa)`)
    }
    if (observacoes.trim()) {
      linhas.push(`*Observações:* ${observacoes.trim()}`)
    }
    if (sublimacaoTotal) {
      if (valorUnitario !== null && valorTotal !== null) {
        linhas.push(`*Valor unitário estimado:* ${formatarMoeda(valorUnitario)}`)
        linhas.push(`*Total estimado:* ${formatarMoeda(valorTotal)}`)
      } else {
        linhas.push(`*Faixa:* Acima de 50 peças (sob consulta)`)
      }
    }

    const url = resolverWhatsappUrl(landingConfig, linhas.join('\n'))
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const mockupMeta: CatalogoModeloMockupMeta = item.mockupMeta ?? {
    primaryColor: item.cores?.[0] || '#1D4ED8',
    secondaryColor: item.cores?.[1] || '#FFFFFF',
    accentColor: item.cores?.[2] || '#FFC400',
    pattern: 'stripe',
    backNumber: '10',
  }

  const slideAtual = slides[slideIdx] || slides[0]

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="relative w-full sm:max-w-5xl h-[94vh] sm:h-auto sm:max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border overflow-hidden shadow-2xl"
        style={{ background: '#0B0B0B', borderColor: '#262626' }}
      >
        {/* Barra Superior */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#222222] bg-[#111111]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-1.5 -ml-1 rounded-lg text-zinc-300 hover:text-white hover:bg-[#1E1E1E]"
              aria-label="Voltar"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#1D1D1D] text-[#FFC400] border border-[#2C2C2C] flex-shrink-0">
              {referencia}
            </span>
            <h2 className="text-sm sm:text-base font-extrabold text-white truncate font-display">
              {item.titulo}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleCopiarLink}
              className="p-2 rounded-lg bg-[#171717] hover:bg-[#222222] text-zinc-300 hover:text-white border border-[#262626] transition-colors"
              title="Compartilhar modelo"
            >
              {copiouLink ? <Check className="w-4 h-4 text-[#FFC400]" /> : <Share2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorito(item)}
              className={clsx(
                'p-2 rounded-lg border transition-colors',
                isFavorito
                  ? 'bg-[#FFC400]/15 border-[#FFC400]/50 text-[#FFC400]'
                  : 'bg-[#171717] hover:bg-[#222222] border-[#262626] text-zinc-300 hover:text-white'
              )}
              title={isFavorito ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
            >
              <Heart className={clsx('w-4 h-4', isFavorito && 'fill-[#FFC400]')} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:flex p-2 rounded-lg bg-[#171717] hover:bg-[#222222] text-zinc-400 hover:text-white border border-[#262626] transition-colors"
              title="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Conteúdo Rolável */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#1F1F1F]">
          {/* Coluna Esquerda: Galeria Frente / Costas / Detalhes */}
          <div className="lg:col-span-6 min-w-0 p-4 sm:p-6 flex flex-col gap-4 bg-[#0D0D0D]">
            <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#EFEFEF] border border-[#262626] flex items-center justify-center">
              {slideAtual.url ? (
                <img
                  src={slideAtual.url}
                  alt={`${item.titulo} - ${slideAtual.label}`}
                  className={clsx(
                    'w-full h-full object-contain p-3 transition-transform duration-300',
                    slideAtual.side === 'detail' && 'scale-125'
                  )}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-4">
                  <CamisaMockupSvg
                    meta={mockupMeta}
                    side={slideAtual.side === 'back' ? 'back' : 'front'}
                    className={clsx(
                      'w-full h-full max-h-[300px] transition-transform duration-300',
                      slideAtual.side === 'detail' && 'scale-125'
                    )}
                  />
                </div>
              )}

              <span className="absolute top-3 left-3 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-black/75 text-white">
                {slideAtual.label}
              </span>

              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((p) => (p > 0 ? p - 1 : slides.length - 1))}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 hover:bg-black text-white border border-white/15 transition-transform hover:scale-105"
                    aria-label="Imagem anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((p) => (p < slides.length - 1 ? p + 1 : 0))}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 hover:bg-black text-white border border-white/15 transition-transform hover:scale-105"
                    aria-label="Próxima imagem"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {/* Miniaturas Frente / Costas / Detalhes */}
            <div className="grid grid-cols-3 gap-2.5">
              {slides.slice(0, 3).map((sl, idx) => (
                <button
                  key={`${sl.label}-${idx}`}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className={clsx(
                    'flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all bg-[#171717]',
                    slideIdx === idx
                      ? 'border-[#FFC400] ring-1 ring-[#FFC400]/40'
                      : 'border-[#262626] opacity-75 hover:opacity-100'
                  )}
                >
                  <div className="w-full h-14 sm:h-16 rounded-lg overflow-hidden bg-[#EFEFEF] flex items-center justify-center">
                    {sl.url ? (
                      <img
                        src={sl.url}
                        alt={sl.label}
                        className={clsx('w-full h-full object-contain p-1', sl.side === 'detail' && 'scale-125')}
                      />
                    ) : (
                      <CamisaMockupSvg
                        meta={mockupMeta}
                        side={sl.side === 'back' ? 'back' : 'front'}
                        className={clsx('w-full h-full p-0.5', sl.side === 'detail' && 'scale-125')}
                        showShadow={false}
                      />
                    )}
                  </div>
                  <span
                    className={clsx(
                      'text-[11px] font-semibold',
                      slideIdx === idx ? 'text-[#FFC400]' : 'text-zinc-400'
                    )}
                  >
                    {sl.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Descrição e Especificações */}
            <div className="rounded-xl border border-[#242424] bg-[#141414] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFC400]">
                  {servicoLabel}
                </span>
                <span className="text-[11px] text-zinc-400 font-medium">Ref. {referencia}</span>
              </div>
              <h3 className="text-lg font-extrabold text-white font-display">{item.titulo}</h3>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                {item.descricao ||
                  item.subtitulo ||
                  'Modelo personalizado produzido com alto padrão de estamparia, cores fiéis e acabamento profissional para equipes, empresas e eventos.'}
              </p>
            </div>
          </div>

          {/* Coluna Direita: Personalização, Tabela de Preços e Ações */}
          <div className="lg:col-span-6 min-w-0 p-4 sm:p-6 flex flex-col gap-4 bg-[#0B0B0B]">
            {/* Quantidade + Tecido */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5 rounded-xl border border-[#262626] bg-[#171717] p-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  Quantidade
                </label>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 rounded-lg bg-[#0F0F0F] border border-[#2A2A2A] text-white hover:border-[#FFC400] flex items-center justify-center transition-colors"
                    aria-label="Diminuir quantidade"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={quantidade}
                    onChange={(e) => setQuantidade(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-16 text-center bg-transparent text-base font-extrabold text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantidade((q) => q + 1)}
                    className="w-9 h-9 rounded-lg bg-[#0F0F0F] border border-[#2A2A2A] text-white hover:border-[#FFC400] flex items-center justify-center transition-colors"
                    aria-label="Aumentar quantidade"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="sm:col-span-7 rounded-xl border border-[#262626] bg-[#171717] p-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  Tecido
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {tecidosDisponiveis.slice(0, 4).map((tec) => {
                    const ativo = tecidoSelecionado === tec
                    return (
                      <button
                        key={tec}
                        type="button"
                        onClick={() => setTecidoSelecionado(tec)}
                        className={clsx(
                          'px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all border',
                          ativo
                            ? 'bg-[#FFC400] text-black border-[#FFC400]'
                            : 'bg-[#101010] text-zinc-300 border-[#2A2A2A] hover:border-zinc-500'
                        )}
                      >
                        {tec}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Seleção de Tamanhos */}
            <div className="rounded-xl border border-[#262626] bg-[#171717] p-3">
              <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Tamanhos
                </label>
                <span className="text-[11px] text-zinc-400">
                  Selecionados: <strong className="text-white">{tamanhosSelecionados.join(', ')}</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TAMANHOS_CATALOGO.map((tam) => {
                  const ativo = tamanhosSelecionados.includes(tam)
                  return (
                    <button
                      key={tam}
                      type="button"
                      onClick={() => handleToggleTamanho(tam)}
                      className={clsx(
                        'min-w-[42px] px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all',
                        ativo
                          ? 'bg-[#FFC400] text-black border-[#FFC400]'
                          : 'bg-[#101010] text-zinc-300 border-[#2A2A2A] hover:border-zinc-500'
                      )}
                    >
                      {tam}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Campos de Personalização + Upload de Logomarca */}
            <div className="rounded-xl border border-[#262626] bg-[#171717] p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-8">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Nome personalizado
                  </label>
                  <input
                    type="text"
                    value={nomePersonalizado}
                    onChange={(e) => setNomePersonalizado(e.target.value)}
                    placeholder="Ex: SILVA"
                    className="w-full rounded-lg px-3 py-2 text-xs sm:text-sm bg-[#101010] border border-[#2A2A2A] text-white placeholder:text-zinc-600 outline-none focus:border-[#FFC400]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Número
                  </label>
                  <input
                    type="text"
                    value={numeroPersonalizado}
                    onChange={(e) => setNumeroPersonalizado(e.target.value)}
                    placeholder="Ex: 10"
                    className="w-full rounded-lg px-3 py-2 text-xs sm:text-sm bg-[#101010] border border-[#2A2A2A] text-white placeholder:text-zinc-600 outline-none focus:border-[#FFC400]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-7">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Observações
                  </label>
                  <input
                    type="text"
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Cores, patrocínios ou detalhes extras..."
                    className="w-full rounded-lg px-3 py-2 text-xs sm:text-sm bg-[#101010] border border-[#2A2A2A] text-white placeholder:text-zinc-600 outline-none focus:border-[#FFC400]"
                  />
                </div>

                <div className="sm:col-span-5">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*,.pdf,.cdr,.ai,.svg"
                    onChange={handleSelecionarLogo}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border border-[#3A3A3A] bg-[#121212] hover:border-[#FFC400] text-zinc-200 hover:text-[#FFC400] transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span className="truncate">{logoNome || 'Enviar logomarca'}</span>
                  </button>
                </div>
              </div>

              {logoNome && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#101010] border border-[#2A2A2A] text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {logoPreview && (
                      <img src={logoPreview} alt="Prévia da logo" className="w-6 h-6 rounded object-contain bg-white/10" />
                    )}
                    <span className="text-zinc-300 truncate">{logoNome}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLogoNome('')
                      if (logoPreview) URL.revokeObjectURL(logoPreview)
                      setLogoPreview('')
                    }}
                    className="text-zinc-500 hover:text-white text-[11px]"
                  >
                    Remover
                  </button>
                </div>
              )}
            </div>

            {/* Tabela de Preços por Quantidade (Sublimação total) */}
            {sublimacaoTotal ? (
              <div className="rounded-xl border border-[#262626] bg-[#171717] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Tabela de preços — Sublimação total
                  </span>
                  <span className="text-[11px] text-zinc-400">Fazemos até 1 unidade</span>
                </div>

                <div className="divide-y divide-[#242424] rounded-lg border border-[#242424] overflow-hidden bg-[#111111]">
                  {TABELA_SUBLIMACAO_TOTAL.map((faixa) => {
                    const ativa = faixaAtual.id === faixa.id
                    return (
                      <div
                        key={faixa.id}
                        className={clsx(
                          'flex items-center justify-between px-3 py-2 text-xs transition-colors',
                          ativa ? 'bg-[#FFC400]/12 text-[#FFC400] font-bold' : 'text-zinc-300'
                        )}
                      >
                        <span>{faixa.label}:</span>
                        <span className={ativa ? 'text-[#FFC400]' : 'text-white font-semibold'}>
                          {faixa.textoPreco}
                        </span>
                      </div>
                    )
                  })}
                </div>

                {/* Resumo Unitário & Total Estimado */}
                <div className="flex items-center justify-between pt-1.5 border-t border-[#262626] text-xs sm:text-sm">
                  <div>
                    <span className="text-zinc-400 block text-[11px]">Valor unitário</span>
                    <span className="font-extrabold text-white">
                      {valorUnitario !== null ? formatarMoeda(valorUnitario) : 'Sob consulta'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-zinc-400 block text-[11px]">
                      Total estimado ({quantidade} {quantidade === 1 ? 'peça' : 'peças'})
                    </span>
                    <span className="text-base sm:text-lg font-black text-[#FFC400] font-display">
                      {valorTotal !== null ? formatarMoeda(valorTotal) : 'Sob consulta'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#262626] bg-[#171717] p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Orçamento personalizado ({servicoLabel})
                  </span>
                  <span className="text-xs text-zinc-300">
                    Valores calculados conforme quantidade, tecido e aplicação da arte.
                  </span>
                </div>
                <span className="text-xs font-extrabold text-[#FFC400] uppercase whitespace-nowrap ml-3">
                  Sob consulta
                </span>
              </div>
            )}

            {/* Botões Principais */}
            <div className="space-y-2.5 pt-1 mt-auto">
              {onCriarPedidoComEstilo && (
                <button
                  type="button"
                  onClick={() => onCriarPedidoComEstilo(item)}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 bg-[#1D1D1D] hover:bg-[#262626] text-white border border-[#333333] transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#FFC400]" />
                  Criar pedido interno com este modelo
                </button>
              )}

              <button
                type="button"
                onClick={handleSolicitarOrcamentoWhatsApp}
                className="w-full py-3.5 px-5 rounded-xl text-sm font-black flex items-center justify-center gap-2.5 bg-[#FFC400] hover:bg-[#FFD033] text-black shadow-lg shadow-[#FFC400]/15 transition-all active:scale-[0.99] font-display"
              >
                <WhatsappMonocromaticoIcon className="w-5 h-5 text-black" />
                <span>Solicitar orçamento pelo WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => setAbrirEnvioSistema((v) => !v)}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border border-[#FFC400]/40 bg-[#FFC400]/10 text-[#FFC400] hover:bg-[#FFC400]/20 transition-colors"
              >
                <span>{abrirEnvioSistema ? 'Fechar formulário de solicitação' : 'Enviar solicitação direta para orçamento'}</span>
              </button>

              {abrirEnvioSistema && (
                <form onSubmit={handleEnviarSolicitacaoSistema} className="rounded-xl border border-[#2C2C2C] bg-[#141414] p-3 space-y-2 text-xs">
                  <input
                    required
                    value={cliNome}
                    onChange={(e) => setCliNome(e.target.value)}
                    placeholder="Seu nome / empresa *"
                    className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-white outline-none focus:border-[#FFC400]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      required
                      value={cliWhats}
                      onChange={(e) => setCliWhats(e.target.value)}
                      placeholder="WhatsApp com DDD *"
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-white outline-none focus:border-[#FFC400]"
                    />
                    <input
                      type="email"
                      value={cliEmail}
                      onChange={(e) => setCliEmail(e.target.value)}
                      placeholder="E-mail (opcional)"
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={enviandoSolicitacao}
                    className="w-full py-2 rounded-lg bg-[#FFC400] text-black font-bold hover:bg-[#FFD033] disabled:opacity-50"
                  >
                    {enviandoSolicitacao ? 'Enviando...' : 'Confirmar Envio de Solicitação'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => onToggleFavorito(item)}
                className={clsx(
                  'w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-colors',
                  isFavorito
                    ? 'bg-[#FFC400]/10 border-[#FFC400] text-[#FFC400]'
                    : 'bg-[#171717] hover:bg-[#202020] border-[#2C2C2C] text-zinc-200'
                )}
              >
                <Heart className={clsx('w-4 h-4', isFavorito && 'fill-[#FFC400]')} />
                <span>{isFavorito ? 'Salvo nos favoritos' : 'Salvar nos favoritos'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

