import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function comecarSePrecisar(page: Page) {
  await page.goto('#/');
  const comecar = page.getByRole('button', { name: 'Começar' });
  const entrada = page.getByPlaceholder(/Ex\.: gastei/);
  // Espera a primeira das duas telas possíveis (boas-vindas ou chat).
  await comecar.or(entrada).first().waitFor({ state: 'visible', timeout: 15000 });
  if (await comecar.isVisible()) {
    await comecar.click();
  }
  await expect(entrada).toBeVisible();
}

async function enviarFrase(page: Page, frase: string) {
  await page.getByPlaceholder(/Ex\.: gastei/).fill(frase);
  await page.getByRole('button', { name: 'Enviar' }).click();
}

async function registrarGasto(page: Page, frase: string) {
  await enviarFrase(page, frase);
  await expect(page.getByText(/registrada:/).last()).toBeVisible();
}

test('1. primeiro uso e registro de um gasto pelo chat', async ({ page }) => {
  await page.goto('#/');
  await expect(page).toHaveTitle('sobra');
  await expect(page.getByRole('heading', { name: /Bem-vindo ao sobra/ })).toBeVisible();

  await page.getByRole('button', { name: 'Começar' }).click();
  await registrarGasto(page, 'gastei 32,50 no almoço ontem');

  await expect(page.getByText(/Despesa registrada/)).toBeVisible();
  await expect(page.getByText(/almoço · Alimentação/)).toBeVisible();

  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText('almoço', { exact: true })).toBeVisible();
  await expect(page.getByText(/32,50/).first()).toBeVisible();
});

test('2. desfazer, editar e excluir com confirmação', async ({ page }) => {
  await comecarSePrecisar(page);

  // Desfazer logo após registrar.
  await registrarGasto(page, 'uber 18');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Desfeito. Apaguei esse registro.')).toBeVisible();

  // Editar pelo cartão de confirmação.
  await registrarGasto(page, 'mercado 150');
  await page.getByRole('button', { name: 'Editar' }).first().click();
  await page.getByLabel('Descrição').fill('mercado grande');
  await page.getByLabel('Valor (R$)').fill('160');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('mercado grande', { exact: true })).toBeVisible();
  await expect(page.locator('.transacao-valor').first()).toContainText(/160,00/);

  // Excluir exige confirmação.
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('button', { name: 'Sim, excluir' }).click();
  await expect(page.getByText('Nada registrado ainda.')).toBeVisible();
});

test('3. recarregar a página mantém os dados', async ({ page }) => {
  await comecarSePrecisar(page);
  await registrarGasto(page, 'uber 22');

  await page.reload();
  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText('uber', { exact: true })).toBeVisible();
  await expect(page.locator('.transacao-valor').first()).toContainText(/22,00/);
});

test('4. criar meta e ver o progresso mudar com aporte do chat', async ({ page }) => {
  await comecarSePrecisar(page);

  await page.getByRole('link', { name: 'Metas' }).click();
  await page.getByRole('button', { name: 'Nova meta' }).click();
  await page.getByLabel('Nome da meta').fill('viagem');
  await page.getByLabel('Valor a juntar (R$)').fill('1000');
  await page.getByRole('button', { name: 'Salvar meta' }).click();
  await expect(page.getByRole('progressbar', { name: /Progresso da meta viagem/ })).toHaveAttribute(
    'aria-valuenow',
    '0',
  );

  await page.getByRole('link', { name: 'Início' }).click();
  await enviarFrase(page, 'guardei 100 para a viagem');
  await expect(page.getByText(/Aporte de/)).toBeVisible();

  await page.getByRole('link', { name: 'Metas' }).click();
  const barra = page.getByRole('progressbar', { name: /Progresso da meta viagem/ });
  await expect(barra).toHaveAttribute('aria-valuenow', '10');
  await expect(page.getByText(/100,00 de R\$\s*1\.000,00 juntados/)).toBeVisible();
});

