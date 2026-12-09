<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ConfeccaoController;
use App\Http\Controllers\Api\PedidoController;
use App\Http\Controllers\Api\OrcamentoController;
use App\Http\Controllers\Api\SaidaController;
use App\Http\Controllers\Api\FinanceiroController;
use App\Http\Controllers\Api\ArteController;
use App\Http\Controllers\Api\AprovacaoController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\KanbanController;
use App\Http\Controllers\Api\CreditoController;
use App\Http\Controllers\Api\ShopController;
use App\Http\Controllers\Api\PortfolioController;
use App\Http\Controllers\Api\LandingPageController;
use App\Http\Controllers\RevisaoArteController;
use App\Http\Controllers\RevisaoImagemController;
use App\Http\Controllers\WhatsAppController;
use App\Http\Controllers\ProspeccaoController;
use App\Http\Controllers\ProspeccaoAcompanhamentoController;
use App\Http\Controllers\Api\Publico\RastreioController;
use App\Http\Controllers\Api\GrupoController;
use App\Http\Controllers\Api\GrupoPublicoController;
use App\Http\Controllers\Api\GrupoParticipanteController;
use App\Http\Controllers\Api\GrupoConfeccaoController;
use App\Http\Controllers\Api\GrupoExportController;
use App\Http\Controllers\Api\ClientesController;
use App\Http\Controllers\Api\TabelaPrecosController;
use App\Http\Controllers\Api\PedidoModuloController;
use App\Http\Controllers\Api\ProducaoController;
use App\Http\Controllers\Api\EstoqueCamisaController;
use App\Http\Controllers\Api\CatalogoSolicitacaoController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Rotas públicas (sem autenticação)
|--------------------------------------------------------------------------
*/

// Rate limit: 10 tentativas por minuto por IP
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login']);
});

// Aprovação pública via token único
// Rate limit: 30 req/min para visualização, 5/min para responder (evita spam de aprovações)
Route::middleware('throttle:30,1')->get('/aprovacao/{token}', [AprovacaoController::class, 'showPublico']);
Route::middleware('throttle:5,1')->group(function () {
    Route::post('/aprovacao/{token}/responder', [AprovacaoController::class, 'responder']);
    Route::post('/aprovacao/{token}/aprovar',   [AprovacaoController::class, 'aprovar']);
    Route::post('/aprovacao/{token}/revisao',   [AprovacaoController::class, 'pedirRevisao']);
});

// Webhook público da Evolution API
Route::middleware('throttle:120,1')->post('/whatsapp/webhook', [WhatsAppController::class, 'webhook']);

// Webhook público da instância de prospecção (respostas dos contatos)
Route::middleware('throttle:120,1')->post('/prospeccao/webhook', [ProspeccaoController::class, 'webhook']);

// Portfólio / Catálogo público de trabalhos
Route::get('/portfolio', [PortfolioController::class, 'index']);
Route::get('/portfolio-categorias', [PortfolioController::class, 'listarCategorias']);
Route::get('/portfolio/{portfolio}', [PortfolioController::class, 'show']);
Route::middleware('throttle:30,1')->post('/portfolio/{portfolio}/curtir', [PortfolioController::class, 'curtir']);
Route::middleware('throttle:60,1')->post('/portfolio/{portfolio}/visualizar', [PortfolioController::class, 'visualizar']);
Route::get('/publico/portfolio-config', [PortfolioController::class, 'publicConfig']);

// Landing Page pública (somente versão publicada)
Route::get('/publico/landing-page', [LandingPageController::class, 'publicShow']);

// Rastreio público de pedidos pelo WhatsApp / Telefone
Route::middleware('throttle:10,1')->post('/publico/rastreio', [RastreioController::class, 'rastrear']);
Route::middleware('throttle:10,1')->post('/publico/pedidos/{id}/anexar-referencias', [RastreioController::class, 'anexarReferencias']);

// Solicitação de orçamento pelo Catálogo Público
Route::middleware('throttle:20,1')->post('/publico/catalogo-solicitacao', [CatalogoSolicitacaoController::class, 'storePublico']);

