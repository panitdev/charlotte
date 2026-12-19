"use client"

import * as React from "react"
import { cubicBezier } from "framer-motion"
import { ArrowDown, ArrowUp, Check, MessageCircle, Square, X } from "lucide-react"
import { Slot } from "radix-ui"

import { Button } from "@charlotte-ui/button"
import { cn } from "@charlotte-ui/utils"

import { StreamFade, streamWords, useStreamText } from "./stream-text.tsx"

const defaults = {
  thinking: "Thinking",
  responding: "Responding",
  approvalNeeded: "Approval needed",
  approve: "Approve",
  reject: "Reject",
  quote: "Quoted message",
  thread: "Reply in thread",
  jumpToLatest: "Jump to latest",
  unread: "New replies",
  retry: "Retry",
  emptyHint: "How can I help?",
  placeholder: "Message the agent",
  stop: "Stop",
  send: "Send",
}

export type AgentChatLabels = Partial<typeof defaults>

type Labeled = { labels?: AgentChatLabels; className?: string }

function ChatStyles() {
  return (
    <style href="charlotte-agent-chat" precedence="default">
      {CHAT_CSS}
    </style>
  )
}

const followZone = 48
const remaining = (log: HTMLElement) => log.scrollHeight - log.clientHeight - log.scrollTop
const returnCurve = cubicBezier(0.5, 0.33, 0, 0)
// The hooks share the scroll owner even when the host doesn't pass a followRef.
const followEnd = new WeakMap<HTMLElement, () => void>()

function cancelOnInput(log: HTMLElement, cancel: () => void) {
  const controller = new AbortController()
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    log.addEventListener(event, cancel, { passive: true, signal: controller.signal })
  }
  return controller
}

/**
 * Follows the conversation while it grows, unless the human scrolled up to read. Then it
 * keeps the row they are reading in place while the log changes width, which wraps
 * every line above it anew.
 */
export function useAgentChatFollow(
  scroller: React.RefObject<HTMLDivElement | null>,
  growth: readonly unknown[]
) {
  /** The element at the top of the view and how much of it is above, or null while following the end. */
  const reading = React.useRef<{ row: Element; above: number } | null>(null)
  const settled = React.useRef({ top: 0, width: 0 })

  const returning = React.useRef<(() => void) | null>(null)
  const [detached, setDetached] = React.useState(false)

  const settle = React.useCallback(() => {
    const element = scroller.current
    if (!element || returning.current) return
    const at = reading.current
    if (!at || !element.contains(at.row) || remaining(element) < followZone) {
      reading.current = null
      setDetached(false)
      element.scrollTop = element.scrollHeight
    } else {
      const row = at.row.getBoundingClientRect()
      element.scrollTop += row.top + row.height * at.above - element.getBoundingClientRect().top
    }
    settled.current = { top: element.scrollTop, width: element.clientWidth }
  }, [scroller])

  React.useLayoutEffect(() => {
    settle()
    // A paced reply may still grow after the last chunk, even behind queued messages.
    const element = scroller.current
    if (!element) return
    const turns = element.querySelectorAll('[data-slot="agent-chat-turn"]')
    const tail = turns[turns.length - 1] ?? element.lastElementChild
    if (!tail) return
    const observer = new ResizeObserver(() => {
      if (!reading.current) settle()
    })
    observer.observe(tail)
    return () => observer.disconnect()
  }, [...growth, scroller, settle])
  React.useEffect(() => {
    const element = scroller.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      if (
        !reading.current ||
        element.clientWidth !== settled.current.width ||
        remaining(element) < followZone
      )
        settle()
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [scroller, settle])

  const remember = React.useCallback((element: HTMLElement) => {
    settled.current.top = element.scrollTop
    if (remaining(element) < followZone) {
      reading.current = null
      setDetached(false)
      return
    }
    setDetached(true)
    const top = element.getBoundingClientRect().top
    const below = (parent: Element) =>
      [...parent.children].find((child) => child.getBoundingClientRect().bottom > top)
    let row = below(element)
    for (let inner = row; inner && inner.getBoundingClientRect().top < top; inner = below(inner))
      row = inner
    if (!row) return
    const box = row.getBoundingClientRect()
    if (box.height) reading.current = { row, above: (top - box.top) / box.height }
  }, [])

  const onScroll = React.useCallback(() => {
    const element = scroller.current
    if (!element || element.clientWidth !== settled.current.width) return
    if (Math.abs(element.scrollTop - settled.current.top) < 1) return
    if (returning.current) returning.current()
    else remember(element)
  }, [remember, scroller])

  const toEnd = React.useCallback(() => {
    const element = scroller.current
    if (!element || returning.current) return
    if (reduced() || remaining(element) < followZone) {
      reading.current = null
      settle()
      return
    }
    // Wait until the sent row and collapsed composer have laid out. Reposition
    // across distant history and animate at most the final viewport.
    let start: number | undefined
    let distance = 0
    const input = cancelOnInput(element, () => cancel())
    const cancel = () => {
      cancelAnimationFrame(frame)
      input.abort()
      returning.current = null
      remember(element)
    }
    const tick = (now: number) => {
      if (start === undefined) {
        start = now
        distance = Math.min(remaining(element), element.clientHeight, 1500)
      }
      const progress = Math.min(1, (now - start) / 180)
      if (progress === 1 || reduced()) {
        input.abort()
        returning.current = null
        reading.current = null
        settle()
        return
      }
      // Track growth during the return without treating our own scroll as input.
      const end = element.scrollHeight - element.clientHeight
      element.scrollTop = end - distance * (1 - returnCurve(progress))
      settled.current.top = element.scrollTop
      frame = requestAnimationFrame(tick)
    }
    returning.current = cancel
    let frame = requestAnimationFrame(tick)
  }, [remember, scroller, settle])

  React.useLayoutEffect(() => {
    const element = scroller.current
    if (!element) return
    followEnd.set(element, toEnd)
    return () => {
      followEnd.delete(element)
      returning.current?.()
    }
  }, [scroller, toEnd])

  return { onScroll, toEnd, detached }
}

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** A textarea has no selectable text nodes. Measure its value in a fixed-size mirror. */
function flightLayer(source: HTMLElement, rect: DOMRect) {
  const field = source instanceof HTMLTextAreaElement
  const layer = field ? document.createElement("div") : (source.cloneNode(true) as HTMLElement)
  if (field) layer.textContent = source.value
  layer.removeAttribute("id")
  const style = getComputedStyle(source)
  // The font shorthand can be empty with features such as tabular figures.
  for (const property of style) {
    if (
      /^(font-|line-height|letter-spacing|word-|text-|white-space|overflow-wrap|tab-size|direction|color$|padding-)/.test(
        property
      )
    ) {
      layer.style.setProperty(property, style.getPropertyValue(property))
    }
  }
  // Computed pixel strings can round down. Keep subpixel widths from losing a layout
  // unit when parsed again, especially for a line that fits exactly.
  const width = parseFloat(style.width)
  const height = parseFloat(style.height)
  // Exclude a classic scrollbar without rounding fractional field widths.
  const gutter = field ? source.offsetWidth - source.clientWidth : 0
  Object.assign(layer.style, {
    position: "absolute",
    top: "0",
    left: "0",
    margin: "0",
    background: "transparent",
    maxWidth: "none",
    maxHeight: "none",
    width: width - gutter + 0.001 + "px",
    height: height + 0.001 + "px",
    transformOrigin: "top left",
    transform: `scale(${rect.width / width}, ${rect.height / height})`,
  })
  if (field) {
    layer.style.overflow = "hidden"
    layer.style.unicodeBidi = style.unicodeBidi
  }
  return layer
}

function flightGlyphs(layer: HTMLElement) {
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
  let first: Text | undefined
  let last: Text | undefined
  let text = ""
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    first ??= node as Text
    last = node as Text
    text += node.textContent
  }
  if (!first || !last) return

  const range = document.createRange()
  const start = first.data.search(/\S/)
  range.setStart(first, start)
  range.setEnd(first, start + (first.data.codePointAt(start)! > 0xffff ? 2 : 1))
  const head = range.getBoundingClientRect()
  const end = last.data.trimEnd().length
  range.setStart(last, end - (/[\uDC00-\uDFFF]/.test(last.data[end - 1]) ? 2 : 1))
  range.setEnd(last, end)
  const tail = range.getBoundingClientRect()
  return {
    text: text.replace(/\s+/g, " ").trim(),
    color: getComputedStyle(first.parentElement!).color,
    x: head.left,
    y: head.top,
    dx: tail.left - head.left,
    dy: tail.top - head.top,
  }
}

