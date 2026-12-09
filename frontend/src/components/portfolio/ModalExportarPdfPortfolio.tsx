import { useMemo, useState } from 'react'
import { PortfolioCategoriaItem, PortfolioItem } from '@/services/api'
import { gerarPdfCatalogo, DadosContatoPdf } from '@/lib/pdfPortfolio'
import { formatarReferenciaProjeto, itemPertenceCategoriaPortfolio } from '@/lib/portfolioConfig'
import { resolveMediaUrl } from '@/lib/url'
import {
  Check,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Loader2,
  QrCode,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

interface Props {
  todosItens: PortfolioItem[]
  categorias?: PortfolioCategoriaItem[]
  logoUrl?: string
  whatsappPadrao?: string
  categoriaAtiva?: string
  servicoAtivo?: string
  onClose: () => void
}

export default function ModalExportarPdfPortfolio({
  todosItens,
  categorias = [],
  logoUrl = '/logo.svg',
  whatsappPadrao = '',
  categoriaAtiva = 'todos',
  onClose,
}: Props) {
  const [escopo, setEscopo] = useState<'todos' | 'categoria' | 'destaques' | 'selecionados'>('todos')
  const [categoriaSelecionada, setCategoriaSelecionada] = useState(
    categoriaAtiva !== 'todos' ? categoriaAtiva : categorias[0]?.slug || 'esportivos'
  )
  const [idsSelecionados, setIdsSelecionados] = useState<number[]>(() =>
    todosItens.slice(0, 6).map((i) => i.id)
  )
  const [buscaProjeto, setBuscaProjeto] = useState('')

  // Personalização da capa e layout
  const [tituloCapa, setTituloCapa] = useState('Portfólio Oficial de Projetos & Estampas')
  const [subtituloCapa, setSubtituloCapa] = useState(
    'Design especializado para uniformes esportivos, fardamentos, abadás e marcas'
  )
  const [capaSelo, setCapaSelo] = useState('PORTFÓLIO CRIATIVO • CAMISETA DESIGN')
  const [projetosPorPagina, setProjetosPorPagina] = useState<1 | 2 | 4>(2)
  const [incluirQrCode, setIncluirQrCode] = useState(true)

  // Contato e marca
  const [empresaNome, setEmpresaNome] = useState('Camiseta Design')
  const [whatsapp, setWhatsapp] = useState(whatsappPadrao || '')
  const [instagram, setInstagram] = useState('@camisetadesign_')
  const [siteUrl, setSiteUrl] = useState(() => `${window.location.origin}/portfolio`)
  const [mensagem, setMensagem] = useState(
    'Desenvolvemos estampas profissionais em curvas (CorelDraw & Illustrator), CMYK 300 DPI prontas para produção.'
  )

  const [gerando, setGerando] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [statusTexto, setStatusTexto] = useState('')

  const itensParaExportar = useMemo(() => {
    if (escopo === 'destaques') {
      return todosItens.filter((i) => i.destaque)
    }
    if (escopo === 'categoria') {
      return todosItens.filter((i) =>
        itemPertenceCategoriaPortfolio(i, categoriaSelecionada, categorias)
      )
    }
    if (escopo === 'selecionados') {
      return todosItens.filter((i) => idsSelecionados.includes(i.id))
    }
    return todosItens
  }, [escopo, todosItens, categoriaSelecionada, categorias, idsSelecionados])

  const projetosFiltradosSelecao = useMemo(() => {
    const q = buscaProjeto.trim().toLowerCase()
    if (!q) return todosItens
    return todosItens.filter(
      (i) =>
        i.titulo.toLowerCase().includes(q) ||
        formatarReferenciaProjeto(i).toLowerCase().includes(q) ||
        i.categoria.toLowerCase().includes(q)
    )
  }, [todosItens, buscaProjeto])

  function toggleProjeto(id: number) {
    setIdsSelecionados((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  async function handleGerarPdf() {
    if (itensParaExportar.length === 0) {
      toast.error('Selecione pelo menos um projeto para gerar o PDF.')
      return
    }

    setGerando(true)
    setProgresso(5)
    setStatusTexto('Preparando diagramação sem preços comerciais...')

    try {
      const contato: DadosContatoPdf = {
        empresaNome: empresaNome.trim() || 'Camiseta Design',
        whatsapp: whatsapp.trim() || undefined,
        instagram: instagram.trim() || undefined,
        site: siteUrl.trim() || `${window.location.origin}/portfolio`,
        mensagem: mensagem.trim() || undefined,
      }

      const doc = await gerarPdfCatalogo({
        itens: itensParaExportar,
        titulo: tituloCapa.trim() || 'Portfólio Oficial de Projetos & Estampas',
        subtitulo: subtituloCapa.trim(),
        capaSelo: capaSelo.trim(),
        capaApresentacao: mensagem.trim(),
        logoUrl,
        projetosPorPagina,
        incluirQrCode,
        contato,
        onProgresso: (pct, msg) => {
          setProgresso(pct)
          setStatusTexto(msg)
        },
      })

      const slugNome = empresaNome
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
      doc.save(`portfolio-${slugNome || 'camiseta-design'}-${new Date().getFullYear()}.pdf`)

      toast.success('Portfólio em PDF gerado com sucesso!')
      onClose()
    } catch (err) {
      console.error('Erro ao gerar PDF:', err)
      toast.error('Erro ao processar PDF. Tente novamente.')
    } finally {
      setGerando(false)
      setProgresso(0)
      setStatusTexto('')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (!gerando && e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-[#262626] bg-[#111113] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                Exportar Portfólio em PDF
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                  Sem Preços Comerciais
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-zinc-400">
                Gere um portfólio institucional com logomarca, QR Code do site e projetos selecionados.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={gerando}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white disabled:opacity-30"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* 1. Escopo */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-zinc-200">
              1. Escopo dos Projetos
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'todos', label: 'Completo', sub: `${todosItens.length} projetos`, icon: Layers },
                { id: 'categoria', label: 'Por Categoria', sub: 'Filtrar segmento', icon: Tag },
                { id: 'destaques', label: 'Destaques', sub: `${todosItens.filter((i) => i.destaque).length} itens`, icon: Sparkles },
                { id: 'selecionados', label: 'Selecionar', sub: `${idsSelecionados.length} marcados`, icon: CheckCircle2 },
              ].map((op) => {
                const Icon = op.icon
                const active = escopo === op.id
                return (
                  <button
                    key={op.id}
                    type="button"
                    disabled={gerando}
                    onClick={() => setEscopo(op.id as typeof escopo)}
                    className={clsx(
                      'p-3 rounded-xl border text-left transition-all',
                      active
                        ? 'border-[#FFC400] bg-[#FFC400]/10 text-white'
                        : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold">{op.label}</span>
                      <Icon className="w-3.5 h-3.5 text-[#FFC400]" />
                    </div>
                    <span className="text-[11px] text-zinc-400">{op.sub}</span>
                  </button>
                )
              })}
            </div>

            {escopo === 'categoria' && (
              <div className="pt-2">
                <select
                  value={categoriaSelecionada}
                  onChange={(e) => setCategoriaSelecionada(e.target.value)}
                  className="input text-xs"
                >
                  {categorias.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {escopo === 'selecionados' && (
              <div className="mt-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={buscaProjeto}
                      onChange={(e) => setBuscaProjeto(e.target.value)}
                      placeholder="Buscar projeto ou referência..."
                      className="input pl-8 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIdsSelecionados(todosItens.map((i) => i.id))}
                    className="text-[11px] font-semibold text-[#FFC400] hover:underline px-2"
                  >
                    Marcar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setIdsSelecionados([])}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-white px-2"
                  >
                    Limpar
                  </button>
                </div>

                <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {projetosFiltradosSelecao.map((item) => {
                    const checked = idsSelecionados.includes(item.id)
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleProjeto(item.id)}
                        className={clsx(
                          'flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors',
                          checked
                            ? 'border-[#FFC400]/60 bg-[#FFC400]/10 text-white'
                            : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                        )}
                      >
                        <img
                          src={resolveMediaUrl(item.imagem_principal)}
                          alt={item.titulo}
                          className="w-9 h-9 rounded object-cover flex-shrink-0 bg-black"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="block text-[11px] font-bold truncate">{item.titulo}</span>
                          <span className="block text-[10px] font-mono text-zinc-400">
                            {formatarReferenciaProjeto(item)}
                          </span>
                        </div>
                        <div
                          className={clsx(
                            'w-4 h-4 rounded flex items-center justify-center border flex-shrink-0',
                            checked ? 'bg-[#FFC400] border-[#FFC400] text-black' : 'border-zinc-600'
                          )}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Personalização da Capa e Diagramação */}
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40 space-y-3">
            <span className="text-xs font-bold text-white block">
              2. Capa & Quantidade de Projetos por Página
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Título da Capa
                </label>
                <input
                  type="text"
                  value={tituloCapa}
                  onChange={(e) => setTituloCapa(e.target.value)}
                  className="input text-xs"
                  disabled={gerando}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Projetos por página
                </label>
                <select
                  value={projetosPorPagina}
                  onChange={(e) => setProjetosPorPagina(Number(e.target.value) as 1 | 2 | 4)}
                  className="input text-xs"
                  disabled={gerando}
                >
                  <option value={1}>1 projeto por página (Destaque)</option>
                  <option value={2}>2 projetos por página (Padrão)</option>
                  <option value={4}>4 projetos por página (Grade 2×2)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Subtítulo da Capa
                </label>
                <input
                  type="text"
                  value={subtituloCapa}
                  onChange={(e) => setSubtituloCapa(e.target.value)}
                  className="input text-xs"
                  disabled={gerando}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Selo / Tag Superior
                </label>
                <input
                  type="text"
                  value={capaSelo}
                  onChange={(e) => setCapaSelo(e.target.value)}
                  className="input text-xs"
                  disabled={gerando}
                />
              </div>
            </div>
          </div>

          {/* 3. Contato, Logomarca & QR Code */}
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                3. Logomarca, Contato & QR Code para o Site
              </span>
              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incluirQrCode}
                  onChange={(e) => setIncluirQrCode(e.target.checked)}
                  className="rounded text-[#FFC400]"
                />
                <QrCode className="w-3.5 h-3.5 text-[#FFC400]" />
                <span>Incluir QR Code</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Nome da Empresa
                </label>
                <input
                  type="text"
                  value={empresaNome}
                  onChange={(e) => setEmpresaNome(e.target.value)}
                  className="input text-xs"
                  disabled={gerando}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  WhatsApp
                </label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="(82) 99999-9999"
                  className="input text-xs"
                  disabled={gerando}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Instagram
                </label>
                <input
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  className="input text-xs"
                  disabled={gerando}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  URL do Site (destino do QR Code)
                </label>
                <input
                  type="text"
                  value={siteUrl}
                  onChange={(e) => setSiteUrl(e.target.value)}
                  className="input text-xs"
                  disabled={gerando}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Texto de Apresentação da Capa
                </label>
                <textarea
                  rows={2}
                  value={mensagem}
                  onChange={(e) => setMensagem(e.target.value)}
                  className="textarea text-xs min-h-[56px]"
                  disabled={gerando}
                />
              </div>
            </div>
          </div>

          {gerando && (
            <div className="p-4 rounded-xl border border-[#FFC400]/35 bg-[#FFC400]/10 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#FFC400]" />
                  {statusTexto || 'Gerando PDF...'}
                </span>
                <span className="text-[#FFC400] font-mono">{progresso}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-[#FFC400] transition-all duration-300"
                  style={{ width: `${progresso}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-zinc-800 bg-zinc-900/60">
          <span className="text-xs text-zinc-400">
            <strong className="text-white">{itensParaExportar.length}</strong> projeto(s) incluído(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={gerando}
              className="btn-secondary text-xs py-2 px-4"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleGerarPdf}
              disabled={gerando || itensParaExportar.length === 0}
              className="btn-primary text-xs py-2 px-5 flex items-center gap-2 font-bold"
            >
              <Download className="w-4 h-4" />
              <span>{gerando ? 'Gerando...' : 'Baixar Portfólio PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
