import axios from 'axios'
import { useAuthStore } from '@/store/authStore'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Interceptor: injeta token Bearer automaticamente
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // Se for FormData, remove Content-Type fixo para o Axios/navegador adicionar multipart/form-data com boundary correto
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  }
  return config
})

// Interceptor: logout automático em 401
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api

// ─── Helpers de serviço ────────────────────────────────────────────────────

export const authService = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }).then((r) => r.data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then((r) => r.data),
}

export const pedidoService = {
  listar: (params?: Record<string, unknown>) =>
    api.get('/pedidos', { params }).then((r) => r.data),
  buscar: (id: number) =>
    api.get(`/pedidos/${id}`).then((r) => r.data),
  criar: (data: FormData | Record<string, unknown>) =>
    api.post('/pedidos', data).then((r) => r.data),
  atualizar: (id: number, data: Record<string, unknown>) =>
    api.put(`/pedidos/${id}`, data).then((r) => r.data),
  mudarStatus: (id: number, status: string) =>
    api.post(`/pedidos/${id}/status`, { status }).then((r) => r.data),
  cancelar: (id: number) =>
    api.post(`/pedidos/${id}/cancelar`).then((r) => r.data),
  linkAprovacao: (id: number) =>
    api.get(`/pedidos/${id}/link-aprovacao`).then((r) => r.data),
}

export const arteService = {
  listar: (pedidoId: number) =>
    api.get(`/pedidos/${pedidoId}/artes`).then((r) => r.data),
  enviar: (
    pedidoId: number,
    formData: FormData,
    onProgress?: (percent: number, loaded: number, total: number) => void
  ) =>
    api
      .post(`/pedidos/${pedidoId}/artes`, formData, {
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
            onProgress(percent, progressEvent.loaded, progressEvent.total)
          }
        },
      })
      .then((r) => r.data),
  marcarFinal: (arteId: number) =>
    api.patch(`/artes/${arteId}/marcar-final`).then((r) => r.data),
  desmarcarFinal: (arteId: number) =>
    api.patch(`/artes/${arteId}/desmarcar-final`).then((r) => r.data),
  ativar: (arteId: number) =>
    api.patch(`/artes/${arteId}/ativar`).then((r) => r.data),
  excluir: (arteId: number) =>
    api.delete(`/artes/${arteId}`).then((r) => r.data),
  revisar: (pedidoId: number, arteId: number, arteCompararId?: number) =>
    api.post(`/pedidos/${pedidoId}/revisar-arte`, {
      arte_id: arteId,
      arte_comparar_id: arteCompararId ?? null,
    }, { timeout: 90000 }).then((r) => r.data),
}

export const kanbanService = {
  buscar: () => api.get('/kanban').then((r) => r.data),
  mover: (pedidoId: number, novoStatus: string, ordem?: number) =>
    api.post('/kanban/mover', { pedido_id: pedidoId, novo_status: novoStatus, ordem })
      .then((r) => r.data),
}

export const dashboardService = {
  buscar: () => api.get('/dashboard').then((r) => r.data),
}

export const confeccaoService = {
  listar: (params?: Record<string, unknown>) =>
    api.get('/confeccoes', { params }).then((r) => r.data),
  buscar: (id: number) =>
    api.get(`/confeccoes/${id}`).then((r) => r.data),
  criar: (data: FormData | Record<string, unknown>) =>
    api.post('/confeccoes', data).then((r) => r.data),
  atualizar: (id: number, data: FormData | Record<string, unknown>) =>
    api.post(`/confeccoes/${id}`, data).then((r) => r.data),
  excluir: (id: number) =>
    api.delete(`/confeccoes/${id}`).then((r) => r.data),
}

export const whatsappService = {
  status:       () => api.get('/whatsapp/status').then(r => r.data),
  qrcode:       () => api.get('/whatsapp/qrcode').then(r => r.data),
  desconectar:  () => api.post('/whatsapp/desconectar').then(r => r.data),
  enviarTeste:  (numero: string, mensagem: string) =>
    api.post('/whatsapp/enviar-teste', { numero, mensagem }).then(r => r.data),
}

// ─── Prospecção (CRM de confecções novas) ──────────────────────────────────