function flightAxis(x1: number, y1: number, x2: number, y2: number) {
  return {
    curve: cubicBezier(x1, y1, x2, y2),
    timing: { duration: 350, easing: `cubic-bezier(${x1},${y1},${x2},${y2})`, fill: "both" } as const,
  }
}

const horizontal = flightAxis(0.2, 0.78, 0.24, 1)
const vertical = flightAxis(0.2, 0.78, 0.24, 1)

function moveLayer(layer: HTMLElement, x: number, y: number, toX = 0, toY = 0) {
  return [
    layer.animate({ translate: [`${x}px`, `${toX}px`] }, horizontal.timing),
    layer.animate({ transform: [`translateY(${y}px)`, `translateY(${toY}px)`] }, vertical.timing),
  ]
}

/**
 * Call capture(text) in onSend and hold the next turn back while landing is true.
 * Only the composer copy flies when text, color and glyph offsets match in an unclipped draft.
 * Otherwise the bubble's final layout flies alone from the first frame of the 350 ms flight.
 * A detached log returns to the end without flying. An oversized bubble fades in place.
 * Pass false as the second argument for a queued message that can land independently.
 */
export function useSendMotion(
  log: React.RefObject<HTMLDivElement | null>,
  composer: React.RefObject<HTMLTextAreaElement | null>
) {
  const [landing, setLanding] = React.useState(false)
  const active = React.useRef<(() => void) | null>(null)
  React.useLayoutEffect(() => () => active.current?.(), [])
  const pending = React.useRef<{
    waitForLanding: boolean
    detached: boolean
    field: HTMLElement
    rect: DOMRect
    scrollTop: number
    clipped: boolean
    from: DOMRect
    previous?: Element
    text: string
    anchor: Element | null
    top: number
  } | null>(null)
  const latest = React.useCallback(() => {
    const bubbles = log.current?.querySelectorAll<HTMLElement>(
      '[data-slot="agent-user-message"]'
    )
    return bubbles?.[bubbles.length - 1]
  }, [log])

  React.useLayoutEffect(() => {
    const send = pending.current
    if (!send) return
    const bubble = latest()
    if (!bubble || bubble === send.previous || bubble.textContent?.trim() !== send.text) return
    pending.current = null
    if (reduced()) return
    const container = log.current!
    if (!send.detached || !followEnd.has(container)) container.scrollTop = container.scrollHeight
    const to = bubble.getBoundingClientRect()
    if (to.height > container.clientHeight) {
      const fade = bubble.animate({ opacity: [0, 1] }, 150)
      if (send.waitForLanding) setLanding(true)
      const finish = () => {
        input.abort()
        fade.onfinish = fade.oncancel = null
        fade.cancel()
        active.current = null
        if (send.waitForLanding) setLanding(false)
      }
      const input = cancelOnInput(container, finish)
      active.current = finish
      fade.onfinish = fade.oncancel = finish
      return
    }
    if (send.detached || !to.width) return

    const animations: Animation[] = []
    // Shape the path in space. Retain the usual ease-out along the horizontal axis.
    const run = to.left - send.from.left
    const rise = Math.max(1, send.from.top - to.top)
    const bend = Math.min(1, Math.max(0, (run / rise - 1) / 3))
    const exponent = 1 + 2.5 * bend
    const lift = Array.from({ length: 61 }, (_, i) => horizontal.curve(i / 60) ** exponent)
    const liftTiming = { duration: horizontal.timing.duration, fill: "both" } as const

    // A short transcript grows upward. Move existing rows together into their new positions.
    if (send.anchor?.isConnected) {
      const delta = send.top - send.anchor.getBoundingClientRect().top
      if (delta > 0 && delta < container.clientHeight) {
        for (const row of container.children) {
          if (row.contains(bubble)) break
          animations.push(
            row.animate(
              { transform: lift.map((p) => `translateY(${delta * (1 - p)}px)`) },
              liftTiming
            )
          )
        }
      }
    }

    // Travel outside the scroll clip without stretching the glyphs or moving other rows.
    const ghost = document.createElement("div")
    ghost.setAttribute("aria-hidden", "true")
    ghost.inert = true
    const { from, field, rect } = send
    // Exclude the controls where possible without clipping the final text layout.
    const available = Math.min(from.width, Math.max(to.width, rect.right - from.left))
    // Keep the full text viewport for measurement. Only the visible clip shrinks.
    const width = Math.max(available, to.width)
    const startWidth = Math.min(available, to.width + 12)
    const height = Math.max(from.height, to.height)
    // Anchor at the composer to avoid fractional resampling of the initial draft.
    Object.assign(ghost.style, {
      position: "fixed",
      zIndex: "50",
      pointerEvents: "none",
      left: from.left + "px",
      top: from.top + "px",
      width: width + "px",
      height: height + "px",
      overflow: "hidden",
    })
    const copy = flightLayer(bubble, to)
    const style = getComputedStyle(bubble)
    const scaleX = to.width / parseFloat(style.width)
    const scaleY = to.height / parseFloat(style.height)
    const left = parseFloat(style.paddingLeft) * scaleX
    const top = parseFloat(style.paddingTop) * scaleY
    const right = to.width - parseFloat(style.paddingRight) * scaleX
    const bottom = to.height - parseFloat(style.paddingBottom) * scaleY

    // Two fixed-size viewports intersect at the text box. The first supplies
    // its top-left corner, the second its bottom-right. Each moves relative
    // to its parent, so the layers only need to undo the second corner's travel.
    function part(parent: HTMLElement, x: number, y: number, overflow = "hidden") {
      const node = document.createElement("div")
      Object.assign(node.style, {
        position: "absolute",
        left: x + "px",
        top: y + "px",
        width: "100%",
        height: "100%",
        overflow,
      })
      parent.append(node)
      return node
    }
    const clipStart = part(ghost, 0, 0)
    const clipEnd = part(clipStart, -width, -height)
    const layers = part(clipEnd, width, height, "visible")
    layers.append(copy, field)
    document.body.append(ghost)
    if (send.scrollTop) field.scrollTop = send.scrollTop
    const draft = flightGlyphs(field)
    const message = flightGlyphs(copy)
    const keepField =
      !send.clipped &&
      draft &&
      message &&
      draft.text === message.text &&
      draft.color === message.color &&
      Math.abs(draft.dx - message.dx) < 1 &&
      Math.abs(draft.dy - message.dy) < 1

    // Both copies start at the same origin. Offset the field at landing so their
    // first glyphs coincide throughout, including under an ancestor scale.
    const dx = draft && message ? message.x - draft.x : 0
    const dy = draft && message ? message.y - draft.y : 0
    const fieldLeft = rect.left - from.left
    const fieldTop = rect.top - from.top
    const y = fieldTop - dy
    field.style.translate = `${dx}px ${dy}px`
    const startY = send.scrollTop ? from.height - to.height : y
    animations.push(
      ...moveLayer(clipStart, fieldLeft, fieldTop, left, top),
      ...moveLayer(clipEnd, rect.width, rect.height, right - left, bottom - top),
      ...moveLayer(layers, -dx - rect.width, startY - fieldTop - rect.height, -right, -bottom)
    )

    if (keepField) {
      copy.style.visibility = "hidden"
    } else {
      clipStart.remove()
      ghost.append(copy)
      if (send.scrollTop) animations.push(...moveLayer(copy, 0, from.height - to.height))
    }
    const radius = parseFloat(style.borderTopLeftRadius)
    // Sample both curves for the rounded clip without resizing the box.
    const clipPath = Array.from({ length: 61 }, (_, i) => {
      const across = horizontal.curve(i / 60)
      const up = vertical.curve(i / 60)
      const right = width - startWidth + (startWidth - to.width) * across
      const bottom = height - from.height + (from.height - to.height) * up
      return `inset(0 ${right}px ${bottom}px 0 round ${14 + (radius - 14) * across}px)`
    })
    const flight = ghost.animate({ clipPath }, { duration: 350, fill: "both" })
    animations.push(
      flight,
      ghost.animate({ translate: ["0px", `${run}px`] }, horizontal.timing),
      ghost.animate(
        { transform: lift.map((p) => `translateY(${(to.top - from.top) * p}px)`) },
        liftTiming
      ),
      ghost.animate(
        { backgroundColor: ["var(--card)", style.backgroundColor] },
        { duration: 350, easing: "cubic-bezier(.2,.78,.24,1)", fill: "both" }
      )
    )
    const opacity = bubble.style.opacity
    bubble.style.opacity = "0"
    // A fast reply must not move the destination out from under the flying message.
    if (send.waitForLanding) setLanding(true)
    // The initial scroll-to-end may dispatch its event after the flight has started.
    const startTop = container.scrollTop
    const onScroll = () => {
      if (container.scrollTop !== startTop) finish()
    }
    const finish = () => {
      container.removeEventListener("scroll", onScroll)
      flight.oncancel = null
      flight.onfinish = null
      active.current = null
      input.abort()
      for (const animation of animations) animation.cancel()
      ghost.remove()
      bubble.style.opacity = opacity
      if (send.waitForLanding) setLanding(false)
    }
    const input = cancelOnInput(container, finish)
    // Avoid exposing a fragment of the placeholder beside a short draft.
    const inputField = composer.current
    if (startWidth < available && inputField?.matches(":placeholder-shown")) {
      const reveal = inputField.animate({ opacity: [0, 0, 1] }, 80)
      inputField.addEventListener("input", () => reveal.cancel(), { once: true, signal: input.signal })
      animations.push(reveal)
    }
    active.current = finish
    container.addEventListener("scroll", onScroll)
    flight.onfinish = finish
    flight.oncancel = finish
  })

  const capture = React.useCallback(
    (text: string, waitForLanding = true) => {
      active.current?.()
      pending.current = null
      const container = log.current
      const field = composer.current
      const form = field?.form
      if (!container || !form) return
      const detached = remaining(container) >= followZone
      if (detached) followEnd.get(container)?.()
      if (reduced() || !form.animate) return
      const anchor = container.firstElementChild
      const rect = field.getBoundingClientRect()
      pending.current = {
        detached,
        field: flightLayer(field, rect),
        rect,
        scrollTop: field.scrollTop,
        clipped: field.scrollTop !== 0 || field.scrollHeight > field.clientHeight + 1,
        waitForLanding,
        from: form.getBoundingClientRect(),
        previous: latest(),
        text: text.trim(),
        anchor,
        top: anchor?.getBoundingClientRect().top ?? 0,
      }
    },
    [composer, latest, log]
  )
  return { capture, landing }
}

