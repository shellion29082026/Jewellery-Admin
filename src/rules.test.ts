import { describe, expect, it } from 'vitest';
import { defaultMoney, parentStatus, pricePiece, settle, splitDiscount } from './rules';

const order = { goods: 1_000_000, vendorDiscount: 0, platformDiscount: 0, delivery: 0, productGstPct: 3 };

describe('settlement', () => {
  it('matches the BRD example: 2% of Rs 10,000 is Rs 200', () => {
    const s = settle(order, defaultMoney);
    expect(s.commission).toBe(20_000);
    expect(s.gatewayFee).toBe(23_600);
    expect(s.commissionGst).toBe(3_600);
    expect(s.tds).toBe(1_000);
    expect(s.tcs).toBe(4_854);
    expect(s.vendorNet).toBe(946_946);
  });
  it('loses money at 2% when the platform pays the gateway', () => {
    expect(settle(order, { ...defaultMoney, gatewayPaidBy: 'platform' }).platformNet).toBe(-3_600);
  });
  it('pays the vendor in full for a platform-funded coupon', () => {
    const s = settle({ ...order, platformDiscount: 50_000 }, defaultMoney);
    expect(s.customerPays).toBe(950_000);
    expect(s.commission).toBe(20_000);
    expect(s.platformNet).toBe(-30_000);
  });
});

it('prices a piece from weight, rate, making and stones', () => {
  const rates = { '22K gold': 1_200_000, '18K gold': 982_000, '925 silver': 18_000 };
  // 5 g at Rs 12,000 = 60,000; 12% making = 7,200; stones 2,000; 3% GST = 2,076
  expect(pricePiece({ metal: '22K gold', weightMg: 5000, makingPct: 12, stones: 200_000 }, rates))
    .toEqual({ fixed: 0, metal: 6_000_000, making: 720_000, stones: 200_000, gst: 207_600, total: 7_127_600 });
});
it('prices imitation at a fixed price with 3% GST, whatever the metal rate', () => {
  expect(pricePiece({ metal: 'Imitation', weightMg: 0, makingPct: 0, stones: 0, fixedPrice: 100_000 }, { '22K gold': 1, '18K gold': 1, '925 silver': 1 }).total).toBe(103_000);
});
it('can charge commission on making charges only', () => {
  expect(settle({ ...order, making: 100_000 }, { ...defaultMoney, basis: 'making_only', commissionPct: 15 }).commission).toBe(15_000);
});

it('splits a discount without losing a paisa', () => {
  expect(splitDiscount(10_000, [33_333, 33_333, 33_334]).reduce((a, b) => a + b)).toBe(10_000);
  expect(splitDiscount(10_000, [75_000, 25_000])).toEqual([7_500, 2_500]);
});

it('derives a parent status from mixed sub-orders', () => {
  expect(parentStatus(['completed', 'rejected'])).toBe('Partly fulfilled');
  expect(parentStatus(['completed', 'preparing'])).toBe('In progress');
  expect(parentStatus(['rejected', 'expired'])).toBe('Cancelled');
  expect(parentStatus(['completed', 'returned'])).toBe('Partly returned');
});
