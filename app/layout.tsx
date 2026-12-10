import type { Metadata } from "next";
import { AuthBootstrap } from "@/lib/auth/auth-bootstrap";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Setu — Your IIIT Bhagalpur campus assistant", template: "%s | Setu" },
  description: "Ask about IIIT Bhagalpur by voice or text and find the official source behind the answer.",
  icons: { icon: "/iiit-emblem.png" },
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: "Setu — Your IIIT Bhagalpur campus assistant",
    description: "Ask about campus by voice or text and find the official source behind the answer.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-type="software">
      <body>
        <AuthBootstrap />
        <a className="skip" href="#main-content">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
