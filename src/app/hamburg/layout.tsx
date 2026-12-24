import { Barlow, Besley } from "next/font/google";
import { paletteCss } from "@/lib/hamburg-design";
import "@/components/hamburg/seekarte.css";

const besley = Besley({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-besley" });
const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-barlow" });

export default function HamburgLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="de" className={`seekarte ${besley.variable} ${barlow.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: paletteCss() }} />
      {children}
    </div>
  );
}
