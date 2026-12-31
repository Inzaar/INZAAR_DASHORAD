import React, { useState } from "react";
import { CheckCheck, LoaderCircle } from "lucide-react";
import { useNotification } from "@/context/NotificationContext";

export default function InboxTools() {
  const { unreadCount, markAllSeen } = useNotification();
  const [marking, setMarking] = useState(false);
  const markLabel = "Mark all as read";
  async function markAll() {
    setMarking(true);
    try {
      await markAllSeen();
    } finally {
      setMarking(false);
    }
  }
  return (
    <div className="mb-5 space-y-4">
      <div role="toolbar" aria-label="Notification actions" className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label={markLabel}
          aria-busy={marking}
          disabled={!unreadCount || marking}
          onClick={markAll}
          className={
            "group inline-flex min-h-10 items-center justify-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 motion-reduce:transition-none " +
            (unreadCount
              ? "border-indigo-500 bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-200 hover:from-indigo-600 hover:to-violet-600 hover:shadow-md active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
              : "cursor-default border-slate-200 bg-slate-50 text-slate-400")
          }
        >
          {marking ? (
            <LoaderCircle
              aria-hidden="true"
              className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
            />
          ) : (
            <CheckCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
          )}
          <span>{markLabel}</span>
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 text-[11px] tabular-nums"
            >
              {unreadCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
