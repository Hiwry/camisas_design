<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EstoqueMovimentacao extends Model
{
    use HasFactory;

    protected $table = 'estoque_movimentacoes';

    protected $fillable = [
        'estoque_camisa_id',
        'pedido_id',
        'pedido_item_id',
        'tipo',
        'quantidade',
        'observacao',
        'usuario_id',
        'usuario_nome',
    ];

    protected $casts = [
        'quantidade' => 'integer',
    ];

    public function camisa()
    {
        return $this->belongsTo(EstoqueCamisa::class, 'estoque_camisa_id');
    }

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }
}
