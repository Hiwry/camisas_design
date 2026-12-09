<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CatalogoSolicitacao extends Model
{
    use HasFactory;

    protected $table = 'catalogo_solicitacoes';

    protected $fillable = [
        'referencia_modelo',
        'portfolio_item_id',
        'nome_produto',
        'imagem_url',
        'servico',
        'tecido',
        'quantidade',
        'grades',
        'tamanhos',
        'personalizacoes',
        'observacoes',
        'cliente_nome',
        'cliente_whatsapp',
        'cliente_email',
        'arquivos',
        'itens_favoritos',
        'status',
        'pedido_id',
    ];

    protected $casts = [
        'quantidade'      => 'integer',
        'grades'          => 'array',
        'tamanhos'        => 'array',
        'personalizacoes' => 'array',
        'arquivos'        => 'array',
        'itens_favoritos' => 'array',
    ];

    public function portfolioItem()
    {
        return $this->belongsTo(PortfolioItem::class, 'portfolio_item_id');
    }

    public function pedido()
    {
        return $this->belongsTo(Pedido::class, 'pedido_id');
    }
}
