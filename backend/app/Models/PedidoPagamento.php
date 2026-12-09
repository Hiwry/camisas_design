<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PedidoPagamento extends Model
{
    use HasFactory;

    protected $table = 'pedido_pagamentos';

    protected $fillable = [
        'pedido_id',
        'valor',
        'forma_pagamento',
        'tipo',
        'data_pagamento',
        'comprovante_url',
        'comprovante_nome',
        'observacao',
        'registrado_por_id',
        'registrado_por_nome',
    ];

    protected $casts = [
        'valor'          => 'float',
        'data_pagamento' => 'date:Y-m-d',
    ];

    public const FORMAS = [
        'pix'            => 'Pix',
        'dinheiro'       => 'Dinheiro',
        'cartao_debito'  => 'Cartão de Débito',
        'cartao_credito' => 'Cartão de Crédito',
        'transferencia'  => 'Transferência',
        'combinado'      => 'Pagamento Combinado',
    ];

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }
}
