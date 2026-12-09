<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PedidoConferencia extends Model
{
    use HasFactory;

    protected $table = 'pedido_conferencias';

    protected $fillable = [
        'pedido_id',
        'tamanho',
        'modelo',
        'item_conferencia',
        'status',
        'quantidade_problema',
        'observacao',
        'reposicao_solicitada',
        'autorizacao_excecao',
        'autorizado_por',
        'conferido_por_id',
        'conferido_por_nome',
        'conferido_em',
    ];

    protected $casts = [
        'quantidade_problema'  => 'integer',
        'reposicao_solicitada' => 'boolean',
        'autorizacao_excecao'  => 'boolean',
        'conferido_em'         => 'datetime',
    ];

    public const ITENS_SUBLIMACAO_TOTAL = [
        'frente'               => 'Frente',
        'costas'               => 'Costas',
        'manga_direita'        => 'Manga direita',
        'manga_esquerda'       => 'Manga esquerda',
        'gola'                 => 'Gola',
        'partes_molde'         => 'Demais partes do molde',
        'nome'                 => 'Nome',
        'numero'               => 'Número',
        'tamanho'              => 'Tamanho',
        'qualidade_impressao'  => 'Qualidade da impressão',
        'qualidade_sublimacao' => 'Qualidade da sublimação',
        'qualidade_costura'    => 'Qualidade da costura',
    ];

    public function pedido()
    {
        return $this->belongsTo(Pedido::class);
    }
}
