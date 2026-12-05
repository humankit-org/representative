"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Official, OfficialGroup } from "@/core/types";
import { OfficialRow } from "./OfficialRow";

interface OfficialPanelProps {
  group: OfficialGroup;
  href?: string;
  variant?: "default" | "wide";
  action?: ReactNode;
  officials?: Official[];
}

type FollowMode = "normal" | "short" | "follow";

export function OfficialPanel({
  group,
  href,
  variant = "default",
  action,
  officials = group.officials,
}: OfficialPanelProps) {
  const headingId = `panel-${group.id}`;
  const innerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<FollowMode>(
    officials.length <= 5 ? "short" : "normal",
  );
  const [followTop, setFollowTop] = useState(0);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    const panel = inner.closest(".panel") as HTMLElement | null;
    let frame = 0;

    const measure = () => {
      const viewport = window.innerHeight;
      const height = inner.getBoundingClientRect().height;
      const panelHeight = panel?.getBoundingClientRect().height ?? height;

      if (height <= viewport - 100) {
        setMode("short");
        setFollowTop(0);
      } else if (height < panelHeight - 2) {
        setMode("follow");
        setFollowTop(Math.round(viewport - height));
      } else {
        setMode("normal");
        setFollowTop(0);
      }
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(inner);
    if (panel) observer.observe(panel);
    window.addEventListener("resize", schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [officials.length, variant]);

  const short = mode === "short";
  const bodyClass = [
    "panel-body",
    "profiles",
    variant === "wide" ? "profiles--wide" : "",
    short ? "panel-body--short" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const innerClass = [
    "panel-inner",
    short ? "panel-inner--sticky" : "",
    mode === "follow" ? "panel-inner--follow" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const heading = (
    <>
      <h2 id={headingId}>{group.title}</h2>
      <span className="panel-count">{officials.length}</span>
    </>
  );

  return (
    <section className={`panel panel--${variant}`} aria-labelledby={headingId}>
      <div
        ref={innerRef}
        className={innerClass}
        style={mode === "follow" ? { top: followTop } : undefined}
      >
        <header className="panel-head" title={group.blurb}>
          {href ? (
            <Link className="panel-head-link" href={href} title={`Open ${group.title}`}>
              {heading}
              <span className="panel-open" aria-hidden="true">
                →
              </span>
            </Link>
          ) : (
            <div className="panel-head-static">{heading}</div>
          )}
        </header>

        {action ? <div className="panel-action">{action}</div> : null}

        <ul className={bodyClass}>
          {officials.map((official) => (
            <OfficialRow key={official.id} official={official} />
          ))}
        </ul>
      </div>
    </section>
  );
}
