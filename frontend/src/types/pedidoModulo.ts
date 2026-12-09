export type TipoRegistroPedido = 'pedido' | 'orcamento'
export type OrcamentoStatus = 'rascunho' | 'enviado' | 'aguardando_resposta' | 'aprovado' | 'recusado' | 'expirado'
export type TipoCliente = 'consumidor_final' | 'empresa' | 'confeccao_parceira'
export type PrioridadePedido = 'normal' | 'urgente' | 'mesmo_dia'
export type OrigemPedido = 'loja_fisica' | 'whatsapp' | 'instagram' | 'catalogo' | 'shopee' | 'indicacao'
export type FormaPagamento = 'pix' | 'dinheiro' | 'cartao_debito' | 'cartao_credito' | 'transferencia' | 'combinado'
export type StatusFinanceiro = 'aguardando_pagamento' | 'entrada_recebida' | 'parcialmente_pago' | 'pago_integralmente' | 'reembolsado'
export type StatusArte = 'aguardando_criacao' | 'em_desenvolvimento' | 'aguardando_aprovacao' | 'alteracao_solicitada' | 'aprovada'

export type CodigoServico =
  | 'sublimacao_total'
  | 'sublimacao_localizada'
  | 'serigrafia'
  | 'dtf'
  | 'bordado'
  | 'camisas_lisas'
  | 'conjuntos_esportivos'
  | 'abadas'
  | 'fardamentos'
  | 'bandeiras'
  | 'bones'
  | 'ecobags'
  | 'criacao_artes'
  | 'outros'

export interface ClienteRegistro {
  id: number | null
  nome: string
  whatsapp: string
  cpf_cnpj?: string | null
  endereco?: string | null
  email?: string | null
  tipo_cliente: TipoCliente
  confeccao_id?: number | null
  fonte?: string
}

export interface GradeModelo {
  modelo: string
  tamanhos: Record<string, number>
}

export interface EstampaLocalizadaSelecionada {
  variante: 'escudo_peito' | 'estampa_a4' | 'escudo_a4' | 'a4_frente_costas' | string
  label?: string
  quantidade: number
}

export interface PedidoItemForm {
  localId: string
  id?: number
  portfolio_item_id?: number | null
  referencia_catalogo?: string | null
  imagem_referencia?: string | null
  nome_produto: string
  servico: CodigoServico | string
  tecido: string
  cor: string
  modelo: string
  gola: string
  manga: string
  incluir_camisa: boolean
  tipo_camisa_lisa: 'poliester_branca' | 'poliester_colorida' | 'algodao' | 'cliente' | string
  serigrafia_cores: number
  estampas_localizadas: EstampaLocalizadaSelecionada[]
  quantidade: number
  grades: GradeModelo[]
  valor_unitario: number
  valor_unitario_calculado: number | null
  preco_manual: boolean
  motivo_alteracao_preco: string
  custo_unitario: number | null
  desconto: number
  acrescimo: number
  subtotal: number
  observacoes: string
  calculadora_aviso?: string | null
  sob_consulta?: boolean
  exige_manual?: boolean
}

export interface PersonalizacaoRow {
  localId: string
  id?: number
  nome: string
  numero: string
  tamanho: string
  modelo: string
  quantidade: number
  observacoes: string
}

export interface PedidoPagamentoItem {
  id: number
  pedido_id: number
  valor: number
  forma_pagamento: FormaPagamento
  tipo: 'entrada' | 'pagamento' | 'reembolso'
  data_pagamento: string
  comprovante_url?: string | null
  comprovante_nome?: string | null
  observacao?: string | null
  registrado_por_nome?: string | null
  created_at?: string
}

export interface TabelaPrecoRegra {
  id: number
  servico_id: number
  nome_regra: string
  tipo_regra: 'faixa_quantidade' | 'camisa_lisa' | 'serigrafia_faixa' | 'estampa_localizada' | 'adicional_tecido' | 'adicional_modelo' | 'adicional_tamanho'
  publico: 'padrao' | 'varejo' | 'atacado' | 'confeccao_parceira'
  tecido: string | null
  modelo: string | null
  tamanho: string | null
  variante: string | null
  qtd_min: number
  qtd_max: number | null
  preco_unitario: number | null
  custo_unitario?: number | null
  adicional_por_cor: number
  preco_com_camisa: number | null
  sob_consulta: boolean
  ativo: boolean
  observacoes: string | null
}

export interface TabelaPrecoServico {
  id: number
  codigo: string
  nome: string
  descricao: string | null
  usa_calculadora: boolean
  permite_sublimacao: boolean
  quantidade_minima: number
  adicional_urgencia_tipo: 'percentual' | 'valor'
  adicional_urgencia_valor: number
  ativo: boolean
  ordem: number
  config_campos: Record<string, boolean> | null
  fluxo_etapas: Array<{ codigo: string; label: string }> | null
  regras: TabelaPrecoRegra[]
}