export interface Prospecto {
  id: number
  nome: string | null
  cidade: string | null
  uf: string | null
  telefone: string | null
  data_abertura: string | null
  status: string
  etapa: number
  ultimo_envio_em: string | null
  respondeu_em: string | null
  notas: string | null
  origem: string
  nao_lida?: boolean
  valor_fechado?: number | null
  motivo_perda?: string | null
  proximo_contato_em?: string | null
  convertido_em?: string | null
}

export interface ProspeccaoCardResposta {
  id: number
  nome: string | null
  telefone: string | null
  cidade: string | null
  uf: string | null
  status: string
  etapa: number
  nao_lida: boolean
  valor_fechado: number | null
  motivo_perda: string | null
  proximo_contato_em: string | null
  notas: string | null
  respondeu_em: string | null
  convertido_em: string | null
  ultima_texto: string | null
  ultima_direcao: string | null
  ultima_em: string | null
}

export interface ProspeccaoPipeline {
  colunas: Record<'respondeu' | 'interessado' | 'cliente' | 'perdido', { total: number; itens: ProspeccaoCardResposta[] }>
  metricas: {
    enviados: number; responderam: number; interessados: number; clientes: number; perdidos: number; optout: number
    nao_lidas: number; retornos_hoje: number; valor_total: number
    taxa_resposta: number | null; taxa_conversao: number | null; resposta_cliente: number | null
  }
  por_modelo: { modelo: string; enviados: number; respostas: number; clientes: number; valor: number; taxa: number | null }[]
  por_uf: { uf: string; enviados: number; respostas: number; clientes: number; valor: number; taxa: number | null }[]
  motivos_perda: { motivo_perda: string; total: number }[]
}

export interface ProspeccaoConfig {
  ativo: boolean
  meu_nome: string
  limite_max_dia: number
  limite_inicial_dia: number
  aquecimento_passo: number
  hora_inicio: number
  hora_fim: number
  enviar_sabado?: boolean
  hora_fim_sabado?: number
  intervalo_min_seg: number
  intervalo_max_seg: number
  dias_followup_1: number
  dias_followup_2: number
}

export interface ProspeccaoResumo {
  funil: Record<string, number>
  total: number
  enviados_hoje: number
  limite_hoje: number
  dentro_horario: boolean
  config: ProspeccaoConfig
  por_modelo: { id: number; nome: string; enviados: number; respostas: number; taxa: number | null }[]
}

export interface ProspeccaoFilaItem {
  id: number
  nome: string | null
  cidade: string | null
  uf: string | null
  telefone: string
  tipo: 'inicial' | 'followup1' | 'followup2'
  modelo: string | null
  mensagem: string | null
}

export interface ProspeccaoModelo {
  id: number
  tipo: 'inicial' | 'followup1' | 'followup2'
  nome: string
  texto: string
  ativo: boolean
}

export const prospeccaoService = {
  resumo: (): Promise<ProspeccaoResumo> => api.get('/prospeccao/resumo').then(r => r.data),
  fila: (limite = 20): Promise<{ fila: ProspeccaoFilaItem[]; enviados_hoje: number; limite_hoje: number }> =>
    api.get('/prospeccao/fila', { params: { limite } }).then(r => r.data),
  listar: (params: Record<string, unknown>) =>
    api.get('/prospeccao/prospectos', { params }).then(r => r.data),
  criar: (data: Record<string, unknown>) => api.post('/prospeccao/prospectos', data).then(r => r.data),
  aprovar: (data: { acao: 'aprovar' | 'rejeitar' | 'pendente'; ids?: number[]; todos?: boolean; filtros?: Record<string, unknown> }) =>
    api.post('/prospeccao/prospectos/aprovar', data).then(r => r.data),
  pipeline: (): Promise<ProspeccaoPipeline> => api.get('/prospeccao/pipeline').then(r => r.data),
  responder: (id: number, texto: string) =>
    api.post(`/prospeccao/prospectos/${id}/responder`, { texto }).then(r => r.data),
  filtros: (params: { status?: string; uf?: string }): Promise<{ ufs: { uf: string; total: number }[]; cidades: { cidade: string; total: number }[] }> =>
    api.get('/prospeccao/filtros', { params }).then(r => r.data),
  importarLista: (lista: string) =>
    api.post('/prospeccao/prospectos/importar-lista', { lista }).then(r => r.data),
  atualizar: (id: number, data: Record<string, unknown>) =>
    api.patch(`/prospeccao/prospectos/${id}`, data).then(r => r.data),
  excluir: (id: number) => api.delete(`/prospeccao/prospectos/${id}`).then(r => r.data),
  mensagens: (id: number) => api.get(`/prospeccao/prospectos/${id}/mensagens`).then(r => r.data),
  modelos: (): Promise<ProspeccaoModelo[]> => api.get('/prospeccao/modelos').then(r => r.data),
  atualizarModelo: (id: number, data: Partial<ProspeccaoModelo>) =>
    api.put(`/prospeccao/modelos/${id}`, data).then(r => r.data),
  config: (data: Partial<ProspeccaoConfig>) => api.put('/prospeccao/config', data).then(r => r.data),
  waStatus: () => api.get('/prospeccao/whatsapp/status').then(r => r.data),
  waQrcode: () => api.get('/prospeccao/whatsapp/qrcode').then(r => r.data),
  waDesconectar: () => api.post('/prospeccao/whatsapp/desconectar').then(r => r.data),
  waWebhook: () => api.post('/prospeccao/whatsapp/configurar-webhook').then(r => r.data),
}

