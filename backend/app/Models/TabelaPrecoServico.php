<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TabelaPrecoServico extends Model
{
    use HasFactory;

    protected $table = 'tabela_precos_servicos';

    protected $fillable = [
        'codigo',
        'nome',
        'descricao',
        'usa_calculadora',
        'permite_sublimacao',
        'quantidade_minima',
        'adicional_urgencia_tipo',
        'adicional_urgencia_valor',
        'ativo',
        'ordem',
        'config_campos',
        'fluxo_etapas',
    ];

    protected $casts = [
        'usa_calculadora'          => 'boolean',
        'permite_sublimacao'       => 'boolean',
        'quantidade_minima'        => 'integer',
        'adicional_urgencia_valor' => 'float',
        'ativo'                    => 'boolean',
        'ordem'                    => 'integer',
        'config_campos'            => 'array',
        'fluxo_etapas'             => 'array',
    ];

    public function regras()
    {
        return $this->hasMany(TabelaPrecoRegra::class, 'servico_id')->orderBy('qtd_min')->orderBy('id');
    }
}
