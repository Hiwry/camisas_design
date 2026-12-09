import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  catalogoSolicitacoesService,
  clientesService,
  confeccaoService,
  pedidoModuloService,
  portfolioService,
  PortfolioItem,
  tabelaPrecosService,
} from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { resolveMediaUrl } from '@/lib/url'
import {
  ClienteRegistro,
  EstampaLocalizadaSelecionada,
  FORMAS_PAGAMENTO_LABELS,
  FormaPagamento,
  GradeModelo,
  OrigemPedido,
  PedidoItemForm,
  PersonalizacaoRow,
  PrioridadePedido,
  SERVICOS_LABELS,
  TabelaPrecoServico,
  TipoCliente,
} from '@/types/pedidoModulo'
import GradeTamanhosEditor, { somarGrades } from '@/components/pedido/GradeTamanhosEditor'
import PersonalizacoesEditor from '@/components/pedido/PersonalizacoesEditor'
import ModalCadastroRapidoCliente from '@/components/pedido/ModalCadastroRapidoCliente'
import {
  abrirWhatsappComTexto,
  brlMoney,
  gerarPdfOrcamentoComercial,
  gerarPdfPedidoConfirmado,
  gerarTextoWhatsappPedido,
} from '@/lib/pedidoDocumentos'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Paperclip,
  Plus,
  Save,
  Search,
  Shirt,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'

const TECIDOS_OPCOES = [
  'Dry Fit UV50+',
  'Dry Fit Colmeia',
  'Poliéster Branca',
  'Poliéster Colorida',
  'Poliéster Light',
  'Malha PP',
  'Helanca',
  'Algodão Penteado 30.1',
  'Piquet Algodão',
  'Oxford / Tactel',
]

const ESTAMPAS_LOCALIZADAS_OPCOES: Array<{ variante: EstampaLocalizadaSelecionada['variante']; label: string }> = [
  { variante: 'escudo_peito', label: 'Escudo no peito (R$ 5)' },
  { variante: 'estampa_a4', label: 'Estampa A4 (R$ 10)' },
  { variante: 'escudo_a4', label: 'Escudo + A4 (R$ 15)' },
  { variante: 'a4_frente_costas', label: 'A4 frente e costas (R$ 20)' },
]

function novoItemVazio(): PedidoItemForm {
  return {
    localId: `item_${Date.now()}_${Math.random()}`,
    nome_produto: '',
    servico: 'sublimacao_total',
    tecido: 'Dry Fit UV50+',
    cor: '',
    modelo: 'Tradicional',
    gola: 'Redonda',
    manga: 'Curta',
    incluir_camisa: true,
    tipo_camisa_lisa: 'poliester_branca',
    serigrafia_cores: 1,
    estampas_localizadas: [{ variante: 'escudo_peito', quantidade: 1 }],
    quantidade: 10,
    grades: [{ modelo: 'Tradicional', tamanhos: {} }],
    valor_unitario: 35,
    valor_unitario_calculado: 35,
    preco_manual: false,
    motivo_alteracao_preco: '',
    custo_unitario: 22,
    desconto: 0,
    acrescimo: 0,
    subtotal: 350,
    observacoes: '',
  }
}

