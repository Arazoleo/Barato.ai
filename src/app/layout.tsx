import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { scriptTemaInicial } from "@/lib/tema";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Credenciamento | Grupo Barato.ai",
  description: "Configure o assistente de compras do seu restaurante.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // O script muda o data-theme antes do React, por isso a diferença é esperada.
    <html lang="pt-BR" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTemaInicial }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
