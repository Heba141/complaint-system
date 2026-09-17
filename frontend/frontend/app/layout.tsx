import type { Metadata } from "next";
import { Cairo, Poppins } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  variable: "--ff-cairo",
  subsets: ["arabic", "latin"],
});

const poppins = Poppins({
  variable: "--ff-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "نظام الشكاوى والمقترحات - جامعة البلقاء التطبيقية",
  description: "بوابة تقديم ومتابعة الشكاوى والمقترحات في جامعة البلقاء التطبيقية",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} ${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
