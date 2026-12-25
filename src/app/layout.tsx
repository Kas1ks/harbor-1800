import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Гавань 1800",
  description: "Неофициальная онлайн-партия по мотивам настольной индустриальной игры",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
