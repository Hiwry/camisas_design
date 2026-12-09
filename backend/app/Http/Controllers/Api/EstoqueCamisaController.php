<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\EstoqueCamisa;
use App\Models\EstoqueMovimentacao;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EstoqueCamisaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = EstoqueCamisa::query()->orderBy('tecido')->orderBy('cor')->orderBy('modelo')->orderBy('tamanho');

        if ($request->filled('tecido')) {
            $q->where('tecido', 'like', '%' . $request->tecido . '%');
        }
        if ($request->filled('cor')) {
            $q->where('cor', 'like', '%' . $request->cor . '%');
        }
        if ($request->boolean('baixo_estoque')) {
            $q->whereRaw('(quantidade_disponivel - quantidade_reservada) <= estoque_minimo');
        }

        $itens = $q->get();
        $movs = EstoqueMovimentacao::with(['camisa:id,tecido,cor,modelo,tamanho', 'pedido:id,numero_pedido,titulo'])
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        return response()->json([
            'itens'         => $itens,
            'movimentacoes' => $movs,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $v = $request->validate([
            'tecido'                => 'required|string|max:100',
            'cor'                   => 'required|string|max:80',
            'modelo'                => 'required|string|max:80',
            'tamanho'               => 'required|string|max:20',
            'quantidade_disponivel' => 'required|integer|min:0|max:100000',
            'estoque_minimo'        => 'nullable|integer|min:0|max:10000',
            'custo_unitario'        => 'nullable|numeric|min:0|max:9999',
        ]);

        $user = $request->user();

        $camisa = DB::transaction(function () use ($v, $user) {
            $existente = EstoqueCamisa::where('tecido', $v['tecido'])
                ->where('cor', $v['cor'])
                ->where('modelo', $v['modelo'])
                ->where('tamanho', $v['tamanho'])
                ->lockForUpdate()
                ->first();

            if ($existente) {
                $delta = $v['quantidade_disponivel'] - $existente->quantidade_disponivel;
                $existente->update([
                    'quantidade_disponivel' => $v['quantidade_disponivel'],
                    'estoque_minimo'        => $v['estoque_minimo'] ?? $existente->estoque_minimo,
                    'custo_unitario'        => $v['custo_unitario'] ?? $existente->custo_unitario,
                ]);
                EstoqueMovimentacao::create([
                    'estoque_camisa_id' => $existente->id,
                    'tipo'              => 'ajuste',
                    'quantidade'        => $delta,
                    'observacao'        => 'Atualização direta de saldo',
                    'usuario_id'        => $user?->id,
                    'usuario_nome'      => $user?->name,
                ]);
                return $existente->fresh();
            }

            $novo = EstoqueCamisa::create([
                'tecido'                => $v['tecido'],
                'cor'                   => $v['cor'],
                'modelo'                => $v['modelo'],
                'tamanho'               => $v['tamanho'],
                'quantidade_disponivel' => $v['quantidade_disponivel'],
                'quantidade_reservada'  => 0,
                'estoque_minimo'        => $v['estoque_minimo'] ?? 5,
                'custo_unitario'        => $v['custo_unitario'] ?? null,
                'ativo'                 => true,
            ]);

            if ($novo->quantidade_disponivel > 0) {
                EstoqueMovimentacao::create([
                    'estoque_camisa_id' => $novo->id,
                    'tipo'              => 'entrada',
                    'quantidade'        => $novo->quantidade_disponivel,
                    'observacao'        => 'Saldo inicial cadastrado',
                    'usuario_id'        => $user?->id,
                    'usuario_nome'      => $user?->name,
                ]);
            }

            return $novo;
        });

        return response()->json($camisa, 201);
    }

    public function movimentar(Request $request, EstoqueCamisa $estoqueCamisa): JsonResponse
    {
        $v = $request->validate([
            'tipo'       => 'required|in:entrada,ajuste,baixa',
            'quantidade' => 'required|integer|min:1|max:100000',
            'observacao' => 'nullable|string|max:255',
        ]);

        $user = $request->user();

        $atualizado = DB::transaction(function () use ($v, $estoqueCamisa, $user) {
            $e = EstoqueCamisa::lockForUpdate()->findOrFail($estoqueCamisa->id);

            if ($v['tipo'] === 'entrada') {
                $e->quantidade_disponivel += $v['quantidade'];
            } elseif ($v['tipo'] === 'baixa') {
                $e->quantidade_disponivel = max(0, $e->quantidade_disponivel - $v['quantidade']);
            } else {
                $e->quantidade_disponivel = $v['quantidade'];
            }
            $e->save();

            EstoqueMovimentacao::create([
                'estoque_camisa_id' => $e->id,
                'tipo'              => $v['tipo'],
                'quantidade'        => $v['quantidade'],
                'observacao'        => $v['observacao'] ?? 'Movimentação manual',
                'usuario_id'        => $user?->id,
                'usuario_nome'      => $user?->name,
            ]);

            return $e->fresh();
        });

        return response()->json($atualizado);
    }
}
