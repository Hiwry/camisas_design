<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PortfolioItem extends Model
{
    use HasFactory;

    protected $table = 'portfolio_itens';

    protected $fillable = [
        'referencia',
        'titulo',
        'categoria',
        'servico',
        'subtitulo',
        'descricao',
        'imagem_principal',
        'galeria',
        'galeria_legendas',
        'cliente',
        'ano',
        'data_projeto',
        'tecido',
        'tecnica',
        'cores',
        'tags',
        'destaque',
        'destaque_catalogo',
        'curtidas',
        'visualizacoes',
        'ordem',
        'ativo',
        'exibir_portfolio',
        'exibir_catalogo',
        'permitir_arte_semelhante',
        'permitir_camisa_personalizada',
        'link_orcamento',
        'enquadramento',
        'pos_x',
        'pos_y',
        'zoom',
        'fundo_padrao',
        'marca_dagua',
    ];

    protected $casts = [
        'galeria'                       => 'array',
        'galeria_legendas'              => 'array',
        'cores'                         => 'array',
        'tags'                          => 'array',
        'destaque'                      => 'boolean',
        'destaque_catalogo'             => 'boolean',
        'ativo'                         => 'boolean',
        'exibir_portfolio'              => 'boolean',
        'exibir_catalogo'               => 'boolean',
        'permitir_arte_semelhante'      => 'boolean',
        'permitir_camisa_personalizada' => 'boolean',
        'marca_dagua'                   => 'boolean',
        'curtidas'                      => 'integer',
        'visualizacoes'                 => 'integer',
        'ordem'                         => 'integer',
        'pos_x'                         => 'integer',
        'pos_y'                         => 'integer',
        'zoom'                          => 'integer',
    ];

    protected $attributes = [
        'exibir_portfolio'              => true,
        'exibir_catalogo'               => true,
        'destaque_catalogo'             => false,
        'permitir_arte_semelhante'      => true,
        'permitir_camisa_personalizada' => true,
        'enquadramento'                 => 'contain',
        'pos_x'                         => 50,
        'pos_y'                         => 50,
        'zoom'                          => 100,
        'fundo_padrao'                  => 'studio_escuro',
        'marca_dagua'                   => false,
        'visualizacoes'                 => 0,
    ];
}
