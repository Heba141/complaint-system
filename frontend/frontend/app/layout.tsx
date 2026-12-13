import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Cairo, Poppins } from "next/font/google";
import { LANG_COOKIE, dirOf, normalizeLang } from "@/lib/lang";
import { LanguageProvider } from "@/lib/i18n";
import { ar, en } from "@/lib/dictionary";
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

/** The visitor's language, from the cookie the language switch writes */
async function currentLang() {
  return normalizeLang((await cookies()).get(LANG_COOKIE)?.value);
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = (await currentLang()) === "en" ? en : ar;
  return { title: dict["meta.title"], description: dict["meta.description"] };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await currentLang();
  return (
    <html
      lang={lang}
      dir={dirOf(lang)}
      className={`${cairo.variable} ${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LanguageProvider initial={lang}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
