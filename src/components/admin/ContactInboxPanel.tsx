import { useCallback, useEffect, useMemo, useState } from "react";
import { Mail, MailOpen, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type Inquiry = Tables<"contact_inquiries">;

export function ContactInboxPanel({ house }: { house: string }) {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("contact_inquiries")
      .select("*")
      .eq("guest_house", house)
      .order("created_at", { ascending: false });
    if (queryError) {
      setError(queryError.message);
    } else {
      setInquiries(data || []);
    }
    setLoading(false);
  }, [house]);

  useEffect(() => {
    void fetchInquiries();
  }, [fetchInquiries]);

  const visibleInquiries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return inquiries.filter((inquiry) => {
      if (filter === "read" && !inquiry.is_read) return false;
      if (filter === "unread" && inquiry.is_read) return false;
      if (!query) return true;
      return [
        inquiry.sender_name,
        inquiry.sender_email,
        inquiry.subject,
        inquiry.message,
      ].some((value) => value.toLowerCase().includes(query));
    });
  }, [filter, inquiries, search]);

  const setReadState = async (inquiry: Inquiry) => {
    const { error: updateError } = await supabase
      .from("contact_inquiries")
      .update({ is_read: !inquiry.is_read })
      .eq("id", inquiry.id);
    if (updateError) {
      window.alert(`Inquiry could not be updated: ${updateError.message}`);
      return;
    }
    window.alert(inquiry.is_read ? "Marked as unread." : "Marked as read.");
    await fetchInquiries();
  };

  if (loading) {
    return <div className="h-36 animate-pulse rounded-xl bg-muted" aria-label="Loading inbox" />;
  }

  return (
    <section>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-2xl text-foreground">Contact inbox</h2>
          <p className="text-sm text-muted-foreground">
            {inquiries.filter((inquiry) => !inquiry.is_read).length} unread messages
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_160px]">
          <label className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search inquiries"
              className="min-h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-sm"
            />
          </label>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as typeof filter)}
            aria-label="Filter inbox"
            className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm"
          >
            <option value="all">All messages</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          Could not load the inbox: {error}
          <button onClick={() => void fetchInquiries()} className="ml-3 min-h-11 underline">
            Try again
          </button>
        </div>
      ) : visibleInquiries.length === 0 ? (
        <p className="rounded-xl bg-muted/60 p-5 text-sm text-muted-foreground">
          {inquiries.length === 0
            ? "No contact messages yet. Website inquiries will appear here."
            : "No messages match this filter."}
        </p>
      ) : (
        <ul className="space-y-3">
          {visibleInquiries.map((inquiry) => (
            <li
              key={inquiry.id}
              className={`rounded-xl border p-4 ${inquiry.is_read ? "border-border bg-card" : "border-gold/40 bg-gold/5"}`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-foreground">{inquiry.subject}</h3>
                    {!inquiry.is_read && (
                      <span className="rounded-full bg-gold/20 px-2 py-1 text-xs font-semibold text-gold-dark">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {inquiry.sender_name} ·{" "}
                    <a className="break-all underline" href={`mailto:${inquiry.sender_email}`}>
                      {inquiry.sender_email}
                    </a>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(inquiry.created_at).toLocaleString()}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm text-foreground">
                    {inquiry.message}
                  </p>
                </div>
                <button
                  onClick={() => void setReadState(inquiry)}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm"
                >
                  {inquiry.is_read ? (
                    <>
                      <Mail className="h-4 w-4" /> Mark unread
                    </>
                  ) : (
                    <>
                      <MailOpen className="h-4 w-4" /> Mark read
                    </>
                  )}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
