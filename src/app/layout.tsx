import type { Metadata } from "next";
import { Playfair_Display, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const lobbyDisplay = Playfair_Display({
  subsets: ["latin", "cyrillic"],
  weight: ["600", "700"],
  variable: "--font-lobby-display",
});

const lobbyBody = Source_Serif_4({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "600"],
  variable: "--font-lobby-body",
});

export const metadata: Metadata = {
  title: "Гавань 1800",
  description: "Неофициальная онлайн-партия по мотивам настольной индустриальной игры",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className={`${lobbyDisplay.variable} ${lobbyBody.variable}`}>{children}</body>
    </html>
  );
}
