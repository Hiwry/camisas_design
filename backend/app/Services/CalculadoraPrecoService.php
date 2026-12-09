<?php

namespace App\Services;

use App\Models\TabelaPrecoRegra;
use App\Models\TabelaPrecoServico;
use Database\Seeders\TabelaPrecosSeeder;

class CalculadoraPrecoService
{
    /**
     * Calcula o preço unitário e custo unitário interno para um item de pedido,
     * utilizando exclusivamente as regras cadastradas no banco de dados.
     */
    public function calcular(array $params): array
    {
        TabelaPrecosSeeder::garantirServicosIniciais();

        $codigoServico = (string) ($params['servico'] ?? 'sublimacao_total');
        $quantidade    = max(1, (int) ($params['quantidade'] ?? 1));
        $publico       = (string) ($params['publico'] ?? 'padrao'); // padrao | varejo | atacado | confeccao_parceira
        $tecido        = isset($params['tecido']) ? trim((string) $params['tecido']) : null;
        $modelo        = isset($params['modelo']) ? trim((string) $params['modelo']) : null;
        $tamanho       = isset($params['tamanho']) ? trim((string) $params['tamanho']) : null;
        $incluirCamisa = array_key_exists('incluir_camisa', $params) ? (bool) $params['incluir_camisa'] : true;
        $tipoCamisa    = (string) ($params['tipo_camisa_lisa'] ?? 'poliester_branca');
        $cores         = max(1, (int) ($params['serigrafia_cores'] ?? 1));
        $estampas      = is_array($params['estampas_localizadas'] ?? null) ? $params['estampas_localizadas'] : [];
        $prioridade    = (string) ($params['prioridade'] ?? 'normal');

        $servico = TabelaPrecoServico::with(['regras' => fn ($q) => $q->where('ativo', true)])
            ->where('codigo', $codigoServico)
            ->first();

        if (!$servico || !$servico->ativo) {
            return [
                'sucesso'        => false,
                'exige_manual'   => true,
                'sob_consulta'   => false,
                'valor_unitario' => null,
                'custo_unitario' => null,
                'mensagem'       => 'Serviço não encontrado ou inativo na tabela de preços. Informe o valor manualmente.',
                'detalhes'       => [],
                'snapshot'       => null,
            ];
        }

        if ($quantidade < $servico->quantidade_minima) {
            // Ainda verifica se existem regras específicas abaixo, caso contrário exige manual
            $temRegraAbaixo = $servico->regras->contains(fn ($r) => $r->qtd_min <= $quantidade && ($r->qtd_max === null || $r->qtd_max >= $quantidade));
            if (!$temRegraAbaixo) {
                return [
                    'sucesso'        => true,
                    'exige_manual'   => true,
                    'sob_consulta'   => false,
                    'valor_unitario' => null,
                    'custo_unitario' => null,
                    'mensagem'       => "Quantidade mínima padrão para {$servico->nome} é {$servico->quantidade_minima} peças. Informe preço manual.",
                    'detalhes'       => ['servico' => $servico->nome, 'quantidade_minima' => $servico->quantidade_minima],
                    'snapshot'       => ['servico' => $servico->codigo, 'regras' => []],
                ];
            }
        }

        // Verifica incompatibilidade de tecido com sublimação
        if (in_array($codigoServico, ['sublimacao_total', 'sublimacao_localizada'], true) && $this->tecidoIncompativelSublimacao($tecido)) {
            return [
                'sucesso'              => true,
                'exige_manual'         => true,
                'sob_consulta'         => false,
                'tecido_incompativel'  => true,
                'valor_unitario'       => null,
                'custo_unitario'       => null,
                'mensagem'             => 'Tecido incompatível com sublimação (ex.: algodão). Selecione poliéster/dry-fit ou use DTF/Serigrafia/Bordado.',
                'detalhes'             => ['tecido' => $tecido],
                'snapshot'             => null,
            ];
        }

        $resultado = match ($codigoServico) {
            'sublimacao_total'      => $this->calcularSublimacaoTotal($servico, $quantidade, $publico, $tecido, $modelo, $tamanho),
            'camisas_lisas'         => $this->calcularCamisasLisas($servico, $quantidade, $publico, $tipoCamisa),
            'serigrafia'            => $this->calcularSerigrafia($servico, $quantidade, $publico, $incluirCamisa, $tipoCamisa, $cores),
            'sublimacao_localizada' => $this->calcularSublimacaoLocalizada($servico, $quantidade, $publico, $incluirCamisa, $tipoCamisa, $estampas),
            default                 => $this->calcularGenerico($servico, $quantidade, $publico, $tecido, $modelo, $tamanho),
        };

        // Adicional de urgência por peça se configurado no serviço (informativo/opcional)
        $urgenciaUnit = 0.0;
        if ($prioridade !== 'normal' && $servico->adicional_urgencia_valor > 0 && $resultado['valor_unitario'] !== null) {
            if ($servico->adicional_urgencia_tipo === 'percentual') {
                $urgenciaUnit = round($resultado['valor_unitario'] * ($servico->adicional_urgencia_valor / 100), 2);
            } else {
                $urgenciaUnit = round((float) $servico->adicional_urgencia_valor, 2);
            }
        }
        $resultado['adicional_urgencia_unitario'] = $urgenciaUnit;
        $resultado['calculado_em'] = now()->toIso8601String();

        return $resultado;
    }

