import { describe, it, expect } from 'vitest';
import { parseMoney, formatMoney, formatMoneyShort, moneyInputText } from '../src/utils/money.js';

describe('parseMoney', () => {
  it('reads dollars and cents as typed', () => {
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('   ')).toBeNull();
    expect(parseMoney('$')).toBeNull(); // just the sign: nothing entered yet
    expect(parseMoney('0')).toBe(0);
    expect(parseMoney('12')).toBe(1200);
    expect(parseMoney('12.')).toBe(1200); // on the way to 12.50
    expect(parseMoney('12.5')).toBe(1250);
    expect(parseMoney('12.50')).toBe(1250);
    expect(parseMoney('.99')).toBe(99);
    expect(parseMoney('$ 7.05')).toBe(705);
    expect(parseMoney('1,234.56')).toBe(123456);
    expect(parseMoney('1000000')).toBe(100_000_000);
  });

  it('rejects anything that is not an amount', () => {
    for (const bad of ['abc', '12.345', '-5', '1,23', '12,50', '.', '1e3', '1000000.01']) {
      expect(parseMoney(bad), bad).toBeUndefined();
    }
  });
});

describe('formatting', () => {
  it('formats full amounts', () => {
    expect(formatMoney(1250)).toBe('$12.50');
    expect(formatMoney(0)).toBe('$0.00');
    expect(formatMoney(123456)).toBe('$1,234.56');
    expect(formatMoney(null)).toBe('–');
  });

  it('formats short amounts for grid cells', () => {
    expect(formatMoneyShort(null)).toBe('');
    expect(formatMoneyShort(0)).toBe('$0');
    expect(formatMoneyShort(1250)).toBe('$13');
    expect(formatMoneyShort(99_900)).toBe('$999');
    expect(formatMoneyShort(123_456)).toBe('$1.2k');
    expect(formatMoneyShort(100_000)).toBe('$1k');
    expect(formatMoneyShort(2_500_000)).toBe('$25k');
  });

  it('puts saved amounts back in the box without needless decimals', () => {
    expect(moneyInputText(null)).toBe('');
    expect(moneyInputText(1200)).toBe('12');
    expect(moneyInputText(1250)).toBe('12.50');
    expect(moneyInputText(5)).toBe('0.05');
  });
});
