<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PedidoAuditoria extends Model
{
    public $timestamps = false;

    protected $table = 'pedido_auditorias';

    protected $fillable = [
        'pedido_id',
        'usuario_id',
        'usuario_nome',
        'acao',
        'descricao',
        'dados_anteriores',
        'dados_novos',
        'ip',
        'created_at',
    ];

    protected $casts = [
        'dados_anteriores' => 'array',
        'dados_novos'      => 'array',
        'created_at'       => 'datetime',
    ];

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }
}
