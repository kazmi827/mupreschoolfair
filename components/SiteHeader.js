"use client";

import { useEffect, useRef, useState } from "react";

const MENUS = [
  {
    label: "States",
    items: [
      { href: "/states", label: "All 51 states", note: "Browse by state" },
      { href: "/states/CA", label: "California", note: "1,117 preschools" },
      { href: "/states/TX", label: "Texas", note: "1,013 preschools" },
      { href: "/states/FL", label: "Florida", note: "1,012 preschools" },
      { href: "/states/IL", label: "Illinois", note: "697 preschools" },
      { href: "/states/PA", label: "Pennsylvania", note: "651 preschools" },
    ],
  },
  {
    label: "Cities",
    items: [
      { href: "/cities", label: "All top cities", note: "Top 500 cities" },
      { href: "/cities/chicago-il", label: "Chicago, IL", note: "152 preschools" },
      { href: "/cities/houston-tx", label: "Houston, TX", note: "121 preschools" },
      { href: "/cities/brooklyn-ny", label: "Brooklyn, NY", note: "113 preschools" },
      { href: "/cities/miami-fl", label: "Miami, FL", note: "96 preschools" },
      { href: "/cities/philadelphia-pa", label: "Philadelphia, PA", note: "68 preschools" },
    ],
  },
];

export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const headerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Click/tap outside the header closes the mobile nav and any open
  // dropdown; the toggle button and nav links already handle their own
  // clicks (they are inside the header, so this ignores them).
  useEffect(() => {
    const onPointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, []);

  const toggleMenu = (label) =>
    setOpenMenu((cur) => (cur === label ? null : label));

  return (
    <header ref={headerRef} className={`site-header${scrolled ? " is-scrolled" : ""}`}>
      <div className="container">
        <a className="logo" href="/">
          My Preschool <span>Fair</span>
        </a>
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={mobileOpen}
          aria-controls="site-nav"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? "✕" : "☰"}
        </button>
        <nav
          id="site-nav"
          className={`site-nav${mobileOpen ? " is-open" : ""}`}
          aria-label="Main navigation"
        >
          <a href="/" onClick={() => setMobileOpen(false)}>
            Home
          </a>
          {MENUS.map((menu) => (
            <div
              key={menu.label}
              className="nav-item"
              data-open={openMenu === menu.label ? "true" : "false"}
            >
              <button
                type="button"
                className="nav-link"
                aria-haspopup="true"
                aria-expanded={openMenu === menu.label}
                onClick={() => toggleMenu(menu.label)}
              >
                {menu.label}
                <span className="nav-caret" aria-hidden="true">
                  ▾
                </span>
              </button>
              <div className="nav-menu" role="menu">
                {menu.items.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      setMobileOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                    {item.note ? <small>{item.note}</small> : null}
                  </a>
                ))}
              </div>
            </div>
          ))}
          <a href="/about" onClick={() => setMobileOpen(false)}>
            About
          </a>
          <a
            className="nav-cta"
            href="/#how-it-works"
            onClick={() => setMobileOpen(false)}
          >
            Find a Preschool
          </a>
        </nav>
      </div>
    </header>
  );
}
