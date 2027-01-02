"use client"

import * as React from "react"
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion"
import { Tabs as TabsPrimitive } from "radix-ui"

import { cn } from "@charlotte-ui/utils"

/** Indicator slide — firm, barely any overshoot (matches the switch thumb). */
const SETTLE = { type: "spring", stiffness: 520, damping: 34, mass: 0.9 } as const
/** Lens bloom — looser, so it wobbles a little like a droplet. */
const BLOOM = { type: "spring", stiffness: 420, damping: 22, mass: 0.7 } as const
const STRETCH = { stiffness: 600, damping: 30 } as const
/** The lens is the thumb's own pill, grown by this many px on every side. */
const BLOOM_PX = 5
const LENS_FADE_OUT_MS = 280
/** How long the lens stays up when the tab changes without a press on the thumb. */
const FLASH_MS = 240
/** Pointer travel before a press on the thumb becomes a drag. */
const DRAG_THRESHOLD = 3
/** Neighbour kept visible beside the active tab, and the drag auto-scroll zone. */
const SCROLL_EDGE = 28
const MAX_SCROLL_STEP = 9

/** `--glass` tones the highlights down in dark mode, where the label is light. */
const GLASS_STYLE: React.CSSProperties = {
  background:
    "radial-gradient(120% 90% at 30% 15%, rgb(255 255 255 / calc(0.45 * var(--glass))), rgb(255 255 255 / calc(0.06 * var(--glass))) 55%, rgb(255 255 255 / calc(0.12 * var(--glass))))",
  backdropFilter: "blur(2px) saturate(1.8) brightness(1.08)",
  WebkitBackdropFilter: "blur(2px) saturate(1.8) brightness(1.08)",
  boxShadow: [
    "inset 0 0 0 0.5px rgb(255 255 255 / calc(0.7 * var(--glass)))",
    "inset 1px 1.5px 0.5px -0.5px rgb(255 255 255 / calc(0.85 * var(--glass)))",
    "inset -1px -1.5px 0.5px -0.5px rgb(255 255 255 / calc(0.45 * var(--glass)))",
    "inset 0 -3px 5px -3px rgba(0,0,0,0.12)",
    "0 3px 10px rgba(0,0,0,0.16)",
    "0 0.5px 2px rgba(0,0,0,0.08)",
  ].join(", "),
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)

type TabsContextValue = {
  value: string
  setValue: (value: string) => void
  orientation: "horizontal" | "vertical"
}

const TabsContext = React.createContext<TabsContextValue | null>(null)

function useTabs() {
  const context = React.useContext(TabsContext)
  if (!context) throw new Error("TabsList must be used within Tabs")
  return context
}

/** Drop-in replacement for the shadcn `Tabs`. Takes every Radix Tabs prop. */
function Tabs({
  className,
  value: valueProp,
  defaultValue,
  onValueChange,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  // Radix stays controlled, so a drag in the list can select a tab.
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue ?? "")
  const isControlled = valueProp !== undefined
  const value = isControlled ? valueProp : uncontrolled
  const setValue = (next: string) => {
    if (!isControlled) setUncontrolled(next)
    onValueChange?.(next)
  }

  return (
    <TabsContext.Provider value={{ value, setValue, orientation }}>
      <TabsPrimitive.Root
        data-slot="tabs"
        {...props}
        value={value}
        onValueChange={setValue}
        orientation={orientation}
        className={cn("flex min-w-0 gap-3 data-[orientation=horizontal]:flex-col", className)}
      />
    </TabsContext.Provider>
  )
}

/** A tab's place along the list, in the list's own (scrolled) coordinates. */
type Span = { start: number; size: number }

const center = (span: Span) => span.start + span.size / 2

const tabsIn = (list: HTMLElement) =>
  Array.from(list.querySelectorAll<HTMLElement>("[data-slot=tabs-trigger]"))

const isActive = (tab: HTMLElement) => tab.dataset.state === "active"

