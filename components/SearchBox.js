"use client";

import { useState } from "react";
import Link from "next/link";

export default function SearchBox() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState("");

  async function onSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setLoading(true);
    setSearched(q);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(Array.isArray(data.results) ? data.results : []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form className="search-box" onSubmit={onSearch} role="search">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="School name, city or ZIP — e.g. Montessori, Chicago or 60601"
          aria-label="Search preschools by name, city or ZIP"
        />
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Searching…" : "Search preschools"}
        </button>
      </form>
      {loading && (
        <div className="search-skeleton" aria-hidden="true">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      )}
      {!loading && results !== null && (
        <>
          {results.length === 0 ? (
            <p className="search-meta">
              No preschool found for “{searched}”. Try a full or partial
              school name, a city, or a ZIP code.
            </p>
          ) : (
            <ul className="search-results">
              {results.map((s) => (
                <li key={s.slug}>
                  <Link href={`/preschools/${s.slug}`}>
                    <strong>{s.name}</strong> — {s.city}, {s.state} ·{" "}
                    {s.prek.toLocaleString("en-US")} pre-K pupils
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