    private function tecidoIncompativelSublimacao(?string $tecido): bool
    {
        if (!$tecido) {
            return false;
        }
        $t = mb_strtolower($tecido);
        return str_contains($t, 'algod') || str_contains($t, 'viscose') || str_contains($t, 'linho') || str_contains($t, 'jeans');
    }

    private function selecionarMelhorRegra($regras, string $tipoRegra, int $quantidade, string $publico, ?string $variante = null, ?string $tecido = null, ?string $modelo = null, ?string $tamanho = null): ?TabelaPrecoRegra
    {
        $filtradas = $regras->filter(function (TabelaPrecoRegra $r) use ($tipoRegra, $quantidade, $variante, $tecido, $modelo, $tamanho) {
            if ($r->tipo_regra !== $tipoRegra) {
                return false;
            }
            if ($variante !== null && $r->variante !== $variante) {
                return false;
            }
            if ($r->qtd_min > $quantidade) {
                return false;
            }
            if ($r->qtd_max !== null && $r->qtd_max < $quantidade) {
                return false;
            }
            if ($r->tecido && $tecido && mb_strtolower($r->tecido) !== mb_strtolower($tecido)) {
                return false;
            }
            if ($r->modelo && $modelo && mb_strtolower($r->modelo) !== mb_strtolower($modelo)) {
                return false;
            }
            if ($r->tamanho && $tamanho && mb_strtolower($r->tamanho) !== mb_strtolower($tamanho)) {
                return false;
            }
            return true;
        });

        // Prioriza regra do público específico (confeccao_parceira / atacado / varejo) antes de 'padrao'
        // e prioriza regras com tecido/modelo/tamanho específicos antes de genéricas
        return $filtradas->sortByDesc(function (TabelaPrecoRegra $r) use ($publico) {
            $score = 0;
            if ($r->publico === $publico) {
                $score += 100;
            } elseif ($r->publico === 'padrao') {
                $score += 50;
            }
            if ($r->tecido) $score += 10;
            if ($r->modelo) $score += 5;
            if ($r->tamanho) $score += 3;
            return $score;
        })->first(fn (TabelaPrecoRegra $r) => $r->publico === $publico || $r->publico === 'padrao');
    }

    private function adicionaisExtrarRegra($regras, int $quantidade, string $publico, ?string $tecido, ?string $modelo, ?string $tamanho): array
    {
        $extraPreco = 0.0;
        $extraCusto = null;
        $regrasUsadas = [];

        foreach ([
            ['adicional_tecido', 'tecido', $tecido],
            ['adicional_modelo', 'modelo', $modelo],
            ['adicional_tamanho', 'tamanho', $tamanho],
        ] as [$tipo, $campo, $valor]) {
            if (!$valor) continue;
            $regra = $this->selecionarMelhorRegra(
                $regras,
                $tipo,
                $quantidade,
                $publico,
                null,
                $campo === 'tecido' ? $valor : null,
                $campo === 'modelo' ? $valor : null,
                $campo === 'tamanho' ? $valor : null
            );
            if ($regra) {
                $extraPreco += (float) ($regra->preco_unitario ?? 0);
                if ($regra->custo_unitario !== null) {
                    $extraCusto = ($extraCusto ?? 0) + (float) $regra->custo_unitario;
                }
                $regrasUsadas[] = $regra->toArray();
            }
        }

        return [$extraPreco, $extraCusto, $regrasUsadas];
    }