/**
 * The row of tabs, with one indicator that springs between them.
 *
 * - `pill`: a muted track with a raised thumb. Pressing the thumb blooms it
 *   into a clear glass lens under the labels; dragging it slides it across the
 *   tabs, and releasing selects the nearest enabled one. Changing tab any other
 *   way flashes the lens while the thumb slides.
 * - `underline`: a hairline with a sliding bar, no glass and no drag. Vertical
 *   tabs always use it.
 *
 * A list that runs out of room scrolls and keeps the active tab in view.
 * The lens (and its backdrop-filter) is mounted only while it is visible.
 * Positions are physical, so RTL needs no mirroring. Honours
 * `prefers-reduced-motion`: no lens, no stretch, instant moves.
 *
 * `className` and `ref` go to the tab list itself. It sits in a plain wrapper,
 * which lets the lens grow past the edges of a list that clips its overflow.
 */
function TabsList({
  className,
  variant: variantProp = "pill",
  size = "default",
  fullWidth = false,
  children,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onClickCapture,
  onKeyDownCapture,
  onBlur,
  onScroll,
  ...props
}: Omit<React.ComponentProps<typeof TabsPrimitive.List>, "asChild"> & {
  variant?: "pill" | "underline"
  size?: "default" | "sm"
  /** Fills the container, sharing the width equally between the tabs. */
  fullWidth?: boolean
}) {
  const { value, setValue, orientation } = useTabs()
  const reduceMotion = useReducedMotion() ?? false
  const vertical = orientation === "vertical"
  const variant = vertical ? "underline" : variantProp
  const pill = variant === "pill"

  const wrapperRef = React.useRef<HTMLDivElement>(null)
  const getList = () => wrapperRef.current?.firstElementChild as HTMLElement | null

  /* ---------- indicator ---------- */
  const start = useMotionValue(0)
  const extent = useMotionValue(0)
  // False until measured: the active trigger draws its own indicator, so
  // server-rendered tabs look right before hydration.
  const [measured, setMeasured] = React.useState(false)
  const target = React.useRef<Span | null>(null)
  const lastValue = React.useRef(value)

  const velocity = useVelocity(start)
  const scaleX = useSpring(
    useTransform(velocity, [-1600, 0, 1600], [1.1, 1, 1.1], { clamp: true }),
    STRETCH
  )
  const scaleY = useTransform(scaleX, (s) => 1 / Math.sqrt(s))

  const spanOf = (tab: HTMLElement): Span =>
    vertical
      ? { start: tab.offsetTop, size: tab.offsetHeight }
      : { start: tab.offsetLeft, size: tab.offsetWidth }

  const moveTo = (span: Span, spring: boolean) => {
    target.current = span
    if (spring && !reduceMotion) {
      animate(start, span.start, SETTLE)
      animate(extent, span.size, SETTLE)
    } else {
      start.jump(span.start)
      extent.jump(span.size)
    }
  }

  const reveal = (list: HTMLElement, span: Span, smooth: boolean) => {
    const view = vertical ? list.clientHeight : list.clientWidth
    const scroll = vertical ? list.scrollTop : list.scrollLeft
    const room = Math.max(0, Math.min(SCROLL_EDGE, (view - span.size) / 2))
    const next = clamp(scroll, span.start + span.size + room - view, span.start - room)
    if (next === scroll) return
    list.scrollTo({
      [vertical ? "top" : "left"]: next,
      behavior: smooth && !reduceMotion ? "smooth" : "instant",
    })
  }

  /** Puts the indicator on the active tab, if it isn't there already. */
  const sync = () => {
    const list = getList()
    if (!list || drag.current) return
    updateFrame(list)
    const tab = tabsIn(list).find(isActive)
    if (!tab) {
      target.current = null
      setMeasured(false)
      return
    }
    const span = spanOf(tab)
    const from = target.current
    const changed = lastValue.current !== value
    lastValue.current = value
    setMeasured(true)
    if (from && !changed && from.start === span.start && from.size === span.size) return
    // A new selection slides; a change of layout is followed at once, unless it
    // lands mid-slide.
    moveTo(span, from !== null && (changed || start.isAnimating()))
    if (changed || !from) reveal(list, span, from !== null)
    if (from && changed && !lensUp.current) {
      showLens()
      hideLens(FLASH_MS)
    }
  }

  /* ---------- Liquid Glass lens ---------- */
  // The lens lives outside the scrolling list, so it needs the list's box and
  // scroll offset to sit over the thumb.
  const frame = useMotionValue({ left: 0, top: 0, width: 0, height: 0 })
  const scrolled = useMotionValue(0)
  const grow = useMotionValue(0)
  const mix = useMotionValue(0) // 0 = solid pill, 1 = glass
  const solidOpacity = useTransform(mix, (m) => 1 - m)
  const padding = size === "sm" ? 3 : 4
  const glassX = useTransform(() => {
    const { left, width } = frame.get()
    const x = start.get() - scrolled.get()
    // Hold it at the edge while the list scrolls a far tab into view.
    return left + clamp(x, -BLOOM_PX, Math.max(0, width - extent.get()) + BLOOM_PX) - grow.get()
  })
  const glassWidth = useTransform(() => extent.get() + grow.get() * 2)
  const glassY = useTransform(() => frame.get().top + padding - grow.get())
  const glassHeight = useTransform(() => frame.get().height - padding * 2 + grow.get() * 2)

  const updateFrame = (list: HTMLElement) => {
    frame.set({
      left: list.offsetLeft + list.clientLeft,
      top: list.offsetTop + list.clientTop,
      width: list.clientWidth,
      height: list.clientHeight,
    })
    scrolled.set(list.scrollLeft)
  }

  const [glass, setGlass] = React.useState(false)
  const lensUp = React.useRef(false)
  const lensTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const glassTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const showLens = () => {
    if (!pill || reduceMotion) return
    clearTimeout(lensTimer.current)
    clearTimeout(glassTimer.current)
    lensUp.current = true
    setGlass(true)
    animate(grow, BLOOM_PX, BLOOM)
    animate(mix, 1, { duration: 0.12, ease: "easeOut" })
  }
  const hideLens = (delay: number) => {
    if (!lensUp.current) return
    clearTimeout(lensTimer.current)
    lensTimer.current = setTimeout(() => {
      lensUp.current = false
      animate(grow, 0, BLOOM)
      animate(mix, 0, { duration: 0.22, ease: "easeOut" })
      glassTimer.current = setTimeout(() => setGlass(false), LENS_FADE_OUT_MS)
    }, delay)
  }

  /* ---------- drag ---------- */
  const drag = React.useRef<{
    pointerId: number
    startX: number
    x: number
    /** Centre of the thumb when the press began, and the scroll offset then. */
    origin: number
    scroll: number
    /** Scroll range at rest. A thumb dragged past the end would widen it. */
    range: [min: number, max: number]
    moved: boolean
    raf: number
  } | null>(null)
  const suppressClick = React.useRef(false)

  const dragCenter = (list: HTMLElement) => {
    const d = drag.current!
    return d.origin + (d.x - d.startX) + (list.scrollLeft - d.scroll)
  }

  /** Puts the thumb under the pointer, as wide as the tabs it is between. */
  const follow = (list: HTMLElement) => {
    const tabs = tabsIn(list)
    const spans = tabs.map(spanOf).sort((a, b) => a.start - b.start)
    const enabled = tabs
      .filter((tab) => !("disabled" in tab.dataset))
      .map((tab) => center(spanOf(tab)))
    if (enabled.length === 0) return
    const raw = dragCenter(list)
    const inside = clamp(raw, Math.min(...enabled), Math.max(...enabled))
    const at = inside + (raw - inside) * 0.12 // rubber band past the ends

    const after = spans.findIndex((span) => center(span) >= inside)
    const b = spans[after === -1 ? spans.length - 1 : after]
    const a = spans[Math.max(0, after - 1)]
    const gap = center(b) - center(a)
    const t = gap > 0 ? clamp((inside - center(a)) / gap, 0, 1) : 1
    const width = a.size + (b.size - a.size) * t
    extent.set(width)
    start.set(at - width / 2)
  }

  /** While a drag is held near an edge of an overflowing list, keep scrolling. */
  const autoScroll = () => {
    const d = drag.current
    const list = getList()
    if (!d || !list) return
    const box = list.getBoundingClientRect()
    const past =
      Math.min(0, d.x - (box.left + SCROLL_EDGE)) + Math.max(0, d.x - (box.right - SCROLL_EDGE))
    if (past !== 0) {
      const before = list.scrollLeft
      const step = clamp(past / 3, -MAX_SCROLL_STEP, MAX_SCROLL_STEP)
      list.scrollLeft = clamp(before + step, ...d.range)
      if (list.scrollLeft !== before) follow(list)
    }
    d.raf = requestAnimationFrame(autoScroll)
  }

  const endDrag = (select: boolean) => {
    const d = drag.current
    const list = getList()
    if (!d) return
    cancelAnimationFrame(d.raf)
    const at = d.moved && list ? dragCenter(list) : 0
    drag.current = null
    hideLens(d.moved ? 90 : 160)
    if (!d.moved || !list) return

    if (select) {
      // The click that follows belongs to the drag, not to the tab.
      suppressClick.current = true
      setTimeout(() => (suppressClick.current = false), 0)
      const distance = (tab: HTMLElement) => Math.abs(center(spanOf(tab)) - at)
      const nearest = tabsIn(list)
        .filter((tab) => !("disabled" in tab.dataset))
        .reduce<HTMLElement | null>(
          (best, tab) => (best && distance(best) <= distance(tab) ? best : tab),
          null
        )
      const next = nearest?.dataset.value
      if (next !== undefined && next !== value) setValue(next)
    }
    // Once that has rendered, go to whichever tab is active: a controlled
    // parent may have kept the old one.
    requestAnimationFrame(() => {
      const tab = tabsIn(list).find(isActive)
      if (!tab || drag.current) return
      const span = spanOf(tab)
      moveTo(span, true)
      reveal(list, span, true)
      if (list.contains(document.activeElement)) tab.focus({ preventScroll: true })
    })
  }

  // Radix focuses a pressed tab from script, which browsers treat as
  // `:focus-visible`. Remember the press so that only the keyboard shows a ring.
  const [pressed, setPressed] = React.useState(false)

  /* ---------- keeping up with layout ---------- */
  const syncRef = React.useRef(sync)
  const observer = React.useRef<ResizeObserver | null>(null)
  const observed = React.useRef(new Set<Element>())

  React.useLayoutEffect(() => {
    syncRef.current = sync
    sync()
  })

  React.useEffect(() => {
    observer.current = new ResizeObserver(() => syncRef.current())
    return () => {
      observer.current?.disconnect()
      observer.current = null
      observed.current = new Set()
      if (drag.current) cancelAnimationFrame(drag.current.raf)
      drag.current = null
      clearTimeout(lensTimer.current)
      clearTimeout(glassTimer.current)
    }
  }, [])

  // Tabs can come and go, so watch whichever are there now.
  React.useEffect(() => {
    const list = getList()
    if (!list || !observer.current) return
    const current = new Set<Element>([list, ...tabsIn(list)])
    for (const node of observed.current) {
      if (!current.has(node)) observer.current.unobserve(node)
    }
    for (const node of current) {
      if (!observed.current.has(node)) observer.current.observe(node)
    }
    observed.current = current
  })

  return (
    <div
      ref={wrapperRef}
      data-slot="tabs-list-wrapper"
      className={cn("relative isolate flex max-w-full min-w-0", vertical && "shrink-0")}
    >
      {/* No z-index here: the lens has to slip between the thumb and the labels. */}
      <TabsPrimitive.List
        {...props}
        data-slot="tabs-list"
        data-variant={variant}
        data-size={size}
        data-orientation={orientation}
        data-measured={measured || undefined}
        data-pressed={pressed || undefined}
        data-full-width={fullWidth || undefined}
        className={cn(
          "group/tabs-list relative inline-flex max-w-full text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          vertical ? "max-h-full flex-col overflow-y-auto" : "overflow-x-auto overflow-y-hidden",
          fullWidth ? "w-full" : "w-fit",
          pill && "rounded-full bg-muted",
          pill && (size === "sm" ? "h-8 p-[3px]" : "h-10 p-1"),
          !pill && !vertical && "shadow-[inset_0_-1px_0_var(--border)]",
          !pill && !vertical && (size === "sm" ? "h-8" : "h-10"),
          vertical &&
            "shadow-[inset_-1px_0_0_var(--border)] rtl:shadow-[inset_1px_0_0_var(--border)]",
          className
        )}
        onScroll={(e) => {
          onScroll?.(e)
          scrolled.set(e.currentTarget.scrollLeft)
        }}
        onKeyDownCapture={(e) => {
          onKeyDownCapture?.(e)
          setPressed(false)
        }}
        onBlur={(e) => {
          onBlur?.(e)
          // Switching windows also blurs, but leaves the tab focused.
          if (e.currentTarget.contains(e.relatedTarget) || document.activeElement === e.target) return
          setPressed(false)
        }}
        onPointerDown={(e) => {
          onPointerDown?.(e)
          setPressed(true)
          if (e.defaultPrevented || !pill || e.button !== 0 || drag.current) return
          const tab = (e.target as Element).closest<HTMLElement>("[data-slot=tabs-trigger]")
          if (!tab || !isActive(tab) || "disabled" in tab.dataset) return
          tab.setPointerCapture(e.pointerId)
          updateFrame(e.currentTarget)
          suppressClick.current = false
          const list = e.currentTarget
          const overflow = list.scrollWidth - list.clientWidth
          const rtl = getComputedStyle(list).direction === "rtl"
          drag.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            x: e.clientX,
            origin: center(spanOf(tab)),
            scroll: list.scrollLeft,
            range: rtl ? [-overflow, 0] : [0, overflow],
            moved: false,
            raf: 0,
          }
          showLens()
        }}
        onPointerMove={(e) => {
          onPointerMove?.(e)
          const d = drag.current
          if (!d || d.pointerId !== e.pointerId) return
          d.x = e.clientX
          if (!d.moved) {
            if (Math.abs(d.x - d.startX) < DRAG_THRESHOLD) return
            d.moved = true
            start.stop()
            extent.stop()
            d.raf = requestAnimationFrame(autoScroll)
          }
          follow(e.currentTarget)
        }}
        onPointerUp={(e) => {
          onPointerUp?.(e)
          if (drag.current?.pointerId === e.pointerId) endDrag(true)
        }}
        onPointerCancel={(e) => {
          onPointerCancel?.(e)
          if (drag.current?.pointerId === e.pointerId) endDrag(false)
        }}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            suppressClick.current = false
            e.preventDefault()
            e.stopPropagation()
            return
          }
          onClickCapture?.(e)
        }}
      >
        {measured ? (
          <motion.span
            aria-hidden
            data-slot="tabs-indicator"
            className={cn(
              "pointer-events-none absolute z-0",
              pill &&
                "left-0 rounded-full bg-background shadow-[0_1px_2px_oklch(0_0_0_/_0.10),0_0_0_0.5px_oklch(0_0_0_/_0.04)] dark:bg-input",
              pill && (size === "sm" ? "inset-y-[3px]" : "inset-y-1"),
              !pill && "bg-primary",
              !pill && (vertical ? "end-0 top-0 w-0.5" : "bottom-0 left-0 h-0.5")
            )}
            style={
              vertical
                ? { y: start, height: extent }
                : pill
                  ? {
                      x: start,
                      width: extent,
                      opacity: solidOpacity,
                      ...(reduceMotion ? null : { scaleX, scaleY }),
                    }
                  : { x: start, width: extent }
            }
          />
        ) : null}
        {children}
      </TabsPrimitive.List>

      {glass && pill && measured ? (
        <motion.span
          aria-hidden
          data-slot="tabs-glass"
          className="pointer-events-none absolute top-0 left-0 z-1 rounded-full [--glass:1] dark:[--glass:0.35]"
          style={{
            ...GLASS_STYLE,
            x: glassX,
            y: glassY,
            width: glassWidth,
            height: glassHeight,
            scaleX,
            scaleY,
            opacity: mix,
          }}
        />
      ) : null}
    </div>
  )
}