export default function PedidoBuilderPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user, isAdmin } = useAuthStore()
  const admin = isAdmin()
  const isEdit = Boolean(id)

  const tipoInicial = searchParams.get('tipo') === 'orcamento' ? 'orcamento' : 'pedido'
  const solicitacaoIdParam = searchParams.get('solicitacao_id')

  // Seções recolhíveis no mobile
  const [secAberta, setSecAberta] = useState<Record<string, boolean>>({
    cliente: true,
    geral: true,
    itens: true,
    pers: false,
    anexos: false,
  })
  const toggleSec = (k: string) => setSecAberta((s) => ({ ...s, [k]: !s[k] }))

  // ── Estado: Cliente ──
  const [buscaCliente, setBuscaCliente] = useState('')
  const [dropdownCliente, setDropdownCliente] = useState(false)
  const [showNovoClienteModal, setShowNovoClienteModal] = useState(false)
  const [clienteId, setClienteId] = useState<number | null>(null)
  const [confeccaoId, setConfeccaoId] = useState<number | null>(null)
  const [clienteNome, setClienteNome] = useState('')
  const [clienteWhatsapp, setClienteWhatsapp] = useState('')
  const [clienteCpfCnpj, setClienteCpfCnpj] = useState('')
  const [clienteEndereco, setClienteEndereco] = useState('')
  const [clienteEmail, setClienteEmail] = useState('')
  const [tipoCliente, setTipoCliente] = useState<TipoCliente>('consumidor_final')

  // ── Estado: Dados Gerais ──
  const [numeroPedido, setNumeroPedido] = useState('')
  const [titulo, setTitulo] = useState('')
  const [dataCriacao, setDataCriacao] = useState(() => new Date().toISOString().slice(0, 10))
  const [prazo, setPrazo] = useState('')
  const [horarioEntrega, setHorarioEntrega] = useState('')
  const [prioridade, setPrioridade] = useState<PrioridadePedido>('normal')
  const [origem, setOrigem] = useState<OrigemPedido>('whatsapp')
  const [atendenteNome, setAtendenteNome] = useState(user?.name || '')
  const [orcamentoValidade, setOrcamentoValidade] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return d.toISOString().slice(0, 10)
  })
  const [observacoes, setObservacoes] = useState('')

  // ── Estado: Itens, Personalizações, Anexos ──
  const [itens, setItens] = useState<PedidoItemForm[]>([novoItemVazio()])
  const [personalizacoes, setPersonalizacoes] = useState<PersonalizacaoRow[]>([])
  const [referencias, setReferencias] = useState<Array<{ url: string; nome: string; categoria?: string; tipo?: string }>>([])
  const [catalogoModalItemIdx, setCatalogoModalItemIdx] = useState<number | null>(null)
  const [buscaCatalogo, setBuscaCatalogo] = useState('')

  // ── Estado: Financeiro ──
  const [descontoTipo, setDescontoTipo] = useState<'valor' | 'percentual'>('valor')
  const [descontoValor, setDescontoValor] = useState<number>(0)
  const [taxaUrgencia, setTaxaUrgencia] = useState<number>(0)
  const [frete, setFrete] = useState<number>(0)
  const [outrosAcrescimos, setOutrosAcrescimos] = useState<number>(0)
  const [despesasAdicionais, setDespesasAdicionais] = useState<number>(0)
  const [entradaPct, setEntradaPct] = useState<number>(50)
  const [entradaManual, setEntradaManual] = useState<number | null>(null)
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix')
  const [registrarEntradaAgora, setRegistrarEntradaAgora] = useState(false)
  const [valorPagoExistente, setValorPagoExistente] = useState(0)
  const [catalogoSolicitacaoId, setCatalogoSolicitacaoId] = useState<number | null>(null)
  const [resumoMobileAberto, setResumoMobileAberto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── Queries ──
  const { data: servicosTabela = [] } = useQuery<TabelaPrecoServico[]>({
    queryKey: ['tabela-precos'],
    queryFn: tabelaPrecosService.listar,
  })

  const { data: clientesSugestoes = [] } = useQuery<ClienteRegistro[]>({
    queryKey: ['clientes-busca', buscaCliente],
    queryFn: () => clientesService.listar(buscaCliente),
    enabled: dropdownCliente,
  })

  const { data: confeccoesRaw } = useQuery({
    queryKey: ['confeccoes-lista'],
    queryFn: () => confeccaoService.listar({ per_page: 200 }),
    enabled: admin,
  })
  const confeccoesList = useMemo(() => {
    if (!confeccoesRaw) return []
    return Array.isArray(confeccoesRaw) ? confeccoesRaw : (confeccoesRaw?.data ?? [])
  }, [confeccoesRaw])

  const { data: portfolioData } = useQuery({
    queryKey: ['portfolio-itens-builder'],
    queryFn: () => portfolioService.listar({}),
  })
  const catalogoItens: PortfolioItem[] = portfolioData?.itens ?? []

  // Carrega pedido existente em modo edição
  const { data: pedidoExistente } = useQuery({
    queryKey: ['pedido-completo', id],
    queryFn: () => pedidoModuloService.buscarCompleto(Number(id)),
    enabled: isEdit,
  })

  // Carrega solicitação do catálogo se ?solicitacao_id=...
  const { data: solicitacaoCatalogo } = useQuery({
    queryKey: ['catalogo-solicitacao', solicitacaoIdParam],
    queryFn: () => catalogoSolicitacoesService.buscar(Number(solicitacaoIdParam)),
    enabled: Boolean(solicitacaoIdParam) && !isEdit,
  })

  useEffect(() => {
    if (!pedidoExistente) return
    setNumeroPedido(pedidoExistente.numero_pedido || `#${pedidoExistente.id}`)
    setTitulo(pedidoExistente.titulo || '')
    setClienteId(pedidoExistente.cliente_id ?? null)
    setConfeccaoId(pedidoExistente.confeccao_id ?? null)
    setClienteNome(pedidoExistente.cliente_nome || '')
    setClienteWhatsapp(pedidoExistente.cliente_whatsapp || '')
    setClienteCpfCnpj(pedidoExistente.cliente_cpf_cnpj || '')
    setClienteEndereco(pedidoExistente.cliente_endereco || '')
    setClienteEmail(pedidoExistente.cliente_email || '')
    setTipoCliente(pedidoExistente.tipo_cliente || 'consumidor_final')
    if (pedidoExistente.created_at) setDataCriacao(String(pedidoExistente.created_at).slice(0, 10))
    setPrazo(pedidoExistente.prazo ? String(pedidoExistente.prazo).slice(0, 10) : '')
    setHorarioEntrega(pedidoExistente.horario_entrega || '')
    setPrioridade(pedidoExistente.prioridade || 'normal')
    setOrigem(pedidoExistente.origem || 'whatsapp')
    setAtendenteNome(pedidoExistente.atendente_nome || user?.name || '')
    if (pedidoExistente.orcamento_validade) setOrcamentoValidade(String(pedidoExistente.orcamento_validade).slice(0, 10))
    setObservacoes(pedidoExistente.observacoes || '')
    setDescontoTipo(pedidoExistente.desconto_tipo || 'valor')
    setDescontoValor(Number(pedidoExistente.desconto_valor) || 0)
    setTaxaUrgencia(Number(pedidoExistente.taxa_urgencia) || 0)
    setFrete(Number(pedidoExistente.frete) || 0)
    setOutrosAcrescimos(Number(pedidoExistente.outros_acrescimos) || 0)
    setDespesasAdicionais(Number(pedidoExistente.despesas_adicionais) || 0)
    setEntradaPct(Number(pedidoExistente.entrada_sugerida_percentual) || 50)
    setEntradaManual(Number(pedidoExistente.entrada_valor) || null)
    setFormaPagamento(pedidoExistente.forma_pagamento || 'pix')
    setValorPagoExistente(Number(pedidoExistente.valor_pago) || 0)
    setReferencias(Array.isArray(pedidoExistente.referencias) ? pedidoExistente.referencias : [])

    if (Array.isArray(pedidoExistente.itens) && pedidoExistente.itens.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setItens(pedidoExistente.itens.map((it: any) => ({
        localId: `db_${it.id}`,
        id: it.id,
        portfolio_item_id: it.portfolio_item_id,
        referencia_catalogo: it.referencia_catalogo,
        imagem_referencia: it.imagem_referencia,
        nome_produto: it.nome_produto || '',
        servico: it.servico || 'sublimacao_total',
        tecido: it.tecido || '',
        cor: it.cor || '',
        modelo: it.modelo || 'Tradicional',
        gola: it.gola || '',
        manga: it.manga || '',
        incluir_camisa: it.incluir_camisa ?? true,
        tipo_camisa_lisa: it.tipo_camisa_lisa || 'poliester_branca',
        serigrafia_cores: Number(it.serigrafia_cores) || 1,
        estampas_localizadas: Array.isArray(it.estampas_localizadas) ? it.estampas_localizadas : [{ variante: 'escudo_peito', quantidade: 1 }],
        quantidade: Number(it.quantidade) || 1,
        grades: Array.isArray(it.grades) && it.grades.length ? it.grades : [{ modelo: it.modelo || 'Tradicional', tamanhos: {} }],
        valor_unitario: Number(it.valor_unitario) || 0,
        valor_unitario_calculado: it.valor_unitario_calculado !== null ? Number(it.valor_unitario_calculado) : null,
        preco_manual: Boolean(it.preco_manual),
        motivo_alteracao_preco: it.motivo_alteracao_preco || '',
        custo_unitario: it.custo_unitario !== null && it.custo_unitario !== undefined ? Number(it.custo_unitario) : null,
        desconto: Number(it.desconto) || 0,
        acrescimo: Number(it.acrescimo) || 0,
        subtotal: Number(it.subtotal) || 0,
        observacoes: it.observacoes || '',
      })))
    }

    if (Array.isArray(pedidoExistente.personalizacoes)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setPersonalizacoes(pedidoExistente.personalizacoes.map((p: any) => ({
        localId: `pers_${p.id}`,
        id: p.id,
        nome: p.nome || '',
        numero: p.numero || '',
        tamanho: p.tamanho || 'M',
        modelo: p.modelo || 'Tradicional',
        quantidade: Number(p.quantidade) || 1,
        observacoes: p.observacoes || '',
      })))
    }
  }, [pedidoExistente, user?.name])

  // Importação automática do catálogo público
  useEffect(() => {
    if (!solicitacaoCatalogo) return
    setCatalogoSolicitacaoId(solicitacaoCatalogo.id)
    setClienteNome(solicitacaoCatalogo.cliente_nome || '')
    setClienteWhatsapp(solicitacaoCatalogo.cliente_whatsapp || '')
    setClienteEmail(solicitacaoCatalogo.cliente_email || '')
    setOrigem('catalogo')
    setObservacoes(solicitacaoCatalogo.observacoes || '')
    setTitulo(solicitacaoCatalogo.nome_produto || 'Solicitação do Catálogo')
    if (Array.isArray(solicitacaoCatalogo.arquivos)) {
      setReferencias(solicitacaoCatalogo.arquivos)
    }

    const itensImportados: PedidoItemForm[] = []
    if (Array.isArray(solicitacaoCatalogo.itens_favoritos) && solicitacaoCatalogo.itens_favoritos.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      solicitacaoCatalogo.itens_favoritos.forEach((fav: any, idx: number) => {
        const base = novoItemVazio()
        base.localId = `fav_${idx}_${Date.now()}`
        base.portfolio_item_id = fav.id ?? null
        base.referencia_catalogo = fav.referencia ?? null
        base.imagem_referencia = fav.imagem ?? null
        base.nome_produto = fav.titulo || solicitacaoCatalogo.nome_produto
        base.servico = fav.servico || solicitacaoCatalogo.servico || 'sublimacao_total'
        base.tecido = fav.tecido || solicitacaoCatalogo.tecido || 'Dry Fit UV50+'
        base.quantidade = Number(solicitacaoCatalogo.quantidade) || 10
        itensImportados.push(base)
      })
    } else {
      const base = novoItemVazio()
      base.portfolio_item_id = solicitacaoCatalogo.portfolio_item_id ?? null
      base.referencia_catalogo = solicitacaoCatalogo.referencia_modelo ?? null
      base.imagem_referencia = solicitacaoCatalogo.imagem_url ?? null
      base.nome_produto = solicitacaoCatalogo.nome_produto
      base.servico = solicitacaoCatalogo.servico || 'sublimacao_total'
      base.tecido = solicitacaoCatalogo.tecido || 'Dry Fit UV50+'
      base.quantidade = Number(solicitacaoCatalogo.quantidade) || 10
      if (Array.isArray(solicitacaoCatalogo.grades) && solicitacaoCatalogo.grades.length) {
        base.grades = solicitacaoCatalogo.grades
      }
      itensImportados.push(base)
    }

    setItens(itensImportados)
    itensImportados.forEach((it) => void recalcularItemNoServidor(it))

    if (Array.isArray(solicitacaoCatalogo.personalizacoes) && solicitacaoCatalogo.personalizacoes.length) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setPersonalizacoes(solicitacaoCatalogo.personalizacoes.map((p: any, i: number) => ({
        localId: `cat_p_${i}`,
        nome: p.nome || '',
        numero: p.numero || '',
        tamanho: p.tamanho || 'M',
        modelo: 'Tradicional',
        quantidade: 1,
        observacoes: '',
      })))
    }
    toast.success('Solicitação do catálogo importada!')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solicitacaoCatalogo])

  // Dispara cálculo inicial no item 0 na abertura
  useEffect(() => {
    if (!isEdit && !solicitacaoIdParam) {
      void recalcularItemNoServidor(itens[0])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function recalcularItemNoServidor(item: PedidoItemForm, override?: Partial<PedidoItemForm>) {
    const merged = { ...item, ...override }
    const publico = tipoCliente === 'confeccao_parceira' ? 'confeccao_parceira' : 'padrao'
    try {
      const res = await tabelaPrecosService.calcular({
        servico: merged.servico,
        quantidade: Math.max(1, merged.quantidade),
        publico,
        tecido: merged.tecido || null,
        modelo: merged.modelo || null,
        incluir_camisa: merged.incluir_camisa,
        tipo_camisa_lisa: merged.tipo_camisa_lisa,
        serigrafia_cores: merged.serigrafia_cores,
        estampas_localizadas: merged.estampas_localizadas,
        prioridade,
      })

      setItens((prev) =>
        prev.map((it) => {
          if (it.localId !== merged.localId) return it
          const valCalc = res.valor_unitario !== null && res.valor_unitario !== undefined ? Number(res.valor_unitario) : null
          const custoCalc = res.custo_unitario !== null && res.custo_unitario !== undefined ? Number(res.custo_unitario) : it.custo_unitario
          const usarCalc = !it.preco_manual && valCalc !== null
          const unitarioFinal = usarCalc ? valCalc : (valCalc !== null && it.valor_unitario === 0 ? valCalc : it.valor_unitario)
          const sub = Math.max(0, (unitarioFinal * it.quantidade) - it.desconto + it.acrescimo)
          return {
            ...it,
            valor_unitario_calculado: valCalc,
            valor_unitario: unitarioFinal,
            custo_unitario: admin ? custoCalc : it.custo_unitario,
            subtotal: Number(sub.toFixed(2)),
            calculadora_aviso: res.mensagem || null,
            sob_consulta: Boolean(res.sob_consulta),
            exige_manual: Boolean(res.exige_manual),
          }
        })
      )
    } catch {
      // Silencia erro transitório de rede durante digitação
    }
  }

  function atualizarItem(localId: string, patch: Partial<PedidoItemForm>, recalcular = false) {
    let atualizado: PedidoItemForm | null = null
    setItens((prev) =>
      prev.map((it) => {
        if (it.localId !== localId) return it
        const next = { ...it, ...patch }
        next.subtotal = Number(Math.max(0, (next.valor_unitario * next.quantidade) - next.desconto + next.acrescimo).toFixed(2))
        atualizado = next
        return next
      })
    )
    if (recalcular && atualizado) {
      void recalcularItemNoServidor(atualizado)
    }
  }

  function atualizarGradesItem(localId: string, novasGrades: GradeModelo[], totalPecas: number) {
    const itemAtual = itens.find((i) => i.localId === localId)
    if (!itemAtual) return
    const qtdFinal = totalPecas > 0 ? totalPecas : itemAtual.quantidade
    atualizarItem(localId, { grades: novasGrades, quantidade: qtdFinal }, totalPecas > 0)
  }

  function duplicarItem(item: PedidoItemForm) {
    const copia: PedidoItemForm = {
      ...item,
      localId: `item_${Date.now()}_${Math.random()}`,
      id: undefined,
      nome_produto: `${item.nome_produto || 'Item'} (Cópia)`,
    }
    setItens((prev) => [...prev, copia])
  }

  function removerItem(localId: string) {
    if (itens.length <= 1) {
      toast.error('O pedido precisa ter pelo menos 1 item.')
      return
    }
    setItens((prev) => prev.filter((i) => i.localId !== localId))
  }

  function selecionarDoCatalogo(idx: number, catItem: PortfolioItem) {
    const target = itens[idx]
    if (!target) return
    const servicoMap = (catItem.servico || '').toLowerCase()
    let srv = target.servico
    if (servicoMap.includes('localizada')) srv = 'sublimacao_localizada'
    else if (servicoMap.includes('serigrafia')) srv = 'serigrafia'
    else if (servicoMap.includes('dtf')) srv = 'dtf'
    else if (servicoMap.includes('bordado')) srv = 'bordado'
    else if (servicoMap.includes('sublim')) srv = 'sublimacao_total'

    atualizarItem(
      target.localId,
      {
        portfolio_item_id: catItem.id,
        referencia_catalogo: `CD-${String(catItem.id).padStart(4, '0')}`,
        imagem_referencia: resolveMediaUrl(catItem.imagem_principal) || null,
        nome_produto: catItem.titulo,
        servico: srv,
        tecido: catItem.tecido || target.tecido,
      },
      true
    )
    if (!titulo.trim()) setTitulo(catItem.titulo)
    setCatalogoModalItemIdx(null)
  }

  function camposVisiveisServico(codigo: string): Record<string, boolean> {
    const srv = servicosTabela.find((s) => s.codigo === codigo)
    if (srv?.config_campos) return srv.config_campos
    if (codigo === 'criacao_artes') return {}
    if (codigo === 'bandeiras' || codigo === 'bones' || codigo === 'ecobags') {
      return { tecido: codigo !== 'bones', cor: true, modelo: true }
    }
    return {
      tecido: true,
      cor: codigo !== 'sublimacao_total',
      modelo: true,
      gola: true,
      manga: true,
      grade: true,
      incluir_camisa: ['serigrafia', 'sublimacao_localizada', 'dtf', 'bordado'].includes(codigo),
      serigrafia_cores: codigo === 'serigrafia',
      estampas_localizadas: codigo === 'sublimacao_localizada',
      tipo_camisa_lisa: codigo === 'camisas_lisas',
    }
  }

  // ── Totais Financeiros ──
  const totais = useMemo(() => {
    const totalPecas = itens.reduce((a, i) => a + (Number(i.quantidade) || 0), 0)
    const subtotalProdutos = itens.reduce((a, i) => a + (Number(i.subtotal) || 0), 0)
    const descontoCalc =
      descontoTipo === 'percentual'
        ? (subtotalProdutos * Math.min(100, Math.max(0, descontoValor))) / 100
        : Math.min(subtotalProdutos, Math.max(0, descontoValor))
    const valorTotal = Math.max(0, subtotalProdutos - descontoCalc + taxaUrgencia + frete + outrosAcrescimos)
    const entradaCalc = entradaManual !== null ? entradaManual : valorTotal * (entradaPct / 100)
    const saldoRestante = Math.max(0, valorTotal - valorPagoExistente)
    const custoProdutos = itens.reduce((a, i) => a + ((i.custo_unitario ?? 0) * (Number(i.quantidade) || 0)), 0)
    const custoGeral = custoProdutos + despesasAdicionais
    const margemBruta = valorTotal - custoGeral
    const margemPct = valorTotal > 0 ? (margemBruta / valorTotal) * 100 : 0

    return {
      totalPecas,
      subtotalProdutos,
      descontoCalc,
      valorTotal,
      entradaCalc,
      saldoRestante,
      custoGeral,
      margemBruta,
      margemPct,
    }
  }, [itens, descontoTipo, descontoValor, taxaUrgencia, frete, outrosAcrescimos, entradaManual, entradaPct, valorPagoExistente, despesasAdicionais])

  const salvarMutation = useMutation({
    mutationFn: async (opts: { tipoRegistro: 'pedido' | 'orcamento'; orcStatus?: string; acaoPos?: 'pdf' | 'whatsapp' | 'ir_lista' | 'editar' }) => {
      if (itens.some((i) => !i.nome_produto.trim())) {
        throw new Error('Informe o nome do produto em todos os itens.')
      }

      const payload = {
        tipo_registro: opts.tipoRegistro,
        orcamento_status: opts.tipoRegistro === 'orcamento' ? (opts.orcStatus || 'rascunho') : undefined,
        orcamento_validade: opts.tipoRegistro === 'orcamento' ? orcamentoValidade : undefined,
        confeccao_id: confeccaoId,
        cliente_id: clienteId,
        cliente_nome: clienteNome || null,
        cliente_whatsapp: clienteWhatsapp || null,
        cliente_cpf_cnpj: clienteCpfCnpj || null,
        cliente_endereco: clienteEndereco || null,
        cliente_email: clienteEmail || null,
        tipo_cliente: tipoCliente,
        titulo: titulo.trim() || itens[0]?.nome_produto || 'Pedido Personalizado',
        prazo: prazo || null,
        horario_entrega: horarioEntrega || null,
        prioridade,
        origem,
        atendente_nome: atendenteNome || null,
        observacoes: observacoes || null,
        referencias,
        desconto_tipo: descontoTipo,
        desconto_valor: descontoValor,
        taxa_urgencia: taxaUrgencia,
        frete,
        outros_acrescimos: outrosAcrescimos,
        despesas_adicionais: despesasAdicionais,
        entrada_sugerida_percentual: entradaPct,
        entrada_valor: totais.entradaCalc,
        forma_pagamento: formaPagamento,
        catalogo_solicitacao_id: catalogoSolicitacaoId,
        itens: itens.map((it) => ({
          portfolio_item_id: it.portfolio_item_id || null,
          referencia_catalogo: it.referencia_catalogo || null,
          imagem_referencia: it.imagem_referencia || null,
          nome_produto: it.nome_produto.trim(),
          servico: it.servico,
          tecido: it.tecido || null,
          cor: it.cor || null,
          modelo: it.modelo || null,
          gola: it.gola || null,
          manga: it.manga || null,
          incluir_camisa: it.incluir_camisa,
          tipo_camisa_lisa: it.tipo_camisa_lisa || null,
          serigrafia_cores: it.serigrafia_cores,
          estampas_localizadas: it.estampas_localizadas,
          quantidade: somarGrades(it.grades) > 0 ? somarGrades(it.grades) : it.quantidade,
          grades: it.grades,
          valor_unitario: it.valor_unitario,
          preco_manual: it.preco_manual,
          motivo_alteracao_preco: it.motivo_alteracao_preco || null,
          custo_unitario: admin ? it.custo_unitario : null,
          desconto: it.desconto,
          acrescimo: it.acrescimo,
          observacoes: it.observacoes || null,
        })),
        personalizacoes: personalizacoes
          .filter((p) => p.nome.trim() || p.numero.trim())
          .map((p) => ({
            nome: p.nome.trim() || null,
            numero: p.numero.trim() || null,
            tamanho: p.tamanho || 'M',
            modelo: p.modelo || null,
            quantidade: p.quantidade || 1,
            observacoes: p.observacoes || null,
          })),
        pagamento_inicial:
          !isEdit && opts.tipoRegistro === 'pedido' && registrarEntradaAgora && totais.entradaCalc > 0
            ? {
                valor: Number(totais.entradaCalc.toFixed(2)),
                forma_pagamento: formaPagamento,
                tipo: 'entrada',
                data_pagamento: dataCriacao,
              }
            : null,
      }

      const data = isEdit
        ? await pedidoModuloService.atualizarCompleto(Number(id), payload)
        : await pedidoModuloService.criarCompleto(payload)

      return { data, opts }
    },
    onSuccess: async ({ data, opts }) => {
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      qc.invalidateQueries({ queryKey: ['pedidos-indicadores'] })
      qc.invalidateQueries({ queryKey: ['kanban'] })

      if (opts.acaoPos === 'pdf') {
        if (opts.tipoRegistro === 'orcamento') await gerarPdfOrcamentoComercial(data)
        else await gerarPdfPedidoConfirmado(data)
        toast.success('Salvo e PDF gerado!')
      } else if (opts.acaoPos === 'whatsapp') {
        const msg = gerarTextoWhatsappPedido(data)
        try { await navigator.clipboard.writeText(msg) } catch { /* ignore */ }
        abrirWhatsappComTexto(data.cliente_whatsapp || clienteWhatsapp, msg)
        toast.success('Salvo e aberto no WhatsApp (mensagem copiada)!')
      } else {
        toast.success(opts.tipoRegistro === 'orcamento' ? 'Orçamento salvo com sucesso!' : 'Pedido confirmado com sucesso!')
      }

      if (!isEdit) {
        navigate(`/pedidos/${data.id}`)
      }
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || 'Erro ao salvar pedido.')
    },
  })

  function adicionarAnexoUrl(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files) return
    Array.from(files).forEach((f) => {
      const reader = new FileReader()
      reader.onload = () => {
        // Upload rápido para referências do preview ou nome de arquivo
        setReferencias((prev) => [
          ...prev,
          { url: URL.createObjectURL(f), nome: f.name, tipo: f.type, categoria: 'referencia' },
        ])
      }
      reader.readAsDataURL(f)
    })
    e.target.value = ''
  }

  return (
    <div className="min-h-screen bg-[#080808] text-white pb-28 lg:pb-10">
      {/* ── Top Bar ── */}
      <div className="border-b border-[#222] bg-[#111] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/pedidos')}
            className="p-2 rounded-lg border border-[#2c2c2c] bg-[#171717] text-zinc-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-white">
                {isEdit ? `Editar ${numeroPedido || `#${id}`}` : tipoInicial === 'orcamento' ? 'Novo Orçamento' : 'Novo Pedido'}
              </h1>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-[#FFC400]/15 text-[#FFC400] border border-[#FFC400]/30">
                {numeroPedido || 'AUTO'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Calculadora integrada com a tabela oficial · Salvamento em página única
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            disabled={salvarMutation.isPending}
            onClick={() => salvarMutation.mutate({ tipoRegistro: 'orcamento', orcStatus: 'rascunho' })}
            className="px-3 py-2 rounded-lg border border-[#2c2c2c] bg-[#171717] text-xs font-semibold text-zinc-200 hover:border-[#444]"
          >
            Salvar Rascunho
          </button>
          <button
            type="button"
            disabled={salvarMutation.isPending}
            onClick={() => salvarMutation.mutate({ tipoRegistro: 'orcamento', orcStatus: 'enviado', acaoPos: 'pdf' })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#FFC400]/40 bg-[#FFC400]/10 text-xs font-bold text-[#FFC400] hover:bg-[#FFC400]/20"
          >
            <FileText className="w-3.5 h-3.5" /> Orçamento PDF
          </button>
        </div>
      </div>

      {/* ── Layout Principal 70% Esquerda / 30% Direita ── */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

        {/* ══════════════ COLUNA ESQUERDA (~70% = 8 cols) ══════════════ */}
        <div className="lg:col-span-8 space-y-4">

          {/* 1. DADOS DO CLIENTE */}
          <section className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSec('cliente')}
              className="w-full flex items-center justify-between px-5 py-3.5 border-b border-[#222] text-left"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#FFC400]/15 text-[#FFC400] text-xs font-bold flex items-center justify-center">1</span>
                <h2 className="text-sm font-bold text-white">Dados do Cliente</h2>
                {clienteNome && <span className="text-xs text-zinc-400 truncate max-w-[200px]">· {clienteNome}</span>}
              </div>
              {secAberta.cliente ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
            </button>

            {secAberta.cliente && (
              <div className="p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={buscaCliente}
                      onFocus={() => setDropdownCliente(true)}
                      onBlur={() => setTimeout(() => setDropdownCliente(false), 180)}
                      onChange={(e) => { setBuscaCliente(e.target.value); setDropdownCliente(true) }}
                      placeholder="Pesquisar cliente existente por nome ou telefone..."
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] pl-9 pr-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    />
                    {dropdownCliente && clientesSugestoes.length > 0 && (
                      <div className="absolute z-30 left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#303030] bg-[#141414] shadow-2xl divide-y divide-[#222]">
                        {clientesSugestoes.map((c, idx) => (
                          <button
                            key={`${c.nome}-${idx}`}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setClienteId(c.id)
                              setConfeccaoId(c.confeccao_id ?? null)
                              setClienteNome(c.nome)
                              setClienteWhatsapp(c.whatsapp || '')
                              setClienteCpfCnpj(c.cpf_cnpj || '')
                              setClienteEndereco(c.endereco || '')
                              setClienteEmail(c.email || '')
                              setTipoCliente(c.tipo_cliente || 'consumidor_final')
                              setBuscaCliente('')
                              setDropdownCliente(false)
                              toast.success(`Cliente "${c.nome}" selecionado!`)
                            }}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-white/5 flex items-center justify-between gap-2"
                          >
                            <div>
                              <p className="text-xs font-semibold text-white">{c.nome}</p>
                              <p className="text-[11px] text-zinc-400">
                                {c.whatsapp || 'Sem telefone'} {c.cpf_cnpj ? `· ${c.cpf_cnpj}` : ''}
                              </p>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#222] text-zinc-300">
                              {c.tipo_cliente === 'confeccao_parceira' ? 'Parceira' : c.tipo_cliente === 'empresa' ? 'Empresa' : 'Consumidor'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNovoClienteModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#FFC400]/40 bg-[#FFC400]/10 text-[#FFC400] text-xs font-bold hover:bg-[#FFC400]/20"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Cadastro Rápido
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Nome / Razão Social *</label>
                    <input
                      value={clienteNome}
                      onChange={(e) => setClienteNome(e.target.value)}
                      placeholder="Nome do cliente ou empresa"
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">WhatsApp</label>
                    <input
                      value={clienteWhatsapp}
                      onChange={(e) => setClienteWhatsapp(e.target.value)}
                      placeholder="(61) 99999-0000"
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Tipo de Cliente</label>
                    <select
                      value={tipoCliente}
                      onChange={(e) => {
                        const t = e.target.value as TipoCliente
                        setTipoCliente(t)
                        itens.forEach((it) => void recalcularItemNoServidor(it))
                      }}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    >
                      <option value="consumidor_final">Consumidor final</option>
                      <option value="empresa">Empresa</option>
                      <option value="confeccao_parceira">Confecção parceira</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">CPF ou CNPJ (opcional)</label>
                    <input
                      value={clienteCpfCnpj}
                      onChange={(e) => setClienteCpfCnpj(e.target.value)}
                      placeholder="000.000.000-00"
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Endereço (opcional)</label>
                    <input
                      value={clienteEndereco}
                      onChange={(e) => setClienteEndereco(e.target.value)}
                      placeholder="Rua, bairro, cidade"
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                </div>

                {admin && tipoCliente === 'confeccao_parceira' && confeccoesList.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Vincular Confecção Parceira</label>
                    <select
                      value={confeccaoId ?? ''}
                      onChange={(e) => setConfeccaoId(e.target.value ? Number(e.target.value) : null)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    >
                      <option value="">Selecionar confecção parceira...</option>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {confeccoesList.map((c: any) => (
                        <option key={c.id} value={c.id}>{c.nome}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. DADOS GERAIS */}
          <section className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSec('geral')}
              className="w-full flex items-center justify-between px-5 py-3.5 border-b border-[#222] text-left"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#FFC400]/15 text-[#FFC400] text-xs font-bold flex items-center justify-center">2</span>
                <h2 className="text-sm font-bold text-white">Dados Gerais do Pedido</h2>
              </div>
              {secAberta.geral ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
            </button>

            {secAberta.geral && (
              <div className="p-4 sm:p-5 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Título / Identificação do Pedido</label>
                    <input
                      value={titulo}
                      onChange={(e) => setTitulo(e.target.value)}
                      placeholder="Ex: Uniforme Time Estrela 2026 (auto se vazio)"
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Data de Criação</label>
                    <input
                      type="date"
                      value={dataCriacao}
                      onChange={(e) => setDataCriacao(e.target.value)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Prazo de Entrega</label>
                    <input
                      type="date"
                      value={prazo}
                      onChange={(e) => setPrazo(e.target.value)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Horário (opcional)</label>
                    <input
                      type="time"
                      value={horarioEntrega}
                      onChange={(e) => setHorarioEntrega(e.target.value)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Prioridade</label>
                    <select
                      value={prioridade}
                      onChange={(e) => setPrioridade(e.target.value as PrioridadePedido)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                    >
                      <option value="normal">Normal</option>
                      <option value="urgente">Urgente</option>
                      <option value="mesmo_dia">Entrega no mesmo dia</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Origem</label>
                    <select
                      value={origem}
                      onChange={(e) => setOrigem(e.target.value as OrigemPedido)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                    >
                      <option value="whatsapp">WhatsApp</option>
                      <option value="loja_fisica">Loja física</option>
                      <option value="instagram">Instagram</option>
                      <option value="catalogo">Catálogo</option>
                      <option value="shopee">Shopee</option>
                      <option value="indicacao">Indicação</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Responsável pelo Atendimento</label>
                    <input
                      value={atendenteNome}
                      onChange={(e) => setAtendenteNome(e.target.value)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Validade do Orçamento</label>
                    <input
                      type="date"
                      value={orcamentoValidade}
                      onChange={(e) => setOrcamentoValidade(e.target.value)}
                      className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Observações Gerais</label>
                  <textarea
                    rows={2}
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Detalhes gerais de entrega, embalagem, acabamento ou observações comerciais..."
                    className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] p-3 text-xs text-white outline-none focus:border-[#FFC400] resize-none"
                  />
                </div>
              </div>
            )}
          </section>

          {/* 3. PRODUTOS, SERVIÇOS, CALCULADORA & GRADE */}
          <section className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#222]">
              <button type="button" onClick={() => toggleSec('itens')} className="flex items-center gap-2 text-left">
                <span className="w-6 h-6 rounded-md bg-[#FFC400]/15 text-[#FFC400] text-xs font-bold flex items-center justify-center">3</span>
                <h2 className="text-sm font-bold text-white">Produtos e Serviços ({itens.length})</h2>
              </button>
              <button
                type="button"
                onClick={() => {
                  const n = novoItemVazio()
                  setItens((prev) => [...prev, n])
                  void recalcularItemNoServidor(n)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#080808] text-xs font-bold hover:bg-[#ffd033]"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar Item
              </button>
            </div>

            {secAberta.itens && (
              <div className="p-4 sm:p-5 space-y-5">
                {itens.map((item, idx) => {
                  const vis = camposVisiveisServico(item.servico)
                  const abaixoDoCusto = admin && item.custo_unitario !== null && item.valor_unitario < item.custo_unitario

                  return (
                    <div key={item.localId} className="rounded-xl border border-[#2c2c2c] bg-[#121212] p-4 space-y-3.5">
                      {/* Cabeçalho do Item */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#222]">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2 py-0.5 rounded bg-[#222] text-[11px] font-bold text-zinc-300">
                            Item #{idx + 1}
                          </span>
                          {item.referencia_catalogo && (
                            <span className="px-2 py-0.5 rounded bg-[#FFC400]/15 text-[#FFC400] font-mono text-[11px] font-bold">
                              {item.referencia_catalogo}
                            </span>
                          )}
                          {item.imagem_referencia && (
                            <img src={item.imagem_referencia} alt="" className="w-7 h-7 rounded object-cover border border-[#333]" />
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCatalogoModalItemIdx(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#2c2c2c] bg-[#1a1a1a] text-[11px] font-semibold text-zinc-300 hover:text-white"
                          >
                            <Shirt className="w-3 h-3 text-[#FFC400]" /> Escolher do Catálogo
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicarItem(item)}
                            className="p-1.5 rounded-md border border-[#2c2c2c] bg-[#1a1a1a] text-zinc-400 hover:text-white"
                            title="Duplicar item"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removerItem(item.localId)}
                            className="p-1.5 rounded-md border border-[#2c2c2c] bg-[#1a1a1a] text-zinc-400 hover:text-red-400"
                            title="Remover item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Nome & Serviço */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-6">
                          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Nome do Produto *</label>
                          <input
                            value={item.nome_produto}
                            onChange={(e) => atualizarItem(item.localId, { nome_produto: e.target.value })}
                            placeholder="Ex: Camisa Esportiva Dry Fit / Uniforme Empresa"
                            className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Tipo de Serviço *</label>
                          <select
                            value={item.servico}
                            onChange={(e) =>
                              atualizarItem(
                                item.localId,
                                { servico: e.target.value, preco_manual: false, motivo_alteracao_preco: '' },
                                true
                              )
                            }
                            className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                          >
                            {Object.entries(SERVICOS_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>{label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Qtd Total</label>
                          <input
                            type="number"
                            min={1}
                            value={item.quantidade}
                            onChange={(e) =>
                              atualizarItem(
                                item.localId,
                                { quantidade: Math.max(1, parseInt(e.target.value || '1', 10) || 1) },
                                true
                              )
                            }
                            className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-2 text-xs font-bold text-[#FFC400] text-center outline-none focus:border-[#FFC400]"
                          />
                        </div>
                      </div>

                      {/* Campos relevantes conforme o serviço */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        {vis.tecido && (
                          <div>
                            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Tecido</label>
                            <input
                              list="lista-tecidos-cd"
                              value={item.tecido}
                              onChange={(e) => atualizarItem(item.localId, { tecido: e.target.value }, true)}
                              placeholder="Tecido..."
                              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FFC400]"
                            />
                          </div>
                        )}
                        {vis.cor && (
                          <div>
                            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Cor</label>
                            <input
                              value={item.cor}
                              onChange={(e) => atualizarItem(item.localId, { cor: e.target.value })}
                              placeholder="Ex: Branca, Preta"
                              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FFC400]"
                            />
                          </div>
                        )}
                        {vis.modelo && (
                          <div>
                            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Modelo</label>
                            <input
                              value={item.modelo}
                              onChange={(e) => atualizarItem(item.localId, { modelo: e.target.value }, true)}
                              placeholder="Tradicional"
                              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FFC400]"
                            />
                          </div>
                        )}
                        {vis.gola && (
                          <div>
                            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Gola</label>
                            <input
                              value={item.gola}
                              onChange={(e) => atualizarItem(item.localId, { gola: e.target.value })}
                              placeholder="Redonda / V / Polo"
                              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FFC400]"
                            />
                          </div>
                        )}
                        {vis.manga && (
                          <div>
                            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Manga</label>
                            <input
                              value={item.manga}
                              onChange={(e) => atualizarItem(item.localId, { manga: e.target.value })}
                              placeholder="Curta / Longa / Regata"
                              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FFC400]"
                            />
                          </div>
                        )}
                      </div>

                      {/* Opções específicas de Camisa Lisa / Serigrafia / Sublimação Localizada */}
                      {(vis.tipo_camisa_lisa || vis.incluir_camisa || vis.serigrafia_cores || vis.estampas_localizadas) && (
                        <div className="rounded-xl border border-[#262626] bg-[#161616] p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-4">
                            {vis.incluir_camisa && (
                              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={item.incluir_camisa}
                                  onChange={(e) =>
                                    atualizarItem(
                                      item.localId,
                                      {
                                        incluir_camisa: e.target.checked,
                                        tipo_camisa_lisa: e.target.checked ? (item.tipo_camisa_lisa === 'cliente' ? 'poliester_branca' : item.tipo_camisa_lisa) : 'cliente',
                                      },
                                      true
                                    )
                                  }
                                  className="accent-[#FFC400]"
                                />
                                <span>Incluir camisa fornecida pela Camiseta Design</span>
                              </label>
                            )}

                            {(vis.tipo_camisa_lisa || (vis.incluir_camisa && item.incluir_camisa)) && (
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-zinc-400">Camisa base:</span>
                                <select
                                  value={item.tipo_camisa_lisa}
                                  onChange={(e) =>
                                    atualizarItem(
                                      item.localId,
                                      {
                                        tipo_camisa_lisa: e.target.value,
                                        incluir_camisa: e.target.value !== 'cliente',
                                      },
                                      true
                                    )
                                  }
                                  className="rounded-md border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1 text-xs text-white outline-none focus:border-[#FFC400]"
                                >
                                  <option value="poliester_branca">Poliéster branca (R$ 15,00)</option>
                                  <option value="poliester_colorida">Poliéster colorida (R$ 20,00)</option>
                                  <option value="algodao">Algodão (R$ 30,00)</option>
                                  <option value="cliente">Fornecida pelo cliente (R$ 0,00)</option>
                                </select>
                              </div>
                            )}

                            {vis.serigrafia_cores && (
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-zinc-400">Quantidade de cores:</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={15}
                                  value={item.serigrafia_cores}
                                  onChange={(e) =>
                                    atualizarItem(
                                      item.localId,
                                      { serigrafia_cores: Math.max(1, parseInt(e.target.value || '1', 10) || 1) },
                                      true
                                    )
                                  }
                                  className="w-16 rounded-md border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-1 text-xs text-center font-bold text-[#FFC400]"
                                />
                              </div>
                            )}
                          </div>

                          {vis.estampas_localizadas && (
                            <div className="space-y-2 pt-1 border-t border-[#222]">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-zinc-300">Estampas Localizadas</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    atualizarItem(
                                      item.localId,
                                      {
                                        estampas_localizadas: [
                                          ...item.estampas_localizadas,
                                          { variante: 'escudo_peito', quantidade: 1 },
                                        ],
                                      },
                                      true
                                    )
                                  }
                                  className="text-[11px] font-bold text-[#FFC400] hover:underline"
                                >
                                  + Adicionar estampa
                                </button>
                              </div>
                              <div className="space-y-1.5">
                                {item.estampas_localizadas.map((est, eIdx) => (
                                  <div key={eIdx} className="flex items-center gap-2">
                                    <select
                                      value={est.variante}
                                      onChange={(e) => {
                                        const arr = item.estampas_localizadas.map((x, i) =>
                                          i === eIdx ? { ...x, variante: e.target.value } : x
                                        )
                                        atualizarItem(item.localId, { estampas_localizadas: arr }, true)
                                      }}
                                      className="flex-1 rounded-md border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1 text-xs text-white"
                                    >
                                      {ESTAMPAS_LOCALIZADAS_OPCOES.map((op) => (
                                        <option key={op.variante} value={op.variante}>{op.label}</option>
                                      ))}
                                    </select>
                                    <input
                                      type="number"
                                      min={1}
                                      value={est.quantidade}
                                      onChange={(e) => {
                                        const arr = item.estampas_localizadas.map((x, i) =>
                                          i === eIdx ? { ...x, quantidade: Math.max(1, parseInt(e.target.value || '1', 10) || 1) } : x
                                        )
                                        atualizarItem(item.localId, { estampas_localizadas: arr }, true)
                                      }}
                                      className="w-16 rounded-md border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-1 text-xs text-center text-white"
                                    />
                                    {item.estampas_localizadas.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const arr = item.estampas_localizadas.filter((_, i) => i !== eIdx)
                                          atualizarItem(item.localId, { estampas_localizadas: arr }, true)
                                        }}
                                        className="p-1 text-zinc-500 hover:text-red-400"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Grade de Tamanhos */}
                      {vis.grade && (
                        <GradeTamanhosEditor
                          grades={item.grades}
                          onChange={(g, total) => atualizarGradesItem(item.localId, g, total)}
                        />
                      )}

                      {/* Calculadora / Valores do Item */}
                      {item.calculadora_aviso && (
                        <div className={`rounded-lg px-3 py-2 text-xs flex items-center gap-2 border ${
                          item.exige_manual
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                            : 'border-[#2c2c2c] bg-[#171717] text-zinc-300'
                        }`}>
                          <Calculator className="w-3.5 h-3.5 text-[#FFC400] flex-shrink-0" />
                          <span>{item.calculadora_aviso}</span>
                        </div>
                      )}

                      {abaixoDoCusto && (
                        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                          <span>Atenção: o valor unitário ({brlMoney(item.valor_unitario)}) está abaixo do custo interno cadastrado ({brlMoney(item.custo_unitario)})!</span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-400 mb-1 flex items-center justify-between">
                            <span>Valor Unitário (R$)</span>
                            {item.preco_manual && (
                              <button
                                type="button"
                                onClick={() => atualizarItem(item.localId, { preco_manual: false, motivo_alteracao_preco: '' }, true)}
                                className="text-[10px] text-[#FFC400] underline"
                              >
                                Recalcular
                              </button>
                            )}
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.valor_unitario}
                            onChange={(e) => {
                              const novo = Math.max(0, parseFloat(e.target.value || '0') || 0)
                              atualizarItem(item.localId, {
                                valor_unitario: novo,
                                preco_manual: item.valor_unitario_calculado === null || Math.abs(novo - item.valor_unitario_calculado) > 0.009,
                              })
                            }}
                            className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs font-bold text-white outline-none focus:border-[#FFC400]"
                          />
                        </div>

                        {admin && (
                          <div>
                            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Custo Interno (R$)</label>
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={item.custo_unitario ?? ''}
                              placeholder="Não definido"
                              onChange={(e) =>
                                atualizarItem(item.localId, {
                                  custo_unitario: e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value) || 0),
                                })
                              }
                              className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-zinc-300 outline-none focus:border-[#FFC400]"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Desconto Item (R$)</label>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.desconto || ''}
                            placeholder="0,00"
                            onChange={(e) => atualizarItem(item.localId, { desconto: Math.max(0, parseFloat(e.target.value || '0') || 0) })}
                            className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FFC400]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Acréscimo Item (R$)</label>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.acrescimo || ''}
                            placeholder="0,00"
                            onChange={(e) => atualizarItem(item.localId, { acrescimo: Math.max(0, parseFloat(e.target.value || '0') || 0) })}
                            className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FFC400]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Subtotal do Item</label>
                          <div className="rounded-lg border border-[#FFC400]/30 bg-[#FFC400]/10 px-2.5 py-1.5 text-xs font-extrabold text-[#FFC400] text-right">
                            {brlMoney(item.subtotal)}
                          </div>
                        </div>
                      </div>

                      {item.preco_manual && item.valor_unitario_calculado !== null && (
                        <input
                          value={item.motivo_alteracao_preco}
                          onChange={(e) => atualizarItem(item.localId, { motivo_alteracao_preco: e.target.value })}
                          placeholder="Motivo da alteração manual de preço (registrado na auditoria)..."
                          className="w-full rounded-lg border border-amber-500/30 bg-[#0a0a0a] px-3 py-1.5 text-xs text-amber-200 outline-none"
                        />
                      )}

                      <input
                        value={item.observacoes}
                        onChange={(e) => atualizarItem(item.localId, { observacoes: e.target.value })}
                        placeholder="Observações técnicas deste item (acabamento, posição de logo, detalhes)..."
                        className="w-full rounded-lg border border-[#2c2c2c] bg-[#0a0a0a] px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-[#FFC400]"
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* 4. NOMES E NÚMEROS PERSONALIZADOS */}
          <section className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSec('pers')}
              className="w-full flex items-center justify-between px-5 py-3.5 border-b border-[#222] text-left"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#FFC400]/15 text-[#FFC400] text-xs font-bold flex items-center justify-center">4</span>
                <h2 className="text-sm font-bold text-white">Nomes e Números Personalizados ({personalizacoes.length})</h2>
              </div>
              {secAberta.pers ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
            </button>

            {secAberta.pers && (
              <div className="p-4 sm:p-5">
                <PersonalizacoesEditor
                  rows={personalizacoes}
                  onChange={setPersonalizacoes}
                  gradesReferencia={itens.flatMap((i) => i.grades)}
                />
              </div>
            )}
          </section>

          {/* 5. ARTES E ANEXOS */}
          <section className="rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSec('anexos')}
              className="w-full flex items-center justify-between px-5 py-3.5 border-b border-[#222] text-left"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#FFC400]/15 text-[#FFC400] text-xs font-bold flex items-center justify-center">5</span>
                <h2 className="text-sm font-bold text-white">Artes, Referências e Arquivos ({referencias.length})</h2>
              </div>
              {secAberta.anexos ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
            </button>

            {secAberta.anexos && (
              <div className="p-4 sm:p-5 space-y-3">
                <input ref={fileInputRef} type="file" multiple onChange={adicionarAnexoUrl} className="hidden" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zinc-400">
                    Logomarcas, imagens de referência, mockups e listas podem ser anexados aqui ou na tela de detalhes do pedido para versionamento e link público de aprovação.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2c2c2c] bg-[#1a1a1a] text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
                  >
                    <Paperclip className="w-3.5 h-3.5" /> Anexar Arquivo
                  </button>
                </div>

                {referencias.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {referencias.map((r, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-[#262626] bg-[#111] px-3 py-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <ImageIcon className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                          <span className="truncate text-zinc-200">{r.nome || r.url}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReferencias((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-zinc-500 hover:text-red-400"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* ══════════════ COLUNA DIREITA (~30% = 4 cols) RESUMO FINANCEIRO STICKY ══════════════ */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          <div className="rounded-2xl border border-[#262626] bg-[#171717] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#222] pb-3">
              <h2 className="text-sm font-bold text-white">Resumo Financeiro</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFC400]/15 text-[#FFC400]">
                {totais.totalPecas} peça{totais.totalPecas !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Subtotal dos produtos</span>
                <span className="font-semibold text-white">{brlMoney(totais.subtotalProdutos)}</span>
              </div>

              {/* Desconto R$ ou % */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Desconto</span>
                <div className="flex items-center gap-1">
                  <select
                    value={descontoTipo}
                    onChange={(e) => setDescontoTipo(e.target.value as 'valor' | 'percentual')}
                    className="rounded border border-[#2c2c2c] bg-[#0e0e0e] px-1.5 py-1 text-[11px] text-white"
                  >
                    <option value="valor">R$</option>
                    <option value="percentual">%</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={descontoValor || ''}
                    placeholder="0"
                    onChange={(e) => setDescontoValor(Math.max(0, parseFloat(e.target.value || '0') || 0))}
                    className="w-20 rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-right text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Taxa de urgência</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={taxaUrgencia || ''}
                  placeholder="0,00"
                  onChange={(e) => setTaxaUrgencia(Math.max(0, parseFloat(e.target.value || '0') || 0))}
                  className="w-24 rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-right text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Frete</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={frete || ''}
                  placeholder="0,00"
                  onChange={(e) => setFrete(Math.max(0, parseFloat(e.target.value || '0') || 0))}
                  className="w-24 rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-right text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Outros acréscimos</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={outrosAcrescimos || ''}
                  placeholder="0,00"
                  onChange={(e) => setOutrosAcrescimos(Math.max(0, parseFloat(e.target.value || '0') || 0))}
                  className="w-24 rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-right text-xs text-white"
                />
              </div>
            </div>

            {/* Total */}
            <div className="rounded-xl bg-[#FFC400] px-4 py-3 flex items-center justify-between text-[#080808]">
              <span className="text-xs font-extrabold uppercase tracking-wider">Valor Total</span>
              <span className="text-xl font-black">{brlMoney(totais.valorTotal)}</span>
            </div>

            {/* Entrada e Pagamento */}
            <div className="space-y-2.5 pt-1 text-xs border-t border-[#222]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Entrada sugerida ({entradaPct}%)</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={entradaPct}
                    onChange={(e) => {
                      setEntradaPct(Math.min(100, Math.max(0, parseFloat(e.target.value || '0') || 0)))
                      setEntradaManual(null)
                    }}
                    className="w-12 rounded border border-[#2c2c2c] bg-[#0e0e0e] px-1.5 py-1 text-center text-[11px] text-white"
                  />
                  <span className="text-zinc-500">%</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={Number(totais.entradaCalc.toFixed(2))}
                    onChange={(e) => setEntradaManual(Math.max(0, parseFloat(e.target.value || '0') || 0))}
                    className="w-24 rounded border border-[#2c2c2c] bg-[#0e0e0e] px-2 py-1 text-right text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="flex justify-between text-zinc-300">
                <span>Valor recebido</span>
                <span className="font-semibold text-emerald-400">{brlMoney(valorPagoExistente)}</span>
              </div>
              <div className="flex justify-between text-zinc-300">
                <span>Saldo restante</span>
                <span className="font-bold text-amber-400">{brlMoney(totais.saldoRestante)}</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Forma de Pagamento</label>
                <select
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value as FormaPagamento)}
                  className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
                >
                  {Object.entries(FORMAS_PAGAMENTO_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>{l}</option>
                  ))}
                </select>
              </div>

              {!isEdit && (
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={registrarEntradaAgora}
                    onChange={(e) => setRegistrarEntradaAgora(e.target.checked)}
                    className="accent-[#FFC400]"
                  />
                  <span>Registrar entrada ({brlMoney(totais.entradaCalc)}) ao confirmar</span>
                </label>
              )}
            </div>

            {/* Bloco Interno de Custos e Margem (Somente Admin) */}
            {admin && (
              <div className="rounded-xl border border-[#262626] bg-[#111] p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  <span>Análise Interna (Restrita)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Despesas adicionais</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={despesasAdicionais || ''}
                    placeholder="0,00"
                    onChange={(e) => setDespesasAdicionais(Math.max(0, parseFloat(e.target.value || '0') || 0))}
                    className="w-24 rounded border border-[#2c2c2c] bg-[#0a0a0a] px-2 py-0.5 text-right text-xs text-white"
                  />
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Custo total produção</span>
                  <span className="font-semibold text-zinc-200">{brlMoney(totais.custoGeral)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Margem bruta estimada</span>
                  <span className={`font-bold ${totais.margemBruta >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {brlMoney(totais.margemBruta)} ({totais.margemPct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            )}

            {/* Botões de Ação */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={salvarMutation.isPending}
                onClick={() => salvarMutation.mutate({ tipoRegistro: 'pedido' })}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFC400] py-2.5 text-xs font-extrabold text-[#080808] hover:bg-[#ffd033] disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {salvarMutation.isPending ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Confirmar Pedido'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={salvarMutation.isPending}
                  onClick={() => salvarMutation.mutate({ tipoRegistro: 'orcamento', orcStatus: 'enviado', acaoPos: 'pdf' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2c2c2c] bg-[#1f1f1f] py-2 text-xs font-semibold text-zinc-200 hover:border-[#FFC400]"
                >
                  <FileText className="w-3.5 h-3.5 text-[#FFC400]" /> Gerar Orçamento
                </button>
                <button
                  type="button"
                  disabled={salvarMutation.isPending}
                  onClick={() => salvarMutation.mutate({ tipoRegistro: 'orcamento', orcStatus: 'enviado', acaoPos: 'whatsapp' })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2c2c2c] bg-[#1f1f1f] py-2 text-xs font-semibold text-zinc-200 hover:border-emerald-500/60"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-400" /> Enviar WhatsApp
                </button>
              </div>

              <button
                type="button"
                disabled={salvarMutation.isPending}
                onClick={() => salvarMutation.mutate({ tipoRegistro: 'orcamento', orcStatus: 'rascunho' })}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#262626] bg-[#121212] py-2 text-xs font-medium text-zinc-400 hover:text-white"
              >
                <Save className="w-3.5 h-3.5" /> Salvar Rascunho
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* ── Barra Inferior Mobile ── */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#262626] bg-[#111]/95 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setResumoMobileAberto((v) => !v)}
          className="text-left"
        >
          <p className="text-[10px] text-zinc-400 uppercase font-bold">
            Total ({totais.totalPecas} pç) · {resumoMobileAberto ? 'Fechar' : 'Ver resumo'}
          </p>
          <p className="text-base font-black text-[#FFC400]">{brlMoney(totais.valorTotal)}</p>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={salvarMutation.isPending}
            onClick={() => salvarMutation.mutate({ tipoRegistro: 'orcamento', orcStatus: 'enviado', acaoPos: 'whatsapp' })}
            className="p-2.5 rounded-xl border border-[#2c2c2c] bg-[#171717] text-emerald-400"
            title="Enviar orçamento pelo WhatsApp"
          >
            <MessageCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={salvarMutation.isPending}
            onClick={() => salvarMutation.mutate({ tipoRegistro: 'pedido' })}
            className="px-4 py-2.5 rounded-xl bg-[#FFC400] text-[#080808] text-xs font-extrabold"
          >
            {isEdit ? 'Salvar' : 'Confirmar Pedido'}
          </button>
        </div>
      </div>

      {resumoMobileAberto && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/80 flex items-end" onClick={() => setResumoMobileAberto(false)}>
          <div className="w-full rounded-t-2xl border-t border-[#262626] bg-[#171717] p-5 space-y-2 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-[#222]">
              <strong className="text-sm text-white">Detalhamento Financeiro</strong>
              <button type="button" onClick={() => setResumoMobileAberto(false)} className="text-zinc-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex justify-between"><span>Subtotal produtos</span><span>{brlMoney(totais.subtotalProdutos)}</span></div>
            <div className="flex justify-between"><span>Desconto</span><span>- {brlMoney(totais.descontoCalc)}</span></div>
            <div className="flex justify-between"><span>Urgência + Frete + Acréscimos</span><span>{brlMoney(taxaUrgencia + frete + outrosAcrescimos)}</span></div>
            <div className="flex justify-between font-bold text-[#FFC400] pt-1 border-t border-[#222]"><span>Total</span><span>{brlMoney(totais.valorTotal)}</span></div>
            <div className="flex justify-between"><span>Entrada sugerida ({entradaPct}%)</span><span>{brlMoney(totais.entradaCalc)}</span></div>
            <div className="flex justify-between"><span>Saldo restante</span><span>{brlMoney(totais.saldoRestante)}</span></div>
          </div>
        </div>
      )}

      {/* Modal Escolher do Catálogo */}
      {catalogoModalItemIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setCatalogoModalItemIdx(null)}>
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-[#262626] bg-[#171717] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#262626]">
              <h3 className="text-sm font-bold text-white">Selecionar Modelo do Catálogo</h3>
              <button type="button" onClick={() => setCatalogoModalItemIdx(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 border-b border-[#222]">
              <input
                value={buscaCatalogo}
                onChange={(e) => setBuscaCatalogo(e.target.value)}
                placeholder="Buscar modelo, categoria ou tecido..."
                className="w-full rounded-lg border border-[#2c2c2c] bg-[#0e0e0e] px-3 py-2 text-xs text-white outline-none focus:border-[#FFC400]"
              />
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {catalogoItens
                .filter((c) => !buscaCatalogo.trim() || `${c.titulo} ${c.categoria} ${c.tecido}`.toLowerCase().includes(buscaCatalogo.toLowerCase()))
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selecionarDoCatalogo(catalogoModalItemIdx, c)}
                    className="rounded-xl border border-[#262626] bg-[#111] hover:border-[#FFC400] p-2.5 text-left transition-colors space-y-2"
                  >
                    <div className="aspect-[4/3] rounded-lg bg-[#1d1d1d] overflow-hidden flex items-center justify-center">
                      {c.imagem_principal ? (
                        <img src={resolveMediaUrl(c.imagem_principal)} alt={c.titulo} className="w-full h-full object-cover" />
                      ) : (
                        <Shirt className="w-8 h-8 text-zinc-600" />
                      )}
                    </div>
                    <div>
                      <p className="text-[10px] font-mono text-[#FFC400]">CD-{String(c.id).padStart(4, '0')}</p>
                      <p className="text-xs font-bold text-white truncate">{c.titulo}</p>
                      <p className="text-[10px] text-zinc-400 truncate">{c.servico || c.categoria} {c.tecido ? `· ${c.tecido}` : ''}</p>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {showNovoClienteModal && (
        <ModalCadastroRapidoCliente
          onClose={() => setShowNovoClienteModal(false)}
          initialName={clienteNome}
          initialWhatsapp={clienteWhatsapp}
          onCreated={(c) => {
            setClienteId(c.id)
            setClienteNome(c.nome)
            setClienteWhatsapp(c.whatsapp)
            setClienteCpfCnpj(c.cpf_cnpj || '')
            setClienteEndereco(c.endereco || '')
            setClienteEmail(c.email || '')
            setTipoCliente(c.tipo_cliente)
          }}
        />
      )}

      <datalist id="lista-tecidos-cd">
        {TECIDOS_OPCOES.map((t) => <option key={t} value={t} />)}
      </datalist>
    </div>
  )
}
