# 🌾 Agri Inventory Hub & Spoke

[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-green?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Oracle Cloud](https://img.shields.io/badge/Oracle_Cloud-VPS-red?style=for-the-badge&logo=oracle)](https://www.oracle.com/cloud/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Tunnels-orange?style=for-the-badge&logo=cloudflare)](https://www.cloudflare.com/)

A modern, high-performance agricultural inventory management system designed for **Hub-and-Spoke** operations. This system allows a central hub to manage real-time inventory, sales, and transfers across multiple sub-branches.

---

## 🔗 Live Demo
**Production URL:** [https://agri-inventory.philipjohnn8nautomation.online](https://agri-inventory.philipjohnn8nautomation.online)

---

## 🔥 Key Features

- **Hub & Spoke Model**: Centrally manage inventory for a main warehouse and multiple retail/distribution branches.
- **Real-Time Synchronization**: Instant stock level updates across all locations using Postgres triggers.
- **Transaction Tracking**: Comprehensive logging for Sales, Restocks, and Transfers with a dedicated revert flow for "Canceled" or "Not Received" status.
- **Audit & Compliance**: Printable inventory audits (by date range/branch) and low-stock reorder planning.
- **Monthly Snapshots**: Historical data tracking for inventory levels at the end of each month for long-term analytics.

---

## 🏗️ Technical Architecture

### **Backend: Supabase (PostgreSQL)**
- **Relational Logic**: Clean foreign key relationships between Branches, Products, and Transactions.
- **Business Logic on Edge**: Used **PL/pgSQL Triggers** to handle complex inventory math (e.g., automatically decreasing Hub stock when a Transfer is initiated to a Spoke branch).
- **Security**: Implemented **Row Level Security (RLS)** to ensure data integrity and multi-tenant safety.

### **Frontend: Next.js**
- **App Router**: Optimized for performance and SEO.
- **Tailwind CSS**: Responsive and modern UI designed for high-paced agricultural environments.
- **Dynamic Dashboards**: Real-time analytics view for branch performance and stock levels.

---

## ☁️ Infrastructure & DevOps

This project is hosted on a high-availability **Oracle Cloud VPS** with the following specs:
- **Compute**: 4 OCPUs (ARM)
- **Memory**: 24 GB RAM
- **Networking**: Secured via **Cloudflare Tunnels**, allowing the server to remain completely closed to public ports while maintaining a secure SSL/TLS connection to the Cloudflare edge.

---

## 📂 Repository Structure

```text
├── web/              # Next.js Dashboard & Frontend
├── supabase/         # Database Migrations & Seed Data
├── godot/            # Optional high-fidelity cross-platform client
└── SUPABASE_SETUP.md # Detailed SQL Schema & Trigger documentation
```

---

## 🚀 Quick Start (Local Development)

1. **Clone the Repo**
   ```bash
   git clone https://github.com/pilipjan/agri-inventory-hub-spokev1.git
   cd agri-inventory-hub-spokev1
   ```

2. **Web Setup**
   ```bash
   cd web
   npm install
   cp .env.example .env.local
   # Add your NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
   npm run dev
   ```

3. **Database Setup**
   Refer to [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for the SQL schema and required triggers.

---

## 📄 License

This project is private and all rights are reserved by the author.