/** One tab. Takes every Radix Tabs trigger prop; icons are sized to the label. */
function TabsTrigger({
  className,
  value,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      {...props}
      value={value}
      data-slot="tabs-trigger"
      data-value={value}
      className={cn(
        // Only the colour transitions: the pre-measurement background has to
        // hand over to the indicator in a single frame.
        "relative z-2 inline-flex shrink-0 cursor-default items-center justify-center gap-1.5 whitespace-nowrap text-sm font-medium outline-none select-none transition-[color] hover:text-foreground group-not-data-[pressed]/tabs-list:focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[full-width]/tabs-list:flex-1",
        "group-data-[size=sm]/tabs-list:text-xs group-data-[size=sm]/tabs-list:[&_svg:not([class*='size-'])]:size-3.5",
        // Pill. The active tab takes horizontal drags; the page still pans vertically.
        "group-data-[variant=pill]/tabs-list:rounded-full group-data-[variant=pill]/tabs-list:px-4 group-data-[variant=pill]/tabs-list:data-[state=active]:touch-pan-y group-data-[variant=pill]/tabs-list:group-data-[size=sm]/tabs-list:px-3",
        "group-data-[variant=pill]/tabs-list:group-not-data-[measured]/tabs-list:data-[state=active]:bg-background dark:group-data-[variant=pill]/tabs-list:group-not-data-[measured]/tabs-list:data-[state=active]:bg-input",
        // Underline. The list clips its overflow, so the focus ring goes inside.
        "group-data-[variant=underline]/tabs-list:rounded-md group-data-[variant=underline]/tabs-list:px-3 group-data-[variant=underline]/tabs-list:focus-visible:ring-inset",
        "group-data-[variant=underline]/tabs-list:group-not-data-[measured]/tabs-list:rounded-none group-data-[variant=underline]/tabs-list:group-not-data-[measured]/tabs-list:group-data-[orientation=horizontal]/tabs-list:data-[state=active]:shadow-[inset_0_-2px_0_var(--primary)] group-data-[variant=underline]/tabs-list:group-not-data-[measured]/tabs-list:group-data-[orientation=vertical]/tabs-list:data-[state=active]:shadow-[inset_-2px_0_0_var(--primary)] rtl:group-data-[variant=underline]/tabs-list:group-not-data-[measured]/tabs-list:group-data-[orientation=vertical]/tabs-list:data-[state=active]:shadow-[inset_2px_0_0_var(--primary)]",
        "group-data-[orientation=vertical]/tabs-list:h-9 group-data-[orientation=vertical]/tabs-list:flex-none group-data-[orientation=vertical]/tabs-list:justify-start group-data-[orientation=vertical]/tabs-list:pe-4 group-data-[orientation=vertical]/tabs-list:group-data-[size=sm]/tabs-list:h-8",
        className
      )}
    />
  )
}

/** The panel for one tab. Swaps instantly; takes every Radix Tabs content prop. */
function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      {...props}
      className={cn(
        "min-w-0 flex-1 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className
      )}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
