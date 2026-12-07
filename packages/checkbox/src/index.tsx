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
import { Checkbox as CheckboxPrimitive } from "radix-ui"

import { cn } from "@charlotte-ui/utils"

type CheckedState = boolean | "indeterminate"

/** Lens bloom — loose, so it wobbles a little like a droplet (matches the switch lens). */
const BLOOM = { type: "spring", stiffness: 420, damping: 22, mass: 0.7 } as const
/** Lens return after a drag — firm, barely any overshoot. */
const SETTLE = { type: "spring", stiffness: 520, damping: 34, mass: 0.9 } as const
/** Fill pop — the box fills from the centre with a small overshoot. */
const POP = { type: "spring", stiffness: 520, damping: 26, mass: 0.8 } as const
const STRETCH = { stiffness: 600, damping: 30 } as const
const INSTANT = { duration: 0 } as const
/**
 * The lens is a circle: at rest it fits inside the box, and it blooms to this
 * many times the box's side (as the switch thumb does), a little wider than
 * the box's diagonal so it swallows the corners.
 */
const LENS_SCALE = 1.45
/** How far the lens leans towards a dragging pointer. */
const MAX_PULL = 4
const LENS_FADE_OUT_MS = 280

const GLASS_STYLE: React.CSSProperties = {
  background:
    "radial-gradient(120% 90% at 30% 15%, rgba(255,255,255,0.45), rgba(255,255,255,0.06) 55%, rgba(255,255,255,0.12))",
  backdropFilter: "blur(1.5px) saturate(1.8) brightness(1.08)",
  WebkitBackdropFilter: "blur(1.5px) saturate(1.8) brightness(1.08)",
  boxShadow: [
    "inset 0 0 0 0.5px rgba(255,255,255,0.7)",
    "inset 1px 1.5px 0.5px -0.5px rgba(255,255,255,0.85)",
    "inset -1px -1.5px 0.5px -0.5px rgba(255,255,255,0.45)",
    "inset 0 -3px 5px -3px rgba(0,0,0,0.12)",
    "0 3px 10px rgba(0,0,0,0.16)",
    "0 0.5px 2px rgba(0,0,0,0.08)",
  ].join(", "),
}

/** Soft limit: linear near 0, easing out towards ±MAX_PULL. */
const rubberBand = (d: number) => MAX_PULL * Math.tanh(d / (MAX_PULL * 5))

/**
 * Drop-in replacement for the shadcn `Checkbox` with the same Liquid Glass
 * feel as `Switch` and `Button`: same props (everything on Radix's
 * `Checkbox.Root`, plus `size`) and the same `data-slot`/`data-size` hooks.
 * `checked` may be `"indeterminate"`, which draws a dash.
 *
 * - Press: a round glass lens blooms out of the box, past its corners, over
 *   the fill; the mark stays crisp on top. Holding and dragging leans the lens
 *   towards the pointer and stretches it with velocity.
 * - Toggle: the fill pops out from the centre and the mark draws itself in.
 *   Keyboard (Space) flashes the lens like a tap.
 *
 * The lens (and its backdrop-filter) is mounted only while it is visible, so
 * long lists stay cheap. `default` is 20px (the switch's height), `sm` 16px.
 * Honours `prefers-reduced-motion`: no lens, instant fill and mark.
 */