export interface PedidoIndicadores {
  orcamentos_pendentes: number
  aguardando_pagamento: number
  em_producao: number
  atrasados: number
  entregar_hoje: number
  finalizados: number
  valores_receber: number | null
  faturamento_mes: number | null
}

export interface CostureiraItem {
  id: number
  nome: string
  telefone?: string | null
  especialidade?: string | null
  valor_padrao_peca?: number | null
  ativo: boolean
  observacoes?: string | null
  costuras_count?: number
}

export interface PedidoCosturaItem {
  id: number
  pedido_id: number
  costureira_id?: number | null
  costureira_nome: string
  quantidade_enviada: number
  tamanhos_enviados?: Record<string, number> | null
  quantidade_recebida: number
  tamanhos_recebidos?: Record<string, number> | null
  quantidade_pendente: number
  tem_divergencia: boolean
  data_envio?: string | null
  previsao_retorno?: string | null
  data_recebimento?: string | null
  valor_costura: number
  status_pagamento: 'pendente' | 'parcial' | 'pago'
  observacoes?: string | null
  pedido?: { id: number; numero_pedido?: string; titulo: string; cliente_nome?: string; prazo?: string; quantidade_total?: number }
}

export interface PedidoConferenciaItem {
  id?: number
  tamanho: string | null
  modelo: string | null
  item_conferencia: string
  status: 'pendente' | 'aprovado' | 'defeito' | 'faltando' | 'reposicao_solicitada'
  quantidade_problema: number
  observacao: string | null
  reposicao_solicitada: boolean
  autorizacao_excecao: boolean
  autorizado_por?: string | null
  conferido_por_nome?: string | null
  conferido_em?: string | null
}

export interface EstoqueCamisaItem {
  id: number
  tecido: string
  cor: string
  modelo: string
  tamanho: string
  quantidade_disponivel: number
  quantidade_reservada: number
  saldo_livre: number
  estoque_minimo: number
  custo_unitario?: number | null
  ativo: boolean
}

export interface CatalogoSolicitacaoItem {
  id: number
  referencia_modelo?: string | null
  portfolio_item_id?: number | null
  nome_produto: string
  imagem_url?: string | null
  servico?: string | null
  tecido?: string | null
  quantidade: number
  grades?: GradeModelo[] | null
  tamanhos?: string[] | null
  personalizacoes?: Array<{ nome?: string; numero?: string; tamanho?: string }> | null
  observacoes?: string | null
  cliente_nome?: string | null
  cliente_whatsapp?: string | null
  cliente_email?: string | null
  arquivos?: Array<{ url: string; nome: string; tipo?: string; tamanho?: number }> | null
  itens_favoritos?: Array<{ id?: number; titulo: string; referencia?: string; imagem?: string; servico?: string; tecido?: string }> | null
  status: 'pendente' | 'importada' | 'descartada'
  pedido_id?: number | null
  created_at: string
}

export const TAMANHOS_ADULTOS = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG']
export const TAMANHOS_INFANTIS = ['2', '4', '6', '8', '10', '12', '14', '16']
export const MODELOS_GRADE = ['Tradicional', 'Baby Look', 'Regata', 'Cropped', 'Infantil', 'Manga Longa']

export const SERVICOS_LABELS: Record<string, string> = {
  sublimacao_total:      'Sublimação Total',
  sublimacao_localizada: 'Sublimação Localizada',
  serigrafia:            'Serigrafia',
  dtf:                   'DTF',
  bordado:               'Bordado',
  camisas_lisas:         'Camisas Lisas',
  conjuntos_esportivos:  'Conjuntos Esportivos',
  abadas:                'Abadás',
  fardamentos:           'Fardamentos',
  bandeiras:             'Bandeiras',
  bones:                 'Bonés',
  ecobags:               'Ecobags',
  criacao_artes:         'Criação de Artes',
  outros:                'Outros Serviços',
}

export const FORMAS_PAGAMENTO_LABELS: Record<FormaPagamento, string> = {
  pix:            'Pix',
  dinheiro:       'Dinheiro',
  cartao_debito:  'Cartão de Débito',
  cartao_credito: 'Cartão de Crédito',
  transferencia:  'Transferência',
  combinado:      'Pagamento Combinado',
}

export const STATUS_FINANCEIRO_LABELS: Record<StatusFinanceiro, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  entrada_recebida:     'Entrada recebida',
  parcialmente_pago:    'Parcialmente pago',
  pago_integralmente:   'Pago integralmente',
  reembolsado:          'Reembolsado',
}

export const ORCAMENTO_STATUS_LABELS: Record<OrcamentoStatus, string> = {
  rascunho:            'Rascunho',
  enviado:             'Enviado',
  aguardando_resposta: 'Aguardando resposta',
  aprovado:            'Aprovado',
  recusado:            'Recusado',
  expirado:            'Expirado',
}
