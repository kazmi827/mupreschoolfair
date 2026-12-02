import Link from "next/link";

// 404 metadata: a "Page Not Found" title, noindex, and NO canonical —
// the layout deliberately defines no canonical, so a 404 never inherits
// the home page's canonical/title/og tags (a soft-404 signal).
export const metadata = {
  title: "Page Not Found | My Preschool Fair",
  description: "The page you are looking for does not exist or has moved.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="page-head">
      <div className="container">
        <p className="breadcrumbs">
          <Link href="/">Home</Link> / Page not found
        </p>
        <h1>Page not found</h1>
        <p className="sub">
          The page you are looking for does not exist or has moved. Try
          searching for a preschool, or browse by state or city.
        </p>
        <p>
          <Link href="/">Back to the home page →</Link>
          {" · "}
          <Link href="/states">Browse preschools by state →</Link>
        </p>
      </div>
    </div>
  );
}
