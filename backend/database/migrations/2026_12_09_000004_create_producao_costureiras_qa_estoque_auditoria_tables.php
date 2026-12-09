<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('costureiras')) {
            Schema::create('costureiras', function (Blueprint $table) {
                $table->id();
                $table->string('nome', 150);
                $table->string('telefone', 40)->nullable();
                $table->string('especialidade', 120)->nullable();
                $table->decimal('valor_padrao_peca', 10, 2)->nullable();
                $table->boolean('ativo')->default(true);
                $table->text('observacoes')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('pedido_costuras')) {
            Schema::create('pedido_costuras', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pedido_id')->constrained('pedidos')->cascadeOnDelete();
                $table->foreignId('costureira_id')->nullable()->constrained('costureiras')->nullOnDelete();
                $table->string('costureira_nome', 150);
                $table->unsignedInteger('quantidade_enviada')->default(0);
                $table->json('tamanhos_enviados')->nullable();
                $table->unsignedInteger('quantidade_recebida')->default(0);
                $table->json('tamanhos_recebidos')->nullable();
                $table->date('data_envio')->nullable();
                $table->date('previsao_retorno')->nullable();
                $table->date('data_recebimento')->nullable();
                $table->decimal('valor_costura', 12, 2)->default(0);
                $table->string('status_pagamento', 20)->default('pendente');
                $table->text('observacoes')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('pedido_conferencias')) {
            Schema::create('pedido_conferencias', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pedido_id')->constrained('pedidos')->cascadeOnDelete();
                $table->string('tamanho', 20)->nullable();
                $table->string('modelo', 80)->nullable();
                $table->string('item_conferencia', 60);
                $table->string('status', 30)->default('pendente');
                $table->unsignedInteger('quantidade_problema')->default(0);
                $table->text('observacao')->nullable();
                $table->boolean('reposicao_solicitada')->default(false);
                $table->boolean('autorizacao_excecao')->default(false);
                $table->string('autorizado_por', 120)->nullable();
                $table->unsignedBigInteger('conferido_por_id')->nullable();
                $table->string('conferido_por_nome', 120)->nullable();
                $table->timestamp('conferido_em')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('estoque_camisas')) {
            Schema::create('estoque_camisas', function (Blueprint $table) {
                $table->id();
                $table->string('tecido', 100);
                $table->string('cor', 80);
                $table->string('modelo', 80)->default('Tradicional');
                $table->string('tamanho', 20);
                $table->integer('quantidade_disponivel')->default(0);
                $table->integer('quantidade_reservada')->default(0);
                $table->integer('estoque_minimo')->default(5);
                $table->decimal('custo_unitario', 10, 2)->nullable();
                $table->boolean('ativo')->default(true);
                $table->timestamps();

                $table->unique(['tecido', 'cor', 'modelo', 'tamanho'], 'estoque_camisa_variacao_unica');
            });
        }

        if (!Schema::hasTable('estoque_movimentacoes')) {
            Schema::create('estoque_movimentacoes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('estoque_camisa_id')->constrained('estoque_camisas')->cascadeOnDelete();
                $table->unsignedBigInteger('pedido_id')->nullable()->index();
                $table->unsignedBigInteger('pedido_item_id')->nullable();
                $table->string('tipo', 30);
                $table->integer('quantidade');
                $table->string('observacao', 255)->nullable();
                $table->unsignedBigInteger('usuario_id')->nullable();
                $table->string('usuario_nome', 120)->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('catalogo_solicitacoes')) {
            Schema::create('catalogo_solicitacoes', function (Blueprint $table) {
                $table->id();
                $table->string('referencia_modelo', 40)->nullable();
                $table->unsignedBigInteger('portfolio_item_id')->nullable()->index();
                $table->string('nome_produto', 255);
                $table->string('imagem_url', 500)->nullable();
                $table->string('servico', 80)->nullable();
                $table->string('tecido', 100)->nullable();
                $table->unsignedInteger('quantidade')->default(1);
                $table->json('grades')->nullable();
                $table->json('tamanhos')->nullable();
                $table->json('personalizacoes')->nullable();
                $table->text('observacoes')->nullable();
                $table->string('cliente_nome', 150)->nullable();
                $table->string('cliente_whatsapp', 40)->nullable();
                $table->string('cliente_email', 150)->nullable();
                $table->json('arquivos')->nullable();
                $table->json('itens_favoritos')->nullable();
                $table->string('status', 20)->default('pendente')->index();
                $table->unsignedBigInteger('pedido_id')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('pedido_producao_logs')) {
            Schema::create('pedido_producao_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pedido_id')->constrained('pedidos')->cascadeOnDelete();
                $table->string('etapa', 60);
                $table->string('etapa_label', 120);
                $table->unsignedBigInteger('responsavel_id')->nullable();
                $table->string('responsavel_nome', 120)->nullable();
                $table->text('observacao')->nullable();
                $table->timestamp('registrado_em')->useCurrent();
            });
        }

        if (!Schema::hasTable('pedido_auditorias')) {
            Schema::create('pedido_auditorias', function (Blueprint $table) {
                $table->id();
                $table->foreignId('pedido_id')->constrained('pedidos')->cascadeOnDelete();
                $table->unsignedBigInteger('usuario_id')->nullable();
                $table->string('usuario_nome', 120)->nullable();
                $table->string('acao', 60)->index();
                $table->string('descricao', 255);
                $table->json('dados_anteriores')->nullable();
                $table->json('dados_novos')->nullable();
                $table->string('ip', 45)->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('pedido_auditorias');
        Schema::dropIfExists('pedido_producao_logs');
        Schema::dropIfExists('catalogo_solicitacoes');
        Schema::dropIfExists('estoque_movimentacoes');
        Schema::dropIfExists('estoque_camisas');
        Schema::dropIfExists('pedido_conferencias');
        Schema::dropIfExists('pedido_costuras');
        Schema::dropIfExists('costureiras');
    }
};
