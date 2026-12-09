<?php

namespace App\Services;

use App\Models\EstoqueCamisa;
use App\Models\EstoqueMovimentacao;
use App\Models\Pedido;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class EstoqueService
{
    /**
     * Extrai demandas por (tecido, cor, modelo, tamanho) de todos os itens de camisa lisa / com camisa do pedido.
     */
    public function extrairDemandas(Pedido $pedido): array
    {
        $pedido->loadMissing('itens');
        $demandas = [];

        foreach ($pedido->itens as $item) {
            // Apenas consome estoque de camisas lisas quando não fornecida pelo cliente e não for sublimação total
            if (!$item->incluir_camisa || $item->tipo_camisa_lisa === 'cliente') {
                continue;
            }
            if (!in_array($item->servico, ['camisas_lisas', 'serigrafia', 'sublimacao_localizada', 'dtf', 'bordado'], true)) {
                continue;
            }

            $tecido = $this->resolverTecidoEstoque($item->tecido, $item->tipo_camisa_lisa);
            $cor    = $item->cor ?: ($item->tipo_camisa_lisa === 'poliester_branca' ? 'Branca' : 'Padrão');
            $grades = is_array($item->grades) ? $item->grades : [];

            foreach ($grades as $g) {
                $modelo   = $g['modelo'] ?? $item->modelo ?? 'Tradicional';
                $tamanhos = is_array($g['tamanhos'] ?? null) ? $g['tamanhos'] : [];
                foreach ($tamanhos as $tam => $qtd) {
                    $q = (int) $qtd;
                    if ($q <= 0) continue;
                    $chave = mb_strtolower("{$tecido}|{$cor}|{$modelo}|{$tam}");
                    if (!isset($demandas[$chave])) {
                        $demandas[$chave] = [
                            'tecido'         => $tecido,
                            'cor'            => $cor,
                            'modelo'         => $modelo,
                            'tamanho'        => (string) $tam,
                            'quantidade'     => 0,
                            'pedido_item_id' => $item->id,
                        ];
                    }
                    $demandas[$chave]['quantidade'] += $q;
                }
            }
        }

        return array_values($demandas);
    }

    private function resolverTecidoEstoque(?string $tecido, ?string $tipoCamisaLisa): string
    {
        if ($tecido && trim($tecido) !== '') {
            return trim($tecido);
        }
        return match ($tipoCamisaLisa) {
            'poliester_branca'   => 'Poliéster',
            'poliester_colorida' => 'Poliéster',
            'algodao'            => 'Algodão',
            default              => 'Poliéster',
        };
    }

    /**
     * Verifica disponibilidade no estoque sem alterar saldos.
     */
    public function verificarDisponibilidade(Pedido $pedido): array
    {
        $demandas = $this->extrairDemandas($pedido);
        $alertas  = [];

        foreach ($demandas as $d) {
            $estoque = EstoqueCamisa::where('tecido', $d['tecido'])
                ->where('cor', $d['cor'])
                ->where('modelo', $d['modelo'])
                ->where('tamanho', $d['tamanho'])
                ->first();

            $livre = $estoque ? $estoque->saldo_livre : 0;
            if ($livre < $d['quantidade']) {
                $alertas[] = [
                    'tecido'     => $d['tecido'],
                    'cor'        => $d['cor'],
                    'modelo'     => $d['modelo'],
                    'tamanho'    => $d['tamanho'],
                    'necessario' => $d['quantidade'],
                    'disponivel' => $livre,
                    'faltante'   => $d['quantidade'] - $livre,
                ];
            }
        }

        return [
            'disponivel' => empty($alertas),
            'alertas'    => $alertas,
            'demandas'   => $demandas,
        ];
    }

    /**
     * Reserva estoque na confirmação do pedido (transacional e idempotente).
     */
    public function reservarPedido(Pedido $pedido, ?User $user = null): array
    {
        return DB::transaction(function () use ($pedido, $user) {
            $p = Pedido::lockForUpdate()->findOrFail($pedido->id);
            if ($p->estoque_reservado) {
                return ['reservado' => true, 'ja_reservado' => true, 'alertas' => []];
            }

            $demandas = $this->extrairDemandas($p);
            $alertas  = [];

            foreach ($demandas as $d) {
                $estoque = EstoqueCamisa::where('tecido', $d['tecido'])
                    ->where('cor', $d['cor'])
                    ->where('modelo', $d['modelo'])
                    ->where('tamanho', $d['tamanho'])
                    ->lockForUpdate()
                    ->first();

                if (!$estoque) {
                    $alertas[] = [
                        'tecido' => $d['tecido'], 'cor' => $d['cor'], 'modelo' => $d['modelo'], 'tamanho' => $d['tamanho'],
                        'necessario' => $d['quantidade'], 'disponivel' => 0, 'faltante' => $d['quantidade'],
                    ];
                    continue;
                }

                $livre = max(0, $estoque->quantidade_disponivel - $estoque->quantidade_reservada);
                $reservar = min($livre, $d['quantidade']);

                if ($livre < $d['quantidade']) {
                    $alertas[] = [
                        'tecido' => $d['tecido'], 'cor' => $d['cor'], 'modelo' => $d['modelo'], 'tamanho' => $d['tamanho'],
                        'necessario' => $d['quantidade'], 'disponivel' => $livre, 'faltante' => $d['quantidade'] - $livre,
                    ];
                }

                if ($reservar > 0) {
                    $estoque->quantidade_reservada += $reservar;
                    $estoque->save();

                    EstoqueMovimentacao::create([
                        'estoque_camisa_id' => $estoque->id,
                        'pedido_id'         => $p->id,
                        'pedido_item_id'    => $d['pedido_item_id'],
                        'tipo'              => 'reserva',
                        'quantidade'        => $reservar,
                        'observacao'        => "Reserva automática na confirmação do pedido " . ($p->numero_pedido ?: "#{$p->id}"),
                        'usuario_id'        => $user?->id,
                        'usuario_nome'      => $user?->name ?? 'Sistema',
                    ]);
                }
            }

            $p->estoque_reservado = true;
            $p->save();

            return ['reservado' => true, 'ja_reservado' => false, 'alertas' => $alertas];
        });
    }

    /**
     * Efetua baixa definitiva na saída para produção (idempotente: nunca baixa duas vezes).
     */
    public function baixarPedido(Pedido $pedido, ?User $user = null): array
    {
        return DB::transaction(function () use ($pedido, $user) {
            $p = Pedido::lockForUpdate()->findOrFail($pedido->id);
            if ($p->estoque_baixado) {
                return ['baixado' => true, 'ja_baixado' => true];
            }

            // Garante que reservas anteriores deste pedido sejam convertidas em baixa
            $reservas = EstoqueMovimentacao::where('pedido_id', $p->id)
                ->where('tipo', 'reserva')
                ->get()
                ->groupBy('estoque_camisa_id');

            $demandas = $this->extrairDemandas($p);

            foreach ($demandas as $d) {
                $estoque = EstoqueCamisa::where('tecido', $d['tecido'])
                    ->where('cor', $d['cor'])
                    ->where('modelo', $d['modelo'])
                    ->where('tamanho', $d['tamanho'])
                    ->lockForUpdate()
                    ->first();

                if (!$estoque) continue;

                $qtdReservadaPedido = isset($reservas[$estoque->id]) ? (int) $reservas[$estoque->id]->sum('quantidade') : 0;
                $qtdBaixar = min($estoque->quantidade_disponivel, $d['quantidade']);

                if ($qtdReservadaPedido > 0) {
                    $estoque->quantidade_reservada = max(0, $estoque->quantidade_reservada - $qtdReservadaPedido);
                }
                if ($qtdBaixar > 0) {
                    $estoque->quantidade_disponivel = max(0, $estoque->quantidade_disponivel - $qtdBaixar);
                    EstoqueMovimentacao::create([
                        'estoque_camisa_id' => $estoque->id,
                        'pedido_id'         => $p->id,
                        'pedido_item_id'    => $d['pedido_item_id'],
                        'tipo'              => 'baixa',
                        'quantidade'        => $qtdBaixar,
                        'observacao'        => "Baixa para produção do pedido " . ($p->numero_pedido ?: "#{$p->id}"),
                        'usuario_id'        => $user?->id,
                        'usuario_nome'      => $user?->name ?? 'Sistema',
                    ]);
                }
                $estoque->save();
            }

            $p->estoque_baixado = true;
            $p->save();

            return ['baixado' => true, 'ja_baixado' => false];
        });
    }

    /**
     * Libera reserva ou devolve material ao estoque no cancelamento do pedido.
     */
    public function cancelarPedido(Pedido $pedido, bool $devolverMaterial = false, ?User $user = null): void
    {
        DB::transaction(function () use ($pedido, $devolverMaterial, $user) {
            $p = Pedido::lockForUpdate()->findOrFail($pedido->id);

            if ($p->estoque_reservado && !$p->estoque_baixado) {
                $reservas = EstoqueMovimentacao::where('pedido_id', $p->id)
                    ->where('tipo', 'reserva')
                    ->get();

                foreach ($reservas as $mov) {
                    $estoque = EstoqueCamisa::lockForUpdate()->find($mov->estoque_camisa_id);
                    if (!$estoque) continue;
                    $liberar = min($estoque->quantidade_reservada, $mov->quantidade);
                    if ($liberar > 0) {
                        $estoque->quantidade_reservada -= $liberar;
                        $estoque->save();

                        EstoqueMovimentacao::create([
                            'estoque_camisa_id' => $estoque->id,
                            'pedido_id'         => $p->id,
                            'tipo'              => 'liberacao_reserva',
                            'quantidade'        => $liberar,
                            'observacao'        => "Liberação de reserva por cancelamento do pedido " . ($p->numero_pedido ?: "#{$p->id}"),
                            'usuario_id'        => $user?->id,
                            'usuario_nome'      => $user?->name ?? 'Sistema',
                        ]);
                    }
                }
                $p->estoque_reservado = false;
                $p->save();
            } elseif ($p->estoque_baixado && $devolverMaterial) {
                $baixas = EstoqueMovimentacao::where('pedido_id', $p->id)
                    ->where('tipo', 'baixa')
                    ->get();

                foreach ($baixas as $mov) {
                    $estoque = EstoqueCamisa::lockForUpdate()->find($mov->estoque_camisa_id);
                    if (!$estoque) continue;
                    $estoque->quantidade_disponivel += $mov->quantidade;
                    $estoque->save();

                    EstoqueMovimentacao::create([
                        'estoque_camisa_id' => $estoque->id,
                        'pedido_id'         => $p->id,
                        'tipo'              => 'entrada',
                        'quantidade'        => $mov->quantidade,
                        'observacao'        => "Estorno de material por cancelamento do pedido " . ($p->numero_pedido ?: "#{$p->id}"),
                        'usuario_id'        => $user?->id,
                        'usuario_nome'      => $user?->name ?? 'Sistema',
                    ]);
                }
                $p->estoque_baixado = false;
                $p->estoque_reservado = false;
                $p->save();
            }
        });
    }
}
