import fs from 'node:fs';
import path from 'node:path';

export const PLANS = {
  Monthly: { name: 'Monthly', fee: 1500, durationDays: 30 },
  Quarterly: { name: 'Quarterly', fee: 4000, durationDays: 90 },
  Annual: { name: 'Annual', fee: 14000, durationDays: 365 },
  'PT Pro': { name: 'PT Pro', fee: 5500, durationDays: 30 }
};

export function isoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoMonth(date = new Date()) {
  return isoDate(date).slice(0, 7);
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

function daysBetween(fromDateStr, toDateStr) {
  const a = new Date(`${fromDateStr}T00:00:00`);
  const b = new Date(`${toDateStr}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return isoMonth(d);
}

function createSeedData(todayStr = isoDate()) {
  const currMonth = todayStr.slice(0, 7);
  const prev1 = shiftMonth(currMonth, -1);
  const prev2 = shiftMonth(currMonth, -2);
  const prev3 = shiftMonth(currMonth, -3);

  const members = [
    {
      id: 'MEM-101',
      name: 'Aarav Sharma',
      phone: '+919876543210',
      plan: 'Monthly',
      monthlyFee: 1500,
      joinedDate: addDays(todayStr, -120),
      dueDate: addDays(todayStr, -4), // Overdue
      lastPaidDate: addDays(todayStr, -34),
      streakDays: 14,
      lastCheckInDate: addDays(todayStr, -1),
      color: '#a3e635'
    },
    {
      id: 'MEM-102',
      name: 'Diya Nair',
      phone: '+919811223344',
      plan: 'PT Pro',
      monthlyFee: 5500,
      joinedDate: addDays(todayStr, -90),
      dueDate: addDays(todayStr, 2), // Due soon
      lastPaidDate: addDays(todayStr, -28),
      streakDays: 21,
      lastCheckInDate: todayStr,
      color: '#22d3ee'
    },
    {
      id: 'MEM-103',
      name: 'Rohan Verma',
      phone: '+919822334455',
      plan: 'Quarterly',
      monthlyFee: 4000,
      joinedDate: addDays(todayStr, -65),
      dueDate: addDays(todayStr, 25), // Paid
      lastPaidDate: addDays(todayStr, -65),
      streakDays: 9,
      lastCheckInDate: todayStr,
      color: '#a78bfa'
    },
    {
      id: 'MEM-104',
      name: 'Meera Patel',
      phone: '+919833445566',
      plan: 'Monthly',
      monthlyFee: 1500,
      joinedDate: addDays(todayStr, -45),
      dueDate: addDays(todayStr, -2), // Overdue & absent 6 days
      lastPaidDate: addDays(todayStr, -32),
      streakDays: 0,
      lastCheckInDate: addDays(todayStr, -6),
      color: '#f43f5e'
    },
    {
      id: 'MEM-105',
      name: 'Kabir Singh',
      phone: '+919844556677',
      plan: 'Annual',
      monthlyFee: 14000,
      joinedDate: addDays(todayStr, -200),
      dueDate: addDays(todayStr, 165), // Paid
      lastPaidDate: addDays(todayStr, -200),
      streakDays: 32,
      lastCheckInDate: addDays(todayStr, -1),
      color: '#10b981'
    },
    {
      id: 'MEM-106',
      name: 'Ananya Das',
      phone: '+919855667788',
      plan: 'Monthly',
      monthlyFee: 1500,
      joinedDate: addDays(todayStr, -31),
      dueDate: addDays(todayStr, 1), // Due tomorrow
      lastPaidDate: addDays(todayStr, -29),
      streakDays: 6,
      lastCheckInDate: addDays(todayStr, -5), // Absent 5 days
      color: '#f59e0b'
    }
  ];

  const attendance = [
    { id: 'ATT-1', memberId: 'MEM-102', date: todayStr, checkInTime: '06:45', sessionType: 'Morning', method: 'QR Scan' },
    { id: 'ATT-2', memberId: 'MEM-103', date: todayStr, checkInTime: '07:15', sessionType: 'Morning', method: '1-Tap' },
    { id: 'ATT-3', memberId: 'MEM-101', date: addDays(todayStr, -1), checkInTime: '18:30', sessionType: 'Evening', method: '1-Tap' },
    { id: 'ATT-4', memberId: 'MEM-105', date: addDays(todayStr, -1), checkInTime: '07:05', sessionType: 'Morning', method: 'QR Scan' },
    { id: 'ATT-5', memberId: 'MEM-102', date: addDays(todayStr, -2), checkInTime: '06:50', sessionType: 'Morning', method: '1-Tap' }
  ];

  const payments = [
    // Current month collections
    { id: 'PAY-101', memberId: 'MEM-103', memberName: 'Rohan Verma', amount: 4000, date: `${currMonth}-03`, month: currMonth, method: 'UPI', plan: 'Quarterly', note: 'Q4 renewal' },
    { id: 'PAY-102', memberId: 'MEM-105', memberName: 'Kabir Singh', amount: 14000, date: `${currMonth}-05`, month: currMonth, method: 'Card', plan: 'Annual', note: 'Annual VIP' },
    { id: 'PAY-103', memberId: 'MEM-102', memberName: 'Diya Nair', amount: 5500, date: `${currMonth}-06`, month: currMonth, method: 'UPI', plan: 'PT Pro', note: 'Personal training' },
    { id: 'PAY-104', memberId: 'MEM-107', memberName: 'Vikram Joshi', amount: 3000, date: `${currMonth}-08`, month: currMonth, method: 'Cash', plan: 'Monthly', note: '2x Monthly group' },
    // Previous months for profit trend chart
    { id: 'PAY-090', memberId: 'MEM-101', memberName: 'Aarav Sharma', amount: 1500, date: `${prev1}-04`, month: prev1, method: 'UPI', plan: 'Monthly', note: 'Renewal' },
    { id: 'PAY-091', memberId: 'MEM-102', memberName: 'Diya Nair', amount: 5500, date: `${prev1}-05`, month: prev1, method: 'UPI', plan: 'PT Pro', note: 'PT Renewal' },
    { id: 'PAY-092', memberId: 'MEM-104', memberName: 'Meera Patel', amount: 1500, date: `${prev1}-10`, month: prev1, method: 'Cash', plan: 'Monthly', note: 'Renewal' },
    { id: 'PAY-093', memberId: 'MEM-105', memberName: 'Kabir Singh', amount: 12000, date: `${prev1}-14`, month: prev1, method: 'Card', plan: 'Quarterly', note: 'Group corporate' },
    { id: 'PAY-080', memberId: 'MEM-103', memberName: 'Rohan Verma', amount: 18500, date: `${prev2}-12`, month: prev2, method: 'UPI', plan: 'Quarterly', note: 'Oct batch' },
    { id: 'PAY-070', memberId: 'MEM-101', memberName: 'Aarav Sharma', amount: 16200, date: `${prev3}-11`, month: prev3, method: 'UPI', plan: 'Monthly', note: 'Sep batch' }
  ];

  const expenses = [
    { id: 'EXP-101', title: 'Studio Rent', amount: 8500, category: 'Facility', month: currMonth, date: `${currMonth}-01` },
    { id: 'EXP-102', title: 'Electricity & AC', amount: 2400, category: 'Utilities', month: currMonth, date: `${currMonth}-05` },
    { id: 'EXP-103', title: 'Trainer Stipend', amount: 4500, category: 'Payroll', month: currMonth, date: `${currMonth}-07` },
    { id: 'EXP-091', title: 'Rent + Utilities + Staff', amount: 14200, category: 'Facility', month: prev1, date: `${prev1}-01` },
    { id: 'EXP-081', title: 'Rent + Utilities + Staff', amount: 13800, category: 'Facility', month: prev2, date: `${prev2}-01` },
    { id: 'EXP-071', title: 'Rent + Utilities + Staff', amount: 13500, category: 'Facility', month: prev3, date: `${prev3}-01` }
  ];

  return {
    settings: {
      gymName: 'IronPulse Fitness',
      currency: '₹',
      whatsappCloudEnabled: false,
      whatsappPhoneNumberId: '',
      whatsappAccessToken: ''
    },
    members,
    attendance,
    payments,
    expenses,
    alerts: []
  };
}

export class GymStore {
  constructor({ dbPath }) {
    this.dbPath = dbPath;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    if (fs.existsSync(this.dbPath)) {
      this.data = JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
    } else {
      this.data = createSeedData();
      this.save();
    }
  }

  save() {
    fs.writeFileSync(this.dbPath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  getMemberFeeStatus(member, todayStr = isoDate()) {
    const daysLeft = daysBetween(todayStr, member.dueDate);
    if (daysLeft < 0) return { status: 'overdue', daysLeft, overdueDays: Math.abs(daysLeft) };
    if (daysLeft <= 3) return { status: 'due_soon', daysLeft, overdueDays: 0 };
    return { status: 'paid', daysLeft, overdueDays: 0 };
  }

  getEnrichedMembers(todayStr = isoDate()) {
    const todayCheckedSet = new Set(
      this.data.attendance.filter((a) => a.date === todayStr).map((a) => a.memberId)
    );
    return this.data.members.map((m) => {
      const feeMeta = this.getMemberFeeStatus(m, todayStr);
      const daysSinceVisit = m.lastCheckInDate ? daysBetween(m.lastCheckInDate, todayStr) : 99;
      return {
        ...m,
        feeStatus: feeMeta.status,
        daysLeft: feeMeta.daysLeft,
        overdueDays: feeMeta.overdueDays,
        checkedInToday: todayCheckedSet.has(m.id),
        daysSinceVisit
      };
    });
  }

  addMember({ name, phone, plan = 'Monthly', monthlyFee, dueDate }) {
    const planInfo = PLANS[plan] || PLANS.Monthly;
    const todayStr = isoDate();
    const id = `MEM-${100 + this.data.members.length + 1}`;
    const palette = ['#a3e635', '#22d3ee', '#a78bfa', '#f59e0b', '#10b981', '#f43f5e'];
    const member = {
      id,
      name: String(name).trim(),
      phone: String(phone).trim(),
      plan: planInfo.name,
      monthlyFee: Number(monthlyFee) > 0 ? Number(monthlyFee) : planInfo.fee,
      joinedDate: todayStr,
      dueDate: dueDate || addDays(todayStr, planInfo.durationDays),
      lastPaidDate: todayStr,
      streakDays: 0,
      lastCheckInDate: null,
      color: palette[this.data.members.length % palette.length]
    };
    this.data.members.unshift(member);
    this.save();
    return member;
  }

  checkInMember(memberId, { sessionType = 'Morning', method = '1-Tap', date = isoDate() } = {}) {
    const member = this.data.members.find((m) => m.id === memberId);
    if (!member) return { error: 'Member not found', statusCode: 404 };

    const already = this.data.attendance.find((a) => a.memberId === memberId && a.date === date);
    if (already) {
      return { duplicate: true, record: already, member };
    }

    const now = new Date();
    const checkInTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const record = {
      id: `ATT-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`,
      memberId,
      date,
      checkInTime,
      sessionType,
      method
    };
    this.data.attendance.unshift(record);

    // Increment streak if checked in yesterday, otherwise reset to 1
    const gap = member.lastCheckInDate ? daysBetween(member.lastCheckInDate, date) : 99;
    member.streakDays = gap === 1 ? (member.streakDays || 0) + 1 : 1;
    member.lastCheckInDate = date;

    this.save();
    return { duplicate: false, record, member };
  }

  recordPayment(memberId, { amount, method = 'UPI', note = '' } = {}) {
    const member = this.data.members.find((m) => m.id === memberId);
    if (!member) return null;

    const todayStr = isoDate();
    const paidAmount = Number(amount) > 0 ? Number(amount) : member.monthlyFee;
    const planInfo = PLANS[member.plan] || PLANS.Monthly;

    const payment = {
      id: `PAY-${Date.now().toString().slice(-6)}`,
      memberId: member.id,
      memberName: member.name,
      amount: paidAmount,
      date: todayStr,
      month: todayStr.slice(0, 7),
      method,
      plan: member.plan,
      note: note || `${member.plan} fee payment`
    };
    this.data.payments.unshift(payment);

    // Extend from existing dueDate if still in the future, else from today
    const baseDate = member.dueDate > todayStr ? member.dueDate : todayStr;
    member.dueDate = addDays(baseDate, planInfo.durationDays);
    member.lastPaidDate = todayStr;
    this.save();
    return { payment, member };
  }

  addExpense({ title, amount, category = 'Other', month = isoMonth() }) {
    const todayStr = isoDate();
    const expense = {
      id: `EXP-${Date.now().toString().slice(-6)}`,
      title: String(title).trim(),
      amount: Number(amount),
      category,
      month,
      date: todayStr
    };
    this.data.expenses.unshift(expense);
    this.save();
    return expense;
  }

  logAlert(alertObj) {
    this.data.alerts.unshift(alertObj);
    if (this.data.alerts.length > 100) this.data.alerts.pop();
    this.save();
    return alertObj;
  }

  computeMonthlyProfit(targetMonth = isoMonth()) {
    const monthPayments = this.data.payments.filter((p) => p.month === targetMonth);
    const monthExpenses = this.data.expenses.filter((e) => e.month === targetMonth);

    const grossRevenue = monthPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalExpenses = monthExpenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = grossRevenue - totalExpenses;
    const profitMarginPct = grossRevenue > 0 ? Number(((netProfit / grossRevenue) * 100).toFixed(1)) : 0;

    const byMethod = { UPI: 0, Cash: 0, Card: 0 };
    for (const p of monthPayments) {
      byMethod[p.method] = (byMethod[p.method] || 0) + p.amount;
    }

    const enriched = this.getEnrichedMembers();
    const unpaidMembers = enriched.filter((m) => m.feeStatus === 'overdue' || m.feeStatus === 'due_soon');
    const pendingReceivables = unpaidMembers.reduce((acc, m) => acc + m.monthlyFee, 0);
    const collectionRatePct =
      grossRevenue + pendingReceivables > 0
        ? Number(((grossRevenue / (grossRevenue + pendingReceivables)) * 100).toFixed(1))
        : 100;

    // 4-month trend
    const trend = [];
    for (let offset = -3; offset <= 0; offset++) {
      const m = shiftMonth(targetMonth, offset);
      const rev = this.data.payments.filter((p) => p.month === m).reduce((a, b) => a + b.amount, 0);
      const exp = this.data.expenses.filter((e) => e.month === m).reduce((a, b) => a + b.amount, 0);
      trend.push({ month: m, grossRevenue: rev, expenses: exp, netProfit: rev - exp });
    }

    return {
      month: targetMonth,
      grossRevenue,
      totalExpenses,
      netProfit,
      profitMarginPct,
      pendingReceivables,
      projectedMonthEndGross: grossRevenue + pendingReceivables,
      collectionRatePct,
      byMethod,
      payments: monthPayments,
      expenses: monthExpenses,
      trend
    };
  }

  computeDashboardSummary(targetMonth = isoMonth()) {
    const todayStr = isoDate();
    const members = this.getEnrichedMembers(todayStr);
    const checkedInToday = members.filter((m) => m.checkedInToday);
    const overdue = members.filter((m) => m.feeStatus === 'overdue');
    const dueSoon = members.filter((m) => m.feeStatus === 'due_soon');
    const absentAlerts = members.filter((m) => !m.checkedInToday && m.daysSinceVisit >= 4);
    const profit = this.computeMonthlyProfit(targetMonth);

    return {
      today: todayStr,
      settings: {
        gymName: this.data.settings.gymName,
        currency: this.data.settings.currency,
        whatsappCloudEnabled: this.data.settings.whatsappCloudEnabled,
        whatsappConfigured: Boolean(
          this.data.settings.whatsappPhoneNumberId && this.data.settings.whatsappAccessToken
        )
      },
      kpis: {
        totalMembers: members.length,
        checkedInCount: checkedInToday.length,
        attendanceRatePct: members.length ? Math.round((checkedInToday.length / members.length) * 100) : 0,
        overdueCount: overdue.length,
        dueSoonCount: dueSoon.length,
        absentCount: absentAlerts.length,
        monthGrossProfit: profit.grossRevenue,
        monthNetProfit: profit.netProfit,
        pendingReceivables: profit.pendingReceivables
      },
      members,
      todayAttendance: this.data.attendance.filter((a) => a.date === todayStr),
      profit,
      recentAlerts: this.data.alerts.slice(0, 20)
    };
  }
}