test('5. totais do relatório batem com o extrato', async ({ page }) => {
  await comecarSePrecisar(page);
  await registrarGasto(page, 'recebi 1000 de salário');
  await registrarGasto(page, 'gastei 50 no mercado');

  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText(/Receitas:/)).toContainText(/1\.000,00/);
  await expect(page.getByText(/Despesas:/)).toContainText(/50,00/);

  await page.getByRole('link', { name: 'Relatórios' }).click();
  await expect(page.locator('.cartao-resumo').first()).toContainText(/1\.000,00/);
  await expect(page.locator('.cartao-resumo').nth(1)).toContainText(/50,00/);
  await expect(page.locator('.cartao-resumo').nth(2)).toContainText(/950,00/);
});

test('6. exportar backup, apagar tudo e importar', async ({ page }) => {
  await comecarSePrecisar(page);
  await registrarGasto(page, 'uber 18');

  await page.getByRole('link', { name: 'Ajustes' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Exportar backup/ }).click(),
  ]);
  const caminho = await download.path();
  if (!caminho) throw new Error('O download do backup não aconteceu.');
  const conteudo = await readFile(caminho);

  await page.getByRole('button', { name: 'Apagar todos os dados' }).click();
  await page.getByRole('button', { name: 'Apagar tudo mesmo' }).click();
  await expect(page.getByRole('button', { name: 'Começar' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar' }).click();

  await page.getByRole('link', { name: 'Ajustes' }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'sobra-backup-teste.json',
    mimeType: 'application/json',
    buffer: conteudo,
  });
  await expect(page.getByText(/válido:/)).toBeVisible();
  await page.getByText(/Substituir tudo pelo backup/).click();
  await page.getByRole('button', { name: 'Confirmar importação' }).click();
  await expect(page.getByText(/Backup importado:/)).toBeVisible();

  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText('uber', { exact: true })).toBeVisible();
});

test('7. abrir e registrar sem internet depois da primeira visita', async ({ page, context }) => {
  await comecarSePrecisar(page);
  await registrarGasto(page, 'uber 18');

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByPlaceholder(/Ex\.: gastei/)).toBeVisible();
  await registrarGasto(page, 'mercado 33');

  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText('mercado', { exact: true })).toBeVisible();
});

test('8. nenhuma requisição externa e nenhum erro no console', async ({ page }) => {
  const origens = new Set<string>();
  const errosConsole: string[] = [];
  page.on('request', (request) => {
    origens.add(new URL(request.url()).hostname);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') errosConsole.push(message.text());
  });
  page.on('pageerror', (erro) => errosConsole.push(erro.message));

  await comecarSePrecisar(page);
  await registrarGasto(page, 'gastei 20 no lanche');

  expect([...origens]).toEqual(['127.0.0.1']);
  expect(errosConsole).toEqual([]);
});

test('capturas das telas principais', async ({ page }, testInfo) => {
  const pasta = `test-results/capturas/${testInfo.project.name}`;
  await page.goto('#/');
  await page.screenshot({ path: `${pasta}/01-boas-vindas.png`, fullPage: true });

  await page.getByRole('button', { name: 'Começar' }).click();
  await registrarGasto(page, 'gastei 32,50 no almoço ontem');
  await registrarGasto(page, 'recebi 2500 de salário');
  await page.screenshot({ path: `${pasta}/02-chat.png`, fullPage: true });

  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText('almoço', { exact: true })).toBeVisible();
  await page.screenshot({ path: `${pasta}/03-extrato.png`, fullPage: true });

  await page.getByRole('link', { name: 'Metas' }).click();
  await page.getByRole('button', { name: 'Nova meta' }).click();
  await page.getByLabel('Nome da meta').fill('viagem');
  await page.getByLabel('Valor a juntar (R$)').fill('1000');
  await page.getByRole('button', { name: 'Salvar meta' }).click();
  await page.screenshot({ path: `${pasta}/04-metas.png`, fullPage: true });

  await page.getByRole('link', { name: 'Relatórios' }).click();
  await expect(page.locator('.cartao-resumo').first()).toBeVisible();
  await page.screenshot({ path: `${pasta}/05-relatorios.png`, fullPage: true });

  await page.getByRole('link', { name: 'Ajustes' }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await page.screenshot({ path: `${pasta}/06-ajustes.png`, fullPage: true });
});
