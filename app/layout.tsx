import type { Metadata } from "next";
import { Noto_Serif, Public_Sans, Work_Sans } from "next/font/google";
import { TRPCProvider } from "./providers";
import "./globals.css";

const notoSerif = Noto_Serif({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-noto-serif",
  weight: ["400", "600", "700"],
});

const publicSans = Public_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-public-sans",
  weight: ["400", "500", "600"],
});

const workSans = Work_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-work-sans",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "SCDS Journal — Academic Research in Computing & Data Science",
    template: "%s | SCDS Journal",
  },
  description:
    "The official academic journal of the School of Computing and Data Science at Badya University. Publishing peer-reviewed research in Computer Science, Data Science, Artificial Intelligence, Cybersecurity, and related disciplines.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "SCDS Journal",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${notoSerif.variable} ${publicSans.variable} ${workSans.variable}`}
    >
      <body className="font-sans antialiased">
        <TRPCProvider>
          {children}
        </TRPCProvider>
      </body>
    </html>
  );
}