export const revisaoService = {
  comparar: (formData: FormData) =>
    api.post('/revisao/comparar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 90000,
    }).then((r) => r.data),
  historico: () =>
    api.get('/revisao/historico').then((r) => r.data),
}

export const aprovacaoService = {
  buscarPorToken: (token: string) =>
    api.get(`/aprovacao/${token}`).then((r) => r.data),
  aprovar: (token: string, nomeAprovador?: string) =>
    api.post(`/aprovacao/${token}/aprovar`, { nome_aprovador: nomeAprovador })
      .then((r) => r.data),
  pedirRevisao: (token: string, comentario: string, nomeAprovador?: string) =>
    api.post(`/aprovacao/${token}/revisao`, {
      comentario,
      nome_aprovador: nomeAprovador,
    }).then((r) => r.data),
}

export const rastreioService = {
  buscar: (telefone: string) =>
    api.post('/publico/rastreio', { telefone }).then((r) => r.data),
  anexarReferencias: (pedidoId: number, telefone: string, arquivos: File[]) => {
    const fd = new FormData()
    fd.append('telefone', telefone)
    arquivos.forEach((file) => fd.append('arquivos[]', file))
    return api.post(`/publico/pedidos/${pedidoId}/anexar-referencias`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data)
  },
}

export const creditoService = {
  saldo: () => api.get('/creditos/saldo').then((r) => r.data),
  comprar: (quantidade: number) =>
    api.post('/creditos/comprar', { quantidade }).then((r) => r.data),
  confirmarPagamento: (transacaoId: number) =>
    api.post(`/creditos/confirmar-pagamento/${transacaoId}`).then((r) => r.data),
  historico: () => api.get('/creditos/historico').then((r) => r.data),
  adminAjustar: (
    confeccaoId: number,
    data: { quantidade: number; operacao: 'adicionar' | 'remover' | 'definir'; motivo?: string }
  ) => api.post(`/admin/confeccoes/${confeccaoId}/creditos`, data).then((r) => r.data),
}

export interface ShopItem {
  id: string
  db_id?: number
  codigo?: string
  nome: string
  categoria: 'artes' | 'ia' | 'servicos' | 'urgencia' | 'combos' | string
  quantidade: number
  valor: number
  valor_original?: number
  descricao: string
  entrega_sla: string
  badge?: string
  destaque?: boolean
  icone?: string
  imagem?: string
  itens_inclusos: string[]
  ativo?: boolean
  ordem?: number
}

export interface ShopPedido {
  id: number
  confeccao_id: number | null
  user_id: number
  item_id: string
  item_nome: string
  categoria: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  status: 'pendente' | 'pago' | 'concluido' | 'cancelado'
  txid?: string
  pix_codigo?: string
  pix_qrcode?: string
  detalhes?: string
  pago_em?: string
  concluido_em?: string
  created_at: string
  confeccao?: { id: number; nome: string }
  user?: { id: number; name: string; email: string }
}

