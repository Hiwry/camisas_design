<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EstoqueCamisa extends Model
{
    use HasFactory;

    protected $table = 'estoque_camisas';

    protected $fillable = [
        'tecido',
        'cor',
        'modelo',
        'tamanho',
        'quantidade_disponivel',
        'quantidade_reservada',
        'estoque_minimo',
        'custo_unitario',
        'ativo',
    ];

    protected $casts = [
        'quantidade_disponivel' => 'integer',
        'quantidade_reservada'  => 'integer',
        'estoque_minimo'        => 'integer',
        'custo_unitario'        => 'float',
        'ativo'                 => 'boolean',
    ];

    protected $appends = ['saldo_livre'];

    public function getSaldoLivreAttribute(): int
    {
        return max(0, (int) $this->quantidade_disponivel - (int) $this->quantidade_reservada);
    }

    public function movimentacoes()
    {
        return $this->hasMany(EstoqueMovimentacao::class, 'estoque_camisa_id')->latest();
    }
}