    private function calcularSublimacaoTotal(TabelaPrecoServico $servico, int $quantidade, string $publico, ?string $tecido, ?string $modelo, ?string $tamanho): array
    {
        $regra = $this->selecionarMelhorRegra($servico->regras, 'faixa_quantidade', $quantidade, $publico, null, $tecido, $modelo, $tamanho);

        if (!$regra) {
            return [
                'sucesso'        => true,
                'exige_manual'   => true,
                'sob_consulta'   => false,
                'valor_unitario' => null,
                'custo_unitario' => null,
                'mensagem'       => 'Nenhuma faixa de preço cadastrada para esta quantidade. Informe o preço manualmente.',
                'detalhes'       => [],
                'snapshot'       => null,
            ];
        }

        if ($regra->sob_consulta || $regra->preco_unitario === null) {
            return [
                'sucesso'        => true,
                'exige_manual'   => true,
                'sob_consulta'   => true,
                'valor_unitario' => null,
                'custo_unitario' => $regra->custo_unitario !== null ? (float) $regra->custo_unitario : null,
                'mensagem'       => "{$regra->nome_regra}: valor sob consulta. Informe o preço negociado.",
                'detalhes'       => ['regra' => $regra->nome_regra],
                'snapshot'       => ['servico' => $servico->codigo, 'regra' => $regra->toArray()],
            ];
        }

        [$extraPreco, $extraCusto, $extrasSnap] = $this->adicionaisExtrarRegra($servico->regras, $quantidade, $publico, $tecido, $modelo, $tamanho);

        $valorUnit = round((float) $regra->preco_unitario + $extraPreco, 2);
        $custoBase = $regra->custo_unitario !== null ? (float) $regra->custo_unitario : null;
        $custoUnit = $custoBase !== null ? round($custoBase + ($extraCusto ?? 0), 2) : $extraCusto;

        return [
            'sucesso'        => true,
            'exige_manual'   => false,
            'sob_consulta'   => false,
            'valor_unitario' => $valorUnit,
            'custo_unitario' => $custoUnit,
            'mensagem'       => "Faixa aplicada: {$regra->nome_regra}",
            'detalhes'       => [
                'regra'       => $regra->nome_regra,
                'base'        => (float) $regra->preco_unitario,
                'adicionais'  => $extraPreco,
            ],
            'snapshot'       => [
                'servico'    => $servico->codigo,
                'regra'      => $regra->toArray(),
                'adicionais' => $extrasSnap,
            ],
        ];
    }

    private function buscarRegraCamisaLisa(string $tipoCamisa, int $quantidade, string $publico): ?TabelaPrecoRegra
    {
        $servicoCamisa = TabelaPrecoServico::with(['regras' => fn ($q) => $q->where('ativo', true)])
            ->where('codigo', 'camisas_lisas')
            ->first();

        if (!$servicoCamisa) {
            return null;
        }

        return $this->selecionarMelhorRegra($servicoCamisa->regras, 'camisa_lisa', $quantidade, $publico, $tipoCamisa);
    }

    private function calcularCamisasLisas(TabelaPrecoServico $servico, int $quantidade, string $publico, string $tipoCamisa): array
    {
        $regra = $this->selecionarMelhorRegra($servico->regras, 'camisa_lisa', $quantidade, $publico, $tipoCamisa);
        if (!$regra) {
            return [
                'sucesso'        => true,
                'exige_manual'   => true,
                'sob_consulta'   => false,
                'valor_unitario' => null,
                'custo_unitario' => null,
                'mensagem'       => 'Tipo de camisa lisa não encontrado na tabela. Informe manualmente.',
                'detalhes'       => [],
                'snapshot'       => null,
            ];
        }

        return [
            'sucesso'        => true,
            'exige_manual'   => false,
            'sob_consulta'   => false,
            'valor_unitario' => round((float) $regra->preco_unitario, 2),
            'custo_unitario' => $regra->custo_unitario !== null ? round((float) $regra->custo_unitario, 2) : null,
            'mensagem'       => "Camisa lisa: {$regra->nome_regra}",
            'detalhes'       => ['regra' => $regra->nome_regra],
            'snapshot'       => ['servico' => $servico->codigo, 'regra' => $regra->toArray()],
        ];
    }

