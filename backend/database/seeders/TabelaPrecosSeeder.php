<?php

namespace Database\Seeders;

use App\Models\Pedido;
use App\Models\TabelaPrecoRegra;
use App\Models\TabelaPrecoServico;
use Illuminate\Database\Seeder;

class TabelaPrecosSeeder extends Seeder
{
    public static function garantirServicosIniciais(): void
    {
        if (TabelaPrecoServico::count() > 0) {
            return;
        }

        $fluxoSubTotal = Pedido::FLUXOS_PRODUCAO_PADRAO['sublimacao_total'];
        $fluxoLocalDtf = Pedido::FLUXOS_PRODUCAO_PADRAO['sublimacao_localizada'];
        $fluxoSerigrafia = Pedido::FLUXOS_PRODUCAO_PADRAO['serigrafia'];

        $servicos = [
            [
                'codigo' => 'sublimacao_total',
                'nome' => 'Sublimação Total',
                'descricao' => 'Camisa completa com sublimação total em poliéster/dry-fit.',
                'usa_calculadora' => true,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 1,
                'config_campos' => ['tecido' => true, 'cor' => false, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoSubTotal,
                'regras' => [
                    ['nome_regra' => '1 a 9 peças', 'tipo_regra' => 'faixa_quantidade', 'qtd_min' => 1, 'qtd_max' => 9, 'preco_unitario' => 60.00, 'custo_unitario' => 22.00, 'sob_consulta' => false],
                    ['nome_regra' => '10 a 29 peças', 'tipo_regra' => 'faixa_quantidade', 'qtd_min' => 10, 'qtd_max' => 29, 'preco_unitario' => 35.00, 'custo_unitario' => 22.00, 'sob_consulta' => false],
                    ['nome_regra' => '30 a 50 peças', 'tipo_regra' => 'faixa_quantidade', 'qtd_min' => 30, 'qtd_max' => 50, 'preco_unitario' => 34.00, 'custo_unitario' => 22.00, 'sob_consulta' => false],
                    ['nome_regra' => 'Acima de 50 peças (Sob consulta)', 'tipo_regra' => 'faixa_quantidade', 'qtd_min' => 51, 'qtd_max' => null, 'preco_unitario' => null, 'custo_unitario' => 22.00, 'sob_consulta' => true],
                ],
            ],
            [
                'codigo' => 'sublimacao_localizada',
                'nome' => 'Sublimação Localizada',
                'descricao' => 'Estampas localizadas em camisas compatíveis com sublimação (1 a 9 peças).',
                'usa_calculadora' => true,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 2,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'estampas_localizadas' => true, 'incluir_camisa' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoLocalDtf,
                'regras' => [
                    ['nome_regra' => 'Escudo no peito (1 a 9 peças)', 'tipo_regra' => 'estampa_localizada', 'variante' => 'escudo_peito', 'qtd_min' => 1, 'qtd_max' => 9, 'preco_unitario' => 5.00, 'preco_com_camisa' => 20.00, 'custo_unitario' => null],
                    ['nome_regra' => 'Estampa A4 (1 a 9 peças)', 'tipo_regra' => 'estampa_localizada', 'variante' => 'estampa_a4', 'qtd_min' => 1, 'qtd_max' => 9, 'preco_unitario' => 10.00, 'preco_com_camisa' => 25.00, 'custo_unitario' => null],
                    ['nome_regra' => 'Escudo + A4 (1 a 9 peças)', 'tipo_regra' => 'estampa_localizada', 'variante' => 'escudo_a4', 'qtd_min' => 1, 'qtd_max' => 9, 'preco_unitario' => 15.00, 'preco_com_camisa' => 30.00, 'custo_unitario' => null],
                    ['nome_regra' => 'A4 frente e costas (1 a 9 peças)', 'tipo_regra' => 'estampa_localizada', 'variante' => 'a4_frente_costas', 'qtd_min' => 1, 'qtd_max' => 9, 'preco_unitario' => 20.00, 'preco_com_camisa' => 35.00, 'custo_unitario' => null],
                ],
            ],
            [
                'codigo' => 'serigrafia',
                'nome' => 'Serigrafia',
                'descricao' => 'Escudo no peito e estampa A4 nas costas com cálculo por quantidade de cores (10 a 50 peças).',
                'usa_calculadora' => true,
                'permite_sublimacao' => false,
                'quantidade_minima' => 10,
                'ordem' => 3,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'serigrafia_cores' => true, 'incluir_camisa' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoSerigrafia,
                'regras' => [
                    ['nome_regra' => 'Serigrafia 10 a 29 peças (base 1 cor + R$ 4/cor)', 'tipo_regra' => 'serigrafia_faixa', 'qtd_min' => 10, 'qtd_max' => 29, 'preco_unitario' => 12.00, 'adicional_por_cor' => 4.00, 'custo_unitario' => null],
                    ['nome_regra' => 'Serigrafia 30 a 50 peças (base 1 cor + R$ 4/cor)', 'tipo_regra' => 'serigrafia_faixa', 'qtd_min' => 30, 'qtd_max' => 50, 'preco_unitario' => 11.00, 'adicional_por_cor' => 4.00, 'custo_unitario' => null],
                ],
            ],
            [
                'codigo' => 'camisas_lisas',
                'nome' => 'Camisas Lisas',
                'descricao' => 'Camisas lisas para revenda ou personalização.',
                'usa_calculadora' => true,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 4,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'tipo_camisa_lisa' => true],
                'fluxo_etapas' => [
                    ['codigo' => 'pedido_confirmado', 'label' => 'Pedido confirmado'],
                    ['codigo' => 'separacao_camisas', 'label' => 'Separação das camisas'],
                    ['codigo' => 'conferencia', 'label' => 'Conferência'],
                    ['codigo' => 'embalagem', 'label' => 'Embalagem'],
                    ['codigo' => 'entregue', 'label' => 'Entregue'],
                ],
                'regras' => [
                    ['nome_regra' => 'Poliéster branca', 'tipo_regra' => 'camisa_lisa', 'variante' => 'poliester_branca', 'tecido' => 'Poliéster Branca', 'qtd_min' => 1, 'qtd_max' => null, 'preco_unitario' => 15.00, 'custo_unitario' => 10.00],
                    ['nome_regra' => 'Poliéster colorida', 'tipo_regra' => 'camisa_lisa', 'variante' => 'poliester_colorida', 'tecido' => 'Poliéster Colorida', 'qtd_min' => 1, 'qtd_max' => null, 'preco_unitario' => 20.00, 'custo_unitario' => null],
                    ['nome_regra' => 'Algodão', 'tipo_regra' => 'camisa_lisa', 'variante' => 'algodao', 'tecido' => 'Algodão', 'qtd_min' => 1, 'qtd_max' => null, 'preco_unitario' => 30.00, 'custo_unitario' => null],
                    ['nome_regra' => 'Camisa fornecida pelo cliente', 'tipo_regra' => 'camisa_lisa', 'variante' => 'cliente', 'tecido' => 'Fornecida pelo cliente', 'qtd_min' => 1, 'qtd_max' => null, 'preco_unitario' => 0.00, 'custo_unitario' => 0.00],
                ],
            ],
            [
                'codigo' => 'dtf',
                'nome' => 'DTF',
                'descricao' => 'Aplicação em filme DTF (orçamento manual ou por regras cadastradas).',
                'usa_calculadora' => false,
                'permite_sublimacao' => false,
                'quantidade_minima' => 1,
                'ordem' => 5,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'incluir_camisa' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoLocalDtf,
            ],
            [
                'codigo' => 'bordado',
                'nome' => 'Bordado',
                'descricao' => 'Bordado computadorizado em camisas, polos, bonés e fardamentos.',
                'usa_calculadora' => false,
                'permite_sublimacao' => false,
                'quantidade_minima' => 1,
                'ordem' => 6,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'incluir_camisa' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoLocalDtf,
            ],
            [
                'codigo' => 'conjuntos_esportivos',
                'nome' => 'Conjuntos Esportivos',
                'descricao' => 'Camisa + calção/short esportivo personalizado.',
                'usa_calculadora' => false,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 7,
                'config_campos' => ['tecido' => true, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoSubTotal,
            ],
            [
                'codigo' => 'abadas',
                'nome' => 'Abadás',
                'descricao' => 'Abadás personalizados para blocos, festas e eventos.',
                'usa_calculadora' => false,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 8,
                'config_campos' => ['tecido' => true, 'modelo' => true, 'gola' => true, 'grade' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoSubTotal,
            ],
            [
                'codigo' => 'fardamentos',
                'nome' => 'Fardamentos',
                'descricao' => 'Uniformes corporativos, escolares e profissionais.',
                'usa_calculadora' => false,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 9,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true, 'gola' => true, 'manga' => true, 'grade' => true, 'personalizacoes' => true],
                'fluxo_etapas' => $fluxoSubTotal,
            ],
            [
                'codigo' => 'bandeiras',
                'nome' => 'Bandeiras',
                'descricao' => 'Bandeiras personalizadas em tecido sublimado.',
                'usa_calculadora' => false,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 10,
                'config_campos' => ['tecido' => true, 'modelo' => true],
                'fluxo_etapas' => $fluxoSubTotal,
            ],
            [
                'codigo' => 'bones',
                'nome' => 'Bonés',
                'descricao' => 'Bonés personalizados (bordado, DTF ou sublimação).',
                'usa_calculadora' => false,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 11,
                'config_campos' => ['cor' => true, 'modelo' => true],
                'fluxo_etapas' => $fluxoLocalDtf,
            ],
            [
                'codigo' => 'ecobags',
                'nome' => 'Ecobags',
                'descricao' => 'Sacolas ecológicas personalizadas.',
                'usa_calculadora' => false,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 12,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true],
                'fluxo_etapas' => $fluxoLocalDtf,
            ],
            [
                'codigo' => 'criacao_artes',
                'nome' => 'Criação de Artes',
                'descricao' => 'Desenvolvimento de layout, vetorização e mockups.',
                'usa_calculadora' => false,
                'permite_sublimacao' => false,
                'quantidade_minima' => 1,
                'ordem' => 13,
                'config_campos' => [],
                'fluxo_etapas' => [
                    ['codigo' => 'pedido_confirmado', 'label' => 'Pedido confirmado'],
                    ['codigo' => 'criacao_arte', 'label' => 'Criação da arte'],
                    ['codigo' => 'aprovacao_arte', 'label' => 'Aprovação da arte'],
                    ['codigo' => 'entregue', 'label' => 'Entregue'],
                ],
            ],
            [
                'codigo' => 'outros',
                'nome' => 'Outros Produtos e Serviços',
                'descricao' => 'Produtos ou serviços personalizados avulsos.',
                'usa_calculadora' => false,
                'permite_sublimacao' => true,
                'quantidade_minima' => 1,
                'ordem' => 14,
                'config_campos' => ['tecido' => true, 'cor' => true, 'modelo' => true, 'grade' => true],
                'fluxo_etapas' => $fluxoLocalDtf,
            ],
        ];

        foreach ($servicos as $s) {
            $regras = $s['regras'] ?? [];
            unset($s['regras']);
            $servico = TabelaPrecoServico::create($s);
            foreach ($regras as $r) {
                TabelaPrecoRegra::create(array_merge([
                    'servico_id' => $servico->id,
                    'publico' => 'padrao',
                    'ativo' => true,
                ], $r));
            }
        }
    }

    public function run(): void
    {
        self::garantirServicosIniciais();
    }
}
