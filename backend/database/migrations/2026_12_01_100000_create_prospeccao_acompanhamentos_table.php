<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('prospeccao_acompanhamentos')) {
            Schema::create('prospeccao_acompanhamentos', function (Blueprint $table) {
                $table->id();
                $table->string('contato', 160);                         // nome / telefone / @instagram
                $table->string('marca', 160)->nullable();
                $table->string('canal', 20)->default('whatsapp');       // whatsapp | instagram | outro
                $table->date('data_primeiro_envio')->nullable();
                $table->string('versao', 1)->nullable();                // A | B (teste da mensagem)
                $table->string('lido', 3)->nullable();                  // sim | nao
                $table->string('respondeu', 3)->nullable();             // sim | nao
                $table->date('followup1_em')->nullable();
                $table->date('followup2_em')->nullable();
                $table->string('status', 20)->default('frio');          // frio | conversando | reuniao | cliente
                $table->text('observacoes')->nullable();
                $table->timestamps();

                $table->index(['status']);
                $table->index(['versao', 'data_primeiro_envio']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('prospeccao_acompanhamentos');
    }
};
