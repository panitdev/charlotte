"use client"

import { useMemo, type ReactNode } from "react"
import { SidebarIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type * as PageTree from "fumadocs-core/page-tree"
import {
  SidebarCollapseTrigger,
  SidebarContent,
  SidebarDrawerContent,
  SidebarDrawerOverlay,
  SidebarTrigger,
} from "fumadocs-ui/components/sidebar/base"
import { buttonVariants } from "fumadocs-ui/components/ui/button"
import { useTreeContext } from "fumadocs-ui/contexts/tree"
import { useDocsLayout, type DocsSlots } from "fumadocs-ui/layouts/docs"
import {
  SidebarProvider,
  SidebarTrigger as DocsSidebarTrigger,
  useSidebar,
  type SidebarProps,
} from "fumadocs-ui/layouts/docs/slots/sidebar"

import { Sidebar, type SidebarItem, type SidebarSection } from "@charlotte-ui/labs/sidebar"
import { cn } from "@charlotte-ui/utils"

/**
 * Fumadocs' docs sidebar with the page tree drawn by Charlotte's `Sidebar`.
 * The shell (sticky desktop aside, hover-to-peek when collapsed, mobile
 * drawer) is rebuilt from Fumadocs' parts, so its provider and triggers keep
 * working unchanged.
 */
export const sidebarSlot: DocsSlots["sidebar"] = {
  provider: SidebarProvider,
  root: DocsSidebar,
  trigger: DocsSidebarTrigger,
  useSidebar,
}

const ICON_BUTTON = buttonVariants({ variant: "ghost", size: "icon-sm" })

function DocsSidebar({ banner, footer, collapsible = true, className }: SidebarProps) {
  const { menuItems, slots, props } = useDocsLayout()
  const iconLinks = menuItems.filter((item) => item.type === "icon")

  const iconRow = iconLinks.map((item, i) => (
    <a
      key={i}
      href={item.url}
      aria-label={item.label}
      target={item.external === false ? undefined : "_blank"}
      rel="noreferrer noopener"
      className={ICON_BUTTON}
    >
      {item.icon}
    </a>
  ))

  return (
    <>
      <SidebarContent>
        {({ collapsed, hovered, ref, ...pointer }) => (
          <>
            <div
              data-sidebar-placeholder=""
              className="pointer-events-none sticky top-(--fd-docs-row-1) z-20 h-[calc(var(--fd-docs-height)-var(--fd-docs-row-1))] [grid-area:sidebar] *:pointer-events-auto max-md:hidden md:layout:[--fd-sidebar-width:268px]"
            >
              {collapsed ? <div className="absolute inset-y-0 inset-s-0 w-4" {...pointer} /> : null}
              <aside
                id="nd-sidebar"
                ref={ref as React.RefObject<HTMLElement>}
                data-collapsed={collapsed}
                data-hovered={collapsed && hovered}
                inert={collapsed && !hovered}
                {...pointer}
                className={cn(
                  "absolute inset-y-0 inset-s-0 flex w-full flex-col items-end border-e bg-sidebar text-sm duration-250 *:w-(--fd-sidebar-width)",
                  "transition-[width,inset-block,translate,background-color]",
                  collapsed && [
                    "inset-y-2 w-(--fd-sidebar-width) rounded-xl border",
                    hovered ? "translate-x-2 shadow-lg rtl:-translate-x-2" : "-translate-x-(--fd-sidebar-width) rtl:translate-x-full",
                  ],
                  className
                )}
              >
                <div className="flex flex-col gap-3 p-4 pb-2">
                  <div className="flex">
                    {slots.navTitle ? (
                      <slots.navTitle className="me-auto inline-flex items-center gap-2.5 text-[0.9375rem] font-medium" />
                    ) : null}
                    {props.nav?.children}
                    {collapsible ? (
                      <SidebarCollapseTrigger className={cn(ICON_BUTTON, "mb-auto text-fd-muted-foreground")}>
                        <SidebarIcon />
                      </SidebarCollapseTrigger>
                    ) : null}
                  </div>
                  {slots.searchTrigger ? <slots.searchTrigger.full hideIfDisabled /> : null}
                  {banner}
                </div>
                <PageNav />
                <div className="flex flex-col p-4 pt-2">
                  <div className="flex items-center rounded-full border bg-fd-secondary/50 p-0.5 text-fd-muted-foreground empty:hidden">
                    {iconRow}
                    {slots.themeSwitch ? (
                      <slots.themeSwitch className="ms-auto rounded-full border-y-0 border-e-0 px-1 py-0 *:rounded-full" />
                    ) : null}
                  </div>
                  {footer}
                </div>
              </aside>
            </div>
            {/* Shown while collapsed, to expand the sidebar again. */}
            <div
              data-sidebar-panel=""
              inert={!collapsed || hovered}
              className={cn(
                "fixed inset-s-4 top-[calc(--spacing(4)+var(--fd-docs-row-3))] z-10 flex rounded-xl border bg-fd-muted p-0.5 text-fd-muted-foreground shadow-lg transition-opacity",
                (!collapsed || hovered) && "pointer-events-none opacity-0"
              )}
            >
              <SidebarCollapseTrigger className={cn(ICON_BUTTON, "rounded-lg")}>
                <SidebarIcon />
              </SidebarCollapseTrigger>
              {slots.searchTrigger ? <slots.searchTrigger.sm className="rounded-lg" hideIfDisabled /> : null}
            </div>
          </>
        )}
      </SidebarContent>

      <SidebarDrawerOverlay className="fixed inset-0 z-40 backdrop-blur-xs data-[state=closed]:animate-fd-fade-out data-[state=open]:animate-fd-fade-in" />
      <SidebarDrawerContent className="fixed inset-y-0 inset-e-0 z-40 flex w-[85%] max-w-[380px] flex-col border-s bg-sidebar text-[0.9375rem] shadow-lg data-[state=closed]:animate-fd-sidebar-out data-[state=open]:animate-fd-sidebar-in">
        <div className="flex flex-col gap-3 p-4 pb-2">
          <div className="flex items-center gap-1.5 text-fd-muted-foreground">
            <div className="flex flex-1">{iconRow}</div>
            {slots.themeSwitch ? <slots.themeSwitch className="p-0" /> : null}
            <SidebarTrigger className={cn(ICON_BUTTON, "p-2")}>
              <SidebarIcon />
            </SidebarTrigger>
          </div>
          {banner}
        </div>
        <PageNav />
        {footer ? <div className="flex flex-col border-t p-4 pt-2">{footer}</div> : null}
      </SidebarDrawerContent>
    </>
  )
}

/** The page tree as Charlotte sidebar sections, with the current page active. */
function PageNav() {
  const { root } = useTreeContext()
  const pathname = normalize(usePathname())
  const sections = useMemo(() => toSections(root.children, pathname), [root, pathname])

  return (
    <div className="min-h-0 flex-1">
      <Sidebar sections={sections} linkComponent={Link} ariaLabel="Docs" className="bg-transparent" />
    </div>
  )
}

function normalize(path: string) {
  return path.length > 1 ? path.replace(/\/+$/, "") : path
}

/** Separators start a new labelled section; everything else is an item in the current one. */
function toSections(nodes: PageTree.Node[], pathname: string): SidebarSection[] {
  const sections: SidebarSection[] = [{ items: [] }]

  for (const node of nodes) {
    if (node.type === "separator") {
      sections.push({ label: text(node.name), items: [] })
      continue
    }
    sections.at(-1)!.items.push(toItem(node, pathname, 0))
  }

  return sections.filter((section) => section.items.length > 0)
}

/** Top-level folders expand inline; deeper ones, which inline rows can't nest, slide in as sub-menus. */
function toItem(node: PageTree.Item | PageTree.Folder, pathname: string, depth: number): SidebarItem {
  if (node.type === "page") {
    return {
      id: node.$id ?? node.url,
      label: text(node.name),
      href: node.url,
      active: normalize(node.url) === pathname,
    }
  }

  const label = text(node.name)
  const index = node.index
  const base = {
    id: node.$id ?? label,
    label,
    href: index?.url,
    active: index ? normalize(index.url) === pathname : false,
  }

  if (depth === 0 && node.children.every((child) => child.type === "page")) {
    const children = node.children.map((child) => toItem(child as PageTree.Item, pathname, 1))
    return {
      ...base,
      children,
      defaultOpen: node.defaultOpen ?? children.some((child) => child.active),
    }
  }

  return {
    ...base,
    submenu: {
      label,
      backLabel: "Back",
      sections: toSections(node.children, pathname),
    },
  }
}

function text(name: ReactNode): string {
  return typeof name === "string" || typeof name === "number" ? String(name) : ""
}
