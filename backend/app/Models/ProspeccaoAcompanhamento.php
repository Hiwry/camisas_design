<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Controle manual de abordagens (WhatsApp/Instagram) com teste A/B de mensagem. Não envia nada. */
class ProspeccaoAcompanhamento extends Model
{
    protected $table = 'prospeccao_acompanhamentos';

    protected $fillable = [
        'contato', 'marca', 'canal', 'data_primeiro_envio', 'versao', 'lido', 'respondeu',
        'followup1_em', 'followup2_em', 'status', 'observacoes',
    ];

    protected $casts = [
        'data_primeiro_envio' => 'date:Y-m-d',
        'followup1_em'        => 'date:Y-m-d',
        'followup2_em'        => 'date:Y-m-d',
    ];

    const CANAIS = ['whatsapp', 'instagram', 'outro'];
    const STATUS = ['frio', 'conversando', 'reuniao', 'cliente'];
}
