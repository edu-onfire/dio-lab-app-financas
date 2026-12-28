import { normalizarTexto } from './normalizar';

export const CATEGORIAS_DESPESA = [
  'Alimentação',
  'Mercado',
  'Transporte',
  'Moradia',
  'Saúde',
  'Educação',
  'Lazer',
  'Assinaturas',
  'Compras',
  'Outros',
] as const;

export const CATEGORIAS_RECEITA = ['Salário', 'Renda extra', 'Outras receitas'] as const;

export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number];
export type CategoriaReceita = (typeof CATEGORIAS_RECEITA)[number];
export type TipoTransacao = 'despesa' | 'receita';
/** Mapa palavra normalizada → categoria, montado quando a pessoa corrige. */
export type CategoriasAprendidas = Readonly<Record<string, string>>;

export type OrigemCategoria = 'aprendida' | 'dicionario' | 'padrao';

const DICIONARIO_DESPESA: Record<string, string[]> = {
  Alimentação: [
    'almoço', 'almoco', 'jantar', 'cafe da manha', 'café da manhã', 'cafe', 'café',
    'pizza', 'hamburguer', 'lanche', 'restaurante', 'comida', 'marmita', 'padaria',
    'acai', 'açaí', 'sorvete', 'bolo', 'pastel', 'coxinha', 'churrasco', 'esfiha',
    'salgado', 'doces', 'brunch', 'almoco de domingo',
  ],
  Mercado: [
    'mercado', 'supermercado', 'mercearia', 'hortifruti', 'sacolao', 'sacolão',
    'acougue', 'açougue', 'comprinhas do mes', 'compras do mes',
  ],
  Transporte: [
    'uber', 'taxi', 'táxi', 'onibus', 'ônibus', 'metro', 'metrô', 'gasolina',
    'combustivel', 'combustível', 'estacionamento', 'pedagio', 'pedágio',
    'passagem', 'bilhete', 'corrida', 'cabify', 'moto taxi', 'bicicleta',
    'aluguel de carro', 'troca de oleo', 'troca de óleo', 'estacionar',
  ],
  Moradia: [
    'aluguel', 'condominio', 'condomínio', 'iptu', 'conta de luz', 'conta de agua',
    'conta de água', 'energia eletrica', 'energia elétrica', 'gas de cozinha',
    'gás de cozinha', 'internet de casa', 'aluguel do apartamento', 'moradia',
  ],
  Saúde: [
    'farmacia', 'farmácia', 'drogaria', 'remedio', 'remédio', 'medico', 'médico',
    'dentista', 'plano de saude', 'plano de saúde', 'exame', 'hospital',
    'fisioterapia', 'consulta', 'vacina', 'vitaminas', 'academia',
  ],
  Educação: [
    'curso', 'escola', 'faculdade', 'mensalidade escolar', 'livro didatico',
    'livro didático', 'aula particular', 'aulas', 'enem', 'vestibular', 'matricula',
    'matrícula', 'material escolar',
  ],
  Lazer: [
    'cinema', 'filme', 'show', 'teatro', 'festa', 'balada', 'praia', 'parque',
    'ingresso', 'jogo', 'bar', 'cerveja', 'chopp', 'passeio', 'viagem de lazer',
    'hotel', 'airbnb', 'brinquedo', 'video game', 'videogame',
  ],
  Assinaturas: [
    'assinatura', 'netflix', 'spotify', 'disney', 'hbo', 'youtube premium',
    'amazon prime', 'prime video', 'streaming', 'assinatura mensal',
    'icloud', 'google one',
  ],
  Compras: [
    'roupa', 'roupas', 'sapato', 'sapatos', 'tenis', 'tênis', 'camisa',
    'calca', 'calça', 'vestido', 'presente', 'celular', 'fone', 'teclado',
    'eletronico', 'eletrônico', 'notebook', 'brinquedos', 'maquiagem',
    'perfume', 'mochila', 'relogio', 'relógio',
  ],
};

const DICIONARIO_RECEITA: Record<string, string[]> = {
  Salário: ['salario', 'salário', 'ordenado', 'holerite', 'pagamento do mes', 'pagamento mensal'],
  'Renda extra': [
    'freela', 'freelance', 'bico', 'trabalho extra', 'renda extra', 'servico extra',
    'serviço extra', 'cache', 'cachê', 'pix do servico', 'extra',
  ],
  'Outras receitas': [
    'juros', 'rendimento', 'reembolso', 'restituicao', 'restituição',
    'venda de', 'vendi', 'milhas', 'anuncio', 'anúncio',
  ],
};

interface EntradaDicionario {
  frase: string;
  categoria: string;
}

function montarEntradas(dicionario: Record<string, string[]>): EntradaDicionario[] {
  const entradas: EntradaDicionario[] = [];
  for (const [categoria, palavras] of Object.entries(dicionario)) {
    // O próprio nome da categoria também classifica ("transporte", "saúde").
    entradas.push({ frase: normalizarTexto(categoria).trim(), categoria });
    for (const palavra of palavras) {
      entradas.push({ frase: normalizarTexto(palavra).trim(), categoria });
    }
  }
  // Expressões mais longas primeiro ("conta de luz" antes de "conta").
  entradas.sort((a, b) => b.frase.length - a.frase.length);
  return entradas;
}

const ENTRADAS_DESPESA = montarEntradas(DICIONARIO_DESPESA);
const ENTRADAS_RECEITA = montarEntradas(DICIONARIO_RECEITA);

function contemFrase(textoNormalizado: string, frase: string): boolean {
  // Aceita o plural simples da última palavra ("pizza" casa com "pizzas").
  const escapada = frase.replace(/[.*+?^${'${'}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escapada}(?:s|es)?([^a-z0-9]|$)`).test(textoNormalizado);
}

export interface ResultadoCategoria {
  categoria: string;
  origem: OrigemCategoria;
}

/**
 * Classifica pelo dicionário (ignorando acentos e maiúsculas).
 * Associações aprendidas com correções da pessoa têm prioridade.
 * Sem correspondência: despesa → "Outros"; receita → "Outras receitas".
 */
export function classificarCategoria(
  texto: string,
  tipo: TipoTransacao,
  aprendidas: CategoriasAprendidas = {},
): ResultadoCategoria {
  const normalizado = ` ${normalizarTexto(texto)} `;

  const chavesAprendidas = Object.keys(aprendidas).sort((a, b) => b.length - a.length);
  for (const chave of chavesAprendidas) {
    if (chave && contemFrase(normalizado, chave)) {
      return { categoria: aprendidas[chave]!, origem: 'aprendida' };
    }
  }

  const entradas = tipo === 'receita' ? ENTRADAS_RECEITA : ENTRADAS_DESPESA;
  for (const entrada of entradas) {
    if (contemFrase(normalizado, entrada.frase)) {
      return { categoria: entrada.categoria, origem: 'dicionario' };
    }
  }

  return {
    categoria: tipo === 'receita' ? 'Outras receitas' : 'Outros',
    origem: 'padrao',
  };
}
