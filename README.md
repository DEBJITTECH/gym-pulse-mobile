# IronPulse GymOps — Mobile PWA

A mobile-first Progressive Web App (PWA) for **Gym Attendance Check-Ins**, **Membership Fee Tracking**, **WhatsApp Alerts & Reminders**, and **Month-End Total Gross Profit & Expense Analytics**.

## Features
- **Mobile-First Installable PWA:** Sticky bottom navigation (`Home`, `Check-In`, `Fees & WA`, `Profit`), `manifest.json`, and Service Worker (`sw.js`) so you can install it directly to your Android/iOS home screen.
- **1-Tap & QR Attendance Tracker:** Prevents duplicate check-ins on the same day, tracks workout streaks, and highlights members absent for 4+ days.
- **Fee Tracker & WhatsApp Alerts:** Tracks `Overdue`, `Due Soon`, and `Paid` status. Generates 1-tap `https://wa.me/...` deep links (free, zero setup) and supports optional **Meta WhatsApp Business Cloud API** sending + payment receipt alerts.
- **Month-End Total Gross Profit:** Computes Gross Revenue Collected, Operating Expenses, Net Profit, Profit Margin %, Pending Receivables, Payment Mode Breakdown (`UPI`, `Cash`, `Card`), 4-month interactive chart, and CSV statement export.

## Quick Start
```bash
node server.js
```
Open **http://localhost:5000** on your PC or open `http://<your-pc-ip>:5000` on your phone (same Wi-Fi) and tap **Add to Home Screen**.

## Run Tests
```bash
npm test
```
