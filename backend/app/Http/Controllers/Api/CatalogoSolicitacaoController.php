<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CatalogoSolicitacao;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class CatalogoSolicitacaoController extends Controller
{
    public function storePublico(Request $request): JsonResponse
    {
        $v = $request->validate([
            'referencia_modelo' => 'nullable|string|max:40',
            'portfolio_item_id' => 'nullable|integer',
            'nome_produto'      => 'required|string|max:255',
            'imagem_url'        => 'nullable|string|max:500',
            'servico'           => 'nullable|string|max:80',
            'tecido'            => 'nullable|string|max:100',
            'quantidade'        => 'nullable|integer|min:1|max:100000',
            'grades'            => 'nullable',
            'tamanhos'          => 'nullable',
            'personalizacoes'   => 'nullable',
            'observacoes'       => 'nullable|string|max:3000',
            'cliente_nome'      => 'required|string|max:150',
            'cliente_whatsapp'  => 'required|string|max:40',
            'cliente_email'     => 'nullable|email|max:150',
            'itens_favoritos'   => 'nullable',
            'arquivos.*'        => 'nullable|file|mimes:jpg,jpeg,png,webp,gif,pdf,cdr,ai,psd|max:20480',
        ]);

        $arquivosSalvos = [];
        if ($request->hasFile('arquivos')) {
            foreach ($request->file('arquivos') as $arq) {
                $path = $arq->store('catalogo/solicitacoes', 'public');
                $arquivosSalvos[] = [
                    'url'     => Storage::disk('public')->url($path),
                    'nome'    => $arq->getClientOriginalName(),
                    'tipo'    => $arq->getClientOriginalExtension(),
                    'tamanho' => $arq->getSize(),
                ];
            }
        }

        $parseJson = fn ($val) => is_string($val) ? (json_decode($val, true) ?: null) : (is_array($val) ? $val : null);

        $solicitacao = CatalogoSolicitacao::create([
            'referencia_modelo' => $v['referencia_modelo'] ?? null,
            'portfolio_item_id' => $v['portfolio_item_id'] ?? null,
            'nome_produto'      => $v['nome_produto'],
            'imagem_url'        => $v['imagem_url'] ?? null,
            'servico'           => $v['servico'] ?? 'sublimacao_total',
            'tecido'            => $v['tecido'] ?? null,
            'quantidade'        => (int) ($v['quantidade'] ?? 1),
            'grades'            => $parseJson($request->input('grades')),
            'tamanhos'          => $parseJson($request->input('tamanhos')),
            'personalizacoes'   => $parseJson($request->input('personalizacoes')),
            'observacoes'       => $v['observacoes'] ?? null,
            'cliente_nome'      => $v['cliente_nome'],
            'cliente_whatsapp'  => $v['cliente_whatsapp'],
            'cliente_email'     => $v['cliente_email'] ?? null,
            'arquivos'          => $arquivosSalvos ?: null,
            'itens_favoritos'   => $parseJson($request->input('itens_favoritos')),
            'status'            => 'pendente',
        ]);

        return response()->json([
            'message'     => 'Solicitação de orçamento registrada com sucesso!',
            'solicitacao' => $solicitacao,
        ], 201);
    }

    public function index(Request $request): JsonResponse
    {
        $q = CatalogoSolicitacao::with(['portfolioItem', 'pedido:id,numero_pedido,titulo'])
            ->orderByDesc('id');

        if ($request->filled('status')) {
            $q->where('status', $request->status);
        }

        return response()->json($q->limit(150)->get());
    }

    public function show(CatalogoSolicitacao $solicitacao): JsonResponse
    {
        return response()->json($solicitacao->load(['portfolioItem', 'pedido']));
    }

    public function descartar(CatalogoSolicitacao $solicitacao): JsonResponse
    {
        $solicitacao->update(['status' => 'descartada']);
        return response()->json($solicitacao->fresh());
    }
}
