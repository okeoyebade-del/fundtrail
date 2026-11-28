import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from "next/font/google";
import { MotionProvider } from "@/components/motion/MotionProvider";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-bricolage" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-jetbrains" });

const description = "Give in USDC on Stellar and follow every dollar. Every donation is checked on-chain, counted once, and comes with a public receipt anyone can open.";

export const metadata: Metadata = {
  // Absolute URLs for share images: your domain in production (Vercel sets this), localhost in dev
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000",
  ),
  title: { default: "FundTrail · Give in the open", template: "%s · FundTrail" },
  description,
  applicationName: "FundTrail",
  openGraph: { type: "website", siteName: "FundTrail", title: "FundTrail · Give in the open", description },
  twitter: { card: "summary_large_image", title: "FundTrail · Give in the open", description },
  appleWebApp: { title: "FundTrail" },
};

export const viewport: Viewport = {
  themeColor: "#FAFAF7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${inter.variable} ${jetbrains.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
