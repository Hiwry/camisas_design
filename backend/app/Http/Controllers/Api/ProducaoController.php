<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Costureira;
use App\Models\Pedido;
use App\Models\PedidoConferencia;
use App\Models\PedidoCostura;
use App\Models\PedidoProducaoLog;
use App\Services\EstoqueService;
use App\Services\PedidoAuditoriaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProducaoController extends Controller
{
    public function avancarEtapa(
        Request $request,
        Pedido $pedido,
        EstoqueService $estoqueService,
        PedidoAuditoriaService $auditoria
    ): JsonResponse {
        $v = $request->validate([
            'etapa'      => 'required|string|max:60',
            'etapa_label'=> 'nullable|string|max:120',
            'observacao' => 'nullable|string|max:1000',
            'forcar_finalizacao_excecao' => 'nullable|boolean',
            'motivo_excecao' => 'nullable|string|max:500',
        ]);

        $user = $request->user();

        // Bloqueia finalização se houver divergências/defeitos não resolvidos na conferência
        if (in_array($v['etapa'], ['entregue', 'pronto_entrega', 'finalizado'], true)) {
            $pendentes = PedidoConferencia::where('pedido_id', $pedido->id)
                ->whereIn('status', ['defeito', 'faltando', 'reposicao_solicitada'])
                ->where('autorizacao_excecao', false)
                ->count();

            if ($pendentes > 0) {
                if (!empty($v['forcar_finalizacao_excecao']) && $user && $user->isAdmin()) {
                    PedidoConferencia::where('pedido_id', $pedido->id)
                        ->whereIn('status', ['defeito', 'faltando', 'reposicao_solicitada'])
                        ->where('autorizacao_excecao', false)
                        ->update([
                            'autorizacao_excecao' => true,
                            'autorizado_por'      => $user->name,
                            'observacao'          => DB::raw("CONCAT(COALESCE(observacao, ''), ' | Exceção autorizada: " . addslashes((string) ($v['motivo_excecao'] ?? 'Autorizado pelo admin')) . "')"),
                        ]);
                } else {
                    return response()->json([
                        'message' => "Existem {$pendentes} divergência(s) aberta(s) na conferência/controle de qualidade. Resolva ou registre autorização de exceção antes de finalizar.",
                        'divergencias_abertas' => $pendentes,
                    ], 422);
                }
            }
        }

        $anterior = $pedido->status_producao;
        $label = $v['etapa_label'] ?? $v['etapa'];

        // Se estava em etapas iniciais e entrou em corte/impressão/separação/estamparia, efetua baixa de estoque (idempotente)
        if (in_array($v['etapa'], ['separacao_camisas', 'preparacao_impressao', 'impressao', 'estamparia', 'aplicacao'], true)) {
            $estoqueService->baixarPedido($pedido, $user);
        }

        // Sincroniza status macro do Kanban automaticamente
        $novoKanban = $pedido->status;
        if (in_array($v['etapa'], ['entregue', 'finalizado'], true)) {
            $novoKanban = 'finalizado';
            $pedido->finalizado_em = now();
        } elseif (in_array($v['etapa'], ['aprovacao_arte', 'criacao_aprovacao_arte'], true)) {
            $novoKanban = 'aguardando_aprovacao';
        } elseif ($v['etapa'] !== 'pedido_confirmado') {
            if ($pedido->status === 'aguardando_briefing') {
                $novoKanban = 'em_producao';
            }
        }

        $pedido->update([
            'status_producao' => $v['etapa'],
            'status'          => $novoKanban,
            'finalizado_em'   => $pedido->finalizado_em,
        ]);

        $log = PedidoProducaoLog::create([
            'pedido_id'        => $pedido->id,
            'etapa'            => $v['etapa'],
            'etapa_label'      => $label,
            'responsavel_id'   => $user?->id,
            'responsavel_nome' => $user?->name ?? 'Sistema',
            'observacao'       => $v['observacao'] ?? null,
            'registrado_em'    => now(),
        ]);

        $auditoria->registrar(
            $pedido,
            'producao_etapa',
            "Etapa de produção movida de {$anterior} para {$label}",
            ['status_producao' => $anterior],
            ['status_producao' => $v['etapa']]
        );

        return response()->json([
            'pedido' => $pedido->fresh(['producaoLogs']),
            'log'    => $log,
        ]);
    }

    public function atualizarFluxo(Request $request, Pedido $pedido): JsonResponse
    {
        $v = $request->validate([
            'fluxo_producao'           => 'required|array|min:1|max:30',
            'fluxo_producao.*.codigo'  => 'required|string|max:60',
            'fluxo_producao.*.label'   => 'required|string|max:120',
        ]);

        $pedido->update(['fluxo_producao' => $v['fluxo_producao']]);

        return response()->json($pedido->fresh());
    }

    // ─── Costureiras ──────────────────────────────────────────────────────────

    public function costureirasIndex(): JsonResponse
    {
        return response()->json(
            Costureira::withCount('costuras')->orderBy('nome')->get()
        );
    }

    public function costureirasStore(Request $request): JsonResponse
    {
        $v = $request->validate([
            'nome'              => 'required|string|max:150',
            'telefone'          => 'nullable|string|max:40',
            'especialidade'     => 'nullable|string|max:120',
            'valor_padrao_peca' => 'nullable|numeric|min:0|max:9999',
            'ativo'             => 'boolean',
            'observacoes'       => 'nullable|string|max:2000',
        ]);

        return response()->json(Costureira::create($v), 201);
    }

    public function costureirasUpdate(Request $request, Costureira $costureira): JsonResponse
    {
        $v = $request->validate([
            'nome'              => 'sometimes|required|string|max:150',
            'telefone'          => 'nullable|string|max:40',
            'especialidade'     => 'nullable|string|max:120',
            'valor_padrao_peca' => 'nullable|numeric|min:0|max:9999',
            'ativo'             => 'boolean',
            'observacoes'       => 'nullable|string|max:2000',
        ]);

        $costureira->update($v);
        return response()->json($costureira->fresh());
    }

    public function costurasGeralIndex(): JsonResponse
    {
        return response()->json(
            PedidoCostura::with(['pedido:id,numero_pedido,titulo,cliente_nome,prazo,quantidade_total', 'costureira'])
                ->orderByDesc('id')
                ->limit(200)
                ->get()
        );
    }

    public function costurasStore(Request $request, Pedido $pedido, PedidoAuditoriaService $auditoria): JsonResponse
    {
        $v = $request->validate([
            'costureira_id'       => 'nullable|exists:costureiras,id',
            'costureira_nome'     => 'required_without:costureira_id|nullable|string|max:150',
            'quantidade_enviada'  => 'required|integer|min:1|max:100000',
            'tamanhos_enviados'   => 'nullable|array',
            'data_envio'          => 'nullable|date',
            'previsao_retorno'    => 'nullable|date',
            'valor_costura'       => 'nullable|numeric|min:0|max:999999',
            'status_pagamento'    => 'nullable|in:pendente,parcial,pago',
            'observacoes'         => 'nullable|string|max:2000',
        ]);

        $nomeCost = $v['costureira_nome'] ?? null;
        if (!empty($v['costureira_id'])) {
            $c = Costureira::find($v['costureira_id']);
            if ($c) $nomeCost = $c->nome;
        }

        $costura = PedidoCostura::create([
            'pedido_id'           => $pedido->id,
            'costureira_id'       => $v['costureira_id'] ?? null,
            'costureira_nome'     => $nomeCost ?: 'Costureira',
            'quantidade_enviada'  => $v['quantidade_enviada'],
            'tamanhos_enviados'   => $v['tamanhos_enviados'] ?? null,
            'quantidade_recebida' => 0,
            'data_envio'          => $v['data_envio'] ?? now()->toDateString(),
            'previsao_retorno'    => $v['previsao_retorno'] ?? null,
            'valor_costura'       => round((float) ($v['valor_costura'] ?? 0), 2),
            'status_pagamento'    => $v['status_pagamento'] ?? 'pendente',
            'observacoes'         => $v['observacoes'] ?? null,
        ]);

        $auditoria->registrar(
            $pedido,
            'costura_enviada',
            "Enviado {$costura->quantidade_enviada} peça(s) para costura ({$costura->costureira_nome})"
        );

        return response()->json($costura->load('costureira'), 201);
    }

    public function costurasReceber(Request $request, PedidoCostura $costura, PedidoAuditoriaService $auditoria): JsonResponse
    {
        $v = $request->validate([
            'quantidade_recebida' => 'required|integer|min:0|max:100000',
            'tamanhos_recebidos'  => 'nullable|array',
            'data_recebimento'    => 'nullable|date',
            'status_pagamento'    => 'nullable|in:pendente,parcial,pago',
            'valor_costura'       => 'nullable|numeric|min:0|max:999999',
            'observacoes'         => 'nullable|string|max:2000',
        ]);

        $costura->update([
            'quantidade_recebida' => $v['quantidade_recebida'],
            'tamanhos_recebidos'  => $v['tamanhos_recebidos'] ?? $costura->tamanhos_recebidos,
            'data_recebimento'    => $v['data_recebimento'] ?? now()->toDateString(),
            'status_pagamento'    => $v['status_pagamento'] ?? $costura->status_pagamento,
            'valor_costura'       => array_key_exists('valor_costura', $v) && $v['valor_costura'] !== null ? round((float) $v['valor_costura'], 2) : $costura->valor_costura,
            'observacoes'         => $v['observacoes'] ?? $costura->observacoes,
        ]);

        $auditoria->registrar(
            $costura->pedido,
            'costura_recebida',
            "Recebido {$costura->quantidade_recebida}/{$costura->quantidade_enviada} peça(s) de {$costura->costureira_nome}"
        );

        return response()->json($costura->fresh('costureira'));
    }

    // ─── Conferência e Controle de Qualidade ─────────────────────────────────

    public function conferenciaSalvar(Request $request, Pedido $pedido, PedidoAuditoriaService $auditoria): JsonResponse
    {
        $v = $request->validate([
            'itens'                        => 'required|array|min:1',
            'itens.*.tamanho'              => 'nullable|string|max:20',
            'itens.*.modelo'               => 'nullable|string|max:80',
            'itens.*.item_conferencia'     => 'required|string|max:60',
            'itens.*.status'               => 'required|in:pendente,aprovado,defeito,faltando,reposicao_solicitada',
            'itens.*.quantidade_problema'  => 'nullable|integer|min:0|max:10000',
            'itens.*.observacao'           => 'nullable|string|max:1000',
            'itens.*.reposicao_solicitada' => 'nullable|boolean',
            'itens.*.autorizacao_excecao'  => 'nullable|boolean',
        ]);

        $user = $request->user();

        DB::transaction(function () use ($v, $pedido, $user, $auditoria) {
            PedidoConferencia::where('pedido_id', $pedido->id)->delete();

            foreach ($v['itens'] as $item) {
                $excecao = !empty($item['autorizacao_excecao']) && $user && $user->isAdmin();
                PedidoConferencia::create([
                    'pedido_id'            => $pedido->id,
                    'tamanho'              => $item['tamanho'] ?? null,
                    'modelo'               => $item['modelo'] ?? null,
                    'item_conferencia'     => $item['item_conferencia'],
                    'status'               => $item['status'],
                    'quantidade_problema'  => (int) ($item['quantidade_problema'] ?? 0),
                    'observacao'           => $item['observacao'] ?? null,
                    'reposicao_solicitada' => (bool) ($item['reposicao_solicitada'] ?? ($item['status'] === 'reposicao_solicitada')),
                    'autorizacao_excecao'  => $excecao,
                    'autorizado_por'       => $excecao ? $user?->name : null,
                    'conferido_por_id'     => $user?->id,
                    'conferido_por_nome'   => $user?->name,
                    'conferido_em'         => $item['status'] !== 'pendente' ? now() : null,
                ]);
            }

            $auditoria->registrar(
                $pedido,
                'conferencia_atualizada',
                'Checklist de conferência e controle de qualidade atualizado'
            );
        });

        return response()->json($pedido->conferencias()->get());
    }
}
