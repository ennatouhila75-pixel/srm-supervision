import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// Configuration des polices
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Métadonnées pro pour le titre de l'onglet du navigateur
export const metadata: Metadata = {
  title: "SRM Supervision",
  description: "Système de Supervision Géographique du Parc Informatique SRM",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning et lang="fr"
    <html lang="fr" suppressHydrationWarning>
      <body 
        // ⚠️ CORRECTION ICI : min-h-screen au lieu de min-h-full
        // Ajout de bg-[#060b18] text-slate-200 pour le thème sombre global
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen flex flex-col antialiased bg-[#060b18] text-slate-200`} 
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}