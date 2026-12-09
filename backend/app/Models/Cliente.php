<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Cliente extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'clientes';

    protected $fillable = [
        'nome',
        'whatsapp',
        'whatsapp_normalizado',
        'cpf_cnpj',
        'endereco',
        'email',
        'tipo_cliente',
        'confeccao_id',
        'observacoes',
    ];

    public const TIPOS = [
        'consumidor_final'   => 'Consumidor Final',
        'empresa'            => 'Empresa',
        'confeccao_parceira' => 'Confecção Parceira',
    ];

    protected static function booted(): void
    {
        static::saving(function (Cliente $cliente) {
            if (!empty($cliente->whatsapp)) {
                $cliente->whatsapp_normalizado = self::normalizarTelefone($cliente->whatsapp);
            } else {
                $cliente->whatsapp_normalizado = null;
            }
        });
    }

    public static function normalizarTelefone(?string $tel): string
    {
        $d = preg_replace('/\D/', '', (string) $tel);
        if (str_starts_with($d, '55') && strlen($d) >= 12) {
            $d = substr($d, 2);
        }
        if (strlen($d) === 11 && $d[2] === '9') {
            $d = substr($d, 0, 2) . substr($d, 3);
        }
        return $d;
    }

    public function confeccao()
    {
        return $this->belongsTo(Confeccao::class);
    }

    public function pedidos()
    {
        return $this->hasMany(Pedido::class, 'cliente_id');
    }
}
