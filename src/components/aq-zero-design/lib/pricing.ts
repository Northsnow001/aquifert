import { formatMoney2, parseAmount } from './format';

/** AQ Zero rule: the published price is the sum of the 8 cost lines. No margin is added. */
export const lineTotal = (costs: string[]): number => costs.reduce((sum, v) => sum + parseAmount(v), 0);
export const lineTotalText = (costs: string[]): string => formatMoney2(lineTotal(costs));
