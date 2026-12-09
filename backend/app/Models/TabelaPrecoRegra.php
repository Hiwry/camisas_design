<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TabelaPrecoRegra extends Model
{
    use HasFactory;

    protected $table = 'tabela_precos_regras';

    protected $fillable = [
        'servico_id',
        'nome_regra',
        'tipo_regra',
        'publico',
        'tecido',
        'modelo',
        'tamanho',
        'variante',
        'qtd_min',
        'qtd_max',
        'preco_unitario',
        'custo_unitario',
        'adicional_por_cor',
        'preco_com_camisa',
        'sob_consulta',
        'ativo',
        'observacoes',
    ];

    protected $casts = [
        'qtd_min'           => 'integer',
        'qtd_max'           => 'integer',
        'preco_unitario'    => 'float',
        'custo_unitario'    => 'float',
        'adicional_por_cor' => 'float',
        'preco_com_camisa'  => 'float',
        'sob_consulta'      => 'boolean',
        'ativo'             => 'boolean',
    ];

    public function servico()
    {
        return $this->belongsTo(TabelaPrecoServico::class, 'servico_id');
    }
}
