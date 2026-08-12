import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ひと駅数独",
  description: "すきま時間に、少しだけ頭の体操。20ステージの数独ゲーム。",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
