<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CatalogoSolicitacao;
use App\Models\Cliente;
use App\Models\Confeccao;
use App\Models\Pedido;
use App\Models\PedidoItem;
use App\Models\PedidoPagamento;
use App\Models\PedidoPersonalizacao;
use App\Models\PedidoProducaoLog;
use App\Models\TabelaPrecoServico;
use App\Services\CalculadoraPrecoService;
use App\Services\EstoqueService;
use App\Services\PedidoAuditoriaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class PedidoModuloController extends Controller
{
    public function indicadores(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user && $user->isAdmin();

        $base = Pedido::query();
        if ($user && $user->isConfeccao()) {
            $base->where('confeccao_id', $user->confeccao?->id ?? 0);
        }

        $hoje = now()->toDateString();
        $inicioMes = now()->startOfMonth();

        $pedidos = (clone $base)->where(function ($q) {
            $q->whereNull('tipo_registro')->orWhere('tipo_registro', 'pedido');
        })->get();

        $orcamentos = (clone $base)->where('tipo_registro', 'orcamento')->get();

        $orcamentosPendentes = $orcamentos->filter(
            fn (Pedido $p) => in_array($p->orcamento_status ?? 'rascunho', ['rascunho', 'enviado', 'aguardando_resposta'], true)
        )->count();

        $ativos = $pedidos->where('status', '!=', 'cancelado');

        $aguardandoPagamento = $ativos->filter(
            fn (Pedido $p) => (float) $p->valor > 0 && in_array($p->status_financeiro ?? 'aguardando_pagamento', ['aguardando_pagamento', 'entrada_recebida', 'parcialmente_pago'], true) && $p->pagamento_status !== 'pago'
        )->count();

        $emProducao = $ativos->filter(
            fn (Pedido $p) => in_array($p->status, ['aguardando_briefing', 'em_producao', 'aguardando_aprovacao', 'aprovado'], true)
        )->count();

        $atrasados = $ativos->filter(
            fn (Pedido $p) => $p->prazo && $p->prazo->toDateString() < $hoje && $p->status !== 'finalizado'
        )->count();

        $entregarHoje = $ativos->filter(
            fn (Pedido $p) => $p->prazo && $p->prazo->toDateString() === $hoje && $p->status !== 'finalizado'
        )->count();

        $finalizados = $ativos->where('status', 'finalizado')->count();

        $valoresReceber = 0.0;
        $faturamentoMes = 0.0;
        if ($isAdmin) {
            $valoresReceber = round((float) $ativos->sum(function (Pedido $p) {
                $total = (float) ($p->valor ?? 0);
                if ($total <= 0) return 0;
                $pago = $p->pagamento_status === 'pago'
                    ? max((float) $p->valor_pago, $total)
                    : (float) ($p->valor_pago ?? 0);
                return max(0, $total - $pago);
            }), 2);

            $faturamentoMes = round((float) $ativos
                ->filter(fn (Pedido $p) => $p->created_at && $p->created_at->greaterThanOrEqualTo($inicioMes))
                ->sum('valor'), 2);
        }

        return response()->json([
            'orcamentos_pendentes' => $orcamentosPendentes,
            'aguardando_pagamento' => $aguardandoPagamento,
            'em_producao'          => $emProducao,
            'atrasados'            => $atrasados,
            'entregar_hoje'        => $entregarHoje,
            'finalizados'          => $finalizados,
            'valores_receber'      => $isAdmin ? $valoresReceber : null,
            'faturamento_mes'      => $isAdmin ? $faturamentoMes : null,
        ]);
    }

    public function showCompleto(Request $request, Pedido $pedido): JsonResponse
    {
        $this->authorizePedido($pedido);

        $pedido->load([
            'confeccao',
            'cliente',
            'itens',
            'personalizacoes',
            'pagamentos',
            'costuras.costureira',
            'conferencias',
            'producaoLogs',
            'auditorias',
            'artes',
            'aprovacoes',
        ]);

        if (!$request->user()?->isAdmin()) {
            $pedido->makeHidden(['custo_total', 'despesas_adicionais']);
            $pedido->itens->each->makeHidden(['custo_unitario']);
        }

        return response()->json($pedido);
    }

    public function storeCompleto(
        Request $request,
        CalculadoraPrecoService $calc,
        EstoqueService $estoqueService,
        PedidoAuditoriaService $auditoria
    ): JsonResponse {
        $v = $this->validarPedidoCompleto($request);
        $user = $request->user();
        $isAdmin = $user && $user->isAdmin();

        $pedido = DB::transaction(function () use ($v, $request, $user, $isAdmin, $calc, $estoqueService, $auditoria) {
            $confeccaoId = $this->resolverConfeccaoId($v, $user);
            $cliente = $this->sincronizarCliente($v, $confeccaoId);

            [$itensProcessados, $subtotalProdutos, $custoTotal, $qtdTotal, $servicoPrincipal] =
                $this->processarItens($v['itens'], $v['tipo_cliente'] ?? 'consumidor_final', $v['prioridade'] ?? 'normal', $isAdmin, $calc);

            $descontoTipo  = $v['desconto_tipo'] ?? 'valor';
            $descontoValor = round((float) ($v['desconto_valor'] ?? 0), 2);
            $descontoCalc  = $descontoTipo === 'percentual'
                ? round($subtotalProdutos * min(100, max(0, $descontoValor)) / 100, 2)
                : min($subtotalProdutos, max(0, $descontoValor));

            $taxaUrgencia     = round((float) ($v['taxa_urgencia'] ?? 0), 2);
            $frete            = round((float) ($v['frete'] ?? 0), 2);
            $outrosAcrescimos = round((float) ($v['outros_acrescimos'] ?? 0), 2);
            $despesasAdic     = $isAdmin ? round((float) ($v['despesas_adicionais'] ?? 0), 2) : 0.0;

            $valorTotal = round(max(0, $subtotalProdutos - $descontoCalc + $taxaUrgencia + $frete + $outrosAcrescimos), 2);
            $entradaPct = round((float) ($v['entrada_sugerida_percentual'] ?? 50), 2);
            $entradaVal = isset($v['entrada_valor']) && $v['entrada_valor'] !== null
                ? round((float) $v['entrada_valor'], 2)
                : round($valorTotal * ($entradaPct / 100), 2);

            $tipoRegistro = $v['tipo_registro'] ?? 'pedido';
            $orcStatus    = $tipoRegistro === 'orcamento' ? ($v['orcamento_status'] ?? 'rascunho') : null;

            $fluxoPadrao = $this->resolverFluxoPadrao($servicoPrincipal);

            $pedido = Pedido::create([
                'confeccao_id'                => $confeccaoId,
                'tipo_registro'               => $tipoRegistro,
                'orcamento_status'            => $orcStatus,
                'orcamento_validade'          => $v['orcamento_validade'] ?? null,
                'cliente_id'                  => $cliente?->id,
                'cliente_nome'                => $v['cliente_nome'] ?? $cliente?->nome,
                'cliente_whatsapp'            => $v['cliente_whatsapp'] ?? $cliente?->whatsapp,
                'cliente_email'               => $v['cliente_email'] ?? $cliente?->email,
                'cliente_cpf_cnpj'            => $v['cliente_cpf_cnpj'] ?? $cliente?->cpf_cnpj,
                'cliente_endereco'            => $v['cliente_endereco'] ?? $cliente?->endereco,
                'tipo_cliente'                => $v['tipo_cliente'] ?? 'consumidor_final',
                'titulo'                      => !empty($v['titulo']) ? $v['titulo'] : ($itensProcessados[0]['nome_produto'] ?? 'Pedido Personalizado'),
                'tipo_impressao'              => $this->mapearTipoImpressaoLegado($servicoPrincipal),
                'servico_principal'           => $servicoPrincipal,
                'quantidade_total'            => $qtdTotal,
                'subtotal_produtos'           => $subtotalProdutos,
                'desconto_tipo'               => $descontoTipo,
                'desconto_valor'              => $descontoValor,
                'desconto_calculado'          => $descontoCalc,
                'taxa_urgencia'               => $taxaUrgencia,
                'frete'                       => $frete,
                'outros_acrescimos'           => $outrosAcrescimos,
                'valor'                       => $valorTotal,
                'custo_total'                 => $custoTotal,
                'despesas_adicionais'         => $despesasAdic,
                'entrada_sugerida_percentual' => $entradaPct,
                'entrada_valor'               => $entradaVal,
                'valor_pago'                  => 0,
                'saldo_restante'              => $valorTotal,
                'forma_pagamento'             => $v['forma_pagamento'] ?? null,
                'pagamento_status'            => 'aguardando_pagamento',
                'status_financeiro'           => 'aguardando_pagamento',
                'status'                      => $v['status'] ?? 'aguardando_briefing',
                'status_producao'             => $tipoRegistro === 'pedido' ? 'pedido_confirmado' : 'orcamento',
                'fluxo_producao'              => $fluxoPadrao,
                'status_arte'                 => 'aguardando_criacao',
                'prazo'                       => $v['prazo'] ?? null,
                'horario_entrega'             => $v['horario_entrega'] ?? null,
                'prioridade'                  => $v['prioridade'] ?? 'normal',
                'origem'                      => $v['origem'] ?? 'whatsapp',
                'atendente_id'                => $user?->id,
                'atendente_nome'              => $v['atendente_nome'] ?? $user?->name,
                'observacoes'                 => $v['observacoes'] ?? null,
                'referencias'                 => $v['referencias'] ?? null,
                'capa_url'                    => $itensProcessados[0]['imagem_referencia'] ?? null,
                'catalogo_solicitacao_id'     => $v['catalogo_solicitacao_id'] ?? null,
                'confirmado_em'               => $tipoRegistro === 'pedido' ? now() : null,
            ]);

            foreach ($itensProcessados as $idx => $itemData) {
                $itemData['pedido_id'] = $pedido->id;
                $itemData['ordem'] = $idx;
                PedidoItem::create($itemData);
            }

            if (!empty($v['personalizacoes'])) {
                foreach ($v['personalizacoes'] as $pers) {
                    PedidoPersonalizacao::create([
                        'pedido_id'   => $pedido->id,
                        'nome'        => $pers['nome'] ?? null,
                        'numero'      => $pers['numero'] ?? null,
                        'tamanho'     => $pers['tamanho'] ?? 'M',
                        'modelo'      => $pers['modelo'] ?? null,
                        'quantidade'  => max(1, (int) ($pers['quantidade'] ?? 1)),
                        'observacoes' => $pers['observacoes'] ?? null,
                    ]);
                }
            }

            // Se veio pagamento inicial no ato da criação
            if (!empty($v['pagamento_inicial']) && (float) ($v['pagamento_inicial']['valor'] ?? 0) > 0 && $tipoRegistro === 'pedido') {
                $pg = $v['pagamento_inicial'];
                PedidoPagamento::create([
                    'pedido_id'           => $pedido->id,
                    'valor'               => round((float) $pg['valor'], 2),
                    'forma_pagamento'     => $pg['forma_pagamento'] ?? ($v['forma_pagamento'] ?? 'pix'),
                    'tipo'                => $pg['tipo'] ?? 'entrada',
                    'data_pagamento'      => $pg['data_pagamento'] ?? now()->toDateString(),
                    'observacao'          => $pg['observacao'] ?? 'Pagamento inicial no cadastro',
                    'registrado_por_id'   => $user?->id,
                    'registrado_por_nome' => $user?->name,
                ]);
                $this->recalcularFinanceiroPedido($pedido);
            }

            // Marca solicitação do catálogo como importada
            if (!empty($v['catalogo_solicitacao_id'])) {
                CatalogoSolicitacao::where('id', $v['catalogo_solicitacao_id'])
                    ->update(['status' => 'importada', 'pedido_id' => $pedido->id]);
            }

            if ($tipoRegistro === 'pedido') {
                $estoqueService->reservarPedido($pedido, $user);
                PedidoProducaoLog::create([
                    'pedido_id'        => $pedido->id,
                    'etapa'            => 'pedido_confirmado',
                    'etapa_label'      => 'Pedido confirmado',
                    'responsavel_id'   => $user?->id,
                    'responsavel_nome' => $user?->name ?? 'Sistema',
                    'observacao'       => 'Pedido registrado no sistema',
                    'registrado_em'    => now(),
                ]);
            }

            $auditoria->registrar(
                $pedido,
                $tipoRegistro === 'orcamento' ? 'orcamento_criado' : 'pedido_criado',
                ($tipoRegistro === 'orcamento' ? 'Orçamento criado' : 'Pedido criado') . " ({$qtdTotal} peça(s), Total R$ " . number_format($valorTotal, 2, ',', '.') . ")",
                null,
                ['valor' => $valorTotal, 'quantidade_total' => $qtdTotal, 'tipo_registro' => $tipoRegistro]
            );

            return $pedido;
        });

        $pedido->load(['confeccao', 'cliente', 'itens', 'personalizacoes', 'pagamentos', 'auditorias']);
        if (!$isAdmin) {
            $pedido->makeHidden(['custo_total', 'despesas_adicionais']);
            $pedido->itens->each->makeHidden(['custo_unitario']);
        }

        return response()->json($pedido, 201);
    }

    public function updateCompleto(
        Request $request,
        Pedido $pedido,
        CalculadoraPrecoService $calc,
        PedidoAuditoriaService $auditoria
    ): JsonResponse {
        $this->authorizePedido($pedido);
        $v = $this->validarPedidoCompleto($request);
        $user = $request->user();
        $isAdmin = $user && $user->isAdmin();

        $antes = [
            'valor'            => $pedido->valor,
            'quantidade_total' => $pedido->quantidade_total,
            'prazo'            => $pedido->prazo?->toDateString(),
            'status'           => $pedido->status,
        ];

        DB::transaction(function () use ($pedido, $v, $user, $isAdmin, $calc, $auditoria, $antes) {
            $confeccaoId = $this->resolverConfeccaoId($v, $user, $pedido->confeccao_id);
            $cliente = $this->sincronizarCliente($v, $confeccaoId, $pedido->cliente_id);

            [$itensProcessados, $subtotalProdutos, $custoTotal, $qtdTotal, $servicoPrincipal] =
                $this->processarItens($v['itens'], $v['tipo_cliente'] ?? $pedido->tipo_cliente ?? 'consumidor_final', $v['prioridade'] ?? $pedido->prioridade ?? 'normal', $isAdmin, $calc);

            $descontoTipo  = $v['desconto_tipo'] ?? 'valor';
            $descontoValor = round((float) ($v['desconto_valor'] ?? 0), 2);
            $descontoCalc  = $descontoTipo === 'percentual'
                ? round($subtotalProdutos * min(100, max(0, $descontoValor)) / 100, 2)
                : min($subtotalProdutos, max(0, $descontoValor));

            $taxaUrgencia     = round((float) ($v['taxa_urgencia'] ?? 0), 2);
            $frete            = round((float) ($v['frete'] ?? 0), 2);
            $outrosAcrescimos = round((float) ($v['outros_acrescimos'] ?? 0), 2);
            $despesasAdic     = $isAdmin ? round((float) ($v['despesas_adicionais'] ?? $pedido->despesas_adicionais ?? 0), 2) : (float) $pedido->despesas_adicionais;

            $valorTotal = round(max(0, $subtotalProdutos - $descontoCalc + $taxaUrgencia + $frete + $outrosAcrescimos), 2);
            $entradaPct = round((float) ($v['entrada_sugerida_percentual'] ?? $pedido->entrada_sugerida_percentual ?? 50), 2);
            $entradaVal = isset($v['entrada_valor']) && $v['entrada_valor'] !== null
                ? round((float) $v['entrada_valor'], 2)
                : round($valorTotal * ($entradaPct / 100), 2);

            $pedido->update([
                'confeccao_id'                => $confeccaoId,
                'orcamento_status'            => $pedido->tipo_registro === 'orcamento' ? ($v['orcamento_status'] ?? $pedido->orcamento_status) : $pedido->orcamento_status,
                'orcamento_validade'          => $v['orcamento_validade'] ?? $pedido->orcamento_validade,
                'cliente_id'                  => $cliente?->id,
                'cliente_nome'                => $v['cliente_nome'] ?? $pedido->cliente_nome,
                'cliente_whatsapp'            => $v['cliente_whatsapp'] ?? $pedido->cliente_whatsapp,
                'cliente_email'               => $v['cliente_email'] ?? $pedido->cliente_email,
                'cliente_cpf_cnpj'            => $v['cliente_cpf_cnpj'] ?? $pedido->cliente_cpf_cnpj,
                'cliente_endereco'            => $v['cliente_endereco'] ?? $pedido->cliente_endereco,
                'tipo_cliente'                => $v['tipo_cliente'] ?? $pedido->tipo_cliente,
                'titulo'                      => !empty($v['titulo']) ? $v['titulo'] : ($itensProcessados[0]['nome_produto'] ?? $pedido->titulo),
                'tipo_impressao'              => $this->mapearTipoImpressaoLegado($servicoPrincipal),
                'servico_principal'           => $servicoPrincipal,
                'quantidade_total'            => $qtdTotal,
                'subtotal_produtos'           => $subtotalProdutos,
                'desconto_tipo'               => $descontoTipo,
                'desconto_valor'              => $descontoValor,
                'desconto_calculado'          => $descontoCalc,
                'taxa_urgencia'               => $taxaUrgencia,
                'frete'                       => $frete,
                'outros_acrescimos'           => $outrosAcrescimos,
                'valor'                       => $valorTotal,
                'custo_total'                 => $custoTotal,
                'despesas_adicionais'         => $despesasAdic,
                'entrada_sugerida_percentual' => $entradaPct,
                'entrada_valor'               => $entradaVal,
                'forma_pagamento'             => $v['forma_pagamento'] ?? $pedido->forma_pagamento,
                'prazo'                       => $v['prazo'] ?? $pedido->prazo,
                'horario_entrega'             => $v['horario_entrega'] ?? $pedido->horario_entrega,
                'prioridade'                  => $v['prioridade'] ?? $pedido->prioridade,
                'origem'                      => $v['origem'] ?? $pedido->origem,
                'atendente_nome'              => $v['atendente_nome'] ?? $pedido->atendente_nome,
                'observacoes'                 => $v['observacoes'] ?? $pedido->observacoes,
                'referencias'                 => $v['referencias'] ?? $pedido->referencias,
            ]);

            $pedido->itens()->delete();
            foreach ($itensProcessados as $idx => $itemData) {
                $itemData['pedido_id'] = $pedido->id;
                $itemData['ordem'] = $idx;
                PedidoItem::create($itemData);
            }

            $pedido->personalizacoes()->delete();
            if (!empty($v['personalizacoes'])) {
                foreach ($v['personalizacoes'] as $pers) {
                    PedidoPersonalizacao::create([
                        'pedido_id'   => $pedido->id,
                        'nome'        => $pers['nome'] ?? null,
                        'numero'      => $pers['numero'] ?? null,
                        'tamanho'     => $pers['tamanho'] ?? 'M',
                        'modelo'      => $pers['modelo'] ?? null,
                        'quantidade'  => max(1, (int) ($pers['quantidade'] ?? 1)),
                        'observacoes' => $pers['observacoes'] ?? null,
                    ]);
                }
            }

            $this->recalcularFinanceiroPedido($pedido);

            $auditoria->registrar(
                $pedido,
                'pedido_atualizado',
                'Dados, itens ou valores do pedido atualizados',
                $antes,
                ['valor' => $valorTotal, 'quantidade_total' => $qtdTotal, 'prazo' => $v['prazo'] ?? null]
            );
        });

        $pedido->refresh()->load(['confeccao', 'cliente', 'itens', 'personalizacoes', 'pagamentos', 'auditorias']);
        if (!$isAdmin) {
            $pedido->makeHidden(['custo_total', 'despesas_adicionais']);
            $pedido->itens->each->makeHidden(['custo_unitario']);
        }

        return response()->json($pedido);
    }

    public function converterOrcamento(
        Request $request,
        Pedido $pedido,
        EstoqueService $estoqueService,
        PedidoAuditoriaService $auditoria
    ): JsonResponse {
        $this->authorizePedido($pedido);
        $user = $request->user();

        $resultado = DB::transaction(function () use ($pedido, $user, $estoqueService, $auditoria) {
            $p = Pedido::lockForUpdate()->findOrFail($pedido->id);

            if ($p->tipo_registro === 'pedido') {
                return ['erro' => 'Este registro já é um pedido confirmado.'];
            }

            $novoNumero = $p->numero_pedido;
            if ($novoNumero && str_starts_with($novoNumero, 'ORC-')) {
                $cand = 'PED-' . substr($novoNumero, 4);
                if (!Pedido::withTrashed()->where('numero_pedido', $cand)->exists()) {
                    $novoNumero = $cand;
                }
            }

            $p->update([
                'numero_pedido'    => $novoNumero,
                'tipo_registro'    => 'pedido',
                'orcamento_status' => 'aprovado',
                'status_producao'  => 'pedido_confirmado',
                'confirmado_em'    => now(),
            ]);

            $estoqueRes = $estoqueService->reservarPedido($p, $user);

            PedidoProducaoLog::create([
                'pedido_id'        => $p->id,
                'etapa'            => 'pedido_confirmado',
                'etapa_label'      => 'Pedido confirmado',
                'responsavel_id'   => $user?->id,
                'responsavel_nome' => $user?->name ?? 'Sistema',
                'observacao'       => 'Convertido a partir de orçamento',
                'registrado_em'    => now(),
            ]);

            $auditoria->registrar(
                $p,
                'orcamento_convertido',
                'Orçamento aprovado e convertido em pedido confirmado',
                ['tipo_registro' => 'orcamento'],
                ['tipo_registro' => 'pedido', 'numero_pedido' => $p->numero_pedido]
            );

            return ['pedido' => $p->fresh(['itens', 'pagamentos', 'cliente', 'confeccao']), 'estoque' => $estoqueRes];
        });

        if (isset($resultado['erro'])) {
            return response()->json(['message' => $resultado['erro']], 422);
        }

        return response()->json($resultado);
    }

    public function atualizarStatusOrcamento(Request $request, Pedido $pedido, PedidoAuditoriaService $auditoria): JsonResponse
    {
        $this->authorizePedido($pedido);
        $v = $request->validate([
            'orcamento_status' => 'required|in:rascunho,enviado,aguardando_resposta,aprovado,recusado,expirado',
        ]);

        $anterior = $pedido->orcamento_status;
        $pedido->update(['orcamento_status' => $v['orcamento_status']]);

        $auditoria->registrar(
            $pedido,
            'orcamento_status',
            "Status do orçamento alterado para {$v['orcamento_status']}",
            ['orcamento_status' => $anterior],
            ['orcamento_status' => $v['orcamento_status']]
        );

        return response()->json($pedido->fresh());
    }

    public function duplicar(Request $request, Pedido $pedido, PedidoAuditoriaService $auditoria): JsonResponse
    {
        $this->authorizePedido($pedido);
        $user = $request->user();
        $tipoDestino = $request->input('tipo_registro', 'orcamento');
        if (!in_array($tipoDestino, ['pedido', 'orcamento'], true)) {
            $tipoDestino = 'orcamento';
        }

        $copia = DB::transaction(function () use ($pedido, $user, $tipoDestino, $auditoria) {
            $pedido->load(['itens', 'personalizacoes']);

            $novo = Pedido::create([
                'confeccao_id'                => $pedido->confeccao_id,
                'tipo_registro'               => $tipoDestino,
                'orcamento_status'            => $tipoDestino === 'orcamento' ? 'rascunho' : null,
                'orcamento_validade'          => $tipoDestino === 'orcamento' ? now()->addDays(7)->toDateString() : null,
                'cliente_id'                  => $pedido->cliente_id,
                'cliente_nome'                => $pedido->cliente_nome,
                'cliente_whatsapp'            => $pedido->cliente_whatsapp,
                'cliente_email'               => $pedido->cliente_email,
                'cliente_cpf_cnpj'            => $pedido->cliente_cpf_cnpj,
                'cliente_endereco'            => $pedido->cliente_endereco,
                'tipo_cliente'                => $pedido->tipo_cliente,
                'titulo'                      => $pedido->titulo . ' (Cópia)',
                'capa_url'                    => $pedido->capa_url,
                'tipo_impressao'              => $pedido->tipo_impressao,
                'servico_principal'           => $pedido->servico_principal,
                'quantidade_total'            => $pedido->quantidade_total,
                'subtotal_produtos'           => $pedido->subtotal_produtos,
                'desconto_tipo'               => $pedido->desconto_tipo,
                'desconto_valor'              => $pedido->desconto_valor,
                'desconto_calculado'          => $pedido->desconto_calculado,
                'taxa_urgencia'               => $pedido->taxa_urgencia,
                'frete'                       => $pedido->frete,
                'outros_acrescimos'           => $pedido->outros_acrescimos,
                'valor'                       => $pedido->valor,
                'custo_total'                 => $pedido->custo_total,
                'despesas_adicionais'         => $pedido->despesas_adicionais,
                'entrada_sugerida_percentual' => $pedido->entrada_sugerida_percentual,
                'entrada_valor'               => $pedido->entrada_valor,
                'valor_pago'                  => 0,
                'saldo_restante'              => $pedido->valor,
                'forma_pagamento'             => $pedido->forma_pagamento,
                'pagamento_status'            => 'aguardando_pagamento',
                'status_financeiro'           => 'aguardando_pagamento',
                'status'                      => 'aguardando_briefing',
                'status_producao'             => $tipoDestino === 'pedido' ? 'pedido_confirmado' : 'orcamento',
                'fluxo_producao'              => $pedido->fluxo_producao,
                'status_arte'                 => 'aguardando_criacao',
                'prioridade'                  => $pedido->prioridade,
                'origem'                      => $pedido->origem,
                'atendente_id'                => $user?->id,
                'atendente_nome'              => $user?->name,
                'observacoes'                 => $pedido->observacoes,
                'referencias'                 => $pedido->referencias,
                'origem_pedido_duplicado_id'  => $pedido->id,
                'confirmado_em'               => $tipoDestino === 'pedido' ? now() : null,
            ]);

            foreach ($pedido->itens as $item) {
                $attr = $item->toArray();
                unset($attr['id'], $attr['created_at'], $attr['updated_at']);
                $attr['pedido_id'] = $novo->id;
                PedidoItem::create($attr);
            }

            foreach ($pedido->personalizacoes as $pers) {
                $attr = $pers->toArray();
                unset($attr['id'], $attr['created_at'], $attr['updated_at']);
                $attr['pedido_id'] = $novo->id;
                PedidoPersonalizacao::create($attr);
            }

            $auditoria->registrar(
                $novo,
                'pedido_duplicado',
                'Duplicado a partir do registro ' . ($pedido->numero_pedido ?: "#{$pedido->id}"),
                null,
                ['origem_id' => $pedido->id]
            );

            return $novo;
        });

        return response()->json($copia->load(['itens', 'personalizacoes', 'cliente']), 201);
    }

    public function registrarPagamento(Request $request, Pedido $pedido, PedidoAuditoriaService $auditoria): JsonResponse
    {
        $v = $request->validate([
            'valor'           => 'required|numeric|gt:0|max:9999999',
            'forma_pagamento' => 'required|in:pix,dinheiro,cartao_debito,cartao_credito,transferencia,combinado',
            'tipo'            => 'nullable|in:entrada,pagamento,reembolso',
            'data_pagamento'  => 'required|date',
            'observacao'      => 'nullable|string|max:1000',
            'comprovante'     => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:15360',
        ]);

        $user = $request->user();

        $resultado = DB::transaction(function () use ($request, $v, $pedido, $user, $auditoria) {
            $p = Pedido::lockForUpdate()->findOrFail($pedido->id);

            $compUrl = null;
            $compNome = null;
            if ($request->hasFile('comprovante')) {
                $file = $request->file('comprovante');
                $path = $file->store('pedidos/comprovantes', 'public');
                $compUrl = Storage::disk('public')->url($path);
                $compNome = $file->getClientOriginalName();
            }

            $pg = PedidoPagamento::create([
                'pedido_id'           => $p->id,
                'valor'               => round((float) $v['valor'], 2),
                'forma_pagamento'     => $v['forma_pagamento'],
                'tipo'                => $v['tipo'] ?? 'pagamento',
                'data_pagamento'      => $v['data_pagamento'],
                'comprovante_url'     => $compUrl,
                'comprovante_nome'    => $compNome,
                'observacao'          => $v['observacao'] ?? null,
                'registrado_por_id'   => $user?->id,
                'registrado_por_nome' => $user?->name,
            ]);

            $this->recalcularFinanceiroPedido($p);

            $auditoria->registrar(
                $p,
                'pagamento_registrado',
                "Pagamento ({$pg->tipo}) de R$ " . number_format($pg->valor, 2, ',', '.') . " via {$pg->forma_pagamento}",
                null,
                ['pagamento_id' => $pg->id, 'valor' => $pg->valor, 'status_financeiro' => $p->status_financeiro]
            );

            return ['pagamento' => $pg, 'pedido' => $p->fresh('pagamentos')];
        });

        return response()->json($resultado, 201);
    }

    public function removerPagamento(Pedido $pedido, PedidoPagamento $pagamento, PedidoAuditoriaService $auditoria): JsonResponse
    {
        if ($pagamento->pedido_id !== $pedido->id) {
            abort(404);
        }

        DB::transaction(function () use ($pedido, $pagamento, $auditoria) {
            $p = Pedido::lockForUpdate()->findOrFail($pedido->id);
            $valor = $pagamento->valor;
            $pagamento->delete();
            $this->recalcularFinanceiroPedido($p);

            $auditoria->registrar(
                $p,
                'pagamento_removido',
                'Lançamento de pagamento removido (R$ ' . number_format($valor, 2, ',', '.') . ')'
            );
        });

        return response()->json($pedido->fresh('pagamentos'));
    }

    public function atualizarArteStatus(Request $request, Pedido $pedido, PedidoAuditoriaService $auditoria): JsonResponse
    {
        $this->authorizePedido($pedido);
        $v = $request->validate([
            'status_arte' => 'required|in:aguardando_criacao,em_desenvolvimento,aguardando_aprovacao,alteracao_solicitada,aprovada',
            'responsavel' => 'nullable|string|max:120',
        ]);

        $antes = $pedido->status_arte;
        $dados = ['status_arte' => $v['status_arte']];
        if ($v['status_arte'] === 'aprovada') {
            $dados['arte_aprovada_em'] = now();
            $dados['arte_aprovada_por'] = $v['responsavel'] ?? $request->user()?->name;
        }
        $pedido->update($dados);

        $auditoria->registrar(
            $pedido,
            'arte_status',
            "Status da arte alterado de {$antes} para {$v['status_arte']}",
            ['status_arte' => $antes],
            $dados
        );

        return response()->json($pedido->fresh());
    }

    /**
     * Interpreta listas coladas do WhatsApp (com IA via OpenRouter se configurada, ou parser inteligente local)
     * retornando uma prévia estruturada para conferência humana antes de salvar.
     */
    public function interpretarListaIa(Request $request): JsonResponse
    {
        $v = $request->validate([
            'texto' => 'required|string|max:25000',
        ]);

        $texto = trim($v['texto']);
        $apiKey = config('services.openrouter.key');

        if ($apiKey) {
            try {
                $prompt = "Extraia uma lista de personalização de camisas do texto abaixo. "
                    . "Retorne APENAS um JSON válido com a chave \"itens\" contendo um array de objetos com os campos: "
                    . "nome (string ou null), numero (string ou null), tamanho (string normalizada: PP, P, M, G, GG, XG, XGG, 2, 4, 6, 8, 10, 12, 14, 16), "
                    . "modelo (string ou null, ex: Tradicional, Baby Look, Regata, Infantil), quantidade (integer >= 1), observacoes (string ou null).\n\n"
                    . "Texto:\n{$texto}";

                $resp = Http::withHeaders([
                    'Authorization' => "Bearer {$apiKey}",
                    'Content-Type'  => 'application/json',
                ])->timeout(25)->post(rtrim(config('services.openrouter.base_url'), '/') . '/chat/completions', [
                    'model'    => config('services.openrouter.model', 'anthropic/claude-sonnet-4-5'),
                    'messages' => [
                        ['role' => 'user', 'content' => $prompt],
                    ],
                    'temperature' => 0.1,
                ]);

                if ($resp->successful()) {
                    $raw = $resp->json('choices.0.message.content', '');
                    if (preg_match('/\{[\s\S]*\}/', $raw, $m)) {
                        $json = json_decode($m[0], true);
                        if (is_array($json['itens'] ?? null)) {
                            return response()->json([
                                'fonte' => 'ia',
                                'itens' => $json['itens'],
                            ]);
                        }
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Falha ao interpretar lista com IA, usando parser local: ' . $e->getMessage());
            }
        }

        // Parser local robusto (WhatsApp / linhas livres)
        $itens = $this->parserLocalLista($texto);

        return response()->json([
            'fonte' => 'parser_local',
            'itens' => $itens,
        ]);
    }

    private function parserLocalLista(string $texto): array
    {
        $linhas = preg_split('/\r\n|\r|\n/', $texto);
        $itens = [];
        $tamanhosValidos = ['XGG', 'XG', 'GG', 'PP', 'P', 'M', 'G', '16', '14', '12', '10', '8', '6', '4', '2'];

        foreach ($linhas as $linha) {
            $l = trim($linha);
            if ($l === '') continue;
            // Remove bullet / numeração inicial tipo "1 - ", "1. ", "• "
            $l = preg_replace('/^(?:\d+[\.\)\-\s]+|[•\-\*]\s+)/u', '', $l);

            $tamanho = 'M';
            foreach ($tamanhosValidos as $tam) {
                if (preg_match('/(?:^|[\s\-|,;\/])(?:TAM(?:ANHO)?\s*[:\-]?\s*)?' . preg_quote($tam, '/') . '(?:$|[\s\-|,;\/])/iu', $l, $m)) {
                    $tamanho = strtoupper($tam);
                    $l = trim(str_replace($m[0], ' ', $l));
                    break;
                }
            }

            $numero = null;
            if (preg_match('/(?:#|N[º°o\.]?\s*|NUM(?:ERO)?\s*[:\-]?\s*)(\d{1,3})\b/iu', $l, $m)) {
                $numero = $m[1];
                $l = trim(str_replace($m[0], ' ', $l));
            } elseif (preg_match('/\b(\d{1,3})\b/', $l, $m)) {
                $numero = $m[1];
                $l = trim(preg_replace('/\b' . preg_quote($m[1], '/') . '\b/', '', $l, 1));
            }

            $modelo = null;
            foreach (['Baby Look' => 'baby\s*look|babylook|bl\b', 'Regata' => 'regata', 'Cropped' => 'cropped', 'Manga Longa' => 'manga\s*longa', 'Infantil' => 'infantil'] as $modLabel => $rx) {
                if (preg_match('/\b(' . $rx . ')\b/iu', $l, $m)) {
                    $modelo = $modLabel;
                    $l = trim(str_ireplace($m[0], ' ', $l));
                    break;
                }
            }

            $nome = trim(preg_replace('/[\s\-|,;\/]{2,}/', ' ', $l), " -|,;/");

            if ($nome !== '' || $numero !== null) {
                $itens[] = [
                    'nome'        => $nome !== '' ? mb_strtoupper($nome) : null,
                    'numero'      => $numero,
                    'tamanho'     => $tamanho,
                    'modelo'      => $modelo,
                    'quantidade'  => 1,
                    'observacoes' => null,
                ];
            }
        }

        return $itens;
    }

    public function recalcularFinanceiroPedido(Pedido $pedido): void
    {
        $pagamentos = PedidoPagamento::where('pedido_id', $pedido->id)->get();

        $recebido = 0.0;
        $reembolsado = 0.0;
        foreach ($pagamentos as $pg) {
            if ($pg->tipo === 'reembolso') {
                $reembolsado += (float) $pg->valor;
            } else {
                $recebido += (float) $pg->valor;
            }
        }

        $liquido = round(max(0, $recebido - $reembolsado), 2);
        $total   = round((float) ($pedido->valor ?? 0), 2);
        $saldo   = round(max(0, $total - $liquido), 2);

        $statusFin = 'aguardando_pagamento';
        $pagStatus = 'aguardando_pagamento';
        $pagoEm    = null;

        if ($reembolsado > 0 && $liquido <= 0) {
            $statusFin = 'reembolsado';
        } elseif ($total > 0 && $liquido >= $total) {
            $statusFin = 'pago_integralmente';
            $pagStatus = 'pago';
            $pagoEm    = $pedido->pago_em ?? now();
        } elseif ($liquido > 0) {
            $temEntrada = $pagamentos->contains(fn ($p) => $p->tipo === 'entrada');
            $statusFin = ($temEntrada && $pagamentos->where('tipo', '!=', 'reembolso')->count() === 1)
                ? 'entrada_recebida'
                : 'parcialmente_pago';
        }

        $pedido->update([
            'valor_pago'        => $liquido,
            'saldo_restante'    => $saldo,
            'status_financeiro' => $statusFin,
            'pagamento_status'  => $pagStatus,
            'pago_em'           => $pagoEm,
        ]);
    }

    private function validarPedidoCompleto(Request $request): array
    {
        return $request->validate([
            'tipo_registro'               => 'nullable|in:pedido,orcamento',
            'orcamento_status'            => 'nullable|in:rascunho,enviado,aguardando_resposta,aprovado,recusado,expirado',
            'orcamento_validade'          => 'nullable|date',
            'confeccao_id'                => 'nullable|exists:confeccoes,id',
            'cliente_id'                  => 'nullable|exists:clientes,id',
            'cliente_nome'                => 'nullable|string|max:255',
            'cliente_whatsapp'            => 'nullable|string|max:50',
            'cliente_email'               => 'nullable|email|max:255',
            'cliente_cpf_cnpj'            => 'nullable|string|max:30',
            'cliente_endereco'            => 'nullable|string|max:255',
            'tipo_cliente'                => 'nullable|in:consumidor_final,empresa,confeccao_parceira',
            'titulo'                      => 'nullable|string|max:255',
            'prazo'                       => 'nullable|date',
            'horario_entrega'             => 'nullable|string|max:10',
            'prioridade'                  => 'nullable|in:normal,urgente,mesmo_dia',
            'origem'                      => 'nullable|in:loja_fisica,whatsapp,instagram,catalogo,shopee,indicacao',
            'atendente_nome'              => 'nullable|string|max:120',
            'observacoes'                 => 'nullable|string|max:5000',
            'referencias'                 => 'nullable|array',
            'desconto_tipo'               => 'nullable|in:valor,percentual',
            'desconto_valor'              => 'nullable|numeric|min:0|max:9999999',
            'taxa_urgencia'               => 'nullable|numeric|min:0|max:9999999',
            'frete'                       => 'nullable|numeric|min:0|max:9999999',
            'outros_acrescimos'           => 'nullable|numeric|min:0|max:9999999',
            'despesas_adicionais'         => 'nullable|numeric|min:0|max:9999999',
            'entrada_sugerida_percentual' => 'nullable|numeric|min:0|max:100',
            'entrada_valor'               => 'nullable|numeric|min:0|max:9999999',
            'forma_pagamento'             => 'nullable|in:pix,dinheiro,cartao_debito,cartao_credito,transferencia,combinado',
            'status'                      => 'nullable|in:' . implode(',', Pedido::STATUS),
            'catalogo_solicitacao_id'     => 'nullable|integer',
            'itens'                       => 'required|array|min:1|max:100',
            'itens.*.portfolio_item_id'   => 'nullable|integer',
            'itens.*.referencia_catalogo' => 'nullable|string|max:40',
            'itens.*.imagem_referencia'   => 'nullable|string|max:500',
            'itens.*.nome_produto'        => 'required|string|max:255',
            'itens.*.servico'             => 'required|string|max:60',
            'itens.*.tecido'              => 'nullable|string|max:100',
            'itens.*.cor'                 => 'nullable|string|max:80',
            'itens.*.modelo'              => 'nullable|string|max:80',
            'itens.*.gola'                => 'nullable|string|max:80',
            'itens.*.manga'               => 'nullable|string|max:80',
            'itens.*.incluir_camisa'      => 'nullable|boolean',
            'itens.*.tipo_camisa_lisa'    => 'nullable|string|max:60',
            'itens.*.serigrafia_cores'    => 'nullable|integer|min:1|max:20',
            'itens.*.estampas_localizadas'=> 'nullable|array',
            'itens.*.quantidade'          => 'required|integer|min:1|max:100000',
            'itens.*.grades'              => 'nullable|array',
            'itens.*.valor_unitario'      => 'required|numeric|min:0|max:999999',
            'itens.*.preco_manual'        => 'nullable|boolean',
            'itens.*.motivo_alteracao_preco' => 'nullable|string|max:255',
            'itens.*.custo_unitario'      => 'nullable|numeric|min:0|max:999999',
            'itens.*.desconto'            => 'nullable|numeric|min:0|max:999999',
            'itens.*.acrescimo'           => 'nullable|numeric|min:0|max:999999',
            'itens.*.observacoes'         => 'nullable|string|max:2000',
            'personalizacoes'             => 'nullable|array|max:2000',
            'personalizacoes.*.nome'      => 'nullable|string|max:120',
            'personalizacoes.*.numero'    => 'nullable|string|max:30',
            'personalizacoes.*.tamanho'   => 'nullable|string|max:20',
            'personalizacoes.*.modelo'    => 'nullable|string|max:80',
            'personalizacoes.*.quantidade'=> 'nullable|integer|min:1|max:1000',
            'personalizacoes.*.observacoes'=> 'nullable|string|max:255',
            'pagamento_inicial'           => 'nullable|array',
            'pagamento_inicial.valor'     => 'nullable|numeric|min:0|max:9999999',
            'pagamento_inicial.forma_pagamento' => 'nullable|in:pix,dinheiro,cartao_debito,cartao_credito,transferencia,combinado',
            'pagamento_inicial.tipo'      => 'nullable|in:entrada,pagamento',
            'pagamento_inicial.data_pagamento' => 'nullable|date',
            'pagamento_inicial.observacao'=> 'nullable|string|max:500',
        ]);
    }

    private function resolverConfeccaoId(array $v, $user, ?int $fallbackId = null): int
    {
        if ($user && $user->isConfeccao() && $user->confeccao) {
            return $user->confeccao->id;
        }
        if (!empty($v['confeccao_id'])) {
            return (int) $v['confeccao_id'];
        }
        if ($fallbackId) {
            return $fallbackId;
        }

        // Cria ou reutiliza confecção interna para clientes diretos (loja/WhatsApp)
        $conf = Confeccao::firstOrCreate(
            ['nome' => 'Atendimento Direto (Sistema)'],
            ['plano' => 'avulso', 'limite_mensal' => 0, 'ativo' => true]
        );
        return $conf->id;
    }

    private function sincronizarCliente(array $v, int $confeccaoId, ?int $clienteIdAtual = null): ?Cliente
    {
        if (!empty($v['cliente_id'])) {
            return Cliente::find($v['cliente_id']);
        }
        if ($clienteIdAtual) {
            return Cliente::find($clienteIdAtual);
        }
        $nome = trim((string) ($v['cliente_nome'] ?? ''));
        $whats = trim((string) ($v['cliente_whatsapp'] ?? ''));
        if ($nome === '' && $whats === '') {
            return null;
        }
        $norm = Cliente::normalizarTelefone($whats);
        if ($norm !== '') {
            $existente = Cliente::where('whatsapp_normalizado', $norm)->first();
            if ($existente) return $existente;
        }

        return Cliente::create([
            'nome'         => $nome !== '' ? $nome : $whats,
            'whatsapp'     => $whats ?: null,
            'cpf_cnpj'     => $v['cliente_cpf_cnpj'] ?? null,
            'endereco'     => $v['cliente_endereco'] ?? null,
            'email'        => $v['cliente_email'] ?? null,
            'tipo_cliente' => $v['tipo_cliente'] ?? 'consumidor_final',
            'confeccao_id' => ($v['tipo_cliente'] ?? '') === 'confeccao_parceira' ? $confeccaoId : null,
        ]);
    }

    private function processarItens(array $itens, string $tipoCliente, string $prioridade, bool $isAdmin, CalculadoraPrecoService $calc): array
    {
        $publico = $tipoCliente === 'confeccao_parceira' ? 'confeccao_parceira' : 'padrao';
        $processados = [];
        $subtotalPedido = 0.0;
        $custoTotal = 0.0;
        $qtdTotal = 0;
        $servicoPrincipal = null;

        foreach ($itens as $item) {
            // Se houver grade preenchida, a quantidade total do item vem da soma da grade
            $qtd = (int) $item['quantidade'];
            $grades = $item['grades'] ?? null;
            if (is_array($grades) && !empty($grades)) {
                $somaGrade = 0;
                foreach ($grades as $g) {
                    foreach (($g['tamanhos'] ?? []) as $q) {
                        $somaGrade += max(0, (int) $q);
                    }
                }
                if ($somaGrade > 0) {
                    $qtd = $somaGrade;
                }
            }

            $calcRes = $calc->calcular([
                'servico'              => $item['servico'],
                'quantidade'           => $qtd,
                'publico'              => $publico,
                'tecido'               => $item['tecido'] ?? null,
                'modelo'               => $item['modelo'] ?? null,
                'incluir_camisa'       => $item['incluir_camisa'] ?? true,
                'tipo_camisa_lisa'     => $item['tipo_camisa_lisa'] ?? 'poliester_branca',
                'serigrafia_cores'     => $item['serigrafia_cores'] ?? 1,
                'estampas_localizadas' => $item['estampas_localizadas'] ?? [],
                'prioridade'           => $prioridade,
            ]);

            $valorCalc = $calcRes['valor_unitario'];
            $precoManual = (bool) ($item['preco_manual'] ?? false);

            // Segurança server-side: se não é alteração manual e o servidor possui preço oficial, usa o oficial
            if (!$precoManual && $valorCalc !== null) {
                $valorUnitario = (float) $valorCalc;
            } else {
                $valorUnitario = round((float) $item['valor_unitario'], 2);
                if ($valorCalc !== null && abs($valorUnitario - (float) $valorCalc) > 0.009) {
                    $precoManual = true;
                }
            }

            $custoUnit = null;
            if ($isAdmin && isset($item['custo_unitario']) && $item['custo_unitario'] !== null) {
                $custoUnit = round((float) $item['custo_unitario'], 2);
            } elseif ($calcRes['custo_unitario'] !== null) {
                $custoUnit = (float) $calcRes['custo_unitario'];
            }

            $descontoItem  = round((float) ($item['desconto'] ?? 0), 2);
            $acrescimoItem = round((float) ($item['acrescimo'] ?? 0), 2);
            $subtotalItem  = round(max(0, ($valorUnitario * $qtd) - $descontoItem + $acrescimoItem), 2);

            $subtotalPedido += $subtotalItem;
            if ($custoUnit !== null) {
                $custoTotal += round($custoUnit * $qtd, 2);
            }
            $qtdTotal += $qtd;
            if (!$servicoPrincipal) {
                $servicoPrincipal = $item['servico'];
            }

            $processados[] = [
                'portfolio_item_id'        => $item['portfolio_item_id'] ?? null,
                'referencia_catalogo'      => $item['referencia_catalogo'] ?? null,
                'imagem_referencia'        => $item['imagem_referencia'] ?? null,
                'nome_produto'             => $item['nome_produto'],
                'servico'                  => $item['servico'],
                'tecido'                   => $item['tecido'] ?? null,
                'cor'                      => $item['cor'] ?? null,
                'modelo'                   => $item['modelo'] ?? null,
                'gola'                     => $item['gola'] ?? null,
                'manga'                    => $item['manga'] ?? null,
                'incluir_camisa'           => array_key_exists('incluir_camisa', $item) ? (bool) $item['incluir_camisa'] : true,
                'tipo_camisa_lisa'         => $item['tipo_camisa_lisa'] ?? null,
                'serigrafia_cores'         => (int) ($item['serigrafia_cores'] ?? 1),
                'estampas_localizadas'     => $item['estampas_localizadas'] ?? null,
                'quantidade'               => $qtd,
                'grades'                   => $grades,
                'valor_unitario'           => $valorUnitario,
                'valor_unitario_calculado' => $valorCalc,
                'preco_manual'             => $precoManual,
                'motivo_alteracao_preco'   => $item['motivo_alteracao_preco'] ?? null,
                'custo_unitario'           => $custoUnit,
                'desconto'                 => $descontoItem,
                'acrescimo'                => $acrescimoItem,
                'subtotal'                 => $subtotalItem,
                'tabela_preco_snapshot'    => $calcRes['snapshot'] ?? null,
                'observacoes'              => $item['observacoes'] ?? null,
            ];
        }

        return [$processados, round($subtotalPedido, 2), round($custoTotal, 2), $qtdTotal, $servicoPrincipal ?? 'sublimacao_total'];
    }

    private function resolverFluxoPadrao(string $servico): array
    {
        $srv = TabelaPrecoServico::where('codigo', $servico)->first();
        if ($srv && !empty($srv->fluxo_etapas)) {
            return $srv->fluxo_etapas;
        }
        return Pedido::FLUXOS_PRODUCAO_PADRAO[$servico]
            ?? Pedido::FLUXOS_PRODUCAO_PADRAO['sublimacao_localizada'];
    }

    private function mapearTipoImpressaoLegado(string $servico): string
    {
        return match ($servico) {
            'serigrafia' => 'serigrafia',
            'bordado'    => 'bordado',
            default      => 'sublimacao',
        };
    }

    private function authorizePedido(Pedido $pedido): void
    {
        $user = auth()->user();
        if ($user && $user->isAdmin()) return;
        if ($user && $user->confeccao?->id === $pedido->confeccao_id) return;
        abort(403);
    }
}
