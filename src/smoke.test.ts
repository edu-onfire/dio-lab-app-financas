import { describe, expect, it } from 'vitest';

import { APP_NAME } from './App';

describe('estrutura do projeto', () => {
  it('o nome do app é "sobra"', () => {
    expect(APP_NAME).toBe('sobra');
  });
});
