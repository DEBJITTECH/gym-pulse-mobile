# IronPulse GymOps — Mobile PWA

[![License: MIT](https://img.shields.io/badge/License-MIT-a3e635.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-10b981.svg)](https://nodejs.org/)
[![PWA](https://img.shields.io/badge/PWA-Installable%20Mobile%20App-22d3ee.svg)](public/manifest.json)

A mobile-first, installable Progressive Web App (PWA) for **Gym Attendance Check-Ins**, **Membership Fee Tracking**, **WhatsApp Alerts & Reminders**, and **Month-End Total Gross Profit & Expense Analytics**.

![IronPulse GymOps Workflow](docs/app-workflow.jpg)

---

## Live Mobile UI Preview

| Home & Needs Attention Feed | Month-End Total Gross Profit & 4-Month Chart |
| :---: | :---: |
| ![Home Screen](docs/ui-home.png) | ![Profit Screen](docs/ui-profit.png) |

---

## How the App Works (Step-by-Step)

```mermaid
flowchart LR
    A[1. Member Added<br/>Plan & Due Date] --> B[2. 1-Tap / QR Check-In<br/>Daily Dedup + Streaks]
    A --> C[3. Fee Status Engine<br/>Paid / Due Soon / Overdue]
    B --> D[4. Absent 4+ Days<br/>Drop-Off Trigger]
    C --> E[5. WhatsApp Alerts<br/>wa.me Link or Cloud API]
    D --> E
    C --> F[6. Payment Recorded<br/>Renews Due Date]
    F --> G[7. Month-End Gross Profit<br/>UPI/Card/Cash + Expenses + CSV]
```

### 1. Member Onboarding & Plan Lifecycle (`store.js`)
- Each member is registered with a WhatsApp-ready phone number, plan (`Monthly ₹1500`, `Quarterly ₹4000`, `Annual ₹14000`, `PT Pro ₹5500`), custom fee amount, and `dueDate`.
- Data persists automatically in `data/gym-db.json` (excluded from Git via `.gitignore`).

### 2. 1-Tap & QR Attendance Engine (`POST /api/attendance/checkin`)
- Receptionists or trainers check members in with **1-Tap** or the **QR Desk Pass** scanner, tagged by session (`Morning`, `Evening`, `PT`).
- **Duplicate Guard:** Prevents checking in the same member twice on the same day.
- **Streak & Drop-Off Tracking:** Increments `streakDays` on consecutive visits and flags any member who hasn't visited in **4+ days** (`absentCount`) on the Home screen.

### 3. Fee Due Status & Tap-to-Inspect Profile
- `getMemberFeeStatus` automatically classifies every member:
  - **`overdue`**: `dueDate < today`
  - **`due_soon`**: `dueDate` within the next 3 days
  - **`paid`**: `dueDate > today + 3 days`
- Tapping any member opens the **Member Profile Drawer** with full contact info, streak, payment history, and instant **Check In**, **WhatsApp Alert**, or **Collect Fee** actions.

### 4. WhatsApp Alerts & Editable Preview (`whatsapp.js`)
- Clicking **Remind** opens an **Editable WhatsApp Preview Composer** with 3 message tones (`Overdue`, `Friendly Due`, `Miss You (Absent)`), **Copy Text**, and **Open & Send on WhatsApp**.
- **Two Dispatch Modes:**
  1. **Zero-Setup `wa.me` Deep Links (Default):** Opens WhatsApp / WhatsApp Web directly with the pre-filled message (`https://wa.me/<digits>?text=...`).
  2. **Meta WhatsApp Business Cloud API (Optional):** Configure your Phone Number ID and Bearer Token in `Settings` to send messages directly via `graph.facebook.com/v21.0`.
- **Queue All / Send All:** Generates a reminder queue for every `overdue` and `due_soon` member in one tap and logs all alerts to the history feed.

### 5. Fee Collection & Automatic Due-Date Renewal (`POST /api/payments`)
- Collecting a payment (`UPI`, `Cash`, or `Card`) logs revenue to the active month, extends the member's `dueDate` by their plan duration (`30`, `90`, or `365` days), and optionally triggers a **WhatsApp Payment Receipt**.

### 6. Month-End Total Gross Profit & CSV Export (`GET /api/finance/export`)
- Calculates **Month-End Total Gross Profit** (sum of all collected fees for the selected month), **Total Operating Expenses** (`Facility`, `Utilities`, `Payroll`, `Equipment`), **Net Profit**, **Profit Margin %**, **Collection Rate %**, and **Projected Revenue** (if all pending dues are collected).
- Visualizes **UPI / Card / Cash** split and a **4-Month Gross vs Expenses vs Net Profit** chart, plus a filterable ledger (`All`, `Income`, `Expenses`) and one-click **Export CSV** statement download.

---

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/dashboard?month=YYYY-MM` | Full KPIs, enriched members, today's attendance, profit & alerts |
| `POST` | `/api/members` | Add a new member with plan and fee |
| `POST` | `/api/attendance/checkin` | Mark daily check-in (`1-Tap` or `QR Scan`) with duplicate guard |
| `POST` | `/api/payments` | Record fee payment (`UPI`/`Cash`/`Card`) & extend due date |
| `POST` | `/api/expenses` | Log a monthly gym expense |
| `POST` | `/api/alerts/whatsapp` | Generate/send WhatsApp reminder for a member |
| `POST` | `/api/alerts/whatsapp/batch` | Queue reminders for all overdue & due-soon members |
| `GET` | `/api/finance/export?month=YYYY-MM` | Download Month-End Gross Profit CSV statement |
| `POST` | `/api/settings` | Update gym name, currency, or WhatsApp Cloud API config |

---

## Quick Start

```bash
node server.js
```
- Open **http://localhost:5000** on your PC.
- On your phone (same Wi-Fi), open `http://<your-pc-ip>:5000` and tap **Add to Home Screen** to install as a standalone PWA.

## Run Tests

```bash
npm test
```

## License
Released under the [MIT License](LICENSE).
