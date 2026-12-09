<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PedidoProducaoLog extends Model
{
    public $timestamps = false;

    protected $table = 'pedido_producao_logs';

    protected $fillable = [
        'pedido_id',
        'etapa',
        'etapa_label',
        'responsavel_id',
        'responsavel_nome',
        'observacao',
        'registrado_em',
    ];

    protected $casts = [
        'registrado_em' => 'datetime',
    ];

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }
}
