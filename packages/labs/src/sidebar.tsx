"use client"

import {
  createContext,
  useContext,
  useState,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react"
import { ArrowLeft, ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"

import { Button } from "@charlotte-ui/button"
import { cn } from "@charlotte-ui/utils"

/*
 * Layout grid. The panel carries a 10px inset and every row another 12px, so
 * there are exactly two left edges: 10px for surfaces (row pills, the action
 * row) and 22px for content (icons, labels, section headings). Nothing else
 * adds horizontal padding.
 *
 * Rows are pills. Labels sit in the sidebar's own colour and icons are muted,
 * so a row reads by its label; the fills carry hover and selection.
 */
// A pressed row rises so its glass lens blooms over its neighbours.
const ROW_SHELL =
  "relative flex h-9 w-full items-center rounded-full text-sm has-[[data-slot=button-glass]]:z-10 " +
  // Same timing as the gliding pill, so the active fill crossfades with it.
  "transition-[background-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
/**
 * The row's main button, a ghost `Button` so presses get the glass lens. Its
 * content goes in one `ROW_CONTENT` span: `Button` centres its children, so the
 * span fills it and carries the padding.
 */
const ROW_BUTTON =
  "h-full min-w-0 flex-1 rounded-full bg-transparent px-0 has-[>svg]:px-0 text-left font-normal text-inherit " +
  // The gliding pill is the hover fill, and rows don't lift on hover.
  "transform-none! hover:bg-transparent focus-visible:ring-2 focus-visible:ring-sidebar-ring " +
  "[&>[data-slot=button-glass]]:rounded-full"
const ROW_CONTENT = "flex w-full min-w-0 items-center gap-3 px-3"
const ROW_IDLE = "text-sidebar-foreground/80 hover:text-sidebar-foreground"
const ROW_ACTIVE = "bg-sidebar-foreground/[0.09] text-sidebar-foreground"
const ICON_TONE = "[&_svg]:text-muted-foreground"
const HEADING = "flex h-7 items-center gap-1 px-3 text-[13px] font-medium text-muted-foreground"

/**
 * While a row's actions show, its content fades out under them, so whatever
 * fill is behind the row shows through. `--actions-w` is the measured width of
 * the actions and `--fade-from` how far they reach into the content.
 */
const ACTIONS_FADE =
  "[--row-fade:linear-gradient(to_left,transparent_var(--fade-from),black_calc(var(--fade-from)+24px))] " +
  "group-hover/row:[mask-image:var(--row-fade)] group-focus-within/row:[mask-image:var(--row-fade)] " +
  "group-has-[[data-state=open]]/row:[mask-image:var(--row-fade)]"

/** Fades rows out at the top and bottom edges of the scroll area. */
const SCROLL_MASK =
  "[mask-image:linear-gradient(to_bottom,transparent,black_16px,black_calc(100%-32px),transparent)]"

const PANEL_TRANSITION = {
  duration: 0.22,
  ease: [0.32, 0.72, 0, 1],
} as const

const PANEL_VARIANTS = {
  enter: (direction: 1 | -1) => ({ x: direction > 0 ? "100%" : "-100%" }),
  center: { x: 0 },
  exit: (direction: 1 | -1) => ({ x: direction > 0 ? "-100%" : "100%" }),
} as const

type NavSubmenu = {
  /** Heading shown above the sub-menu's own sections. */
  label?: string
  /** Label of the back button. Defaults to `"Back"`. */
  backLabel?: string
  /** Rendered between the back button and the sections, for context cards. */
  header?: ReactNode
  /**
   * Called when the back button is pressed, before the panel pops. Lets a
   * consumer whose panels correspond to routes navigate out in step with the
   * panel, instead of the nav returning to root while the page stays put.
   */
  onBack?: () => void
  sections: NavSection[]
}

type NavItem = {
  /**
   * Identifies the row among its siblings. Defaults to `label`; set it when
   * labels can repeat, such as user-named threads.
   */
  id?: string
  label: string
  /** Omit for list-like rows such as recent threads, where titles need the width. */
  icon?: ComponentType<{ className?: string }>
  /**
   * Marks the current page. An item whose sub-menu, or collapsed children,
   * contain the current page is shown as active too, so the selection stays
   * visible from where the user is looking.
   */
  active?: boolean
  badge?: ReactNode
  /**
   * Controls revealed over the end of the row on hover or focus, such as a
   * "more" button. They overlay the label instead of reserving its width.
   */
  actions?: ReactNode
  /** `"muted"` for secondary links such as "View all". */
  tone?: "default" | "muted"
  /**
   * Renders the row as a link to this URL, through the sidebar's
   * `linkComponent`. It can still open a sub-menu or its children; a click
   * that opens the link elsewhere, such as Cmd-click, leaves the sidebar alone.
   */
  href?: string
  /** Called on click, including when the item also opens a sub-menu or its children. */
  onClick?: () => void
  /** Slides a nested panel in from the right when the item is clicked. Nests to any depth. */
  submenu?: NavSubmenu
  /**
   * Rows shown inline under this one, indented beside a guide line, such as a
   * project's conversations. One level only: children's own `children` are
   * ignored; use `submenu` for anything deeper.
   *
   * Clicking the row runs `onClick` and expands it; the chevron at the end of
   * the row toggles it without navigating.
   */
  children?: NavItem[]
  /** Uncontrolled initial state for `children`. Defaults to collapsed. */
  defaultOpen?: boolean
  /** Controlled state for `children`, with `onOpenChange`. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

type NavSection = {
  label?: string
  /** Renders a divider above the section, for grouping unlabeled sections. */
  separator?: boolean
  /** Makes the heading a toggle that hides the section's items. Needs `label`. */
  collapsible?: boolean
  /** Uncontrolled initial state for a `collapsible` section. Defaults to open. */
  defaultOpen?: boolean
  items: NavItem[]
}

/** Renders `href` rows. Takes anchor props, so a router's link fits as is. */
type LinkComponent = ComponentType<ComponentProps<"a"> & { href: string }>

const LinkContext = createContext<LinkComponent | "a">("a")

/**
 * Whether the sidebar is collapsed to its icon rail, and how a row expands it
 * again when it has more to show than an icon.
 */
const RailContext = createContext<{ collapsed: boolean; expand: () => void }>({
  collapsed: false,
  expand: () => {},
})

/** A rail shows only rows with an icon; the rest have nothing to show there. */
function railItems(items: NavItem[]) {
  return items.filter((item) => item.icon)
}

/** A click the browser handles itself, such as opening the link in a new tab. */
function opensElsewhere(event: MouseEvent) {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
}

function itemKey(item: NavItem): string {
  return item.id ?? item.label
}

function itemContainsActive(item: NavItem): boolean {
  return Boolean(
    item.active ||
      item.children?.some((child) => child.active) ||
      (item.submenu && containsActive(item.submenu.sections))
  )
}

function containsActive(sections: NavSection[]): boolean {
  return sections.some((section) => section.items.some(itemContainsActive))
}

/** Uncontrolled state unless `value` is given, in which case `onChange` owns it. */
function useDisclosure(value: boolean | undefined, initial: boolean, onChange?: (open: boolean) => void) {
  const [own, setOwn] = useState(initial)
  const open = value ?? own
  return [
    open,
    (next: boolean) => {
      if (value === undefined) setOwn(next)
      onChange?.(next)
    },
  ] as const
}

// Clips only while the height animates, so a pressed row's glass lens can
// bloom past the edges once it's open.
const COLLAPSE = {
  initial: { height: 0, opacity: 0, overflow: "hidden" },
  animate: { height: "auto", opacity: 1, overflow: "hidden", transitionEnd: { overflow: "visible" } },
  exit: { height: 0, opacity: 0, overflow: "hidden" },
  transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] },
} as const