export interface ShopDados {
  itens: ShopItem[]
  saldo: {
    is_admin: boolean
    artes_extras: number
    creditos_ia: number
    artes_usadas_mes: number
    limite_mensal: number
    artes_disponiveis: number
    confeccao_nome?: string
  }
}

export const shopService = {
  listarItens: (): Promise<ShopDados> => api.get('/shop/itens').then((r) => r.data),
  comprar: (data: { item_id: string; detalhes?: string; pedido_id?: number }) =>
    api.post('/shop/comprar', data).then((r) => r.data),
  confirmarPagamento: (pedidoId: number) =>
    api.post(`/shop/pedidos/${pedidoId}/confirmar-pagamento`).then((r) => r.data),
  meusPedidos: (): Promise<ShopPedido[]> => api.get('/shop/pedidos').then((r) => r.data),
  adminPedidos: (params?: { status?: string; categoria?: string; confeccao_id?: number }) =>
    api.get('/admin/shop/pedidos', { params }).then((r) => r.data),
  adminAtualizarStatus: (pedidoId: number, data: { status: string; detalhes?: string }) =>
    api.patch(`/admin/shop/pedidos/${pedidoId}`, data).then((r) => r.data),

  // Gestão de Itens e Combos do Catálogo (Admin)
  adminListarItens: (params?: { categoria?: string; search?: string; ativo?: string }): Promise<ShopItem[]> =>
    api.get('/admin/shop/itens', { params }).then((r) => r.data),
  adminCriarItem: (data: FormData | Record<string, unknown>) =>
    api.post('/admin/shop/itens', data).then((r) => r.data),
  adminAtualizarItem: (id: number, data: FormData | Record<string, unknown>) =>
    api.post(`/admin/shop/itens/${id}`, data).then((r) => r.data),
  adminToggleAtivo: (id: number) =>
    api.patch(`/admin/shop/itens/${id}/toggle-ativo`).then((r) => r.data),
  adminExcluirItem: (id: number) =>
    api.delete(`/admin/shop/itens/${id}`).then((r) => r.data),
}

// ─── Portfólio / Catálogo de Trabalhos Realizados ──────────────────────────

export interface PortfolioItem {
  id: number
  titulo: string
  categoria: string
  servico?: string
  subtitulo?: string
  descricao?: string
  imagem_principal: string
  galeria?: string[]
  cliente?: string
  ano?: string
  tecido?: string
  tecnica?: string
  cores?: string[]
  tags?: string[]
  destaque: boolean
  curtidas: number
  ordem: number
  ativo: boolean
  created_at?: string
  updated_at?: string
}

export interface PortfolioResposta {
  itens: PortfolioItem[]
  metricas: {
    total: number
    destaques: number
    total_curtidas: number
    categorias: Record<string, number>
    servicos?: Record<string, number>
  }
}

export interface PortfolioCategoriaItem {
  id: number
  nome: string
  slug: string
  tipo: 'segmento' | 'servico'
  ordem: number
  ativo: boolean
  total_itens?: number
  created_at?: string
  updated_at?: string
}

export interface PortfolioCategoriasResposta {
  categorias: PortfolioCategoriaItem[]
  servicos: PortfolioCategoriaItem[]
  todas: PortfolioCategoriaItem[]
}

