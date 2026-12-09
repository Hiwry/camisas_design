<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PedidoPersonalizacao extends Model
{
    use HasFactory;

    protected $table = 'pedido_personalizacoes';

    protected $fillable = [
        'pedido_id',
        'pedido_item_id',
        'nome',
        'numero',
        'tamanho',
        'modelo',
        'quantidade',
        'observacoes',
    ];

    protected $casts = [
        'quantidade' => 'integer',
    ];

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }

    public function item()
    {
        return $this->belongsTo(PedidoItem::class, 'pedido_item_id');
    }
}
