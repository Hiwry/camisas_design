<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PedidoCostura extends Model
{
    use HasFactory;

    protected $table = 'pedido_costuras';

    protected $fillable = [
        'pedido_id',
        'costureira_id',
        'costureira_nome',
        'quantidade_enviada',
        'tamanhos_enviados',
        'quantidade_recebida',
        'tamanhos_recebidos',
        'data_envio',
        'previsao_retorno',
        'data_recebimento',
        'valor_costura',
        'status_pagamento',
        'observacoes',
    ];

    protected $casts = [
        'quantidade_enviada'  => 'integer',
        'tamanhos_enviados'   => 'array',
        'quantidade_recebida' => 'integer',
        'tamanhos_recebidos'  => 'array',
        'data_envio'          => 'date:Y-m-d',
        'previsao_retorno'    => 'date:Y-m-d',
        'data_recebimento'    => 'date:Y-m-d',
        'valor_costura'       => 'float',
    ];

    protected $appends = ['quantidade_pendente', 'tem_divergencia'];

    public function getQuantidadePendenteAttribute(): int
    {
        return max(0, (int) $this->quantidade_enviada - (int) $this->quantidade_recebida);
    }

    public function getTemDivergenciaAttribute(): bool
    {
        if (!$this->data_recebimento) {
            return false;
        }
        return (int) $this->quantidade_enviada !== (int) $this->quantidade_recebida;
    }

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }

    public function costureira()
    {
        return $this->belongsTo(Costureira::class);
    }
}