/** Expands and collapses its children. */
function Collapse({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion()
  return <motion.div {...(reduced ? {} : COLLAPSE)}>{children}</motion.div>
}

/**
 * Navigation sidebar. It fills its parent's height and, while expanded, the
 * width set by `--sidebar-width` (100% of its parent by default).
 *
 * Collapsed, it narrows to a rail of icons: headings, inline children, actions
 * and rows without an icon are hidden, and each label moves to the row's
 * accessible name and tooltip. A row that has children or a sub-menu expands
 * the sidebar when clicked, then opens as usual.
 */
export function Sidebar({
  sections,
  newLabel,
  onNewClick,
  linkComponent = "a",
  collapsible = false,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  ariaLabel,
  className,
  panelClassName,
}: {
  sections: NavSection[]
  /** Adds an action row pinned to the bottom, such as "New project". */
  newLabel?: string
  onNewClick?: () => void
  /**
   * Renders rows that have an `href`, such as a router's `Link` for
   * client-side navigation. Defaults to a plain `<a>`.
   */
  linkComponent?: LinkComponent | "a"
  /** Adds a row pinned to the bottom that collapses and expands the sidebar. */
  collapsible?: boolean
  /** Controlled collapsed state, with `onCollapsedChange`. Works without `collapsible`. */
  collapsed?: boolean
  /** Uncontrolled initial collapsed state. Defaults to expanded. */
  defaultCollapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  ariaLabel?: string
  className?: string
  /**
   * Classes for the sliding panel, which carries the nav's padding.
   * `className` is applied to the outer nav and cannot reach the panel.
   */
  panelClassName?: string
}) {
  const prefersReducedMotion = useReducedMotion()
  const [collapsed, setCollapsed] = useDisclosure(collapsedProp, defaultCollapsed, onCollapsedChange)
  const [{ path, direction }, setPanel] = useState<{ path: string[]; direction: 1 | -1 }>({
    path: [],
    direction: 1,
  })

  // The open panel is a path of item keys resolved against the live `sections`
  // prop on every render, so prop updates reach panels that are already open. A
  // path that no longer resolves falls back to its nearest valid ancestor.
  const trail: { key: string; submenu: NavSubmenu }[] = []
  let panelSections = sections

  for (const key of path) {
    const item = panelSections.flatMap((section) => section.items).find((it) => itemKey(it) === key)

    if (!item?.submenu) break

    trail.push({ key, submenu: item.submenu })
    panelSections = item.submenu.sections
  }

  const current = trail.at(-1)
  const panelKey = ["root", ...trail.map((entry) => entry.key)].join("/")

  function openSubmenu(key: string) {
    setPanel({ path: [...trail.map((entry) => entry.key), key], direction: 1 })
  }

  function goBack() {
    current?.submenu.onBack?.()
    setPanel({ path: trail.slice(0, -1).map((entry) => entry.key), direction: -1 })
  }

  return (
    <LinkContext.Provider value={linkComponent}>
      <RailContext.Provider value={{ collapsed, expand: () => setCollapsed(false) }}>
        <nav
          aria-label={ariaLabel}
          data-collapsed={collapsed}
          className={cn(
            "flex h-full flex-col bg-sidebar text-sidebar-foreground",
            // 60px puts the rail's icons on its centre line: 10px panel inset + 12px row padding + 8px.
            collapsed ? "w-15" : "w-(--sidebar-width,100%)",
            "transition-[width] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            className
          )}
        >
          {/* `overflow-clip`, not `overflow-hidden`: focusing a button on the outgoing
              panel would otherwise scroll it sideways and leave the panel offset. */}
          <div className="relative min-h-0 flex-1 overflow-clip">
            <AnimatePresence custom={direction} initial={false} mode="popLayout">
              <motion.div
                key={panelKey}
                custom={direction}
                variants={prefersReducedMotion ? undefined : PANEL_VARIANTS}
                initial={prefersReducedMotion ? false : "enter"}
                animate={prefersReducedMotion ? undefined : "center"}
                exit={prefersReducedMotion ? undefined : "exit"}
                transition={PANEL_TRANSITION}
                className={cn(
                  "absolute inset-0 overflow-y-auto overscroll-contain px-2.5 pt-3 pb-8",
                  "[scrollbar-width:thin] [scrollbar-color:var(--sidebar-border)_transparent]",
                  SCROLL_MASK,
                  panelClassName
                )}
              >
                <div ref={followHover} className="relative flex flex-col gap-5">
                  {/* The one moving indicator: a pill that glides to the row under
                      the pointer or keyboard focus. The active row has its own
                      fill, so the pill hides over it and labels never shift. */}
                  <div
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute top-0 left-0 rounded-full bg-sidebar-foreground/[0.055] opacity-0",
                      "transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:transition-[translate,width,height,opacity]"
                    )}
                  />
                  {current ? (
                    <div className="flex flex-col gap-2">
                      <div data-sidebar-row="" className={cn(ROW_SHELL, ROW_IDLE, ICON_TONE)}>
                        <Button
                          variant="ghost"
                          onClick={goBack}
                          aria-label={collapsed ? (current.submenu.backLabel ?? "Back") : undefined}
                          title={collapsed ? (current.submenu.backLabel ?? "Back") : undefined}
                          className={ROW_BUTTON}
                        >
                          <span className={ROW_CONTENT}>
                            <ArrowLeft />
                            {collapsed ? null : (
                              <span className="truncate">{current.submenu.backLabel ?? "Back"}</span>
                            )}
                          </span>
                        </Button>
                      </div>
                      {collapsed ? null : current.submenu.header}
                      {current.submenu.label && !collapsed ? (
                        // Sits on the sections below like their own headings, across the gap.
                        <div className={cn(HEADING, "mt-3 -mb-5")}>{current.submenu.label}</div>
                      ) : null}
                    </div>
                  ) : null}
                  <NavSections onOpenSubmenu={openSubmenu} sections={panelSections} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {newLabel || collapsible ? (
            <div className={cn("flex flex-col gap-1 px-2.5 pt-1 pb-2.5", panelClassName)}>
              {newLabel ? (
                // The one raised surface: Charlotte's outline pill.
                <Button
                  variant="outline"
                  fullWidth
                  onClick={onNewClick}
                  aria-label={collapsed ? newLabel : undefined}
                  title={collapsed ? newLabel : undefined}
                  className="h-9 px-0 font-normal has-[>svg]:px-0"
                >
                  <span className={ROW_CONTENT}>
                    <Plus className="text-muted-foreground" />
                    {collapsed ? null : <span className="truncate">{newLabel}</span>}
                  </span>
                </Button>
              ) : null}
              {collapsible ? (
                // Outside the gliding pill's area, so it carries its own hover fill.
                <div className={cn(ROW_SHELL, ROW_IDLE, ICON_TONE, "hover:bg-sidebar-foreground/[0.055]")}>
                  <Button
                    variant="ghost"
                    onClick={() => setCollapsed(!collapsed)}
                    aria-expanded={!collapsed}
                    aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    title={collapsed ? "Expand sidebar" : undefined}
                    className={ROW_BUTTON}
                  >
                    <span className={ROW_CONTENT}>
                      {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                      {collapsed ? null : <span className="truncate">Collapse</span>}
                    </span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </nav>
      </RailContext.Provider>
    </LinkContext.Provider>
  )
}

function NavSections({
  onOpenSubmenu,
  sections,
}: {
  onOpenSubmenu: (key: string) => void
  sections: NavSection[]
}) {
  const { collapsed } = useContext(RailContext)
  const shown = collapsed ? sections.filter((section) => railItems(section.items).length > 0) : sections

  return (
    <>
      {shown.map((section, index) => (
        <NavSectionBlock
          key={section.label ?? section.items.map(itemKey).join("-")}
          section={section}
          first={index === 0}
          onOpenSubmenu={onOpenSubmenu}
        />
      ))}
    </>
  )
}

function NavSectionBlock({
  section,
  first,
  onOpenSubmenu,
}: {
  section: NavSection
  first: boolean
  onOpenSubmenu: (key: string) => void
}) {
  const { collapsed } = useContext(RailContext)
  // The rail drops headings, so a closed section's items show there too.
  const collapsible = Boolean(section.collapsible && section.label) && !collapsed
  const [open, setOpen] = useDisclosure(undefined, section.defaultOpen ?? true)

  const items = (
    <div className="flex flex-col gap-0.5">
      {(collapsed ? railItems(section.items) : section.items).map((item) => (
        <NavRow key={itemKey(item)} item={item} onOpenSubmenu={onOpenSubmenu} />
      ))}
    </div>
  )

  return (
    <div className={cn(section.separator && !first && "-mt-2.5 border-t border-sidebar-border pt-2.5")}>
      {section.label && !collapsed ? (
        collapsible ? (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className={cn(
              HEADING,
              "mb-0.5 w-full rounded-full outline-none transition-colors hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            )}
          >
            {section.label}
            <ChevronDown
              className={cn("ml-auto size-3.5 transition-transform", !open && "-rotate-90")}
              aria-hidden
            />
          </button>
        ) : (
          <div className={cn(HEADING, "mb-0.5")}>{section.label}</div>
        )
      ) : null}
      {collapsible ? (
        <AnimatePresence initial={false}>
          {open ? (
            <Collapse>{items}</Collapse>
          ) : null}
        </AnimatePresence>
      ) : (
        items
      )}
    </div>
  )
}

function NavRow({
  item,
  onOpenSubmenu,
  nested = false,
}: {
  item: NavItem
  onOpenSubmenu: (key: string) => void
  nested?: boolean
}) {
  const { collapsed, expand } = useContext(RailContext)
  const children = nested ? undefined : item.children
  const [open, setOpen] = useDisclosure(item.open, item.defaultOpen ?? false, item.onOpenChange)
  const Icon = item.icon
  // While its children are showing, the child carries the fill, not the parent.
  // The rail hides children, so there the parent carries it.
  const active = open && children && !collapsed ? Boolean(item.active) : itemContainsActive(item)
  const muted = item.tone === "muted"
  const Link = useContext(LinkContext)

  if (collapsed) {
    const railContent = (
      <span className={ROW_CONTENT}>{Icon ? <Icon /> : null}</span>
    )
    return (
      <div
        data-sidebar-row=""
        data-active={active}
        className={cn(ROW_SHELL, ICON_TONE, active ? ROW_ACTIVE : ROW_IDLE)}
      >
        <Button
          variant="ghost"
          asChild={item.href !== undefined}
          onClick={(event) => {
            if (item.href !== undefined && opensElsewhere(event)) return
            item.onClick?.()
            // What it opens needs the width, so expand first.
            if (item.submenu || children) expand()
            if (item.submenu) onOpenSubmenu(itemKey(item))
            if (children && !open) setOpen(true)
          }}
          aria-current={item.active ? "page" : undefined}
          aria-label={item.label}
          title={item.label}
          className={ROW_BUTTON}
        >
          {item.href !== undefined ? <Link href={item.href}>{railContent}</Link> : railContent}
        </Button>
      </div>
    )
  }

  const content = (
    <span
      className={cn(ROW_CONTENT, children && "pr-0", item.actions && ACTIONS_FADE)}
      // The content ends 12px short of the actions' edge unless the chevron follows it.
      style={{ "--fade-from": `max(0px, var(--actions-w, 0px) - ${children ? 0 : 12}px)` } as CSSProperties}
    >
      {Icon ? <Icon /> : null}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge}
      {item.submenu ? <ChevronRight className="size-3.5!" /> : null}
    </span>
  )

  return (
    <>
      <div
        data-sidebar-row=""
        data-active={active}
        className={cn(
          "group/row",
          ROW_SHELL,
          ICON_TONE,
          active ? ROW_ACTIVE : muted ? "text-muted-foreground hover:text-sidebar-foreground" : ROW_IDLE
        )}
      >
        {/* A link row is the same ghost `Button` rendered as the link. */}
        <Button
          variant="ghost"
          asChild={item.href !== undefined}
          onClick={(event) => {
            if (item.href !== undefined && opensElsewhere(event)) return
            item.onClick?.()
            if (item.submenu) onOpenSubmenu(itemKey(item))
            if (children && !open) setOpen(true)
          }}
          aria-current={item.active ? "page" : undefined}
          aria-haspopup={item.submenu ? "menu" : undefined}
          className={ROW_BUTTON}
        >
          {item.href !== undefined ? <Link href={item.href}>{content}</Link> : content}
        </Button>

        {/* The trailing chevron toggles the children without navigating. */}
        {children ? (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} ${item.label}`}
            className="relative grid h-full w-9 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <ChevronDown className={cn("size-3.5 transition-transform", !open && "-rotate-90")} />
          </button>
        ) : null}

        {item.actions ? (
          <div
            ref={measureActions}
            className={cn(
              "absolute inset-y-0 flex items-center gap-0.5 pr-1.5",
              // Leave the chevron uncovered so the row can still collapse.
              children ? "right-9" : "right-0",
              "opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100",
              "[&_button]:grid [&_button]:size-6 [&_button]:place-items-center [&_button]:rounded-full [&_button]:text-muted-foreground",
              "[&_button:hover]:bg-sidebar-foreground/10 [&_button:hover]:text-sidebar-foreground"
            )}
          >
            {item.actions}
          </div>
        ) : null}
      </div>

      {children ? (
        <AnimatePresence initial={false}>
          {open ? (
            <Collapse>
              {/* Children start at the parent's label edge; the guide runs
                  under the parent's icon. Without an icon they indent by 16px. */}
              <div className={cn("relative flex flex-col gap-0.5 pt-0.5", Icon ? "pl-7" : "pl-4")}>
                <span
                  aria-hidden
                  className={cn("absolute inset-y-1 w-px bg-sidebar-border", Icon ? "left-5" : "left-2")}
                />
                {children.map((child) => (
                  <NavRow key={itemKey(child)} item={child} onOpenSubmenu={onOpenSubmenu} nested />
                ))}
              </div>
            </Collapse>
          ) : null}
        </AnimatePresence>
      ) : null}
    </>
  )
}

/** Publishes the actions' width on the row as `--actions-w`, for `ACTIONS_FADE`. */
function measureActions(actions: HTMLDivElement | null) {
  const row = actions?.parentElement
  if (!actions || !row) return
  const observer = new ResizeObserver(() => {
    row.style.setProperty("--actions-w", `${actions.offsetWidth}px`)
  })
  observer.observe(actions)
  return () => observer.disconnect()
}

/**
 * Glides the area's first child, an absolutely positioned block, to the row
 * under the mouse or keyboard focus, and hides it over the active row. Rows
 * are marked with `data-sidebar-row`, so buttons inside a row, such as its
 * chevron or actions, keep the block on the row.
 */
function followHover(area: HTMLDivElement | null) {
  const block = area?.firstElementChild
  if (!area || !(block instanceof HTMLElement)) return
  let current: Element | null = null

  const show = (row: Element | null) => {
    if (row === current) return
    // Glide between rows; appear in place when coming from outside.
    block.style.transitionProperty = current ? "" : "opacity"
    current = row
    if (!row) {
      block.style.opacity = "0"
      return
    }

    const rect = row.getBoundingClientRect()
    const origin = area.getBoundingClientRect()
    block.style.translate = `${rect.left - origin.left}px ${rect.top - origin.top}px`
    block.style.width = `${rect.width}px`
    block.style.height = `${rect.height}px`
    block.style.opacity = row.matches("[data-active=true]") ? "0" : "1"
  }
  const rowOf = (target: EventTarget | null) =>
    target instanceof Element ? target.closest("[data-sidebar-row]") : null

  const controller = new AbortController()
  const { signal } = controller
  area.addEventListener(
    "pointerover",
    (event) => {
      const row = rowOf(event.target)
      // Hold the position over headings and gaps.
      if (row && event.pointerType === "mouse") show(row)
    },
    { signal }
  )
  area.addEventListener("pointerleave", () => show(null), { signal })
  area.addEventListener(
    "focusin",
    (event) => {
      if (event.target instanceof Element && event.target.matches(":focus-visible")) {
        show(rowOf(event.target))
      }
    },
    { signal }
  )
  area.addEventListener(
    "focusout",
    () => {
      if (!area.matches(":hover")) show(null)
    },
    { signal }
  )
  // A click can make the row under the pointer active, so measure it again
  // once React has rendered the change.
  area.addEventListener(
    "click",
    () => {
      const row = current
      current = null
      requestAnimationFrame(() => {
        if (row?.isConnected) show(row)
      })
    },
    { signal }
  )
  return () => controller.abort()
}

export type { NavItem as SidebarItem, NavSection as SidebarSection, NavSubmenu as SidebarSubmenu }