    private function calcularSerigrafia(TabelaPrecoServico $servico, int $quantidade, string $publico, bool $incluirCamisa, string $tipoCamisa, int $cores): array
    {
        $regra = $this->selecionarMelhorRegra($servico->regras, 'serigrafia_faixa', $quantidade, $publico);

        if (!$regra || $regra->sob_consulta || $regra->preco_unitario === null) {
            return [
                'sucesso'        => true,
                'exige_manual'   => true,
                'sob_consulta'   => true,
                'valor_unitario' => null,
                'custo_unitario' => null,
                'mensagem'       => 'Serigrafia automática disponível apenas nas faixas cadastradas (10 a 50 peças). Informe o preço manualmente.',
                'detalhes'       => ['quantidade' => $quantidade],
                'snapshot'       => null,
            ];
        }

        $baseSerigrafia = (float) $regra->preco_unitario;
        $adicionalCor   = (float) ($regra->adicional_por_cor ?? 4.00);
        $valorEstampa   = $baseSerigrafia + (max(1, $cores) - 1) * $adicionalCor;

        $valorCamisa = 0.0;
        $custoCamisa = null;
        $camisaSnap  = null;

        if ($incluirCamisa && $tipoCamisa !== 'cliente') {
            $regraCamisa = $this->buscarRegraCamisaLisa($tipoCamisa, $quantidade, $publico);
            if ($regraCamisa) {
                $valorCamisa = (float) ($regraCamisa->preco_unitario ?? 0);
                $custoCamisa = $regraCamisa->custo_unitario !== null ? (float) $regraCamisa->custo_unitario : null;
                $camisaSnap  = $regraCamisa->toArray();
            }
        }

        $valorUnit = round($valorCamisa + $valorEstampa, 2);
        $custoEstampa = $regra->custo_unitario !== null ? (float) $regra->custo_unitario : null;
        $custoTotal = null;
        if ($custoCamisa !== null || $custoEstampa !== null) {
            $custoTotal = round(($custoCamisa ?? 0) + ($custoEstampa ?? 0), 2);
        }

        return [
            'sucesso'        => true,
            'exige_manual'   => false,
            'sob_consulta'   => false,
            'valor_unitario' => $valorUnit,
            'custo_unitario' => $custoTotal,
            'mensagem'       => "Serigrafia {$cores} cor(es) · {$regra->nome_regra}",
            'detalhes'       => [
                'camisa_valor'    => $valorCamisa,
                'serigrafia_base' => $baseSerigrafia,
                'cores'           => $cores,
                'adicional_cor'   => $adicionalCor,
                'estampa_valor'   => $valorEstampa,
            ],
            'snapshot'       => [
                'servico'       => $servico->codigo,
                'regra'         => $regra->toArray(),
                'camisa_regra'  => $camisaSnap,
                'incluir_camisa'=> $incluirCamisa,
                'cores'         => $cores,
            ],
        ];
    }