// Rotas públicas do módulo Grupos de Camisas
Route::middleware('throttle:60,1')->group(function () {
    Route::get('/publico/grupos/{token}', [GrupoPublicoController::class, 'showPublico']);
    Route::get('/publico/grupos/{token}/verificar-numero', [GrupoPublicoController::class, 'verificarNumero']);
    Route::get('/publico/grupos/{token}/participante/{tokenEdicao}', [GrupoPublicoController::class, 'consultarEdicao']);
});
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/publico/grupos/{token}/validar-senha', [GrupoPublicoController::class, 'validarSenha']);
    Route::post('/publico/grupos/{token}/participar', [GrupoPublicoController::class, 'participar']);
});
Route::middleware('throttle:30,1')->group(function () {
    Route::put('/publico/grupos/{token}/participante/{tokenEdicao}', [GrupoPublicoController::class, 'salvarEdicao']);
    Route::post('/publico/grupos/{token}/solicitar-fora-prazo', [GrupoPublicoController::class, 'solicitarForaPrazo']);
});

/*
|--------------------------------------------------------------------------
| Rotas protegidas (Sanctum)
|--------------------------------------------------------------------------
*/

Route::middleware(['auth:sanctum', 'ativo'])->group(function () {

    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me',      [AuthController::class, 'me']);

    // Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index']);

    // Kanban (somente admin)
    Route::middleware('admin')->group(function () {
        Route::get('/kanban',        [KanbanController::class, 'index']);
        Route::post('/kanban/mover', [KanbanController::class, 'mover']);
    });

    // Confecções (admin: CRUD completo | confeccao: só visualiza/atualiza própria)
    Route::get('/confeccoes',              [ConfeccaoController::class, 'index']);
    Route::get('/confeccoes/{confeccao}',  [ConfeccaoController::class, 'show']);
    Route::put('/confeccoes/{confeccao}',  [ConfeccaoController::class, 'update']);
    Route::post('/confeccoes/{confeccao}', [ConfeccaoController::class, 'update']);

    // Orçamentos de artes (somente admin)
    Route::middleware('admin')->group(function () {
        Route::get('/orcamentos/dashboard',              [OrcamentoController::class, 'dashboard']);
        Route::get('/orcamentos/clientes',               [OrcamentoController::class, 'clientes']);
        Route::get('/orcamentos',                        [OrcamentoController::class, 'index']);
        Route::post('/orcamentos',                       [OrcamentoController::class, 'store']);
        Route::put('/orcamentos/{orcamento}',            [OrcamentoController::class, 'update']);
        Route::delete('/orcamentos/{orcamento}',         [OrcamentoController::class, 'destroy']);
        Route::patch('/orcamentos/{orcamento}/status',   [OrcamentoController::class, 'status']);
        Route::post('/orcamentos/{orcamento}/converter', [OrcamentoController::class, 'converter']);
    });

    // Financeiro: saídas e dashboards separados (pedidos normais x orçamentos) - somente admin
    Route::middleware('admin')->group(function () {
        Route::get('/financeiro/dashboard',  [FinanceiroController::class, 'dashboard']);
        Route::get('/financeiro/cliente',    [FinanceiroController::class, 'cliente']);
        Route::get('/saidas',                [SaidaController::class, 'index']);
        Route::post('/saidas',               [SaidaController::class, 'store']);
        Route::put('/saidas/{saida}',        [SaidaController::class, 'update']);
        Route::delete('/saidas/{saida}',     [SaidaController::class, 'destroy']);
        Route::patch('/pedidos/{pedido}/pagamento', [PedidoController::class, 'pagamento']);
    });

    // Clientes (busca e cadastro rápido)
    Route::get('/clientes',              [ClientesController::class, 'index']);
    Route::post('/clientes',             [ClientesController::class, 'store']);
    Route::put('/clientes/{cliente}',    [ClientesController::class, 'update']);

    // Tabela de Preços e Calculadora Automática
    Route::get('/tabela-precos',         [TabelaPrecosController::class, 'index']);
    Route::post('/tabela-precos/calcular', [TabelaPrecosController::class, 'calcular']);
    Route::middleware('admin')->group(function () {
        Route::post('/tabela-precos/servicos',               [TabelaPrecosController::class, 'storeServico']);
        Route::put('/tabela-precos/servicos/{servico}',      [TabelaPrecosController::class, 'updateServico']);
        Route::post('/tabela-precos/regras',                 [TabelaPrecosController::class, 'storeRegra']);
        Route::put('/tabela-precos/regras/{regra}',          [TabelaPrecosController::class, 'updateRegra']);
        Route::patch('/tabela-precos/regras/{regra}/toggle', [TabelaPrecosController::class, 'toggleRegra']);
        Route::delete('/tabela-precos/regras/{regra}',       [TabelaPrecosController::class, 'destroyRegra']);
        Route::post('/tabela-precos/duplicar',               [TabelaPrecosController::class, 'duplicarTabela']);
    });

    // Módulo Integrado de Pedidos e Orçamentos (rotas estáticas antes das paramétricas)
    Route::get('/pedidos/indicadores',             [PedidoModuloController::class, 'indicadores']);
    Route::post('/pedidos/completo',               [PedidoModuloController::class, 'storeCompleto']);
    Route::post('/pedidos/interpretar-lista-ia',   [PedidoModuloController::class, 'interpretarListaIa']);

    // Pedidos (compatibilidade + completo)
    Route::get('/pedidos',               [PedidoController::class, 'index']);
    Route::post('/pedidos',              [PedidoController::class, 'store']);
    Route::get('/pedidos/{pedido}',      [PedidoController::class, 'show']);
    Route::get('/pedidos/{pedido}/completo', [PedidoModuloController::class, 'showCompleto']);
    Route::put('/pedidos/{pedido}',      [PedidoController::class, 'update']);
    Route::put('/pedidos/{pedido}/completo', [PedidoModuloController::class, 'updateCompleto']);
    Route::delete('/pedidos/{pedido}',   [PedidoController::class, 'destroy']);
    Route::post('/pedidos/{pedido}/cancelar', [PedidoController::class, 'cancelar']);
    Route::post('/pedidos/{pedido}/duplicar', [PedidoModuloController::class, 'duplicar']);
    Route::post('/pedidos/{pedido}/converter-orcamento', [PedidoModuloController::class, 'converterOrcamento']);
    Route::patch('/pedidos/{pedido}/orcamento-status', [PedidoModuloController::class, 'atualizarStatusOrcamento']);
    Route::patch('/pedidos/{pedido}/arte-status', [PedidoModuloController::class, 'atualizarArteStatus']);

    // Pagamentos múltiplos e upload de comprovante
    Route::post('/pedidos/{pedido}/pagamentos', [PedidoModuloController::class, 'registrarPagamento']);
    Route::delete('/pedidos/{pedido}/pagamentos/{pagamento}', [PedidoModuloController::class, 'removerPagamento'])->middleware('admin');

    // Produção, Costureiras, Conferência/QA, Estoque e Catálogo (Admin)
    Route::middleware('admin')->group(function () {
        Route::post('/pedidos/{pedido}/producao/avancar', [ProducaoController::class, 'avancarEtapa']);
        Route::put('/pedidos/{pedido}/producao/fluxo',    [ProducaoController::class, 'atualizarFluxo']);
        Route::post('/pedidos/{pedido}/conferencia',      [ProducaoController::class, 'conferenciaSalvar']);

        Route::get('/costureiras',                        [ProducaoController::class, 'costureirasIndex']);
        Route::post('/costureiras',                       [ProducaoController::class, 'costureirasStore']);
        Route::put('/costureiras/{costureira}',           [ProducaoController::class, 'costureirasUpdate']);
        Route::get('/costuras',                           [ProducaoController::class, 'costurasGeralIndex']);
        Route::post('/pedidos/{pedido}/costuras',         [ProducaoController::class, 'costurasStore']);
        Route::put('/costuras/{costura}/receber',         [ProducaoController::class, 'costurasReceber']);

        Route::get('/estoque-camisas',                    [EstoqueCamisaController::class, 'index']);
        Route::post('/estoque-camisas',                   [EstoqueCamisaController::class, 'store']);
        Route::post('/estoque-camisas/{estoqueCamisa}/movimentar', [EstoqueCamisaController::class, 'movimentar']);

        Route::get('/catalogo-solicitacoes',              [CatalogoSolicitacaoController::class, 'index']);
        Route::get('/catalogo-solicitacoes/{solicitacao}',[CatalogoSolicitacaoController::class, 'show']);
        Route::patch('/catalogo-solicitacoes/{solicitacao}/descartar', [CatalogoSolicitacaoController::class, 'descartar']);
    });

    // Mover status no kanban (somente admin)
    Route::patch('/pedidos/{pedido}/status', [PedidoController::class, 'moverStatus'])
        ->middleware('admin');

    // Link público de aprovação
    Route::get('/pedidos/{pedido}/link-aprovacao', [PedidoController::class, 'linkAprovacao']);

    // Artes (histórico de versões por pedido)
    Route::get('/pedidos/{pedido}/artes',   [ArteController::class, 'index']);
    Route::post('/pedidos/{pedido}/artes',  [ArteController::class, 'store']);
    Route::delete('/artes/{arte}',          [ArteController::class, 'destroy']);
    Route::patch('/artes/{arte}/marcar-final',   [ArteController::class, 'marcarFinal']);
    Route::patch('/artes/{arte}/desmarcar-final', [ArteController::class, 'desmarcarFinal']);
    Route::patch('/artes/{arte}/ativar',          [ArteController::class, 'tornarAtiva']);

    // Histórico de aprovações (autenticado)
    Route::get('/pedidos/{pedido}/aprovacoes', [AprovacaoController::class, 'historico']);

    // Revisão de arte com IA
    Route::post('/revisao/comparar',   [RevisaoImagemController::class, 'comparar']);
    Route::get('/revisao/historico',   [RevisaoImagemController::class, 'historico']);
    Route::post('/pedidos/{pedido}/revisar-arte', [RevisaoArteController::class, 'revisar']);

    // Gestão de Créditos de IA (R$ 5,00 por análise)
    Route::get('/creditos/saldo',                          [CreditoController::class, 'saldo']);
    Route::post('/creditos/comprar',                       [CreditoController::class, 'comprar']);
    Route::post('/creditos/confirmar-pagamento/{transacao}', [CreditoController::class, 'confirmarPagamento']);
    Route::get('/creditos/historico',                      [CreditoController::class, 'historico']);

    // Gestão de créditos pelo Admin
    Route::post('/admin/confeccoes/{confeccao}/creditos',  [CreditoController::class, 'adminAjustarCreditos'])
        ->middleware('admin');

    // Shop de Itens Avulsos & Serviços
    Route::get('/shop/itens',                              [ShopController::class, 'itens']);
    Route::post('/shop/comprar',                           [ShopController::class, 'comprar']);
    Route::post('/shop/pedidos/{pedido}/confirmar-pagamento', [ShopController::class, 'confirmarPagamento']);
    Route::get('/shop/pedidos',                            [ShopController::class, 'meusPedidos']);

    // Gestão do Shop pelo Admin e Operações Administrativas
    Route::middleware('admin')->group(function () {
        // Confecções (criação e exclusão restritas ao Admin)
        Route::post('/confeccoes',             [ConfeccaoController::class, 'store']);
        Route::delete('/confeccoes/{confeccao}', [ConfeccaoController::class, 'destroy']);

        Route::get('/admin/shop/pedidos',                  [ShopController::class, 'adminPedidos']);
        Route::patch('/admin/shop/pedidos/{pedido}',       [ShopController::class, 'adminAtualizarStatus']);

        // Gestão de Itens, Produtos e Combos do Shop
        Route::get('/admin/shop/itens',                    [ShopController::class, 'adminListarItens']);
        Route::post('/admin/shop/itens',                   [ShopController::class, 'adminCriarItem']);
        Route::post('/admin/shop/itens/{item}',            [ShopController::class, 'adminAtualizarItem']);
        Route::put('/admin/shop/itens/{item}',             [ShopController::class, 'adminAtualizarItem']);
        Route::patch('/admin/shop/itens/{item}/toggle-ativo',[ShopController::class, 'adminToggleAtivo']);
        Route::delete('/admin/shop/itens/{item}',          [ShopController::class, 'adminExcluirItem']);

        // Gestão do Portfólio / Catálogo de Trabalhos
        Route::post('/admin/portfolio',                                 [PortfolioController::class, 'store']);
        Route::post('/admin/portfolio/importar-lote',                   [PortfolioController::class, 'importarLote']);
        Route::patch('/admin/portfolio/reordenar',                      [PortfolioController::class, 'reordenar']);
        Route::post('/admin/portfolio/{portfolio}',                     [PortfolioController::class, 'update']);
        Route::put('/admin/portfolio/{portfolio}',                      [PortfolioController::class, 'update']);
        Route::post('/admin/portfolio/{portfolio}/duplicar',            [PortfolioController::class, 'duplicar']);
        Route::patch('/admin/portfolio/{portfolio}/toggle-flag',        [PortfolioController::class, 'toggleFlag']);
        Route::patch('/admin/portfolio/{portfolio}/toggle-destaque',    [PortfolioController::class, 'toggleDestaque']);
        Route::patch('/admin/portfolio/{portfolio}/toggle-ativo',       [PortfolioController::class, 'toggleAtivo']);
        Route::delete('/admin/portfolio/{portfolio}',                   [PortfolioController::class, 'destroy']);

        // Gestão de Categorias e Serviços do Portfólio
        Route::post('/admin/portfolio-categorias',                      [PortfolioController::class, 'storeCategoria']);
        Route::put('/admin/portfolio-categorias/{categoria}',           [PortfolioController::class, 'updateCategoria']);
        Route::delete('/admin/portfolio-categorias/{categoria}',        [PortfolioController::class, 'destroyCategoria']);

        // Configuração da Página Pública do Portfólio (Banner, Diferenciais, Parceiras)
        Route::get('/admin/portfolio-config',                           [PortfolioController::class, 'adminConfig']);
        Route::put('/admin/portfolio-config/rascunho',                  [PortfolioController::class, 'saveConfigDraft']);
        Route::post('/admin/portfolio-config/publicar',                 [PortfolioController::class, 'publishConfig']);
        Route::post('/admin/portfolio-config/restaurar',                [PortfolioController::class, 'restoreConfig']);

        // Gestão da Landing Page & Biblioteca de Mídia (exclusivo Admin)
        Route::get('/admin/landing-page',                        [LandingPageController::class, 'adminShow']);
        Route::put('/admin/landing-page/rascunho',               [LandingPageController::class, 'saveDraft']);
        Route::post('/admin/landing-page/publicar',              [LandingPageController::class, 'publish']);
        Route::post('/admin/landing-page/restaurar-publicada',   [LandingPageController::class, 'restorePublished']);
        Route::get('/admin/landing-page/midias',                 [LandingPageController::class, 'listMedia']);
        Route::post('/admin/landing-page/midias',                [LandingPageController::class, 'uploadMedia']);
        Route::post('/admin/landing-page/midias/{midia}/substituir', [LandingPageController::class, 'replaceMedia']);
        Route::delete('/admin/landing-page/midias/{midia}',      [LandingPageController::class, 'deleteMedia']);

        // WhatsApp (Evolution API — exclusivo Admin)
        Route::get('/whatsapp/alertas',                [WhatsAppController::class, 'alertas']);
        Route::get('/whatsapp/status',                 [WhatsAppController::class, 'status']);
        Route::get('/whatsapp/qrcode',                 [WhatsAppController::class, 'qrcode']);
        Route::post('/whatsapp/desconectar',           [WhatsAppController::class, 'desconectar']);
        Route::post('/whatsapp/enviar-teste',          [WhatsAppController::class, 'enviarTeste']);
        Route::post('/whatsapp/configurar-webhook',    [WhatsAppController::class, 'configurarWebhook']);
        Route::get('/whatsapp/webhook-status',         [WhatsAppController::class, 'webhookStatus']);

        // Prospecção (CRM de confecções novas — exclusivo Admin)
        Route::prefix('prospeccao')->group(function () {
            Route::get('/resumo',                          [ProspeccaoController::class, 'resumo']);
            Route::get('/fila',                            [ProspeccaoController::class, 'fila']);
            Route::get('/filtros',                         [ProspeccaoController::class, 'filtros']);
            Route::get('/pipeline',                        [ProspeccaoController::class, 'pipeline']);
            Route::post('/prospectos/{prospecto}/responder', [ProspeccaoController::class, 'responder']);
            Route::get('/prospectos',                      [ProspeccaoController::class, 'listar']);
            Route::post('/prospectos',                     [ProspeccaoController::class, 'criar']);
            Route::post('/prospectos/importar-lista',      [ProspeccaoController::class, 'importarLista']);
            Route::post('/prospectos/aprovar',             [ProspeccaoController::class, 'aprovar']);
            Route::patch('/prospectos/{prospecto}',        [ProspeccaoController::class, 'atualizar']);
            Route::delete('/prospectos/{prospecto}',       [ProspeccaoController::class, 'excluir']);
            Route::get('/prospectos/{prospecto}/mensagens', [ProspeccaoController::class, 'mensagens']);
            Route::get('/modelos',                         [ProspeccaoController::class, 'modelos']);
            Route::put('/modelos/{modelo}',                [ProspeccaoController::class, 'atualizarModelo']);
            Route::put('/config',                          [ProspeccaoController::class, 'atualizarConfig']);
            Route::get('/whatsapp/status',                 [ProspeccaoController::class, 'status']);
            Route::get('/whatsapp/qrcode',                 [ProspeccaoController::class, 'qrcode']);
            Route::post('/whatsapp/desconectar',           [ProspeccaoController::class, 'desconectar']);
            Route::post('/whatsapp/configurar-webhook',    [ProspeccaoController::class, 'configurarWebhook']);

            // Acompanhamento manual (planilha no sistema; não envia mensagens)
            Route::get('/acompanhamentos/resumo',           [ProspeccaoAcompanhamentoController::class, 'resumo']);
            Route::get('/acompanhamentos',                  [ProspeccaoAcompanhamentoController::class, 'index']);
            Route::post('/acompanhamentos',                 [ProspeccaoAcompanhamentoController::class, 'store']);
            Route::put('/acompanhamentos/{acompanhamento}', [ProspeccaoAcompanhamentoController::class, 'update']);
            Route::delete('/acompanhamentos/{acompanhamento}', [ProspeccaoAcompanhamentoController::class, 'destroy']);
        });
    });

    // Módulo Grupos de Camisas (Admin, Cliente e Confecção)
    Route::get('/grupos',                     [GrupoController::class, 'index']);
    Route::post('/grupos',                    [GrupoController::class, 'store']);
    Route::get('/grupos/{id}',                [GrupoController::class, 'show']);
    Route::put('/grupos/{id}',                [GrupoController::class, 'update']);
    Route::delete('/grupos/{id}',             [GrupoController::class, 'destroy']);
    Route::post('/grupos/{id}/duplicar',      [GrupoController::class, 'duplicar']);
    Route::post('/grupos/{id}/confirmar',     [GrupoController::class, 'confirmar']);
    Route::post('/grupos/{id}/reabrir',       [GrupoController::class, 'reabrir']);

    // Participantes e Pagamentos
    Route::post('/grupos/{id}/participantes',                                        [GrupoParticipanteController::class, 'store']);
    Route::put('/grupos/{id}/participantes/{participanteId}',                        [GrupoParticipanteController::class, 'update']);
    Route::delete('/grupos/{id}/participantes/{participanteId}',                     [GrupoParticipanteController::class, 'destroy']);
    Route::post('/grupos/{id}/participantes/{participanteId}/pagamentos',            [GrupoParticipanteController::class, 'registrarPagamento']);
    Route::delete('/grupos/{id}/participantes/{participanteId}/pagamentos/{pagamentoId}', [GrupoParticipanteController::class, 'excluirPagamento']);
    Route::post('/grupos/{id}/solicitacoes/{solicitacaoId}/avaliar',                 [GrupoParticipanteController::class, 'avaliarSolicitacao']);

    // Confecção, Produção e Exportações
    Route::post('/grupos/{id}/tabela-medidas',    [GrupoConfeccaoController::class, 'salvarTabelaMedidas']);
    Route::post('/grupos/{id}/status-producao',   [GrupoConfeccaoController::class, 'atualizarStatusProducao']);
    Route::get('/grupos/{id}/totais-producao',    [GrupoExportController::class, 'totaisProducao']);
    Route::get('/grupos/{id}/exportar-csv',       [GrupoExportController::class, 'exportarCsv']);
    Route::get('/grupos/{id}/exportar-pdf',       [GrupoExportController::class, 'exportarPdf']);
    Route::get('/grupos/{id}/imprimir-ordem',     [GrupoExportController::class, 'ordemImpressao']);
});
