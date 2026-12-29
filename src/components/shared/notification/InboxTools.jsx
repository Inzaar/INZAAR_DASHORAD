import React, { useState } from "react";
import { CheckCheck, LoaderCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import { useTranslation } from "react-i18next";
import api from "@/api/axiosInstance";
import toast from "react-hot-toast";

const control =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:ring-2 focus:ring-indigo-300";
const primary = "rounded-lg bg-[#3758EE] px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const fields = ["titleEn", "messageEn", "titleUr", "messageUr"];
const example = {
  student_name: "Ahmed",
  course_name: "QKMI",
  group_name: "Group 1",
  batch_name: "Spring",
  watch_min: 70,
  score: 80,
  lecture_no: 2,
  next_lecture_no: 3,
  cert: 90,
  passing: 70,
  attempts_left: 1,
  max_attempts: 3,
  assignment_title: "Reflection",
  status_word: "approved",
  status_word_ur: "منظور",
  request_type: "extra attempt",
  request_type_ur: "اضافی کوشش",
  decision_note: "",
  city: "Karachi",
  event_name: "Seminar",
  event_change: "new event",
  event_change_ur: "نئی تقریب",
  event_date: "31 Dec",
  days_left: 7,
  batch_end: "31 Dec",
  pending_count: 2,
  next_lecture_title: "Introduction",
  moderator_name: "Ali",
  due_date: "31 Dec",
  marks: "8/10",
  item_title: "Quiz",
  fields: "email",
  comment_preview: "Please explain",
  reason_preview: "More time",
  by_course: "QKMI 2",
  item_type: "question",
  item_type_ur: "سوال",
  milestone: "Batch ends",
  milestone_ur: "بیچ ختم",
  milestone_text: "ends",
  milestone_text_ur: "ختم ہو گا",
  date: "31 Dec",
};
function Editor({ initial, all, onChange }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  async function save(restore) {
    setSaving(true);
    try {
      const { data } = await api.patch("/notifications/settings/" + draft.code, { ...draft, restore });
      onChange(data.data);
      setDraft(data.data);
      toast.success("Notification settings saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save settings");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="flex flex-col gap-4" dir="ltr">
      <div className="flex flex-wrap items-center gap-4">
        <select
          aria-label="Notification code"
          disabled={saving}
          className={control + " max-w-full"}
          value={draft.code}
          onChange={(e) => setDraft(all.find((d) => d.code === e.target.value))}
        >
          {all.map((d) => (
            <option key={d.code} value={d.code}>
              {d.code} · {d.titleEn}
            </option>
          ))}
        </select>
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
          />
          Enabled
        </label>
        {draft.days !== undefined && (
          <label className="text-sm">
            Days{" "}
            <input
              className={control + " w-20"}
              type="number"
              min="1"
              max="365"
              value={draft.days}
              onChange={(e) => setDraft({ ...draft, days: Number(e.target.value) })}
            />
          </label>
        )}
        <span className="text-sm text-slate-600">{draft.email ? "Portal + email" : "Portal only"}</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {["En", "Ur"].map((lang) => (
          <div key={lang} className="space-y-3">
            <h4 className="font-semibold">{lang === "En" ? "English" : "Urdu"}</h4>
            {[
              ...fields.filter((k) => k.endsWith(lang)),
              ...(draft.code === "S4" ? ["message" + lang + "NoQuiz"] : []),
            ].map((k) => {
              const title = k.startsWith("title"),
                max = title ? 40 : 160;
              return (
                <label key={k} className="block text-sm text-slate-700">
                  {k.endsWith("NoQuiz") ? "Message without a quiz score" : title ? "Title" : "Message"} ·{" "}
                  {Array.from(draft[k] || "").length}/{max}
                  <textarea
                    rows={title ? 2 : 4}
                    dir={lang === "Ur" ? "rtl" : "ltr"}
                    value={draft[k] || ""}
                    className={control + " mt-1 w-full leading-6"}
                    onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                  />
                </label>
              );
            })}
            <div
              className="rounded-lg bg-slate-50 p-4 text-sm leading-6 break-words"
              dir={lang === "Ur" ? "rtl" : "ltr"}
            >
              {["title", "message"].map((k) => (
                <p key={k} className={k === "title" ? "font-bold" : ""}>
                  {draft[k + lang].replace(/\{(\w+)\}/g, (_, v) => example[v] ?? 2)}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <button disabled={saving} className={primary} onClick={() => save(false)}>
          Save changes
        </button>
        <button
          disabled={saving}
          className={control}
          onClick={() => {
            if (window.confirm("Restore the original text and settings for " + draft.code + "?")) save(true);
          }}
        >
          Restore defaults
        </button>
        <small className="text-slate-600">
          Keep the placeholders in braces. Changes apply to future sends.
        </small>
      </div>
    </div>
  );
}
export default function InboxTools() {
  const { user } = useAuth(),
    { unreadCount, markAllSeen } = useNotification(),
    { i18n } = useTranslation();
  const [panel, setPanel] = useState(""),
    [list, setList] = useState([]);
  const ur = i18n.language.startsWith("ur");
  async function open(name) {
    if (panel === name) {
      setPanel("");
      return;
    }
    try {
      const { data } = await api.get("/notifications/" + name);
      setList(data.data);
      setPanel(name);
    } catch {
      toast.error("Could not open notification controls");
    }
  }
  const [marking, setMarking] = useState(false);
  const markLabel = ur ? "سب کو پڑھا ہوا نشان زد کریں" : "Mark all as read";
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
        {user?.role === "admin" &&
          ["settings", "activity"].map((k) => (
            <button key={k} className={panel === k ? primary : control} onClick={() => open(k)}>
              {k === "settings" ? "Notification settings" : "Delivery log"}
            </button>
          ))}
      </div>
      {panel && user?.role === "admin" && (
        <section className="border border-slate-200 p-4 md:p-6 rounded-xl overflow-auto">
          {panel === "settings" && list.length > 0 ? (
            <Editor
              initial={list[0]}
              all={list}
              onChange={(d) => setList(list.map((row) => (row.code === d.code ? d : row)))}
            />
          ) : (
            <table dir="ltr" className="text-left text-sm w-full">
              <thead>
                <tr>
                  {["Time", "Code", "Recipient", "Language", "Channel", "Status", "Reason"].map((x) => (
                    <th className="p-2" key={x}>
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l._id} className="border-t border-slate-100">
                    {[
                      new Date(l.time).toLocaleString(),
                      l.code,
                      l.userId,
                      l.language,
                      l.channel,
                      l.status,
                      l.reason,
                    ].map((v, i) => (
                      <td key={i} className="p-2">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
