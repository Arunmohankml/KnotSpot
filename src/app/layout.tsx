import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/providers/AppProvider";
import { VoiceProvider } from "@/components/providers/VoiceProvider";
import { PersistentChrome } from "@/components/layout/PersistentChrome";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://knotspot.online"),
  title: {
    default: "KnotSpot",
    template: "%s",
  },
  description:
    "KnotSpot is a student social platform for SRM, VIT & Amrita campuses to make friends, post anonymous confessions, find roommates, and connect with students across college campuses.",
  keywords: [
    "KnotSpot",
    "student social platform",
    "college friend finder",
    "campus confessions",
    "roommate finder",
    "SRM",
    "VIT",
    "Amrita",
    "student community",
  ],
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/static/favicon.png", type: "image/png" },
    ],
    apple: "/static/favicon.png",
  },
  openGraph: {
    siteName: "KnotSpot",
    title: "KnotSpot",
    description:
      "KnotSpot is a student social platform for SRM, VIT & Amrita campuses to make friends, post anonymous confessions, find roommates, and connect with students across college campuses.",
    images: ["https://knotspot.online/static/favicon.png"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={jakarta.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,400..700,1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AppProvider>
          <VoiceProvider>
            <PersistentChrome>{children}</PersistentChrome>
          </VoiceProvider>
        </AppProvider>
      </body>
    </html>
  );
}
