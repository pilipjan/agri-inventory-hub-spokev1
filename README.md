# 🌾 Agri Inventory Hub (AGRIHUB)

A premium, high-performance Inventory Management & Enterprise Resource Planning (ERP) system designed specifically for Agricultural distribution networks. Built with **Next.js**, **Supabase**, and a focus on **Visual Excellence**.

---

## ✨ Key Features

### 🚀 Premium User Interface
- **Dynamic Sidebar**: Intelligent "Slim-to-Full" toggle for desktop and a sliding drawer for mobile.
- **Glassmorphic Design**: Modern aesthetics using depth, blur, and high-contrast typography.
- **Micro-Animations**: Subtle pulse indicators for system status and smooth layout transitions.

### 📊 Real-Time Inventory & Operations
- **Triple-Mode Transactions**: Seamlessly handle **Sales**, **Restocking**, and **Inter-Branch Transfers**.
- **Unit of Measure (UoM) Support**: Toggle between Base units (kg) and Sack units with automatic factor conversion.
- **Stock Heatmap**: Visual audit tools to identify high-turnover vs. stagnant inventory at a glance.

### 🛡️ Audit & Reconciliation
- **Opening Stock Logic**: Robust reconciliation that calculates stock levels based on historical snapshots plus net transaction changes.
- **Transfer Tracking**: Status-based logistics (NotReceived, Received, Canceled) to ensure zero stock leakage between branches.
- **Low Stock Alerts**: Automatic reorder list generation with critical thresholds.

### 📑 Reporting & Analytics
- **Printable Reports**: Instant PDF/Print generation for transaction logs, inventory audits, and reorder lists.
- **Performance Analytics**: Visual branch ranking, category sales distribution, and trend monitoring.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React / Next.js (App Router) |
| **Styling** | Vanilla CSS (Custom Design System) |
| **Database** | PostgreSQL via Supabase |
| **Authentication** | Supabase Auth (Service Level) |
| **Barcoding** | HTML5-QRCode Scanner Integration |

---

## 🏗️ Architecture

The system uses a **Single Page Application (SPA)** architecture within Next.js for maximum speed. State management is handled through React Hooks, ensuring that complex audit calculations remain reactive and accurate.

### Branch Network Logic
The application supports multi-branch operations. A user can "swap" between branches in Transfer mode to quickly rebalance stock across the network.

---

## 🚀 Deployment

The live version of **Agri Inventory Hub** is deployed on an **Oracle Cloud VPS** and accessible at:
👉 [https://agri-inventory.philipjohnn8nautomation.online](https://agri-inventory.philipjohnn8nautomation.online)

### Local Development
1. Clone the repository.
2. Install dependencies: `npm install` inside the `web` directory.
3. Configure `.env.local` with your Supabase credentials (see `.env.example`).
4. Run: `npm run dev`.

---

## 📝 License
Proprietary. Developed for optimized agricultural logistics.

---
*Created by [Antigravity](https://github.com/pilipjan/agri-inventory-hub-spokev1)*
