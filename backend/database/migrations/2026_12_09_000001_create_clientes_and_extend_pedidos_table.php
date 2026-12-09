<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('clientes')) {
            Schema::create('clientes', function (Blueprint $table) {
                $table->id();
                $table->string('nome', 255);
                $table->string('whatsapp', 40)->nullable();
                $table->string('whatsapp_normalizado', 30)->nullable()->index();
                $table->string('cpf_cnpj', 30)->nullable()->index();
                $table->string('endereco', 255)->nullable();
                $table->string('email', 255)->nullable();
                $table->string('tipo_cliente', 30)->default('consumidor_final')->index();
                $table->foreignId('confeccao_id')->nullable()->constrained('confeccoes')->nullOnDelete();
                $table->text('observacoes')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (Schema::hasTable('pedidos')) {
            Schema::table('pedidos', function (Blueprint $table) {
                if (!Schema::hasColumn('pedidos', 'numero_pedido')) {
                    $table->string('numero_pedido', 40)->nullable()->unique()->after('id');
                }
                if (!Schema::hasColumn('pedidos', 'tipo_registro')) {
                    $table->string('tipo_registro', 20)->default('pedido')->index()->after('confeccao_id');
                }
                if (!Schema::hasColumn('pedidos', 'orcamento_status')) {
                    $table->string('orcamento_status', 30)->nullable()->index()->after('tipo_registro');
                }
                if (!Schema::hasColumn('pedidos', 'orcamento_validade')) {
                    $table->date('orcamento_validade')->nullable()->after('orcamento_status');
                }
                if (!Schema::hasColumn('pedidos', 'cliente_id')) {
                    $table->unsignedBigInteger('cliente_id')->nullable()->index()->after('orcamento_id');
                }
                if (!Schema::hasColumn('pedidos', 'cliente_cpf_cnpj')) {
                    $table->string('cliente_cpf_cnpj', 30)->nullable()->after('cliente_whatsapp');
                }
                if (!Schema::hasColumn('pedidos', 'cliente_endereco')) {
                    $table->string('cliente_endereco', 255)->nullable()->after('cliente_cpf_cnpj');
                }
                if (!Schema::hasColumn('pedidos', 'tipo_cliente')) {
                    $table->string('tipo_cliente', 30)->default('consumidor_final')->after('cliente_endereco');
                }
                if (!Schema::hasColumn('pedidos', 'horario_entrega')) {
                    $table->string('horario_entrega', 10)->nullable()->after('prazo');
                }
                if (!Schema::hasColumn('pedidos', 'prioridade')) {
                    $table->string('prioridade', 20)->default('normal')->index()->after('horario_entrega');
                }
                if (!Schema::hasColumn('pedidos', 'origem')) {
                    $table->string('origem', 30)->default('whatsapp')->after('prioridade');
                }
                if (!Schema::hasColumn('pedidos', 'atendente_id')) {
                    $table->unsignedBigInteger('atendente_id')->nullable()->after('origem');
                }
                if (!Schema::hasColumn('pedidos', 'atendente_nome')) {
                    $table->string('atendente_nome', 120)->nullable()->after('atendente_id');
                }
                if (!Schema::hasColumn('pedidos', 'servico_principal')) {
                    $table->string('servico_principal', 80)->nullable()->after('tipo_impressao');
                }
                if (!Schema::hasColumn('pedidos', 'quantidade_total')) {
                    $table->unsignedInteger('quantidade_total')->default(0)->after('servico_principal');
                }
                if (!Schema::hasColumn('pedidos', 'subtotal_produtos')) {
                    $table->decimal('subtotal_produtos', 12, 2)->default(0)->after('quantidade_total');
                }
                if (!Schema::hasColumn('pedidos', 'desconto_tipo')) {
                    $table->string('desconto_tipo', 15)->default('valor')->after('subtotal_produtos');
                }
                if (!Schema::hasColumn('pedidos', 'desconto_valor')) {
                    $table->decimal('desconto_valor', 12, 2)->default(0)->after('desconto_tipo');
                }
                if (!Schema::hasColumn('pedidos', 'desconto_calculado')) {
                    $table->decimal('desconto_calculado', 12, 2)->default(0)->after('desconto_valor');
                }
                if (!Schema::hasColumn('pedidos', 'taxa_urgencia')) {
                    $table->decimal('taxa_urgencia', 12, 2)->default(0)->after('desconto_calculado');
                }
                if (!Schema::hasColumn('pedidos', 'frete')) {
                    $table->decimal('frete', 12, 2)->default(0)->after('taxa_urgencia');
                }
                if (!Schema::hasColumn('pedidos', 'outros_acrescimos')) {
                    $table->decimal('outros_acrescimos', 12, 2)->default(0)->after('frete');
                }
                if (!Schema::hasColumn('pedidos', 'custo_total')) {
                    $table->decimal('custo_total', 12, 2)->default(0)->after('valor');
                }
                if (!Schema::hasColumn('pedidos', 'despesas_adicionais')) {
                    $table->decimal('despesas_adicionais', 12, 2)->default(0)->after('custo_total');
                }
                if (!Schema::hasColumn('pedidos', 'entrada_sugerida_percentual')) {
                    $table->decimal('entrada_sugerida_percentual', 5, 2)->default(50.00)->after('despesas_adicionais');
                }
                if (!Schema::hasColumn('pedidos', 'entrada_valor')) {
                    $table->decimal('entrada_valor', 12, 2)->default(0)->after('entrada_sugerida_percentual');
                }
                if (!Schema::hasColumn('pedidos', 'valor_pago')) {
                    $table->decimal('valor_pago', 12, 2)->default(0)->after('entrada_valor');
                }
                if (!Schema::hasColumn('pedidos', 'saldo_restante')) {
                    $table->decimal('saldo_restante', 12, 2)->default(0)->after('valor_pago');
                }
                if (!Schema::hasColumn('pedidos', 'forma_pagamento')) {
                    $table->string('forma_pagamento', 40)->nullable()->after('saldo_restante');
                }
                if (!Schema::hasColumn('pedidos', 'status_financeiro')) {
                    $table->string('status_financeiro', 30)->default('aguardando_pagamento')->index()->after('pagamento_status');
                }
                if (!Schema::hasColumn('pedidos', 'status_producao')) {
                    $table->string('status_producao', 50)->default('pedido_confirmado')->index()->after('status');
                }
                if (!Schema::hasColumn('pedidos', 'fluxo_producao')) {
                    $table->json('fluxo_producao')->nullable()->after('status_producao');
                }
                if (!Schema::hasColumn('pedidos', 'status_arte')) {
                    $table->string('status_arte', 40)->default('aguardando_criacao')->after('fluxo_producao');
                }
                if (!Schema::hasColumn('pedidos', 'arte_aprovada_em')) {
                    $table->timestamp('arte_aprovada_em')->nullable()->after('status_arte');
                }
                if (!Schema::hasColumn('pedidos', 'arte_aprovada_por')) {
                    $table->string('arte_aprovada_por', 120)->nullable()->after('arte_aprovada_em');
                }
                if (!Schema::hasColumn('pedidos', 'catalogo_solicitacao_id')) {
                    $table->unsignedBigInteger('catalogo_solicitacao_id')->nullable()->after('arte_aprovada_por');
                }
                if (!Schema::hasColumn('pedidos', 'origem_pedido_duplicado_id')) {
                    $table->unsignedBigInteger('origem_pedido_duplicado_id')->nullable()->after('catalogo_solicitacao_id');
                }
                if (!Schema::hasColumn('pedidos', 'confirmado_em')) {
                    $table->timestamp('confirmado_em')->nullable()->after('origem_pedido_duplicado_id');
                }
                if (!Schema::hasColumn('pedidos', 'finalizado_em')) {
                    $table->timestamp('finalizado_em')->nullable()->after('confirmado_em');
                }
                if (!Schema::hasColumn('pedidos', 'cancelado_em')) {
                    $table->timestamp('cancelado_em')->nullable()->after('finalizado_em');
                }
                if (!Schema::hasColumn('pedidos', 'motivo_cancelamento')) {
                    $table->text('motivo_cancelamento')->nullable()->after('cancelado_em');
                }
                if (!Schema::hasColumn('pedidos', 'estoque_reservado')) {
                    $table->boolean('estoque_reservado')->default(false)->after('motivo_cancelamento');
                }
                if (!Schema::hasColumn('pedidos', 'estoque_baixado')) {
                    $table->boolean('estoque_baixado')->default(false)->after('estoque_reservado');
                }
            });
        }
    }

    public function down(): void
    {
        // Mantém segurança sem remover dados existentes em produção; apenas remove tabela clientes se necessário
        Schema::dropIfExists('clientes');
    }
};
