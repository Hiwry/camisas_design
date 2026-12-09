<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TabelaPrecoRegra;
use App\Models\TabelaPrecoServico;
use App\Services\CalculadoraPrecoService;
use Database\Seeders\TabelaPrecosSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TabelaPrecosController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        TabelaPrecosSeeder::garantirServicosIniciais();

        $user = $request->user();
        $isAdmin = $user && $user->isAdmin();

        $query = TabelaPrecoServico::with(['regras' => function ($q) use ($isAdmin) {
            if (!$isAdmin) {
                $q->where('ativo', true);
            }
            $q->orderBy('tipo_regra')->orderBy('qtd_min')->orderBy('id');
        }])->orderBy('ordem')->orderBy('id');

        if (!$isAdmin) {
            $query->where('ativo', true);
        }

        $servicos = $query->get();

        // Restringe custo_unitario apenas a usuários autorizados (admin)
        if (!$isAdmin) {
            $servicos->each(function ($s) {
                $s->regras->each->makeHidden(['custo_unitario']);
            });
        }

        return response()->json($servicos);
    }

    public function calcular(Request $request, CalculadoraPrecoService $calc): JsonResponse
    {
        $v = $request->validate([
            'servico'               => 'required|string|max:60',
            'quantidade'            => 'required|integer|min:1|max:100000',
            'publico'               => 'nullable|string|in:padrao,varejo,atacado,confeccao_parceira',
            'tecido'                => 'nullable|string|max:100',
            'modelo'                => 'nullable|string|max:80',
            'tamanho'               => 'nullable|string|max:20',
            'incluir_camisa'        => 'nullable|boolean',
            'tipo_camisa_lisa'      => 'nullable|string|max:60',
            'serigrafia_cores'      => 'nullable|integer|min:1|max:20',
            'estampas_localizadas'  => 'nullable|array',
            'prioridade'            => 'nullable|string|in:normal,urgente,mesmo_dia',
        ]);

        $res = $calc->calcular($v);

        if (!$request->user()?->isAdmin()) {
            unset($res['custo_unitario']);
        }

        return response()->json($res);
    }

    public function storeServico(Request $request): JsonResponse
    {
        $v = $request->validate([
            'codigo'                   => 'nullable|string|max:60|unique:tabela_precos_servicos,codigo',
            'nome'                     => 'required|string|max:120',
            'descricao'                => 'nullable|string|max:1000',
            'usa_calculadora'          => 'boolean',
            'permite_sublimacao'       => 'boolean',
            'quantidade_minima'        => 'integer|min:1|max:10000',
            'adicional_urgencia_tipo'  => 'in:percentual,valor',
            'adicional_urgencia_valor' => 'numeric|min:0|max:99999',
            'ativo'                    => 'boolean',
            'ordem'                    => 'integer|min:0',
            'config_campos'            => 'nullable|array',
            'fluxo_etapas'             => 'nullable|array',
        ]);

        if (empty($v['codigo'])) {
            $base = Str::slug($v['nome'], '_');
            $codigo = $base;
            $i = 1;
            while (TabelaPrecoServico::where('codigo', $codigo)->exists()) {
                $codigo = $base . '_' . $i++;
            }
            $v['codigo'] = $codigo;
        }

        $servico = TabelaPrecoServico::create($v);

        return response()->json($servico->load('regras'), 201);
    }

    public function updateServico(Request $request, TabelaPrecoServico $servico): JsonResponse
    {
        $v = $request->validate([
            'nome'                     => 'sometimes|required|string|max:120',
            'descricao'                => 'nullable|string|max:1000',
            'usa_calculadora'          => 'boolean',
            'permite_sublimacao'       => 'boolean',
            'quantidade_minima'        => 'integer|min:1|max:10000',
            'adicional_urgencia_tipo'  => 'in:percentual,valor',
            'adicional_urgencia_valor' => 'numeric|min:0|max:99999',
            'ativo'                    => 'boolean',
            'ordem'                    => 'integer|min:0',
            'config_campos'            => 'nullable|array',
            'fluxo_etapas'             => 'nullable|array',
        ]);

        $servico->update($v);

        return response()->json($servico->fresh('regras'));
    }

    public function storeRegra(Request $request): JsonResponse
    {
        $v = $this->validarRegra($request);

        if ($msg = $this->verificarConflitoFaixa($v)) {
            return response()->json(['message' => $msg], 422);
        }

        $regra = TabelaPrecoRegra::create($v);

        return response()->json($regra, 201);
    }

    public function updateRegra(Request $request, TabelaPrecoRegra $regra): JsonResponse
    {
        $v = $this->validarRegra($request, $regra);

        if ($msg = $this->verificarConflitoFaixa($v, $regra->id)) {
            return response()->json(['message' => $msg], 422);
        }

        $regra->update($v);

        return response()->json($regra->fresh());
    }

    public function toggleRegra(TabelaPrecoRegra $regra): JsonResponse
    {
        $novoAtivo = !$regra->ativo;
        if ($novoAtivo) {
            $dados = $regra->toArray();
            $dados['ativo'] = true;
            if ($msg = $this->verificarConflitoFaixa($dados, $regra->id)) {
                return response()->json(['message' => $msg], 422);
            }
        }
        $regra->update(['ativo' => $novoAtivo]);

        return response()->json($regra->fresh());
    }

    public function destroyRegra(TabelaPrecoRegra $regra): JsonResponse
    {
        $regra->delete();
        return response()->json(['message' => 'Regra removida.']);
    }

    public function duplicarTabela(Request $request): JsonResponse
    {
        $v = $request->validate([
            'servico_id'       => 'required|exists:tabela_precos_servicos,id',
            'publico_origem'   => 'required|in:padrao,varejo,atacado,confeccao_parceira',
            'publico_destino'  => 'required|in:padrao,varejo,atacado,confeccao_parceira|different:publico_origem',
            'ajuste_percentual'=> 'nullable|numeric|min:-90|max:500',
        ]);

        $regrasOrigem = TabelaPrecoRegra::where('servico_id', $v['servico_id'])
            ->where('publico', $v['publico_origem'])
            ->get();

        if ($regrasOrigem->isEmpty()) {
            return response()->json(['message' => 'Nenhuma regra encontrada para o público de origem selecionado.'], 422);
        }

        $fator = 1 + (((float) ($v['ajuste_percentual'] ?? 0)) / 100);

        $criadas = DB::transaction(function () use ($regrasOrigem, $v, $fator) {
            // Remove ou desativa conflitantes no destino? Impedimos se já existir regra ativa conflitante
            $novas = [];
            foreach ($regrasOrigem as $r) {
                $novoDados = [
                    'servico_id'        => $r->servico_id,
                    'nome_regra'        => $r->nome_regra . ' (' . $v['publico_destino'] . ')',
                    'tipo_regra'        => $r->tipo_regra,
                    'publico'           => $v['publico_destino'],
                    'tecido'            => $r->tecido,
                    'modelo'            => $r->modelo,
                    'tamanho'           => $r->tamanho,
                    'variante'          => $r->variante,
                    'qtd_min'           => $r->qtd_min,
                    'qtd_max'           => $r->qtd_max,
                    'preco_unitario'    => $r->preco_unitario !== null ? round($r->preco_unitario * $fator, 2) : null,
                    'custo_unitario'    => $r->custo_unitario,
                    'adicional_por_cor' => $r->adicional_por_cor,
                    'preco_com_camisa'  => $r->preco_com_camisa !== null ? round($r->preco_com_camisa * $fator, 2) : null,
                    'sob_consulta'      => $r->sob_consulta,
                    'ativo'             => $r->ativo,
                    'observacoes'       => $r->observacoes,
                ];
                if ($this->verificarConflitoFaixa($novoDados) === null) {
                    $novas[] = TabelaPrecoRegra::create($novoDados);
                }
            }
            return $novas;
        });

        return response()->json([
            'message' => count($criadas) . ' regra(s) duplicada(s) com sucesso.',
            'criadas' => $criadas,
        ], 201);
    }

    private function validarRegra(Request $request, ?TabelaPrecoRegra $existente = null): array
    {
        $v = $request->validate([
            'servico_id'        => ($existente ? 'sometimes|' : '') . 'required|exists:tabela_precos_servicos,id',
            'nome_regra'        => 'required|string|max:150',
            'tipo_regra'        => 'required|in:faixa_quantidade,camisa_lisa,serigrafia_faixa,estampa_localizada,adicional_tecido,adicional_modelo,adicional_tamanho',
            'publico'           => 'required|in:padrao,varejo,atacado,confeccao_parceira',
            'tecido'            => 'nullable|string|max:100',
            'modelo'            => 'nullable|string|max:80',
            'tamanho'           => 'nullable|string|max:20',
            'variante'          => 'nullable|string|max:80',
            'qtd_min'           => 'required|integer|min:1|max:1000000',
            'qtd_max'           => 'nullable|integer|min:1|max:1000000',
            'preco_unitario'    => 'nullable|numeric|min:0|max:999999',
            'custo_unitario'    => 'nullable|numeric|min:0|max:999999',
            'adicional_por_cor' => 'nullable|numeric|min:0|max:99999',
            'preco_com_camisa'  => 'nullable|numeric|min:0|max:999999',
            'sob_consulta'      => 'boolean',
            'ativo'             => 'boolean',
            'observacoes'       => 'nullable|string|max:255',
        ]);

        if (!isset($v['servico_id']) && $existente) {
            $v['servico_id'] = $existente->servico_id;
        }
        if (isset($v['qtd_max']) && $v['qtd_max'] !== null && (int) $v['qtd_max'] < (int) $v['qtd_min']) {
            abort(422, 'Quantidade máxima não pode ser menor que a quantidade mínima.');
        }

        $v['adicional_por_cor'] = (float) ($v['adicional_por_cor'] ?? 0);
        $v['sob_consulta'] = (bool) ($v['sob_consulta'] ?? false);
        $v['ativo'] = array_key_exists('ativo', $v) ? (bool) $v['ativo'] : ($existente ? $existente->ativo : true);

        return $v;
    }

    /**
     * Impede faixas de quantidade conflitantes para a mesma combinação de serviço, tipo, público e atributos.
     */
    private function verificarConflitoFaixa(array $dados, ?int $ignorarId = null): ?string
    {
        if (empty($dados['ativo'])) {
            return null;
        }

        $minA = (int) ($dados['qtd_min'] ?? 1);
        $maxA = $dados['qtd_max'] !== null ? (int) $dados['qtd_max'] : PHP_INT_MAX;

        $candidatas = TabelaPrecoRegra::where('servico_id', $dados['servico_id'])
            ->where('tipo_regra', $dados['tipo_regra'])
            ->where('publico', $dados['publico'])
            ->where('ativo', true)
            ->when($ignorarId, fn ($q) => $q->where('id', '!=', $ignorarId))
            ->get();

        $norm = fn ($v) => mb_strtolower(trim((string) ($v ?? '')));

        foreach ($candidatas as $r) {
            if ($norm($r->variante) !== $norm($dados['variante'] ?? null)) continue;
            if ($norm($r->tecido)   !== $norm($dados['tecido'] ?? null)) continue;
            if ($norm($r->modelo)   !== $norm($dados['modelo'] ?? null)) continue;
            if ($norm($r->tamanho)  !== $norm($dados['tamanho'] ?? null)) continue;

            $minB = (int) $r->qtd_min;
            $maxB = $r->qtd_max !== null ? (int) $r->qtd_max : PHP_INT_MAX;

            if ($minA <= $maxB && $minB <= $maxA) {
                $faixaB = $r->qtd_max ? "{$r->qtd_min} a {$r->qtd_max}" : "{$r->qtd_min}+";
                return "Conflito de faixa de quantidade com a regra \"{$r->nome_regra}\" ({$faixaB} peças). Ajuste os limites ou desative a regra existente.";
            }
        }

        return null;
    }
}
