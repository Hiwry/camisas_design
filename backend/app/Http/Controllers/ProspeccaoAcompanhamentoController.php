<?php

namespace App\Http\Controllers;

use App\Models\ProspeccaoAcompanhamento as Acomp;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Acompanhamento MANUAL da prospecção (planilha dentro do sistema).
 * Registra o que você enviou e o que respondeu; não envia mensagem nenhuma.
 */
class ProspeccaoAcompanhamentoController extends Controller
{
    private const META_ENVIOS_POR_VERSAO = 30;

    public function index(): JsonResponse
    {
        return response()->json(Acomp::orderByDesc('id')->limit(2000)->get());
    }

    public function store(Request $request): JsonResponse
    {
        $novo = Acomp::create($this->validar($request));

        // fresh(): traz também os padrões que só existem no banco (status = frio, canal = whatsapp)
        return response()->json($novo->fresh(), 201);
    }

    public function update(Request $request, Acomp $acompanhamento): JsonResponse
    {
        $acompanhamento->update($this->validar($request, true));

        return response()->json($acompanhamento->fresh());
    }

    public function destroy(Acomp $acompanhamento): JsonResponse
    {
        $acompanhamento->delete();

        return response()->json(['message' => 'Excluído.']);
    }

    /** Taxa de resposta por versão (A/B), funil por status e resultado por canal. */
    public function resumo(): JsonResponse
    {
        $todos = Acomp::all();
        $enviados = $todos->filter(fn ($a) => $a->data_primeiro_envio !== null);

        $bloco = function ($colecao) {
            $envios = $colecao->count();
            $lidos = $colecao->where('lido', 'sim')->count();
            $resp = $colecao->where('respondeu', 'sim')->count();
            return [
                'envios'        => $envios,
                'lidos'         => $lidos,
                'responderam'   => $resp,
                'taxa_leitura'  => $envios ? round($lidos / $envios * 100, 1) : 0,
                'taxa_resposta' => $envios ? round($resp / $envios * 100, 1) : 0,
                'reunioes'      => $colecao->where('status', 'reuniao')->count(),
                'clientes'      => $colecao->where('status', 'cliente')->count(),
            ];
        };

        $a = $bloco($enviados->where('versao', 'A'));
        $b = $bloco($enviados->where('versao', 'B'));
        $a['falta_meta'] = max(0, self::META_ENVIOS_POR_VERSAO - $a['envios']);
        $b['falta_meta'] = max(0, self::META_ENVIOS_POR_VERSAO - $b['envios']);

        $melhor = null;
        if ($a['falta_meta'] > 0 || $b['falta_meta'] > 0) {
            $texto = 'Ainda cedo: faltam envios para chegar a ' . self::META_ENVIOS_POR_VERSAO . ' em cada versão.';
        } elseif ($a['taxa_resposta'] === $b['taxa_resposta']) {
            $texto = 'Empate entre A e B.';
        } else {
            $melhor = $a['taxa_resposta'] > $b['taxa_resposta'] ? 'A' : 'B';
            $texto = "Versão {$melhor} tem a maior taxa de resposta.";
        }

        $funil = [];
        foreach (Acomp::STATUS as $st) {
            $funil[$st] = $todos->where('status', $st)->count();
        }
        $canais = [];
        foreach (Acomp::CANAIS as $c) {
            $canais[$c] = $bloco($enviados->where('canal', $c));
        }

        return response()->json([
            'meta_por_versao' => self::META_ENVIOS_POR_VERSAO,
            'total_contatos'  => $todos->count(),
            'versoes'         => ['A' => $a, 'B' => $b],
            'melhor_versao'   => ['versao' => $melhor, 'texto' => $texto],
            'funil'           => $funil,
            'canais'          => $canais,
        ]);
    }

    private function validar(Request $request, bool $parcial = false): array
    {
        $obrig = $parcial ? 'sometimes|required' : 'required';

        return $request->validate([
            'contato'             => "$obrig|string|max:160",
            'marca'               => 'nullable|string|max:160',
            'canal'               => 'sometimes|in:whatsapp,instagram,outro',
            'data_primeiro_envio' => 'nullable|date',
            'versao'              => 'nullable|in:A,B',
            'lido'                => 'nullable|in:sim,nao',
            'respondeu'           => 'nullable|in:sim,nao',
            'followup1_em'        => 'nullable|date',
            'followup2_em'        => 'nullable|date',
            'status'              => 'sometimes|in:frio,conversando,reuniao,cliente',
            'observacoes'         => 'nullable|string|max:2000',
        ]);
    }
}