    private function calcularSublimacaoLocalizada(TabelaPrecoServico $servico, int $quantidade, string $publico, bool $incluirCamisa, string $tipoCamisa, array $estampas): array
    {
        if (empty($estampas)) {
            $estampas = [['variante' => 'escudo_peito', 'quantidade' => 1]];
        }

        $regrasUsadas = [];
        $totalEstampas = 0.0;
        $totalComCamisaBrancaDireto = null;

        // Verifica se todas as estampas possuem regra para a faixa de quantidade
        foreach ($estampas as $est) {
            $variante = (string) ($est['variante'] ?? $est['tipo'] ?? 'escudo_peito');
            $qtdEst   = max(1, (int) ($est['quantidade'] ?? 1));

            $regra = $this->selecionarMelhorRegra($servico->regras, 'estampa_localizada', $quantidade, $publico, $variante);
            if (!$regra || $regra->sob_consulta || $regra->preco_unitario === null) {
                return [
                    'sucesso'        => true,
                    'exige_manual'   => true,
                    'sob_consulta'   => true,
                    'valor_unitario' => null,
                    'custo_unitario' => null,
                    'mensagem'       => 'Sublimação localizada automática disponível apenas para 1 a 9 peças. Para 10 ou mais peças, informe orçamento manual.',
                    'detalhes'       => ['quantidade' => $quantidade],
                    'snapshot'       => null,
                ];
            }

            $totalEstampas += ((float) $regra->preco_unitario) * $qtdEst;
            if (count($estampas) === 1 && $qtdEst === 1 && $regra->preco_com_camisa !== null) {
                $totalComCamisaBrancaDireto = (float) $regra->preco_com_camisa;
            }
            $regrasUsadas[] = [
                'variante'   => $variante,
                'quantidade' => $qtdEst,
                'regra'      => $regra->toArray(),
            ];
        }

        $valorCamisa = 0.0;
        $custoCamisa = null;
        $camisaSnap  = null;

        if ($incluirCamisa && $tipoCamisa !== 'cliente') {
            $regraCamisa = $this->buscarRegraCamisaLisa($tipoCamisa, $quantidade, $publico);
            if ($regraCamisa) {
                $valorCamisa = (float) ($regraCamisa->preco_unitario ?? 0);
                $custoCamisa = $regraCamisa->custo_unitario !== null ? (float) $regraCamisa->custo_unitario : null;
                $camisaSnap  = $regraCamisa->toArray();
            }
        }

        if ($incluirCamisa && $tipoCamisa === 'poliester_branca' && $totalComCamisaBrancaDireto !== null) {
            $valorUnit = round($totalComCamisaBrancaDireto, 2);
        } else {
            $valorUnit = round($valorCamisa + $totalEstampas, 2);
        }

        return [
            'sucesso'        => true,
            'exige_manual'   => false,
            'sob_consulta'   => false,
            'valor_unitario' => $valorUnit,
            'custo_unitario' => $custoCamisa,
            'mensagem'       => $incluirCamisa ? 'Sublimação localizada com camisa' : 'Somente estampa (sublimação localizada)',
            'detalhes'       => [
                'camisa_valor'  => $valorCamisa,
                'estampa_valor' => $totalEstampas,
            ],
            'snapshot'       => [
                'servico'       => $servico->codigo,
                'estampas'      => $regrasUsadas,
                'camisa_regra'  => $camisaSnap,
                'incluir_camisa'=> $incluirCamisa,
            ],
        ];
    }

    private function calcularGenerico(TabelaPrecoServico $servico, int $quantidade, string $publico, ?string $tecido, ?string $modelo, ?string $tamanho): array
    {
        $regra = $this->selecionarMelhorRegra($servico->regras, 'faixa_quantidade', $quantidade, $publico, null, $tecido, $modelo, $tamanho);
        if (!$regra || $regra->sob_consulta || $regra->preco_unitario === null) {
            return [
                'sucesso'        => true,
                'exige_manual'   => true,
                'sob_consulta'   => false,
                'valor_unitario' => null,
                'custo_unitario' => null,
                'mensagem'       => "{$servico->nome}: serviço sem tabela automática definida para esta configuração. Informe o preço manualmente.",
                'detalhes'       => [],
                'snapshot'       => null,
            ];
        }

        return [
            'sucesso'        => true,
            'exige_manual'   => false,
            'sob_consulta'   => false,
            'valor_unitario' => round((float) $regra->preco_unitario, 2),
            'custo_unitario' => $regra->custo_unitario !== null ? round((float) $regra->custo_unitario, 2) : null,
            'mensagem'       => "Regra aplicada: {$regra->nome_regra}",
            'detalhes'       => ['regra' => $regra->nome_regra],
            'snapshot'       => ['servico' => $servico->codigo, 'regra' => $regra->toArray()],
        ];
    }
}
