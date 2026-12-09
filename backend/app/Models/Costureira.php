<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Costureira extends Model
{
    use HasFactory;

    protected $table = 'costureiras';

    protected $fillable = [
        'nome',
        'telefone',
        'especialidade',
        'valor_padrao_peca',
        'ativo',
        'observacoes',
    ];

    protected $casts = [
        'valor_padrao_peca' => 'float',
        'ativo'             => 'boolean',
    ];

    public function costuras()
    {
        return $this->hasMany(PedidoCostura::class, 'costureira_id');
    }
}
