"use client";

import { useEffect, useMemo, useState } from "react";
import Fuse from "fuse.js";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Star, User } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

// Types
type Resource = {
  id: number;
  title: string;
  type: "Document" | "Form" | "App";
  category: string;
  tags: string[];
  lastUpdated: string;
  uploadedBy: string;
  description: string;
  url: string;
};

// Escape regex special chars for safe use in RegExp constructor
function escapeRegex(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Relative time helper
const getRelativeTime = (dateString: string | undefined) => {
  if (!dateString) return "";
  const now = new Date();
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "";

  const diffMs = now.getTime() - date.getTime();
  const days = Math.floor(diffMs / 86_400_000);

  if (days < 0) return "upcoming";
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "last week";
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;

  const months = Math.floor(days / 30);
  if (months === 1) return "last month";
  if (months < 12) return `${months} months ago`;

  const years = Math.floor(months / 12);
  if (years === 1) return "1 year ago";
  return `${years} years ago`;
};

export default function ResourceHubMockup() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);

  // Load JSON from /public and normalise hyphenated keys
  useEffect(() => {
    fetch("/notional_data.json")
      .then((res) => res.json())
      .then((data: any[]) =>
        setResources(
          data.map((d) => ({
            id: d.id,
            title: d.title,
            type: d.type,
            category: d.category,
            tags: d.tags,
            lastUpdated: d["last-updated"] ?? d.lastUpdated ?? "",
            uploadedBy: d["uploaded-by"] ?? d.uploadedBy ?? "",
            description: d.description,
            url: d.url,
          }))
        )
      );
  }, []);

  // Load persisted favorites
  useEffect(() => {
    const saved = localStorage.getItem("favorites");
    if (saved) setFavorites(JSON.parse(saved));
  }, []);

  // Persist favorites
  useEffect(() => {
    localStorage.setItem("favorites", JSON.stringify(favorites));
  }, [favorites]);

  const allTags = Array.from(new Set(resources.flatMap((d) => d.tags)));

  const toggleFavorite = (id: number) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]
    );
  };

  // Fuse setup — rebuild index when resources load
  const fuse = useMemo(() => {
    return new Fuse(resources, {
      keys: ["title", "category", "tags", "description"],
      threshold: 0.35,
    });
  }, [resources]);

  const results = useMemo(() => {
    if (!search) return resources;
    return fuse.search(search).map((r) => r.item);
  }, [search, resources, fuse]);

  // Filter, then sort: favorites first → natural alpha-numeric title order
  const filtered = useMemo(() => {
    const base = results.filter((r) => {
      const categoryMatch =
        activeCategory === "All" ||
        activeCategory === "Favorites" ||
        (activeCategory === "Documents" && r.type === "Document") ||
        (activeCategory === "Forms" && r.type === "Form") ||
        (activeCategory === "Apps" && r.type === "App");

      const tagMatch = !activeTag || r.tags.includes(activeTag);

      return categoryMatch && tagMatch;
    });

    return [...base].sort((a, b) => {
      // Favorites always come first
      const aFav = favorites.includes(a.id) ? 0 : 1;
      const bFav = favorites.includes(b.id) ? 0 : 1;
      if (aFav !== bFav) return aFav - bFav;

      // Then natural numeric-aware A-Z
      return a.title.localeCompare(b.title, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
  }, [results, activeCategory, activeTag, favorites]);
  return (
    <div className="p-6 bg-background text-foreground min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Organization Resource Hub</h1>
        <ThemeToggle />
      </div>

      {/* Search */}
      <div className="mb-4">
        <Input
          placeholder="Search resources... (Ctrl + K)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-lg p-4"
        />
      </div>

      {/* Tag Filters */}
      {/* <div className="mb-2 flex items-center gap-2 flex-wrap">
        {allTags.map((tag) => (
          <Badge
            key={tag}
            onClick={() => setActiveTag(tag === activeTag ? null : tag)}
            className={`cursor-pointer ${activeTag === tag ? "bg-teal-600 text-white" : ""}`}
          >
            {tag}
          </Badge>
        ))} */}
        

{/* Collapsible Tags */}
<details className="text-xs mb-3">
  <summary className="cursor-pointer text-muted-foreground hover:text-foreground list-none">
    Tags
  </summary>

  <div className="mt-2 flex flex-wrap items-center gap-1">
    {allTags.map((tag) => (
      <Badge
        key={tag}
        onClick={() => setActiveTag(tag)}
        className="cursor-pointer text-xs px-2 py-0"
      >
        {tag}
      </Badge>
    ))}

    {activeTag && (
      <button
        onClick={() => setActiveTag(null)}
        className="ml-2 text-xs px-2 py-0.5 bg-muted rounded hover:bg-accent whitespace-nowrap"
      >
        Clear
      </button>
    )}
  </div>
</details>


      {/* Layout */}
      <div className="grid grid-cols-4 gap-6">
        {/* Sidebar */}
        <div className="col-span-1 space-y-2">
          {["All", "Documents", "Forms", "Apps", "Favorites"].map((item) => {
            const count =
              item === "All" ? results.length :
              item === "Documents" ? results.filter((r) => r.type === "Document").length :
              item === "Forms" ? results.filter((r) => r.type === "Form").length :
              item === "Apps" ? results.filter((r) => r.type === "App").length :
              results.filter((r) => favorites.includes(r.id)).length;

            return (
              <div
                key={item}
                onClick={() => setActiveCategory(item)}
                className={`p-3 rounded-xl cursor-pointer flex items-center justify-between ${
                  activeCategory === item ? "bg-teal-600 text-white" : "text-foreground hover:bg-muted"
                }`}
              >
                <span>{item}</span>
                <span className={`text-xs ${
                  activeCategory === item ? "text-white/70" : "text-muted-foreground"
                }`}>
                  {count}
                </span>
              </div>
            );
          })}
        </div>

        {/* Main */}
        <div className="col-span-3 grid grid-cols-2 gap-4">
          {filtered
            .filter((item) =>
              activeCategory === "Favorites" ? favorites.includes(item.id) : true
            )
            .map((item) => (
              <Card key={item.id} className="rounded-lg border shadow-sm hover:shadow transition">
                <CardContent className="p-3 space-y-1.5">
                 
{/* Title Row */}
    <div className="flex items-center justify-between">
      <h2 className="text-sm font-medium">
        {search
          ? item.title
              .split(new RegExp(`(${escapeRegex(search)})`, "gi"))
              .map((part, i) =>
                part.toLowerCase() === search.toLowerCase() ? (
                  <mark key={i}>{part}</mark>
                ) : (
                  part
                )
              )
          : item.title}
      </h2>

      <div className="flex items-center gap-1">
        <Badge variant="secondary" className="text-xs px-2 py-0">
          {item.type}
        </Badge>

        <Star
          onClick={() => toggleFavorite(item.id)}
          className={`cursor-pointer ${
            favorites.includes(item.id)
              ? "fill-yellow-400 text-yellow-400"
              : "text-slate-400"
          }`}
          size={16}
        />

                    </div>
                  </div>

                  
{/* Category */}
    <p className="text-xs text-muted-foreground">{item.category}</p>

    {/* ✅ Description */}
    <p className="text-xs text-muted-foreground line-clamp-2">
      {item.description}
    </p>

    {/* ✅ Metadata */}
    <div className="flex flex-col text-[11px] text-muted-foreground leading-tight gap-0.5">
      <div className="flex items-center gap-1">
        <User size={12} />
        <span>{item.uploadedBy}</span>
      </div>

      <div className="flex items-center gap-1">
        <span>🕒</span>
        <span>{getRelativeTime(item.lastUpdated)}</span>
      </div>
    </div>

    {/* Tags */}
    <div className="flex gap-1 flex-wrap">
      {item.tags.map((tag) => (
        <Badge
          key={tag}
          onClick={() => setActiveTag(tag)}
          className="cursor-pointer text-xs px-2 py-0"
        >
          {tag}
        </Badge>
      ))}
    </div>

    {/* Action */}
    <button
      onClick={() => window.open(item.url, "_blank")}
      className="text-xs text-teal-600 hover:underline"
    >
      Open →
    </button>

                </CardContent>
              </Card>
            ))}
        </div>
      </div>

      {/* Count footer */}
      <div className="text-xs text-muted-foreground mt-4">
        {filtered.filter((i) => activeCategory === "Favorites" ? favorites.includes(i.id) : true).length} of {resources.length} resources
        {" · "}
        {filtered.filter((i) => i.type === "Document").length} documents,{" "}
        {filtered.filter((i) => i.type === "App").length} apps,{" "}
        {filtered.filter((i) => i.type === "Form").length} forms
      </div>

    </div>
  );
}
