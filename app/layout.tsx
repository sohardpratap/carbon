import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Carbon — Instagram connection insights",
  description:
    "Understand your Instagram connections with private, on-device analysis of your own data export.",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
