<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('portfolio_itens')) {
            Schema::table('portfolio_itens', function (Blueprint $table) {
                if (!Schema::hasColumn('portfolio_itens', 'referencia')) {
                    $table->string('referencia', 40)->nullable()->after('id');
                }
                if (!Schema::hasColumn('portfolio_itens', 'data_projeto')) {
                    $table->string('data_projeto', 40)->nullable()->after('ano');
                }
                if (!Schema::hasColumn('portfolio_itens', 'galeria_legendas')) {
                    $table->json('galeria_legendas')->nullable()->after('galeria');
                }
                if (!Schema::hasColumn('portfolio_itens', 'destaque_catalogo')) {
                    $table->boolean('destaque_catalogo')->default(false)->after('destaque');
                }
                if (!Schema::hasColumn('portfolio_itens', 'visualizacoes')) {
                    $table->unsignedBigInteger('visualizacoes')->default(0)->after('curtidas');
                }
                if (!Schema::hasColumn('portfolio_itens', 'exibir_portfolio')) {
                    $table->boolean('exibir_portfolio')->default(true)->after('ativo');
                }
                if (!Schema::hasColumn('portfolio_itens', 'exibir_catalogo')) {
                    $table->boolean('exibir_catalogo')->default(true)->after('exibir_portfolio');
                }
                if (!Schema::hasColumn('portfolio_itens', 'permitir_arte_semelhante')) {
                    $table->boolean('permitir_arte_semelhante')->default(true)->after('exibir_catalogo');
                }
                if (!Schema::hasColumn('portfolio_itens', 'permitir_camisa_personalizada')) {
                    $table->boolean('permitir_camisa_personalizada')->default(true)->after('permitir_arte_semelhante');
                }
                if (!Schema::hasColumn('portfolio_itens', 'link_orcamento')) {
                    $table->string('link_orcamento', 500)->nullable()->after('permitir_camisa_personalizada');
                }
                if (!Schema::hasColumn('portfolio_itens', 'enquadramento')) {
                    $table->string('enquadramento', 20)->default('contain')->after('link_orcamento');
                }
                if (!Schema::hasColumn('portfolio_itens', 'pos_x')) {
                    $table->unsignedTinyInteger('pos_x')->default(50)->after('enquadramento');
                }
                if (!Schema::hasColumn('portfolio_itens', 'pos_y')) {
                    $table->unsignedTinyInteger('pos_y')->default(50)->after('pos_x');
                }
                if (!Schema::hasColumn('portfolio_itens', 'zoom')) {
                    $table->unsignedSmallInteger('zoom')->default(100)->after('pos_y');
                }
                if (!Schema::hasColumn('portfolio_itens', 'fundo_padrao')) {
                    $table->string('fundo_padrao', 40)->default('studio_escuro')->after('zoom');
                }
                if (!Schema::hasColumn('portfolio_itens', 'marca_dagua')) {
                    $table->boolean('marca_dagua')->default(false)->after('fundo_padrao');
                }
            });
        }

        if (Schema::hasTable('portfolio_categorias')) {
            Schema::table('portfolio_categorias', function (Blueprint $table) {
                if (!Schema::hasColumn('portfolio_categorias', 'descricao')) {
                    $table->string('descricao', 255)->nullable()->after('slug');
                }
            });

            $agora = now();

            // Atualiza nomes legados padrão para alinhar à taxonomia atual sem quebrar slugs existentes
            DB::table('portfolio_categorias')
                ->where('slug', 'empresas')
                ->where('nome', 'Empresas')
                ->update(['nome' => 'Fardamentos empresariais', 'ordem' => 2, 'updated_at' => $agora]);

            DB::table('portfolio_categorias')
                ->where('slug', 'logos')
                ->where('nome', 'Logos & Mascotes')
                ->update(['nome' => 'Criação de logotipos', 'ordem' => 7, 'updated_at' => $agora]);

            DB::table('portfolio_categorias')
                ->where('slug', 'sublimacao')
                ->where('nome', 'Sublimação Total')
                ->update(['nome' => 'Sublimação total', 'ordem' => 1, 'updated_at' => $agora]);

            DB::table('portfolio_categorias')
                ->where('slug', 'serigrafia')
                ->where('nome', 'Serigrafia (Silk)')
                ->update(['nome' => 'Serigrafia', 'ordem' => 3, 'updated_at' => $agora]);

            DB::table('portfolio_categorias')
                ->where('slug', 'bordado')
                ->update(['ordem' => 5, 'updated_at' => $agora]);

            DB::table('portfolio_categorias')
                ->where('slug', 'eventos')
                ->update(['ordem' => 4, 'updated_at' => $agora]);

            $novasCategorias = [
                ['nome' => 'Esportivos', 'slug' => 'esportivos', 'tipo' => 'segmento', 'ordem' => 1, 'descricao' => 'Uniformes de futebol, futsal, basquete, ciclismo e atléticas.'],
                ['nome' => 'Fardamentos empresariais', 'slug' => 'fardamentos-empresariais', 'tipo' => 'segmento', 'ordem' => 2, 'descricao' => 'Uniformes corporativos, polos e equipes comerciais.'],
                ['nome' => 'Abadás', 'slug' => 'abadas', 'tipo' => 'segmento', 'ordem' => 3, 'descricao' => 'Abadás exclusivos para blocos, micaretas e camarotes.'],
                ['nome' => 'Eventos', 'slug' => 'eventos', 'tipo' => 'segmento', 'ordem' => 4, 'descricao' => 'Camisas para congressos, formaturas, terceirão e ações promocionais.'],
                ['nome' => 'Religiosos', 'slug' => 'religiosos', 'tipo' => 'segmento', 'ordem' => 5, 'descricao' => 'Camisas para retiros, encontros, ministérios e festividades.'],
                ['nome' => 'Anime & Geek', 'slug' => 'anime-geek', 'tipo' => 'segmento', 'ordem' => 6, 'descricao' => 'Estampas autorais inspiradas em cultura pop, mangás e games.'],
                ['nome' => 'Personalizados', 'slug' => 'personalizados', 'tipo' => 'segmento', 'ordem' => 7, 'descricao' => 'Projetos sob medida para grupos, famílias e coleções especiais.'],
                ['nome' => 'Identidade visual', 'slug' => 'identidade-visual', 'tipo' => 'segmento', 'ordem' => 8, 'descricao' => 'Direção criativa, padronagem e identidade aplicada ao vestuário.'],
                ['nome' => 'Logos e mascotes', 'slug' => 'logos-e-mascotes', 'tipo' => 'segmento', 'ordem' => 9, 'descricao' => 'Escudos esportivos, mascotes vetoriais e logotipos exclusivos.'],

                ['nome' => 'Sublimação total', 'slug' => 'sublimacao', 'tipo' => 'servico', 'ordem' => 1, 'descricao' => 'Estampa contínua em toda a peça com definição fotográfica.'],
                ['nome' => 'Sublimação localizada', 'slug' => 'sublimacao-localizada', 'tipo' => 'servico', 'ordem' => 2, 'descricao' => 'Aplicação localizada em tecidos claros com toque zero.'],
                ['nome' => 'Serigrafia', 'slug' => 'serigrafia', 'tipo' => 'servico', 'ordem' => 3, 'descricao' => 'Silk-screen de alta cobertura e durabilidade para médias e grandes tiragens.'],
                ['nome' => 'DTF', 'slug' => 'dtf', 'tipo' => 'servico', 'ordem' => 4, 'descricao' => 'Impressão DTF vibrante para qualquer cor de tecido e detalhes finos.'],
                ['nome' => 'Bordado', 'slug' => 'bordado', 'tipo' => 'servico', 'ordem' => 5, 'descricao' => 'Bordado computadorizado de precisão para polos, jalecos e bonés.'],
                ['nome' => 'Design de estampas', 'slug' => 'design-estampas', 'tipo' => 'servico', 'ordem' => 6, 'descricao' => 'Criação de artes exclusivas e gabaritos prontos para produção.'],
                ['nome' => 'Criação de logotipos', 'slug' => 'logos', 'tipo' => 'servico', 'ordem' => 7, 'descricao' => 'Vetorização, criação de logotipos, escudos e mascotes em curvas.'],
            ];

            $temEmpresas = DB::table('portfolio_categorias')->where('slug', 'empresas')->exists();

            foreach ($novasCategorias as $cat) {
                if ($cat['slug'] === 'fardamentos-empresariais' && $temEmpresas) {
                    continue;
                }
                if (!DB::table('portfolio_categorias')->where('slug', $cat['slug'])->exists()) {
                    DB::table('portfolio_categorias')->insert([
                        'nome'       => $cat['nome'],
                        'slug'       => $cat['slug'],
                        'tipo'       => $cat['tipo'],
                        'descricao'  => $cat['descricao'],
                        'ordem'      => $cat['ordem'],
                        'ativo'      => true,
                        'created_at' => $agora,
                        'updated_at' => $agora,
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('portfolio_itens')) {
            Schema::table('portfolio_itens', function (Blueprint $table) {
                $cols = [
                    'referencia', 'data_projeto', 'galeria_legendas', 'destaque_catalogo',
                    'visualizacoes', 'exibir_portfolio', 'exibir_catalogo',
                    'permitir_arte_semelhante', 'permitir_camisa_personalizada', 'link_orcamento',
                    'enquadramento', 'pos_x', 'pos_y', 'zoom', 'fundo_padrao', 'marca_dagua',
                ];
                foreach ($cols as $col) {
                    if (Schema::hasColumn('portfolio_itens', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('portfolio_categorias') && Schema::hasColumn('portfolio_categorias', 'descricao')) {
            Schema::table('portfolio_categorias', function (Blueprint $table) {
                $table->dropColumn('descricao');
            });
        }
    }
};
