"use client";

import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type MouseEvent, type ReactNode, useEffect, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { cn } from "@/lib/utils";

import { CloseMenuProvider, ShellPlacement } from "./placement";

type AppMenuProps = {
  /** The organization corner, drawn as a 44 px row here. */
  organization?: ReactNode;
  /** The sections, as `SidebarLink`s: the same the sidebar shows. */
  sections: ReactNode;
  /** The account corner, drawn as a 44 px row here. */
  account?: ReactNode;
};

/**
 * Below lg there is no sidebar (design boards 28–30, `.mnav`): a ☰ button at the end of the top bar
 * opens a side panel with the logo and the sections, and the organization, the theme and the account
 * at its foot (design system, N-03), in 44 px rows. A modal dialog: it traps the focus, closes with
 * Escape and gives the focus back to the button.
 */
export function AppMenu({ organization, sections, account }: AppMenuProps) {
  const t = useTranslations("Shell");
  const [open, setOpen] = useState(false);

  // The panel closes when it leaves view: the window grows to lg, where the sidebar is back; the
  // browser goes back or forward, under a layout's frame that stays; or the frame is hidden, as
  // Next.js keeps a page it leaves with its state, and runs its effects' clean-up.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const closeWhenWide = () => {
      if (wide.matches) setOpen(false);
    };
    const close = () => setOpen(false);
    wide.addEventListener("change", closeWhenWide);
    window.addEventListener("popstate", close);
    return () => {
      wide.removeEventListener("change", closeWhenWide);
      window.removeEventListener("popstate", close);
      close();
    };
  }, []);

  // Following a link closes the panel at once.
  function closeOnLink(event: MouseEvent) {
    // Not a link opened in a new tab or window: the page stays, and so does the panel.
    const elsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0;
    if (!elsewhere && event.target instanceof Element && event.target.closest("a[href]")) {
      setOpen(false);
    }
  }

  return (
    <MenuPanel
      open={open}
      onOpenChange={setOpen}
      onClick={closeOnLink}
      triggerClassName="lg:hidden"
    >
      <CloseMenuProvider close={() => setOpen(false)}>
        <MenuRows label={t("sections")} organization={organization} account={account}>
          {sections}
        </MenuRows>
      </CloseMenuProvider>
    </MenuPanel>
  );
}

type MenuPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClick?: (event: MouseEvent) => void;
  triggerClassName?: string;
  children: ReactNode;
};

/** The ☰ button and the side panel it opens, with the logo over what it holds. */
export function MenuPanel({
  open,
  onOpenChange,
  onClick,
  triggerClassName,
  children,
}: MenuPanelProps) {
  const t = useTranslations("Shell");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("openMenu")}
          className={cn("size-11 shrink-0", triggerClassName)}
        >
          <MenuIcon aria-hidden className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent closeLabel={t("closeMenu")} aria-describedby={undefined} onClick={onClick}>
        <div className="flex min-h-11 items-center pe-12">
          <SheetTitle className="sr-only">{t("menu")}</SheetTitle>
          <Logo />
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/** What the ☰ menu holds: the sections, and at its foot the organization, theme and account. */
export function MenuRows({
  label,
  organization,
  account,
  children,
}: Pick<AppMenuProps, "organization" | "account"> & {
  /** The sections' landmark. */
  label: string;
  children: ReactNode;
}) {
  const theme = useTranslations("Theme");
  return (
    <ShellPlacement value="menu">
      <nav aria-label={label}>
        <ul className="flex flex-col gap-0.5">{children}</ul>
      </nav>
      <div className="mt-auto flex flex-col gap-1 border-t pt-3">
        {organization}
        <div className="flex min-h-11 items-center justify-between gap-3 px-3 [&_[role=radio]]:h-11">
          <span aria-hidden className="text-body text-muted-foreground">
            {theme("label")}
          </span>
          <ThemeSwitch />
        </div>
        {account}
      </div>
    </ShellPlacement>
  );
}
