<?php

namespace App\Services;

use App\Models\Pedido;
use App\Models\PedidoAuditoria;

class PedidoAuditoriaService
{
    public function registrar(
        Pedido $pedido,
        string $acao,
        string $descricao,
        ?array $dadosAnteriores = null,
        ?array $dadosNovos = null
    ): PedidoAuditoria {
        $user = auth()->user();

        return PedidoAuditoria::create([
            'pedido_id'        => $pedido->id,
            'usuario_id'       => $user?->id,
            'usuario_nome'     => $user?->name ?? 'Sistema',
            'acao'             => $acao,
            'descricao'        => $descricao,
            'dados_anteriores' => $dadosAnteriores,
            'dados_novos'      => $dadosNovos,
            'ip'               => request()?->ip(),
            'created_at'       => now(),
        ]);
    }
}
