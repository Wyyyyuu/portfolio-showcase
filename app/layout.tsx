import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_NAME } from "@/content/site";
import { LocaleProvider } from "@/components/site/LocaleProvider";
import ContactProvider from "@/components/site/ContactProvider";
import "@/components/homepage/paper-section-transition.css";

export const metadata: Metadata = {
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    type: "website",
    locale: "en_US",
    alternateLocale: "zh_CN",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d2440",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-locale="en">
      <body><LocaleProvider><ContactProvider>{children}</ContactProvider></LocaleProvider></body>
    </html>
  );
}
