import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMonthlyGoal,
  formatBrl,
  hasActivePaymentMethod,
  parseBrlAmount,
  rankTopDonors,
  sanitizeSupportConfig,
  validateDonationInput,
} from './support';
import { DonationEntry } from '../types';

function makeDonation(overrides: Partial<DonationEntry>): DonationEntry {
  return {
    id: overrides.id || 'don-1',
    donorName: overrides.donorName ?? 'Ana',
    amountBrl: overrides.amountBrl ?? 20,
    message: overrides.message ?? '',
    donatedAt: overrides.donatedAt ?? '2026-12-10',
    isAnonymous: overrides.isAnonymous ?? false,
    createdAtMs: overrides.createdAtMs ?? 1000,
    updatedAtMs: overrides.updatedAtMs ?? 1000,
  };
}

test('parseBrlAmount handles Brazilian and plain formats', () => {
  assert.equal(parseBrlAmount('25'), 25);
  assert.equal(parseBrlAmount('R$ 35,50'), 35.5);
  assert.equal(parseBrlAmount('1.200,90'), 1200.9);
  assert.equal(parseBrlAmount('19.99'), 19.99);
  assert.ok(Number.isNaN(parseBrlAmount('abc')));
});

test('rankTopDonors aggregates repeat supporters by normalized name and excludes anonymous entries', () => {
  const donations: DonationEntry[] = [
    makeDonation({ id: '1', donorName: 'Lucas', amountBrl: 30, donatedAt: '2026-12-01', message: 'Sucesso!' }),
    makeDonation({ id: '2', donorName: 'lucas', amountBrl: 45, donatedAt: '2026-12-15', message: 'Mais um apoio' }),
    makeDonation({ id: '3', donorName: 'Mariana', amountBrl: 50, donatedAt: '2026-12-12', message: 'Amo o acervo' }),
    makeDonation({ id: '4', donorName: 'Apoiador anônimo', amountBrl: 200, isAnonymous: true, donatedAt: '2026-12-20' }),
    makeDonation({ id: '5', donorName: 'Bia', amountBrl: 15, donatedAt: '2026-12-05' }),
  ];

  const ranked = rankTopDonors(donations);
  assert.equal(ranked.length, 3);
  assert.equal(ranked[0].displayName, 'lucas');
  assert.equal(ranked[0].totalBrl, 75);
  assert.equal(ranked[0].donationCount, 2);
  assert.equal(ranked[0].tier, 'ouro');
  assert.equal(ranked[0].latestMessage, 'Mais um apoio');

  assert.equal(ranked[1].displayName, 'Mariana');
  assert.equal(ranked[1].tier, 'prata');

  assert.equal(ranked[2].displayName, 'Bia');
  assert.equal(ranked[2].tier, 'bronze');
});

test('calculateMonthlyGoal counts anonymous donations and only current month toward goal', () => {
  const donations: DonationEntry[] = [
    makeDonation({ id: '1', amountBrl: 40, donatedAt: '2026-12-05' }),
    makeDonation({ id: '2', amountBrl: 60, isAnonymous: true, donatedAt: '2026-12-18' }),
    makeDonation({ id: '3', amountBrl: 50, donatedAt: '2026-11-28' }),
  ];

  const summary = calculateMonthlyGoal(donations, 200, new Date('2026-12-27T12:00:00Z'));
  assert.equal(summary.monthKey, '2026-12');
  assert.equal(summary.raisedBrl, 100);
  assert.equal(summary.goalBrl, 200);
  assert.equal(summary.percent, 50);
  assert.equal(summary.supportersCount, 2);
  assert.equal(summary.allTimeRaisedBrl, 150);
  assert.equal(summary.allTimeCount, 3);
});

test('validateDonationInput validates names, amounts, dates, and anonymous flag', () => {
  assert.equal(validateDonationInput({ donorName: 'A', amountBrl: 10, isAnonymous: false }).valid, false);
  assert.equal(validateDonationInput({ donorName: 'Joana', amountBrl: '0', isAnonymous: false }).valid, false);
  assert.equal(validateDonationInput({ donorName: 'Joana', amountBrl: '50001', isAnonymous: false }).valid, false);
  assert.equal(
    validateDonationInput({ donorName: 'Joana', amountBrl: '20', donatedAt: '27/12/2026', isAnonymous: false }).valid,
    false
  );

  const anon = validateDonationInput({
    donorName: '',
    amountBrl: '15,50',
    message: 'Valeu pelo trabalho!',
    donatedAt: '2026-12-27',
    isAnonymous: true,
  });
  assert.equal(anon.valid, true);
  assert.equal(anon.data?.donorName, 'Apoiador anônimo');
  assert.equal(anon.data?.amountBrl, 15.5);
});

test('sanitizeSupportConfig blocks javascript URLs and checks active payment state', () => {
  const sanitized = sanitizeSupportConfig({
    enabled: true,
    pixKey: '',
    externalUrl: 'javascript:alert(1)',
    monthlyGoalBrl: -20,
  });
  assert.equal(sanitized.externalUrl, '');
  assert.equal(sanitized.monthlyGoalBrl, 0);
  assert.equal(hasActivePaymentMethod(sanitized), false);

  const active = sanitizeSupportConfig({
    enabled: true,
    pixKey: 'contato@acervoqueer.site',
    pixKeyType: 'email',
  });
  assert.equal(hasActivePaymentMethod(active), true);
  assert.match(formatBrl(25), /25/);
});
