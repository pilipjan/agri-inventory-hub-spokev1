import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Agri Inventory",
  description: "Hub & Spoke Agricultural Inventory"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
