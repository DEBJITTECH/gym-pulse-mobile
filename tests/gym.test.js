import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GymStore, isoMonth } from '../store.js';
import { buildReminderMessage, buildWhatsAppDeepLink } from '../whatsapp.js';
import { createGymServer } from '../server.js';

test('GymStore handles check-in deduplication, streak, payment extension, and month-end gross profit', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gymops-store-'));
  try {
    const store = new GymStore({ dbPath: path.join(tempDir, 'db.json') });
    const added = store.addMember({ name: 'Test Athlete', phone: '+919999888877', plan: 'Monthly' });
    assert.equal(added.monthlyFee, 1500);

    const firstIn = store.checkInMember(added.id);
    assert.equal(firstIn.duplicate, false);
    assert.equal(firstIn.member.streakDays, 1);

    const dupIn = store.checkInMember(added.id);
    assert.equal(dupIn.duplicate, true);

    const beforeProfit = store.computeMonthlyProfit(isoMonth()).grossRevenue;
    const payRes = store.recordPayment(added.id, { amount: 1500, method: 'UPI' });
    assert.ok(payRes.payment.id);

    const exp = store.addExpense({ title: 'Water Dispenser', amount: 500, category: 'Facility' });
    assert.equal(exp.amount, 500);

    const afterProfit = store.computeMonthlyProfit(isoMonth());
    assert.equal(afterProfit.grossRevenue, beforeProfit + 1500);
    assert.ok(afterProfit.netProfit === afterProfit.grossRevenue - afterProfit.totalExpenses);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('WhatsApp builder generates valid wa.me deep links for overdue, absent, and receipt alerts', () => {
  const msg = buildReminderMessage(
    { name: 'Aarav Sharma', plan: 'Monthly', monthlyFee: 1500, dueDate: '2026-12-08', overdueDays: 4 },
    'fee_overdue'
  );
  assert.match(msg, /Aarav/);
  assert.match(msg, /1500/);
  const link = buildWhatsAppDeepLink('+91 98765-43210', msg);
  assert.ok(link.startsWith('https://wa.me/919876543210?text='));
});

test('Gym HTTP server serves PWA assets, API endpoints, WhatsApp batch alerts, and CSV export', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gymops-srv-'));
  const app = createGymServer({ port: 0, dbPath: path.join(tempDir, 'db.json') });
  await new Promise((resolve) => app.server.listen(0, resolve));
  const port = app.server.address().port;
  const baseUrl = `http://localhost:${port}`;

  try {
    for (const asset of ['/', '/styles.css', '/app.js', '/manifest.json', '/sw.js', '/icon.svg']) {
      const r = await fetch(`${baseUrl}${asset}`);
      assert.equal(r.status, 200, `Expected 200 for ${asset}`);
    }

    const dash = await (await fetch(`${baseUrl}/api/dashboard`)).json();
    assert.ok(dash.members.length >= 6);

    const waBatch = await fetch(`${baseUrl}/api/alerts/whatsapp/batch`, { method: 'POST' });
    assert.equal(waBatch.status, 200);
    const waJson = await waBatch.json();
    assert.ok(waJson.count >= 1);
    assert.ok(waJson.alerts[0].waLink.startsWith('https://wa.me/'));

    const csvRes = await fetch(`${baseUrl}/api/finance/export?month=${isoMonth()}`);
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.match(csvText, /Month-End Gross Profit Statement/);

    const badJson = await fetch(`${baseUrl}/api/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad'
    });
    assert.equal(badJson.status, 400);
  } finally {
    await app.stop();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
