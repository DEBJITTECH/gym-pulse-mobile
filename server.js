import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { GymStore, isoMonth, PLANS } from './store.js';
import { dispatchWhatsAppAlert } from './whatsapp.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

export function createGymServer(options = {}) {
  const port = options.port ?? Number(process.env.PORT || 5000);
  const dbPath = options.dbPath || path.resolve(__dirname, 'data/gym-db.json');
  const publicDir = options.publicDir || path.resolve(__dirname, 'public');
  const store = new GymStore({ dbPath });

  function sendJson(res, code, data) {
    res.writeHead(code, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
    });
    res.end(JSON.stringify(data));
  }

  async function readJsonBody(req) {
    const chunks = [];
    let totalBytes = 0;
    for await (const chunk of req) {
      totalBytes += chunk.length;
      if (totalBytes > 1024 * 1024) {
        const err = new Error('Request body too large');
        err.statusCode = 413;
        throw err;
      }
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8').trim();
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      const err = new Error('Invalid JSON payload');
      err.statusCode = 400;
      throw err;
    }
  }

  function serveStatic(res, reqPath) {
    const cleanPath = reqPath === '/' ? '/index.html' : reqPath;
    const safePath = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, '');
    const fullPath = path.join(publicDir, safePath);
    if (!fullPath.startsWith(publicDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      return false;
    }
    const ext = path.extname(fullPath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).pipe(res);
    return true;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://localhost:${port}`);
    const pathname = url.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
      });
      res.end();
      return;
    }

    try {
      if (pathname === '/health') {
        return sendJson(res, 200, { ok: true, app: 'IronPulse GymOps' });
      }

      if (pathname === '/api/dashboard' && req.method === 'GET') {
        const month = url.searchParams.get('month') || isoMonth();
        const summary = store.computeDashboardSummary(month);
        return sendJson(res, 200, { ...summary, plans: Object.values(PLANS) });
      }

      if (pathname === '/api/members' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body.name || !body.phone) {
          return sendJson(res, 400, { error: 'Member name and phone are required' });
        }
        const member = store.addMember(body);
        return sendJson(res, 201, { member });
      }

      if (pathname === '/api/attendance/checkin' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body.memberId) {
          return sendJson(res, 400, { error: 'memberId is required' });
        }
        const result = store.checkInMember(body.memberId, {
          sessionType: body.sessionType || 'Morning',
          method: body.method || '1-Tap'
        });
        if (result.error) {
          return sendJson(res, result.statusCode || 400, { error: result.error });
        }
        return sendJson(res, result.duplicate ? 200 : 201, result);
      }

      if (pathname === '/api/payments' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body.memberId) {
          return sendJson(res, 400, { error: 'memberId is required' });
        }
        const result = store.recordPayment(body.memberId, {
          amount: body.amount,
          method: body.method || 'UPI',
          note: body.note
        });
        if (!result) return sendJson(res, 404, { error: 'Member not found' });

        let receiptAlert = null;
        if (body.sendReceiptAlert) {
          const enriched = store.getEnrichedMembers().find((m) => m.id === body.memberId);
          receiptAlert = await dispatchWhatsAppAlert({
            member: enriched || result.member,
            type: 'payment_receipt',
            settings: store.data.settings
          });
          store.logAlert(receiptAlert);
        }

        return sendJson(res, 201, { ...result, receiptAlert });
      }

      if (pathname === '/api/expenses' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body.title || !(Number(body.amount) > 0)) {
          return sendJson(res, 400, { error: 'Expense title and positive amount are required' });
        }
        const expense = store.addExpense(body);
        return sendJson(res, 201, { expense });
      }

      if (pathname === '/api/alerts/whatsapp' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const member = store.getEnrichedMembers().find((m) => m.id === body.memberId);
        if (!member) return sendJson(res, 404, { error: 'Member not found' });

        const inferredType =
          body.type ||
          (member.feeStatus === 'overdue'
            ? 'fee_overdue'
            : member.feeStatus === 'due_soon'
              ? 'fee_due'
              : 'absent_streak');

        const alert = await dispatchWhatsAppAlert({
          member,
          type: inferredType,
          settings: store.data.settings
        });
        store.logAlert(alert);
        return sendJson(res, 200, { alert });
      }

      if (pathname === '/api/alerts/whatsapp/batch' && req.method === 'POST') {
        const members = store.getEnrichedMembers();
        const targets = members.filter((m) => m.feeStatus === 'overdue' || m.feeStatus === 'due_soon');
        const results = [];
        for (const member of targets) {
          const type = member.feeStatus === 'overdue' ? 'fee_overdue' : 'fee_due';
          const alert = await dispatchWhatsAppAlert({
            member,
            type,
            settings: store.data.settings
          });
          store.logAlert(alert);
          results.push(alert);
        }
        return sendJson(res, 200, { count: results.length, alerts: results });
      }

      if (pathname === '/api/finance/export' && req.method === 'GET') {
        const month = url.searchParams.get('month') || isoMonth();
        const profit = store.computeMonthlyProfit(month);
        const lines = [
          `Month-End Gross Profit Statement (${month}) - ${store.data.settings.gymName}`,
          `Gross Revenue Collected,${profit.grossRevenue}`,
          `Total Expenses,${profit.totalExpenses}`,
          `Net Profit,${profit.netProfit}`,
          `Profit Margin %,${profit.profitMarginPct}%`,
          `Pending Receivables,${profit.pendingReceivables}`,
          '',
          'Type,ID,Date,Title/Member,Category/Plan,Method,Amount'
        ];
        for (const p of profit.payments) {
          lines.push(`Revenue,${p.id},${p.date},"${p.memberName.replace(/"/g, '""')}",${p.plan},${p.method},${p.amount}`);
        }
        for (const e of profit.expenses) {
          lines.push(`Expense,${e.id},${e.date},"${e.title.replace(/"/g, '""')}",${e.category},-,${-e.amount}`);
        }
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="gym-profit-${month}.csv"`
        });
        res.end(lines.join('\n'));
        return;
      }

      if (pathname === '/api/settings' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (typeof body.gymName === 'string' && body.gymName.trim()) {
          store.data.settings.gymName = body.gymName.trim();
        }
        if (typeof body.currency === 'string' && body.currency.trim()) {
          store.data.settings.currency = body.currency.trim().slice(0, 3);
        }
        if (typeof body.whatsappCloudEnabled === 'boolean') {
          store.data.settings.whatsappCloudEnabled = body.whatsappCloudEnabled;
        }
        if (typeof body.whatsappPhoneNumberId === 'string') {
          store.data.settings.whatsappPhoneNumberId = body.whatsappPhoneNumberId.trim();
        }
        if (typeof body.whatsappAccessToken === 'string' && body.whatsappAccessToken.trim()) {
          store.data.settings.whatsappAccessToken = body.whatsappAccessToken.trim();
        }
        store.save();
        return sendJson(res, 200, {
          gymName: store.data.settings.gymName,
          currency: store.data.settings.currency,
          whatsappCloudEnabled: store.data.settings.whatsappCloudEnabled,
          whatsappConfigured: Boolean(
            store.data.settings.whatsappPhoneNumberId && store.data.settings.whatsappAccessToken
          )
        });
      }

      if (req.method === 'GET' && serveStatic(res, pathname)) {
        return;
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, err.statusCode || 500, { error: err.message });
    }
  });

  return {
    server,
    store,
    stop: () => new Promise((resolve) => server.close(resolve))
  };
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const port = Number(process.env.PORT || 5000);
  const app = createGymServer({ port });
  app.server.listen(port, '0.0.0.0', () => {
    console.log(`IronPulse GymOps Mobile PWA running on http://localhost:${port}`);
  });
}
