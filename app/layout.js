import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import { getAggregates, formatNumber } from "@/lib/preschools";

const AGG = getAggregates() || {};
const TOTAL = AGG.total || 55327;

export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://mypreschoolfair.com"
  ),
  title: "My Preschool Fair — 55,327 Preschools & Pre-K Programs Across the US",
  description:
    "Search 55,327 preschools and pre-K programs across the US — 1,962,616 pre-K pupils in 51 states. Compare programs by city and state and request a tour.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "My Preschool Fair — 55,327 Preschools & Pre-K Programs Across the US",
    description:
      "Search 55,327 preschools and pre-K programs across the US — 1,962,616 pre-K pupils in 51 states. Compare programs by city and state and request a tour.",
    url: "/",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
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
                  programs across the US — private and public schools from
                  the National Center for Education Statistics, 2023–24,
                  and Head Start centers from the U.S. Department of
                  Health and Human Services, December 2026.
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
                Data: NCES Private School Universe Survey and Common Core
                of Data, 2023–24; Head Start, December 2026. Always
                confirm current enrollment, hours and availability directly
                with the school.
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
