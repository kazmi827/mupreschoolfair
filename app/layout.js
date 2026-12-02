import "./globals.css";
import { Inter } from "next/font/google";
import SiteHeader from "@/components/SiteHeader";
import { getAggregates, formatNumber } from "@/lib/preschools";

const inter = Inter({
  subsets: ["latin"],
  // All five weights are used by the stylesheet (400/500/600/700/800),
  // so none can be dropped.
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-inter",
});

const AGG = getAggregates() || {};
const TOTAL = AGG.total || 55327;

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b3b3a",
};

export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://mypreschoolfair.com"
  ),
  verification: {
    google: "J7NRVNA6G6MSdmiMvdZh8ilTtATFz04QeHov0Blrizw",
  },
  // Fallback title/description only. No canonical or Open Graph here:
  // every real page sets its own canonical via pageMeta, and the 404
  // page (app/not-found.js) must NOT inherit the home canonical/title.
  title: "My Preschool Fair — 55,327 Preschools & Pre-K Programs in the US",
  description:
    "Search 55,327 preschools and pre-K programs across the US — 1,962,616 pre-K pupils in 51 states. Compare programs by city and state and request a tour.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.classList.add('js');`,
          }}
        />
      </head>
      <body>
        <SiteHeader />
        <main>{children}</main>
        <footer className="site-footer">
          <div className="container">
            <div className="footer-grid">
              <div>
                <div className="brand">
                  My Preschool <span>Fair</span>
                </div>
                <p style={{ marginTop: 10 }}>
                  A directory of {formatNumber(TOTAL)} preschools and pre-K
                  programs across the US — private and public schools with
                  pre-K programs, and Head Start centers.
                </p>
              </div>
              <div>
                <h4>Directories</h4>
                <a href="/states">Preschools by state</a>
                <br />
                <a href="/cities">Preschools by city</a>
                <br />
                <a href="/states/CA">California preschools</a>
                <br />
                <a href="/states/TX">Texas preschools</a>
                <br />
                <a href="/cities/chicago-il">Chicago preschools</a>
              </div>
              <div>
                <h4>For parents</h4>
                <a href="/#how-it-works">How it works</a>
                <br />
                <a href="/#faq">Frequently asked questions</a>
                <br />
                <a href="/about">About &amp; methodology</a>
              </div>
              <div>
                <h4>Site</h4>
                <a href="/about">About &amp; methodology</a>
                <br />
                <a href="/sitemap.xml">Sitemap</a>
                <br />
                <a href="/robots.txt">Robots</a>
              </div>
            </div>
            <div className="footer-bottom">
              <span>
                © {new Date().getFullYear()} My Preschool Fair. All rights reserved.
              </span>
              <span>
                Always confirm current enrollment, hours and availability
                directly with the school.
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
