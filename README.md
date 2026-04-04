# 🌾 Agri Inventory Hub & Spoke (AGRIHUB)

[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-green?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Oracle Cloud](https://img.shields.io/badge/Oracle_Cloud-VPS-red?style=for-the-badge&logo=oracle)](https://www.oracle.com/cloud/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Tunnels-orange?style=for-the-badge&logo=cloudflare)](https://www.cloudflare.com/)

A modern, high-performance agricultural inventory management system designed for **Hub-and-Spoke** operations. Built with **Next.js**, **Supabase**, and a focus on **Visual Excellence**, this system allows for seamless multi-branch logistics and real-time inventory auditing.

---

## 🔗 Live Demo
**Production URL:** [https://agri-inventory.philipjohnn8nautomation.online](https://agri-inventory.philipjohnn8nautomation.online)

---

## ✨ New UI/UX Enhancements
- **Dynamic Sidebar**: Intelligent "Slim-to-Full" toggle for desktop and a sliding drawer for mobile to maximize screen real estate.
- **Micro-Animations**: Subtle pulse indicators for system status and smooth layout transitions for a premium feel.
- **Glassmorphic Design**: Modern aesthetics using depth, blur, and high-contrast typography.

---

## 🔥 Core Features
- **Hub & Spoke Operations**: Centrally manage inventory for a main warehouse and multiple retail/distribution branches.
- **Triple-Mode Transactions**: Seamlessly handle **Sales**, **Restocking**, and **Inter-Branch Transfers** with a quick-swap branch toggle.
- **Real-Time Synchronization**: Instant stock level updates across all locations using Postgres triggers.
- **Audit & Compliance**: Printable inventory audits (by date range/branch) and low-stock reorder planning.
- **Unit of Measure (UoM) Support**: Toggle between Base units (kg) and Sack units with automatic factor conversion.

---

## 🏗️ Technical Architecture

### **Backend: Supabase (PostgreSQL)**
- **Relational Logic**: Clean foreign key relationships between Branches, Products, and Transactions.
- **Business Logic on Edge**: Used **PL/pgSQL Triggers** to handle complex inventory math (e.g., automatically decreasing Hub stock when a Transfer is initiated).
- **Security**: Implemented **Row Level Security (RLS)** to ensure data integrity and multi-tenant safety.

### **Frontend: Next.js**
- **App Router**: Optimized for performance and SEO.
- **Custom Design System**: Premium Vanilla CSS implementation with a focus on mobile responsiveness and visual hierarchy.

---

## ☁️ Infrastructure & DevOps
Hosted on a high-availability **Oracle Cloud VPS** with the following production specs:
- **Compute**: 4 OCPUs (ARM)
- **Memory**: 24 GB RAM
- **Networking**: Secured via **Cloudflare Tunnels**, maintaining a private server footprint while exposing a secure SSL/TLS connection through the Cloudflare edge.

---

## 📂 Repository Structure
```text
├── web/              # Next.js Dashboard & Frontend
├── supabase/         # Database Migrations & Seed Data
├── godot/            # Game assets & optional cross-platform client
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

---

## 📄 License
Proprietary. Developed for optimized agricultural logistics. All rights reserved.

---
*Created by [Antigravity](https://github.com/pilipjan/agri-inventory-hub-spokev1)*
