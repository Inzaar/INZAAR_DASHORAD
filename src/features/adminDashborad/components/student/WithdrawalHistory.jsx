import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
export default function WithdrawalHistory({ courses = [] }) {
  const { search } = useLocation();
  const target = new URLSearchParams(search).get("history");
  const focus = useRef(null);
  useEffect(() => {
    if (target && courses.some((c) => c.enrollmentId === target)) {
      focus.current?.scrollIntoView({ block: "center" });
      focus.current?.focus({ preventScroll: true });
    }
  }, [target, courses]);
  if (!courses.length) return null;
  return (
    <section aria-label="Withdrawn course history" className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">Withdrawn course history</h2>
      {courses.map((c) => (
        <article
          key={c.enrollmentId}
          ref={c.enrollmentId === target ? focus : undefined}
          tabIndex={-1}
          data-enrollment-id={c.enrollmentId}
          className={
            "rounded-xl border bg-white p-5 space-y-3 " +
            (c.enrollmentId === target ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200")
          }
        >
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="font-semibold">{c.courseTitle}</h3>
            <span className="text-sm text-amber-800">Withdrawn · Read only</span>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-500">Batch</dt>
              <dd>{c.batchName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Group</dt>
              <dd>{c.groupName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">
                {c.snapshotCaptured ? "Progress at withdrawal" : "Saved enrollment progress"}
              </dt>
              <dd>{c.stats.progress}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Withdrawal date</dt>
              <dd>{new Date(c.withdrawnAt).toLocaleDateString()}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Quiz score</dt>
              <dd>{c.stats.quizScore}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Lectures completed</dt>
              <dd>
                {c.stats.lecturesCompleted} / {c.stats.totalLectures}
              </dd>
            </div>
          </dl>
          <ul className="space-y-1 text-sm text-slate-600">
            {c.lectures.map((l) => (
              <li key={l.id}>
                {l.title} · {l.watchedPercentage}% watched · {l.isCompleted ? "Completed" : "Incomplete"}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}
