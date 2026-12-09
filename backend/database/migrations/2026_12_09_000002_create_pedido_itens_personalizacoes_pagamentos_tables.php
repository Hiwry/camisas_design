<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('pedido_itens')) {
            Schema::create('pedido_itens', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pedido_id')->constrained('pedidos')->cascadeOnDelete();
                $table->unsignedBigInteger('portfolio_item_id')->nullable()->index();
                $table->string('referencia_catalogo', 40)->nullable();
                $table->string('imagem_referencia', 500)->nullable();
                $table->string('nome_produto', 255);
                $table->string('servico', 60);
                $table->string('tecido', 100)->nullable();
                $table->string('cor', 80)->nullable();
                $table->string('modelo', 80)->nullable();
                $table->string('gola', 80)->nullable();
                $table->string('manga', 80)->nullable();
                $table->boolean('incluir_camisa')->default(true);
                $table->string('tipo_camisa_lisa', 60)->nullable();
                $table->unsignedInteger('serigrafia_cores')->default(1);
                $table->json('estampas_localizadas')->nullable();
                $table->unsignedInteger('quantidade')->default(1);
                $table->json('grades')->nullable();
                $table->decimal('valor_unitario', 12, 2)->default(0);
                $table->decimal('valor_unitario_calculado', 12, 2)->nullable();
                $table->boolean('preco_manual')->default(false);
                $table->string('motivo_alteracao_preco', 255)->nullable();
                $table->decimal('custo_unitario', 12, 2)->nullable();
                $table->decimal('desconto', 12, 2)->default(0);
                $table->decimal('acrescimo', 12, 2)->default(0);
                $table->decimal('subtotal', 12, 2)->default(0);
                $table->json('tabela_preco_snapshot')->nullable();
                $table->text('observacoes')->nullable();
                $table->unsignedInteger('ordem')->default(0);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('pedido_personalizacoes')) {
            Schema::create('pedido_personalizacoes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pedido_id')->constrained('pedidos')->cascadeOnDelete();
                $table->unsignedBigInteger('pedido_item_id')->nullable()->index();
                $table->string('nome', 120)->nullable();
                $table->string('numero', 30)->nullable();
                $table->string('tamanho', 20)->default('M');
                $table->string('modelo', 80)->nullable();
                $table->unsignedInteger('quantidade')->default(1);
                $table->string('observacoes', 255)->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('pedido_pagamentos')) {
            Schema::create('pedido_pagamentos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pedido_id')->constrained('pedidos')->cascadeOnDelete();
                $table->decimal('valor', 12, 2);
                $table->string('forma_pagamento', 40);
                $table->string('tipo', 20)->default('pagamento');
                $table->date('data_pagamento');
                $table->string('comprovante_url', 500)->nullable();
                $table->string('comprovante_nome', 255)->nullable();
                $table->text('observacao')->nullable();
                $table->unsignedBigInteger('registrado_por_id')->nullable();
                $table->string('registrado_por_nome', 120)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('pedido_pagamentos');
        Schema::dropIfExists('pedido_personalizacoes');
        Schema::dropIfExists('pedido_itens');
    }
};