export const portfolioService = {
  listar: (params?: {
    categoria?: string
    servico?: string
    busca?: string
    destaque_only?: boolean
    incluir_inativos?: boolean
  }): Promise<PortfolioResposta> =>
    api.get('/portfolio', { params }).then((r) => r.data),
  buscar: (id: number): Promise<PortfolioItem> =>
    api.get(`/portfolio/${id}`).then((r) => r.data),
  curtir: (id: number): Promise<{ success: boolean; curtidas: number }> =>
    api.post(`/portfolio/${id}/curtir`).then((r) => r.data),
  adminCriar: (data: FormData | Record<string, unknown>): Promise<PortfolioItem> =>
    api.post('/admin/portfolio', data, {
      headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {},
    }).then((r) => r.data),
  adminAtualizar: (id: number, data: FormData | Record<string, unknown>): Promise<PortfolioItem> =>
    api.post(`/admin/portfolio/${id}`, data, {
      headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {},
    }).then((r) => r.data),
  adminToggleDestaque: (id: number) =>
    api.patch(`/admin/portfolio/${id}/toggle-destaque`).then((r) => r.data),
  adminToggleAtivo: (id: number) =>
    api.patch(`/admin/portfolio/${id}/toggle-ativo`).then((r) => r.data),
  adminExcluir: (id: number) =>
    api.delete(`/admin/portfolio/${id}`).then((r) => r.data),

  // Gestão de Categorias e Serviços
  listarCategorias: (todas = false): Promise<PortfolioCategoriasResposta> =>
    api.get('/portfolio-categorias', { params: { todas } }).then((r) => r.data),
  adminCriarCategoria: (data: {
    nome: string
    slug?: string
    tipo: 'segmento' | 'servico'
    ordem?: number
    ativo?: boolean
  }): Promise<PortfolioCategoriaItem> =>
    api.post('/admin/portfolio-categorias', data).then((r) => r.data),
  adminAtualizarCategoria: (
    id: number,
    data: Partial<PortfolioCategoriaItem>
  ): Promise<PortfolioCategoriaItem> =>
    api.put(`/admin/portfolio-categorias/${id}`, data).then((r) => r.data),
  adminExcluirCategoria: (
    id: number,
    forcar = false
  ): Promise<{ message: string }> =>
    api.delete(`/admin/portfolio-categorias/${id}`, { params: { forcar } }).then((r) => r.data),
}



// ─── Orçamentos de artes (admin) ────────────────────────────────────────────
export const orcamentoService = {
  listar: () => api.get('/orcamentos').then((r) => r.data),
  dashboard: () => api.get('/orcamentos/dashboard').then((r) => r.data),
  clientes: (q: string) => api.get('/orcamentos/clientes', { params: { q } }).then((r) => r.data),
  criar: (data: Record<string, unknown>) => api.post('/orcamentos', data).then((r) => r.data),
  atualizar: (id: number, data: Record<string, unknown>) => api.put(`/orcamentos/${id}`, data).then((r) => r.data),
  excluir: (id: number) => api.delete(`/orcamentos/${id}`).then((r) => r.data),
  status: (id: number, status: 'aberto' | 'perdido') => api.patch(`/orcamentos/${id}/status`, { status }).then((r) => r.data),
  converter: (id: number, data: { confeccao_id: number; tipo_impressao: string }) =>
    api.post(`/orcamentos/${id}/converter`, data).then((r) => r.data),
}

// ─── Financeiro: saídas e dashboards por origem (admin) ─────────────────────
export type OrigemFin = 'pedidos' | 'orcamentos'
export const financeiroService = {
  dashboard: (origem: OrigemFin, periodo: string) =>
    api.get('/financeiro/dashboard', { params: { origem, periodo } }).then((r) => r.data),
  saidas: (params?: { origem?: OrigemFin; mes?: string }) => api.get('/saidas', { params }).then((r) => r.data),
  criarSaida: (data: Record<string, unknown>) => api.post('/saidas', data).then((r) => r.data),
  atualizarSaida: (id: number, data: Record<string, unknown>) => api.put(`/saidas/${id}`, data).then((r) => r.data),
  excluirSaida: (id: number) => api.delete(`/saidas/${id}`).then((r) => r.data),
  cliente: (nome: string, whatsapp: string) => api.get('/financeiro/cliente', { params: { nome, whatsapp } }).then((r) => r.data),
  marcarPago: (pedidoId: number, pago: boolean) => api.patch(`/pedidos/${pedidoId}/pagamento`, { pago }).then((r) => r.data),
}

// ─── Prospecção: acompanhamento manual (planilha no sistema, não envia mensagens) ───
export const acompanhamentoService = {
  listar: () => api.get('/prospeccao/acompanhamentos').then((r) => r.data),
  resumo: () => api.get('/prospeccao/acompanhamentos/resumo').then((r) => r.data),
  criar: (data: Record<string, unknown>) => api.post('/prospeccao/acompanhamentos', data).then((r) => r.data),
  atualizar: (id: number, data: Record<string, unknown>) => api.put(`/prospeccao/acompanhamentos/${id}`, data).then((r) => r.data),
  excluir: (id: number) => api.delete(`/prospeccao/acompanhamentos/${id}`).then((r) => r.data),
}
