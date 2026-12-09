<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('tabela_precos_servicos')) {
            Schema::create('tabela_precos_servicos', function (Blueprint $table) {
                $table->id();
                $table->string('codigo', 60)->unique();
                $table->string('nome', 120);
                $table->text('descricao')->nullable();
                $table->boolean('usa_calculadora')->default(false);
                $table->boolean('permite_sublimacao')->default(true);
                $table->unsignedInteger('quantidade_minima')->default(1);
                $table->string('adicional_urgencia_tipo', 15)->default('percentual');
                $table->decimal('adicional_urgencia_valor', 12, 2)->default(0);
                $table->boolean('ativo')->default(true);
                $table->unsignedInteger('ordem')->default(0);
                $table->json('config_campos')->nullable();
                $table->json('fluxo_etapas')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('tabela_precos_regras')) {
            Schema::create('tabela_precos_regras', function (Blueprint $table) {
                $table->id();
                $table->foreignId('servico_id')->constrained('tabela_precos_servicos')->cascadeOnDelete();
                $table->string('nome_regra', 150);
                $table->string('tipo_regra', 40)->default('faixa_quantidade')->index();
                $table->string('publico', 30)->default('padrao')->index();
                $table->string('tecido', 100)->nullable();
                $table->string('modelo', 80)->nullable();
                $table->string('tamanho', 20)->nullable();
                $table->string('variante', 80)->nullable();
                $table->unsignedInteger('qtd_min')->default(1);
                $table->unsignedInteger('qtd_max')->nullable();
                $table->decimal('preco_unitario', 12, 2)->nullable();
                $table->decimal('custo_unitario', 12, 2)->nullable();
                $table->decimal('adicional_por_cor', 12, 2)->default(0);
                $table->decimal('preco_com_camisa', 12, 2)->nullable();
                $table->boolean('sob_consulta')->default(false);
                $table->boolean('ativo')->default(true);
                $table->string('observacoes', 255)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tabela_precos_regras');
        Schema::dropIfExists('tabela_precos_servicos');
    }
};
