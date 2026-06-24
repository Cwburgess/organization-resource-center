
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { motion } from "framer-motion";

const DOC_BASE = process.env.NEXT_PUBLIC_LF_DOC_BASE!;
const REPO = process.env.NEXT_PUBLIC_LF_REPO!;

function buildLink(id: number) {
  return `${DOC_BASE}/DocView.aspx?repo=${REPO}&id=${id}`;
}

export default function Explorer() {
  // Replace with your Laserfiche folder entry ID
  const ROOT_FOLDER_ID = "12345";

  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    const res = await fetch(`/api/laserfiche/folder?folderId=${ROOT_FOLDER_ID}`);
    const json = await res.json();

    // keep ONLY documents (no folders)    
    
    const docs = (json.value || []).filter(
      (item: any) => !item.isContainer
    );

    setData(docs);
    setLoading(false);
  }

  // ✅ filter + sort combined
  const filteredAndSorted = useMemo(() => {
    const q = query.toLowerCase();

    const filtered = !q
      ? data
      : data.filter((item) => item.name.toLowerCase().includes(q));

    return [...filtered].sort((a, b) => {
      // ✅ primary: A-Z / numeric-aware
      const nameCompare = a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: "base",
      });

      if (nameCompare !== 0) return nameCompare;

      // ✅ secondary: newest first (fallback if names match)
      const dateA = new Date(a.createdDate ?? a.creationTime ?? 0).getTime();
      const dateB = new Date(b.createdDate ?? b.creationTime ?? 0).getTime();

      return dateB - dateA;
    });
    
  }, [query, data]);
  
  const [showDates, setShowDates] = useState(true);
  
  
function formatName(name: string) {
  if (showDates) return name;

  return name.replace(/^\d{4}\/\d{2}\/\d{2}\s*-\s*/, "");
}

  
  function ensureExtension(item: any) {
    if (item.name.includes(".")) return item.name;

    // fallback based on entry type (optional guess)
    if (item.entryType === "Shortcut") return item.name + " (shortcut)";
    
    return item.name;
  }


  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8 max-w-3xl mx-auto space-y-4">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Laserfiche Documents</h1>
        <ThemeToggle />
      </div>

      {/* 🔎 SEARCH */}
      <div className="flex items-center gap-3 mb-2">
        <Input
          placeholder="Search documents..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1"
        />
        
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <input
          
            type="checkbox"
            checked={showDates}
            onChange={(e) => setShowDates(e.target.checked)}
          />
          Show dates
        </label>

      </div>

      {/* 📄 FILE LIST */}
      {loading ? (
        <div className="text-muted-foreground">Loading documents...</div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="text-muted-foreground">No matching documents</div>
      ) : (
        <div className="space-y-3">
          {filteredAndSorted.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <Link
                href={buildLink(item.resolvedId)}
                target="_blank"
                className="block border rounded-md px-3 py-2 bg-card hover:bg-muted hover:underline"
              >                
          
          {formatName(ensureExtension(item))
            .split(new RegExp(`(${query})`, "gi"))
            .map((part: string, i: number) =>
              part.toLowerCase() === query.toLowerCase() ? (
                <mark key={i}>{part}</mark>
              ) : (
                part
              )
            )}


              </Link>
            </motion.div>
          ))}
        </div>
      )}

      {!loading && (
        <div className="text-xs text-muted-foreground mt-4">
          {filteredAndSorted.length} of {data.length} documents
        </div>
      )}

    </main>
  );
}
