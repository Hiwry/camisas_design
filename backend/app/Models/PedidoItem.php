<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PedidoItem extends Model
{
    use HasFactory;

    protected $table = 'pedido_itens';

    protected $fillable = [
        'pedido_id',
        'portfolio_item_id',
        'referencia_catalogo',
        'imagem_referencia',
        'nome_produto',
        'servico',
        'tecido',
        'cor',
        'modelo',
        'gola',
        'manga',
        'incluir_camisa',
        'tipo_camisa_lisa',
        'serigrafia_cores',
        'estampas_localizadas',
        'quantidade',
        'grades',
        'valor_unitario',
        'valor_unitario_calculado',
        'preco_manual',
        'motivo_alteracao_preco',
        'custo_unitario',
        'desconto',
        'acrescimo',
        'subtotal',
        'tabela_preco_snapshot',
        'observacoes',
        'ordem',
    ];

    protected $casts = [
        'incluir_camisa'           => 'boolean',
        'serigrafia_cores'         => 'integer',
        'estampas_localizadas'     => 'array',
        'quantidade'               => 'integer',
        'grades'                   => 'array',
        'valor_unitario'           => 'float',
        'valor_unitario_calculado' => 'float',
        'preco_manual'             => 'boolean',
        'custo_unitario'           => 'float',
        'desconto'                 => 'float',
        'acrescimo'                => 'float',
        'subtotal'                 => 'float',
        'tabela_preco_snapshot'    => 'array',
        'ordem'                    => 'integer',
    ];

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }

    public function portfolioItem()
    {
        return $this->belongsTo(PortfolioItem::class, 'portfolio_item_id');
    }
}
