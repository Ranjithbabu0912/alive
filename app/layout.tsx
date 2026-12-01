import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://alive-ar.vercel.app";
const DEFAULT_TITLE = "Alive — Bring Printed Photos to Life in WebAR";
const DEFAULT_DESCRIPTION =
  "Turn printed photos, cards, and artwork into interactive WebAR video experiences directly in the mobile browser—no app download required.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Alive",
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Alive",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "Alive",
    "WebAR",
    "augmented reality photos",
    "AR video card",
    "photo to video AR",
    "MindAR",
    "browser AR",
    "QR code AR",
  ],
  authors: [{ name: "Ranjith", url: SITE_URL }],
  creator: "Ranjith",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: "/",
    siteName: "Alive",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 font-sans">
        {children}
      </body>
    </html>
  );
}
