import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "API Generator",
  description: "Dynamic API management panel",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900 antialiased">
        <nav className="bg-gray-900 text-white px-6 py-3 flex gap-6 items-center">
          <span className="font-bold text-lg tracking-tight">API Generator</span>
          <Link href="/connections" className="text-gray-300 hover:text-white text-sm">
            DB Connections
          </Link>
          <Link href="/endpoints" className="text-gray-300 hover:text-white text-sm">
            Endpoints
          </Link>
        </nav>
        <main className="p-6">{children}</main>
      </body>
    </html>
  );
}