// Measure an independently wrapped inner box. Transition the outer box so the
// transcript follows each line of growth without stretching or rewrapping text.
function useBubbleSize(animate: boolean) {
  const content = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const inner = content.current
    const shell = inner?.parentElement
    if (!inner || !shell || !animate || reduced()) return
    const measure = () => {
      shell.style.width = inner.offsetWidth + "px"
      shell.style.height = inner.offsetHeight + "px"
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(inner, { box: "border-box" })
    return () => {
      observer.disconnect()
      shell.style.removeProperty("width")
      shell.style.removeProperty("height")
    }
  }, [animate])
  return content
}

export type AgentChatLogProps = React.ComponentProps<"div"> & {
  accent?: string
  labels?: AgentChatLabels
  /** Dependencies that change when rows grow. Defaults to the log's children. */
  growth?: readonly unknown[]
  followRef?: React.Ref<{ toEnd: () => void }>
}

/**
 * Place above the composer in a flex column with a bounded height. The ref points
 * to the log div. While the reader is 48 px or more from the end, a jump button
 * counts new turns. Sending with useSendMotion, pressing the button or calling
 * followRef.current?.toEnd() returns to the latest message and resumes following.
 */
export function AgentChatLog({
  ref,
  accent,
  labels,
  growth,
  followRef,
  children,
  className,
  style,
  onScroll,
  ...props
}: AgentChatLogProps) {
  const log = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => log.current!, [])
  const { onScroll: followScroll, toEnd, detached } = useAgentChatFollow(log, growth ?? [children])
  const { jumpToLatest, unread } = { ...defaults, ...labels }
  const lastRead = React.useRef<Element | null>(null)
  const [count, setCount] = React.useState(0)
  React.useLayoutEffect(() => {
    if (!detached) {
      lastRead.current = null
      setCount(0)
      return
    }
    // Count appended turns once, regardless of streaming chunks or prepended history.
    const turns = Array.from(log.current!.querySelectorAll('[data-slot="agent-chat-turn"]'))
    lastRead.current ??= turns.at(-1) ?? log.current
    setCount(turns.length - turns.indexOf(lastRead.current!) - 1)
  }, [children, detached])
  React.useImperativeHandle(followRef, () => ({ toEnd }), [toEnd])
  return (
    <div
      role="log"
      tabIndex={0}
      aria-live="polite"
      {...props}
      ref={log}
      data-slot="agent-chat-log"
      className={cn(
        "cui-chat-log grid min-h-0 flex-1 grid-cols-1 content-end-safe overflow-y-auto scroll-pt-4 px-[max(14px,(100%_-_736px)/2)] pt-4 pb-3 text-sm [mask-image:linear-gradient(to_bottom,transparent,black_16px)]",
        className
      )}
      style={{ "--cui-chat-accent": accent, ...style } as React.CSSProperties}
      onScroll={(event) => {
        followScroll()
        onScroll?.(event)
      }}
    >
      <ChatStyles />
      {children}
      {detached && (
        <div className="cui-chat-jump">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label={count ? `${jumpToLatest}, ${unread} (${count})` : jumpToLatest}
            title={jumpToLatest}
            onClick={() => {
              log.current?.focus({ preventScroll: true })
              toEnd()
            }}
          >
            <ArrowDown aria-hidden />
          </Button>
          {count > 0 && (
            <span
              aria-hidden
              className="pointer-events-none absolute -right-2 bottom-7 min-w-5 rounded-full bg-primary px-1 text-center text-xs leading-5 text-primary-foreground"
            >
              {count}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export type AgentChatTurnProps = React.ComponentProps<"div"> & { fresh?: boolean }

/** A group of replies and approvals. A fresh turn grows into the log with its preceding gap. */
export function AgentChatTurn({ fresh, children, className, ...props }: AgentChatTurnProps) {
  return (
    <div
      {...props}
      data-slot="agent-chat-turn"
      data-fresh={fresh || undefined}
      className={cn("cui-chat-turn @container grid min-w-0 grid-rows-[1fr]", className)}
    >
      <ChatStyles />
      <div className="cui-chat-turn-body grid min-h-0 min-w-0 grid-cols-1 gap-1.5">{children}</div>
    </div>
  )
}

export type AgentUserMessageProps = React.ComponentProps<"p"> & { text?: string; queued?: boolean }

/** Queued messages use the same bubble and flight destination as delivered ones. */
export function AgentUserMessage({
  text,
  queued,
  children,
  className,
  ...props
}: AgentUserMessageProps) {
  return (
    <p
      {...props}
      data-slot="agent-user-message"
      data-queued={queued || undefined}
      className={cn(
        "cui-chat-user-message min-w-0 max-w-[86%] justify-self-end rounded-3xl bg-[color-mix(in_srgb,var(--cui-chat-accent,#4098ef)_32%,var(--background))] px-4 py-3 leading-5 wrap-anywhere whitespace-pre-wrap text-foreground",
        className
      )}
    >
      {text ?? children}
    </p>
  )
}

export type AgentReplyProps = Labeled & {
  /** Leave undefined until the first text arrives. Keep the same reply mounted. */
  text?: string
  streaming?: boolean
  /** Enable entrance, typing delay, pacing and fades for a new reply. */
  fresh?: boolean
  indicator?: string
  render?: (text: string, state: { fresh: boolean }) => React.ReactNode
}

/** Renders a paced prefix inside an AgentChatTurn. History displays immediately. */
export function AgentReply({
  text,
  streaming,
  fresh = false,
  indicator,
  render,
  labels,
  className,
}: AgentReplyProps) {
  // Retain the outgoing label while a quick first chunk finishes entering.
  const [label, setLabel] = React.useState(indicator)
  const [entering, setEntering] = React.useState(fresh)
  const [waiting, setWaiting] = React.useState(fresh)
  React.useLayoutEffect(() => {
    if (!entering) return
    if (!fresh || reduced()) {
      setEntering(false)
      setWaiting(false)
      return
    }
    const timer = window.setTimeout(() => setEntering(false), 560)
    return () => clearTimeout(timer)
  }, [entering, fresh])
  React.useLayoutEffect(() => {
    if (indicator !== undefined) setLabel(indicator)
  }, [indicator])

  const typing = fresh && waiting && text !== undefined && !entering
  const length = text?.length ?? 0
  React.useLayoutEffect(() => {
    if (!typing) return
    // Sample once so incoming chunks never restart the timer.
    const delay = Math.min(1550, 900 + length * 3)
    const timer = window.setTimeout(() => setWaiting(false), delay)
    return () => clearTimeout(timer)
  }, [typing])

  const shown = useStreamText(typing || entering ? "" : (text ?? ""), {
    streaming,
    instant: !fresh,
    maxLag: 430,
    finishLag: 340,
  })
  const phase = text === undefined || entering ? "thinking" : !shown && fresh ? "typing" : "answer"
  const content = useBubbleSize(fresh)
  const answer =
    phase !== "answer" ? null : render ? (
      render(shown, { fresh })
    ) : (
      <span className="whitespace-pre-wrap">{fresh ? streamWords(shown) : shown}</span>
    )
  return (
    <div
      data-slot="agent-reply"
      data-phase={phase}
      data-fresh={fresh || undefined}
      className={cn(
        "cui-chat-prose relative isolate min-w-0 max-w-[86%] justify-self-start overflow-clip rounded-3xl",
        className
      )}
    >
      <ChatStyles />
      <div
        ref={content}
        className="w-max max-w-[86cqi] min-w-0 rounded-3xl px-4 py-3 leading-[21px] wrap-anywhere"
      >
        {(fresh || phase === "thinking") && (
          <span className="cui-chat-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        {phase !== "answer" && (
          <span
            className="cui-chat-thinking-note block h-5 pl-5 leading-5 whitespace-nowrap text-muted-foreground"
            role="status"
            aria-label={
              phase === "typing" ? (labels?.responding ?? defaults.responding) : undefined
            }
          >
            <span aria-hidden={phase === "typing"}>
              {indicator ?? label ?? labels?.thinking ?? defaults.thinking}
            </span>
          </span>
        )}
        {fresh ? (
          <div className="cui-chat-answer">
            <StreamFade options={{ fade: 320 }}>{answer}</StreamFade>
          </div>
        ) : (
          answer
        )}
      </div>
    </div>
  )
}

export type AgentApprovalProps = Labeled & {
  title: React.ReactNode
  reason?: React.ReactNode
  children?: React.ReactNode
  onApprove: () => void
  onReject: () => void
  disabled?: boolean
}

/** Supply an input preview as children and disable both actions while saving the decision. */
export function AgentApproval({
  title,
  reason,
  children,
  onApprove,
  onReject,
  disabled,
  labels,
  className,
}: AgentApprovalProps) {
  const heading = labels?.approvalNeeded ?? defaults.approvalNeeded
  return (
    <div
      data-slot="agent-approval"
      role="group"
      aria-label={heading}
      className={cn(
        "grid min-w-0 grid-cols-1 gap-2 rounded-lg border border-[color-mix(in_oklab,var(--primary)_45%,var(--border))] bg-primary/7 p-2.5 wrap-anywhere [&_pre]:max-h-60 [&_pre]:overflow-auto [&_pre]:text-xs [&_pre]:whitespace-pre-wrap",
        className
      )}
    >
      <p>
        {heading} · {title}
      </p>
      {reason && <p>{reason}</p>}
      {children}
      <div className="flex gap-1.5">
        <Button type="button" size="xs" disabled={disabled} onClick={onApprove}>
          <Check aria-hidden size={14} />
          {labels?.approve ?? defaults.approve}
        </Button>
        <Button type="button" size="xs" variant="outline" disabled={disabled} onClick={onReject}>
          <X aria-hidden size={14} />
          {labels?.reject ?? defaults.reject}
        </Button>
      </div>
    </div>
  )
}

export type AgentNoticeProps = React.ComponentProps<"div"> & {
  icon?: React.ReactNode
  tone?: "default" | "success" | "warning" | "error"
}

/** A compact status row with an optional icon. */
export function AgentNotice({
  tone = "default",
  icon,
  className,
  children,
  ...props
}: AgentNoticeProps) {
  return (
    <div
      {...props}
      data-slot="agent-notice"
      data-tone={tone}
      className={cn("flex items-center gap-2 text-[13px] text-muted-foreground", className)}
    >
      {icon && (
        <span
          aria-hidden
          className={cn("shrink-0", {
            "text-emerald-700 dark:text-emerald-400": tone === "success",
            "text-amber-700 dark:text-amber-400": tone === "warning",
            "text-destructive": tone === "error",
          })}
        >
          {icon}
        </span>
      )}
      <div className="min-w-0 truncate">{children}</div>
    </div>
  )
}

export type AgentQuoteProps = Labeled & { text: string; summary?: React.ReactNode }

/** Quotes under 400 characters start expanded. */
export function AgentQuote({ text, summary, labels, className }: AgentQuoteProps) {
  return (
    <details
      data-slot="agent-quote"
      open={text.length < 400}
      className={cn("rounded-lg border border-border bg-muted px-3 py-2", className)}
    >
      <summary className="cursor-pointer text-xs text-muted-foreground">
        {summary ?? labels?.quote ?? defaults.quote}
      </summary>
      <p className="mt-1.5 leading-[1.55] wrap-anywhere whitespace-pre-wrap">{text}</p>
    </details>
  )
}

export type AgentThreadLinkProps = Omit<React.ComponentProps<"a">, "children" | "title"> &
  Labeled & {
    title?: string
    status?: string
    unread?: boolean
    asChild?: boolean
    children?: React.ReactElement<{ children?: React.ReactNode }>
  }

/** With asChild, supply a router link. Its text can stand in for the title. */
export function AgentThreadLink({
  title,
  status,
  unread,
  asChild,
  children,
  labels,
  className,
  ...props
}: AgentThreadLinkProps) {
  const Link = asChild ? Slot.Root : "a"
  const content = (
    <>
      <MessageCircle size={16} aria-hidden className="shrink-0" />
      <span className="truncate group-hover:underline">
        {title ?? children?.props.children ?? labels?.thread ?? defaults.thread}
      </span>
      {status && <span className="shrink-0 text-muted-foreground">· {status}</span>}
      {unread && (
        <strong className="shrink-0 font-normal text-blue-700 dark:text-blue-300">
          · {labels?.unread ?? defaults.unread}
        </strong>
      )}
    </>
  )
  return (
    <>
      <ChatStyles />
      <Link
        {...props}
        data-slot="agent-thread-link"
        className={cn(
          "cui-chat-reply-link group -mb-2.5 ml-4 flex w-fit max-w-[calc(100%_-_16px)] min-w-0 items-center gap-[5px] text-sm",
          className
        )}
      >
        {asChild && children ? React.cloneElement(children, {}, content) : content}
      </Link>
    </>
  )
}

export type AgentChatErrorProps = Labeled & {
  children?: React.ReactNode
  message?: string
  onRetry?: () => void
}

/** Omit onRetry for errors that cannot be retried. */
export function AgentChatError({
  message,
  children,
  onRetry,
  labels,
  className,
}: AgentChatErrorProps) {
  return (
    <div
      data-slot="agent-chat-error"
      role="alert"
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg bg-destructive/10 px-2.5 py-2 text-[13px] wrap-anywhere text-destructive",
        className
      )}
    >
      <p>{message ?? children}</p>
      {onRetry && (
        <Button type="button" size="xs" variant="outline" onClick={onRetry}>
          {labels?.retry ?? defaults.retry}
        </Button>
      )}
    </div>
  )
}

export type AgentChatEmptyProps = Labeled & {
  hint?: React.ReactNode
  suggestions?: readonly string[]
  onPick?: (text: string) => void
}

/** Pass the selected suggestion to the same handler as a composed message. */
export function AgentChatEmpty({
  hint,
  suggestions,
  onPick,
  labels,
  className,
}: AgentChatEmptyProps) {
  return (
    <div
      data-slot="agent-chat-empty"
      className={cn("grid gap-3 px-1 py-2 text-muted-foreground", className)}
    >
      <p>{hint ?? labels?.emptyHint ?? defaults.emptyHint}</p>
      {!!suggestions?.length && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => (
            <Button
              type="button"
              key={suggestion}
              size="xs"
              variant="outline"
              className="h-auto px-2.5 py-1.5 text-start text-[13px] font-normal whitespace-normal text-foreground shadow-none hover:bg-muted"
              disabled={!onPick}
              onClick={() => onPick?.(suggestion)}
            >
              {suggestion}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

export type AgentChatComposerProps = Labeled & {
  ref?: React.Ref<HTMLTextAreaElement>
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  onSend: (text: string) => void | Promise<boolean>
  onStop?: () => void
  sending?: boolean
}

/**
 * Enter sends and Shift+Enter inserts a newline. Resolve to false to restore
 * the submitted draft if the user hasn't started another. Providing onStop
 * leaves sending available for queues unless sending is set.
 */
export function AgentChatComposer({
  ref,
  value,
  defaultValue = "",
  onValueChange,
  onSend,
  onStop,
  sending,
  labels,
  className,
}: AgentChatComposerProps) {
  const [draft, setDraft] = React.useState(defaultValue)
  const input = value ?? draft
  const change = (next: string) => {
    if (value === undefined) setDraft(next)
    onValueChange?.(next)
  }
  // A delayed refusal must respect edits made after submit, including controlled updates.
  const latest = React.useRef({ input, change })
  React.useLayoutEffect(() => {
    latest.current = { input, change }
  })
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (sending || !input.trim()) return
    change("")
    const form = event.currentTarget
    void Promise.resolve(onSend(input)).then((sent) => {
      if (sent === false && form.isConnected && !latest.current.input) latest.current.change(input)
    })
  }
  const placeholder = labels?.placeholder ?? defaults.placeholder
  const stop = labels?.stop ?? defaults.stop
  const send = labels?.send ?? defaults.send
  return (
    <form
      data-slot="agent-chat-composer"
      onSubmit={submit}
      className={cn(
        "mx-[max(10px,(100%_-_770px)/2)] mb-2.5 flex items-end gap-1.5 rounded-[14px] border border-border bg-card p-1.5 pl-2.5 text-sm focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring",
        className
      )}
    >
      <textarea
        ref={ref}
        rows={1}
        value={input}
        placeholder={placeholder}
        aria-label={placeholder}
        className="field-sizing-content max-h-50 min-h-8 min-w-0 flex-1 resize-none bg-transparent py-1 outline-none"
        onChange={(event) => change(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }
        }}
      />
      {onStop && (
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          aria-label={stop}
          title={stop}
          onClick={onStop}
        >
          <Square size={14} aria-hidden />
        </Button>
      )}
      <Button
        type="submit"
        size="icon-sm"
        aria-label={send}
        title={send}
        disabled={sending || !input.trim()}
      >
        <ArrowUp size={16} aria-hidden />
      </Button>
    </form>
  )
}

const CHAT_CSS = `
.cui-chat-log > * + * { margin-top: 16px; }
.cui-chat-log > .cui-chat-jump {
  position: sticky;
  bottom: 12px;
  justify-self: center;
  display: flex;
  align-items: end;
  height: 0;
  margin-top: 0;
}
.cui-chat-turn + .cui-chat-user-message { margin-top: 24px; }
.cui-chat-user-message + .cui-chat-user-message { margin-top: 8px; }
.cui-chat-turn + .cui-chat-turn { margin-top: 6px; }
/* The outline grows independently of the text, around the first dot. */
.cui-chat-prose::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: color-mix(in srgb, var(--foreground) 6%, var(--background));
}
.cui-chat-prose[data-phase="thinking"]::before {
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--border);
}
.cui-chat-prose :is(p, ul, ol, pre, blockquote, h1, h2, h3, h4, h5, h6, table) + * { margin-top: 10px; }
.cui-chat-prose :is(h1, h2, h3, h4, h5, h6, strong) { font-weight: 600; }
.cui-chat-prose :is(h1, h2) { font-size: 16px; }
.cui-chat-prose ul { list-style: disc; }
.cui-chat-prose ol { list-style: decimal; }
.cui-chat-prose :is(ul, ol) { padding-inline-start: 20px; }
.cui-chat-prose blockquote { border-left: 2px solid var(--border); padding-left: 10px; }
.cui-chat-prose a { color: var(--primary); text-decoration: underline; text-underline-offset: 2px; }
.cui-chat-prose code { font: 12px/1.5 var(--font-mono); }
.cui-chat-prose pre, .cui-chat-prose table { display: block; overflow-x: auto; max-width: 100%; }
.cui-chat-prose pre { padding: 10px; border-radius: 10px; background: var(--background); }
.cui-chat-prose :is(td, th) { padding: 4px 8px; border: 1px solid var(--border); }
/* Grow the actual transcript row and its preceding gap together. */
@keyframes cui-chat-turn-in {
  from { grid-template-rows: 0fr; margin-top: 0; }
}
@media (prefers-reduced-motion: no-preference) {
  .cui-chat-turn[data-fresh] {
    animation: cui-chat-turn-in 350ms cubic-bezier(.2,.78,.24,1);
  }
  .cui-chat-turn[data-fresh] > .cui-chat-turn-body { align-content: end; overflow: clip; }
}
.cui-chat-reply-link::before {
  content: "";
  flex: none;
  width: 10px;
  height: 14px;
  align-self: end;
  border: solid var(--border);
  border-width: 2px 0 0 2px;
  border-top-left-radius: 10px;
  transform: translateY(4px);
}
.cui-chat-turn-body > .cui-chat-reply-link { margin-block-end: 0; }
.cui-chat-prose[data-phase="typing"] .cui-chat-thinking-note { width: 30px; }
.cui-chat-thinking-note > span[aria-hidden="true"] { opacity: 0; }
.cui-chat-dots {
  position: absolute;
  left: 16px;
  top: 19px;
  width: 30px;
  height: 6px;
  pointer-events: none;
}
.cui-chat-dots i {
  position: absolute;
  left: 0;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--muted-foreground);
}
.cui-chat-dots i:nth-child(2) { left: 12px; }
.cui-chat-dots i:nth-child(3) { left: 24px; }
.cui-chat-prose[data-phase="thinking"] .cui-chat-dots i {
  left: 3px;
  opacity: 0;
}
.cui-chat-prose[data-phase="thinking"] .cui-chat-dots i:first-child {
  opacity: 1;
  background: var(--cui-chat-thinking, #d97853);
  transform: scale(1.5);
}
.cui-chat-prose[data-phase="answer"] .cui-chat-dots { opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  .cui-chat-prose[data-fresh] {
    transition: width 280ms cubic-bezier(.25,.6,.25,1), height 240ms ease-out;
  }
  .cui-chat-prose[data-fresh][data-phase="thinking"]::before {
    animation: cui-chat-outline-in 360ms 150ms cubic-bezier(.32,0,.18,1) backwards;
  }
  .cui-chat-prose[data-phase="thinking"] .cui-chat-dots {
    transform-origin: 6px 50%;
    animation: cui-chat-seed-in 280ms 65ms ease-out backwards, cui-chat-pulse .8s .55s ease-in-out infinite alternate;
  }
  .cui-chat-prose[data-phase="thinking"] .cui-chat-thinking-note > span {
    display: block;
    animation: cui-chat-label-in 220ms 310ms ease-out backwards, cui-chat-uncover 210ms 310ms ease-out backwards;
  }
  .cui-chat-prose[data-fresh][data-phase="typing"] {
    transition: width 340ms cubic-bezier(.42,0,.2,1), height 200ms ease-out;
  }
  .cui-chat-prose[data-phase="typing"]::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--border);
    animation: cui-chat-outline-out 300ms ease-out forwards;
    pointer-events: none;
  }
  .cui-chat-prose[data-phase="typing"]::before {
    animation: cui-chat-fill 320ms linear both;
  }
  .cui-chat-prose[data-phase="typing"] .cui-chat-thinking-note > span { transition: opacity 125ms ease-out; }
  .cui-chat-dots i {
    transition: left 220ms 95ms cubic-bezier(.35,0,.25,1), transform 160ms ease-out,
      background-color 110ms ease-out, opacity 85ms 100ms;
  }
  .cui-chat-prose[data-phase="typing"] .cui-chat-dots i { animation: cui-chat-dot .64s .32s ease-in-out infinite; }
  .cui-chat-prose[data-phase="typing"] .cui-chat-dots i:nth-child(2) { animation-delay: .4s; }
  .cui-chat-prose[data-phase="typing"] .cui-chat-dots i:nth-child(3) { animation-delay: .48s; }
  .cui-chat-prose[data-phase="answer"] .cui-chat-dots { transform: scale(.5); transition: opacity 125ms, transform 140ms; }
  .cui-chat-prose[data-phase="answer"] .cui-chat-answer { animation: cui-chat-label-in 190ms 145ms ease-out backwards; }
  .cui-chat-prose .contents > :nth-child(2) .cui-stream-word { animation-delay: 95ms; }
  .cui-chat-prose .contents > :nth-child(n+3) .cui-stream-word { animation-delay: 190ms; }
}
@keyframes cui-chat-outline-in {
  from { inset: 21px calc(100% - 23px) 21px 21px; opacity: 0; }
  45% { opacity: 1; }
  to { inset: 0; opacity: 1; }
}
@keyframes cui-chat-uncover { from { clip-path: inset(0 65% 0 0); } to { clip-path: inset(0); } }
@keyframes cui-chat-outline-out { to { opacity: 0; } }
@keyframes cui-chat-seed-in { from { opacity: 0; transform: scale(.12); } }
@keyframes cui-chat-label-in { from { opacity: 0; transform: translateY(4px); } }
/* Start at the seed, meet the left edge, then sweep across the shrinking pill. */
@keyframes cui-chat-fill {
  from { clip-path: circle(4px at 22px 22px); }
  24% { clip-path: circle(19px at 22px 22px); }
  50% { clip-path: circle(46px at 22px 22px); }
  78% { clip-path: circle(78px at 22px 22px); }
  to { clip-path: circle(100% at 22px 22px); }
}
@keyframes cui-chat-pulse { to { opacity: .62; } }
@keyframes cui-chat-dot { 0%, 100% { opacity: .45; } 45% { translate: 0 -3px; opacity: 1; } }
`
