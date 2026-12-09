import type { Metadata, Viewport } from "next";
import { Amiri, Inter, Plus_Jakarta_Sans } from "next/font/google";
import { RegisterSW } from "@/components/register-sw";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { prayerMoodScript } from "@/lib/prayer-theme";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const amiri = Amiri({
  variable: "--font-amiri",
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  // Arabic accents only (niyyah lines, the صف mark): fetched when a screen uses them, not preloaded everywhere
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "Saff", template: "%s · Saff" },
  description: "Your squad for jama'ah. Go to the masjid together and keep the row full.",
  applicationName: "Saff",
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "Saff", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0B1120",
  colorScheme: "dark light",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${inter.variable} ${amiri.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full" suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: prayerMoodScript }} />
        <ThemeProvider>
          {children}
          <Toaster position="top-center" />
        </ThemeProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
