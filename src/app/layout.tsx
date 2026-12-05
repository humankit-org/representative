import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Representative — who represents you?",
  description:
    "Enter a postcode and see the mayor, MPs, ministers and MEPs who represent you.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
