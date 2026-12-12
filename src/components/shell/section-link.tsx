"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { Suspense } from "react";

import { SidebarLink } from "./app-sidebar";
import { type Section, sectionMark } from "./section-mark";

type SectionLinkProps = { section: Section; label: string };

/**
 * A section in the app layout's frame, marked by the route below that layout. A route with a
 * parameter, such as a project's, is not known while it prerenders: the link is there, unmarked,
 * until the request says which page it is.
 */
export function SectionLink(props: SectionLinkProps) {
  return (
    <Suspense fallback={<SectionRow {...props} />}>
      <MarkedSection {...props} />
    </Suspense>
  );
}

function MarkedSection(props: SectionLinkProps) {
  return (
    <SectionRow {...props} current={sectionMark(props.section, useSelectedLayoutSegments())} />
  );
}

function SectionRow({
  section,
  label,
  current,
}: SectionLinkProps & { current?: boolean | "section" }) {
  return <SidebarLink href={`/${section}`} icon={section} label={label} current={current} />;
}
