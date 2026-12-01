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
Route::get('/portfolio',[PortfolioController::class, 'index']);
Route::get('/portfolio-categorias', [PortfolioController::class, 'listarCategorias']);
Route::get('/portfolio/{portfolio}', [PortfolioController::class, 'show']);
Route::middleware('throttle:30,1')->post('/portfolio/{portfolio}/curtir', [PortfolioController::class, 'curtir']);

// Rastreio público de pedidos pelo WhatsApp / Telefone
Route::middleware('throttle:10,1')->post('/publico/rastreio', [RastreioController::class, 'rastrear']);
Route::middleware('throttle:10,1')->post('/publico/pedidos/{id}/anexar-referencias', [RastreioController::class, 'anexarReferencias']);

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

    // Pedidos
    Route::get('/pedidos',               [PedidoController::class, 'index']);
    Route::post('/pedidos',              [PedidoController::class, 'store']);
    Route::get('/pedidos/{pedido}',      [PedidoController::class, 'show']);
    Route::put('/pedidos/{pedido}',      [PedidoController::class, 'update']);
    Route::delete('/pedidos/{pedido}',   [PedidoController::class, 'destroy']);
    Route::post('/pedidos/{pedido}/cancelar', [PedidoController::class, 'cancelar']);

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
        Route::post('/admin/portfolio',                       [PortfolioController::class, 'store']);
        Route::post('/admin/portfolio/{portfolio}',          [PortfolioController::class, 'update']);
        Route::put('/admin/portfolio/{portfolio}',           [PortfolioController::class, 'update']);
        Route::patch('/admin/portfolio/{portfolio}/toggle-destaque', [PortfolioController::class, 'toggleDestaque']);
        Route::patch('/admin/portfolio/{portfolio}/toggle-ativo',    [PortfolioController::class, 'toggleAtivo']);
        Route::delete('/admin/portfolio/{portfolio}',         [PortfolioController::class, 'destroy']);

        // Gestão de Categorias e Serviços do Portfólio
        Route::post('/admin/portfolio-categorias',            [PortfolioController::class, 'storeCategoria']);
        Route::put('/admin/portfolio-categorias/{categoria}', [PortfolioController::class, 'updateCategoria']);
        Route::delete('/admin/portfolio-categorias/{categoria}', [PortfolioController::class, 'destroyCategoria']);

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