function Checkbox({
  className,
  size = "default",
  checked: checkedProp,
  defaultChecked,
  onCheckedChange,
  disabled,
  onClick,
  onPointerDown,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root> & {
  size?: "sm" | "default"
}) {
  const reduceMotion = useReducedMotion() ?? false

  /* ---------- controlled / uncontrolled state (Radix stays controlled) ---------- */
  const [uncontrolled, setUncontrolled] = React.useState<CheckedState>(defaultChecked ?? false)
  const isControlled = checkedProp !== undefined
  const checked = isControlled ? checkedProp : uncontrolled
  const setChecked = (next: CheckedState) => {
    if (!isControlled) setUncontrolled(next)
    onCheckedChange?.(next)
  }
  const on = checked !== false

  /* ---------- Liquid Glass lens ---------- */
  const pullX = useMotionValue(0)
  const pullY = useMotionValue(0)
  // Velocity stretch along each axis, volume-preserving like the switch thumb.
  const stretchX = useSpring(useTransform(useVelocity(pullX), [-160, 0, 160], [1.12, 1, 1.12], { clamp: true }), STRETCH)
  const stretchY = useSpring(useTransform(useVelocity(pullY), [-160, 0, 160], [1.12, 1, 1.12], { clamp: true }), STRETCH)
  const scaleX = useTransform(() => stretchX.get() / Math.sqrt(stretchY.get()))
  const scaleY = useTransform(() => stretchY.get() / Math.sqrt(stretchX.get()))
  const bloom = useMotionValue(1) // lens diameter, in box sides
  // The glass is laid out at its full bloomed size and scaled *down* at rest:
  // it's a composited (backdrop-filter) layer, so scaling it up would stretch a
  // small bitmap and pixelate the rim highlight.
  const glassScale = useTransform(bloom, (v) => v / LENS_SCALE)
  const opacity = useMotionValue(0)

  const [lens, setLens] = React.useState(false)
  const hideTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const flashTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const press = React.useRef<{ cleanup: () => void } | null>(null)

  const showLens = () => {
    if (reduceMotion) return
    clearTimeout(hideTimer.current)
    clearTimeout(flashTimer.current)
    setLens(true)
    animate(bloom, LENS_SCALE, BLOOM)
    animate(opacity, 1, { duration: 0.12, ease: "easeOut" })
  }
  const hideLens = () => {
    animate(bloom, 1, BLOOM)
    animate(pullX, 0, SETTLE)
    animate(pullY, 0, SETTLE)
    animate(opacity, 0, { duration: 0.22, ease: "easeOut" })
    hideTimer.current = setTimeout(() => setLens(false), LENS_FADE_OUT_MS)
  }
  const endPress = () => {
    if (!press.current) return
    press.current.cleanup()
    press.current = null
    hideLens()
  }

  React.useEffect(
    () => () => {
      press.current?.cleanup()
      clearTimeout(hideTimer.current)
      clearTimeout(flashTimer.current)
    },
    []
  )
  // A press that gets disabled midway lets go.
  React.useEffect(() => {
    if (disabled) endPress()
  }, [disabled]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- fill + mark ---------- */
  const fill = useMotionValue(on ? 1 : 0)
  const fillScale = useTransform(fill, [0, 1], [0.55, 1])
  const fillOpacity = useTransform(fill, [0, 0.35], [0, 1], { clamp: true })
  React.useEffect(() => {
    animate(fill, on ? 1 : 0, reduceMotion ? INSTANT : on ? POP : { duration: 0.16, ease: "easeOut" })
  }, [on, reduceMotion]) // eslint-disable-line react-hooks/exhaustive-deps

  const draw = (visible: boolean) => ({
    initial: false as const,
    animate: { pathLength: visible ? 1 : 0, opacity: visible ? 1 : 0 },
    transition: reduceMotion
      ? INSTANT
      : visible
        ? { pathLength: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const, delay: 0.04 }, opacity: { duration: 0.01 } }
        : { pathLength: { duration: 0.12, ease: "easeIn" as const }, opacity: { duration: 0.12 } },
  })

  return (
    <CheckboxPrimitive.Root
      {...props}
      data-slot="checkbox"
      data-size={size}
      checked={checked}
      onCheckedChange={setChecked}
      disabled={disabled}
      className={cn(
        "peer group/checkbox relative inline-grid shrink-0 place-items-center border border-border bg-card p-0 text-primary-foreground shadow-[0_1px_2px_oklch(0_0_0_/_0.04)] outline-none select-none transition-colors duration-200",
        "hover:border-foreground/30 data-[state=checked]:border-transparent data-[state=indeterminate]:border-transparent dark:bg-input/30",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive/70 aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        "disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "size-4 rounded-[5px]" : "size-5 rounded-[6px]",
        className
      )}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        if (e.defaultPrevented || disabled || reduceMotion || e.button !== 0) return
        press.current?.cleanup()
        const startX = e.clientX
        const startY = e.clientY
        // No pointer capture: releasing outside the box must still cancel the click.
        const move = (ev: PointerEvent) => {
          if (ev.pointerId !== e.pointerId) return
          pullX.set(rubberBand(ev.clientX - startX))
          pullY.set(rubberBand(ev.clientY - startY))
        }
        const up = (ev: PointerEvent) => {
          if (ev.pointerId === e.pointerId) endPress()
        }
        window.addEventListener("pointermove", move)
        window.addEventListener("pointerup", up)
        window.addEventListener("pointercancel", up)
        press.current = {
          cleanup: () => {
            window.removeEventListener("pointermove", move)
            window.removeEventListener("pointerup", up)
            window.removeEventListener("pointercancel", up)
          },
        }
        showLens()
      }}
      onClick={(e) => {
        onClick?.(e)
        // Keyboard (Space) and label clicks have detail 0: flash the lens like a tap.
        if (e.detail === 0 && !disabled && !e.defaultPrevented) {
          showLens()
          flashTimer.current = setTimeout(hideLens, 180)
        }
      }}
    >
      {/* Layers, bottom to top: fill, glass lens, mark. -1px covers the border. */}
      <motion.span
        aria-hidden
        data-slot="checkbox-fill"
        className="pointer-events-none absolute -inset-px rounded-[inherit] bg-primary shadow-[0_1px_0_0_oklch(1_0_0_/_0.15)_inset,0_1px_2px_oklch(0_0_0_/_0.10)]"
        style={{ scale: fillScale, opacity: fillOpacity }}
      />
      {lens ? (
        // Centred on the box; +2px makes the size relative to the border box.
        <motion.span
          aria-hidden
          data-slot="checkbox-glass"
          className="pointer-events-none absolute top-1/2 left-1/2 size-[calc((100%+2px)*1.45)]"
          style={{ x: "-50%", y: "-50%", scale: glassScale, opacity }}
        >
          <motion.span
            className="absolute inset-0 rounded-full"
            style={{ ...GLASS_STYLE, x: pullX, y: pullY, scaleX, scaleY }}
          />
        </motion.span>
      ) : null}
      <svg
        aria-hidden
        data-slot="checkbox-indicator"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none relative size-[78%]"
      >
        <motion.path d="M5 12.5l4.5 4.5L19 7.5" {...draw(checked === true)} />
        <motion.path d="M6 12h12" {...draw(checked === "indeterminate")} />
      </svg>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
export type { CheckedState }
