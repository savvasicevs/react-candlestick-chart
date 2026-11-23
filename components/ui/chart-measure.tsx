// provenance: original
"use client"

import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react"

/* Chart measure: press on a chart and drag sideways to measure a stretch of it (2026-11-10).
   The one copy for Price Scrubber and Candlestick, so the two read as one tool; it ships
   beside the charts that use it.

   useMeasure     the pointing and the measuring on a chart's svg. Pointing reads one index
                  (`hi`), as the charts did before. A press that travels 4px sideways becomes
                  a measure between the pressed index and the pointer's; the pointer is
                  captured, so the drag carries on past the chart's edge. Letting go keeps the
                  measure, and it then owns the readout: the next press or Escape lets it go.
                  From the keyboard the arrows point, Shift with an arrow measures, Home and
                  End jump to the ends.
   MeasureBand    the lit stretch: a band in the move's hue at 8% between the two ends, and
                  whatever it is handed drawn inside the stretch only (a line's full strength
                  copy). What sits outside rests at MEASURE_REST.
   MeasureAnchor  the rule where the press landed: 1px of ink at /20, the crosshair's twin.

   Motion: the band fades in over 150ms and out over 120ms (leave faster than you came).
   Its edges are plain attributes, so they sit on the pointer with no tween, and the figures
   a measure changes are reads that swap in place. A measure made from the keyboard appears
   and leaves at once. Reduced motion keeps the two fades, since nothing travels. */

const EASE_CSS = "cubic-bezier(0.16, 1, 0.3, 1)"
/** px of sideways travel before a press becomes a measure (--distance-micro), so a click never does */
const START = 4
/** what sits outside a measured stretch rests here (the house rest dim) */
export const MEASURE_REST = 0.45

export interface MeasureSpan {
  /** one per measure */
  id: number
  /** the index the press landed on, and the one under the pointer */
  a: number
  b: number
  /** the same two in time order */
  from: number
  to: number
  /** made from the keyboard, so it appears with no fade */
  instant: boolean
}

/** pointing and drag-to-measure for a chart's svg; spread `bind` on the svg */
export function useMeasure({
  ref,
  width,
  at,
  count,
  enabled = false,
}: {
  ref: RefObject<SVGSVGElement | null>
  /** the chart's width in its own units (the viewBox) */
  width: number
  /** the index under an x given in the chart's own units; clamped to the series here */
  at: (px: number) => number
  /** how many points or bars the series has */
  count: number
  /** off: the chart only points, exactly as it did before */
  enabled?: boolean
}) {
  const [pointed, setHi] = useState<number | null>(null)
  const [held, setHeld] = useState<{ id: number; a: number; b: number; instant: boolean } | null>(null)
  /* the press in flight: its pointer, where it landed, and its measure's id once it has travelled */
  const press = useRef<{ pointer: number; x: number; i: number; id: number } | null>(null)
  const serial = useRef(0)
  const last = count - 1

  /* a series that got shorter lets go of a point or a measure it no longer has */
  const hi = pointed !== null && pointed <= last ? pointed : null
  const span = useMemo<MeasureSpan | null>(
    () => (enabled && held && held.a <= last && held.b <= last ? { ...held, from: Math.min(held.a, held.b), to: Math.max(held.a, held.b) } : null),
    [enabled, held, last],
  )
  const on = span !== null

  /* Escape lets a measure go wherever the focus is. The listener sits on the chart's own
     document, since a preview frame's keys never reach the page that holds it. */
  useEffect(() => {
    if (!on) return
    const doc = ref.current?.ownerDocument ?? document
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return
      press.current = null
      setHeld(null)
    }
    doc.addEventListener("keydown", onKey)
    return () => doc.removeEventListener("keydown", onKey)
  }, [on, ref])

  const locate = (clientX: number) => {
    const el = ref.current
    if (!el || count === 0) return null
    const r = el.getBoundingClientRect()
    return Math.max(0, Math.min(last, at(((clientX - r.left) / (r.width || 1)) * width)))
  }

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const i = locate(e.clientX)
    if (i === null) return
    setHi(i)
    const p = press.current
    if (!p || p.pointer !== e.pointerId) return
    if (!p.id && Math.abs(e.clientX - p.x) >= START) p.id = ++serial.current
    const id = p.id
    if (id) setHeld((s) => (s && s.id === id && s.b === i ? s : { id, a: p.i, b: i, instant: false }))
  }

  const down = (e: PointerEvent<SVGSVGElement>) => {
    /* one pointer measures: a second finger or another button is not a new press */
    if (!e.isPrimary || e.button !== 0 || press.current) return
    const i = locate(e.clientX)
    if (i === null) return
    press.current = { pointer: e.pointerId, x: e.clientX, i, id: 0 }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    /* the next press lets the last measure go, whether it turns out a click or a new drag */
    setHeld(null)
    setHi(i)
  }

  const up = (e: PointerEvent<SVGSVGElement>) => {
    const p = press.current
    if (!p || p.pointer !== e.pointerId) return
    press.current = null
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    /* a drag that came back to where it started measured nothing */
    setHeld((s) => (s && s.id === p.id && s.a === s.b ? null : s))
  }

  const leave = () => {
    if (!press.current) setHi(null)
  }

  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "Escape") {
      /* the document listener lets a measure go; with none held, Escape puts the crosshair away */
      if (!on) setHi(null)
      return
    }
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : e.key === "Home" ? -count : e.key === "End" ? count : 0
    if (!by || count === 0) return
    e.preventDefault()
    const from = span ? span.b : (hi ?? last)
    const next = Math.max(0, Math.min(last, from + by))
    setHi(next)
    setHeld(e.shiftKey ? { id: span ? span.id : ++serial.current, a: span ? span.a : from, b: next, instant: true } : null)
  }

  /* focus from the keyboard reads the last point, the way pointing would */
  const focus = (e: FocusEvent<SVGSVGElement>) => {
    if (hi === null && count > 0 && e.currentTarget.matches(":focus-visible")) setHi(last)
  }

  const reset = () => {
    press.current = null
    setHi(null)
    setHeld(null)
  }

  const bind = enabled
    ? {
        onPointerDown: down,
        onPointerMove: move,
        onPointerUp: up,
        onPointerCancel: up,
        onPointerLeave: leave,
        onKeyDown: key,
        onFocus: focus,
        onBlur: leave,
        tabIndex: 0,
        "aria-keyshortcuts": "ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight Home End Escape",
      }
    : { onPointerMove: move, onPointerLeave: leave }

  return {
    /** the pointed index, or null */
    hi,
    /** the measured stretch, or null */
    span,
    /** where the crosshair stands: the measure's moving end, else the pointed index */
    point: span ? span.b : hi,
    bind,
    /** puts the pointing and the measure away (a new series) */
    reset,
  }
}

/** the lit stretch of a measure; draw it in the chart's svg, under the crosshair */
export function MeasureBand({
  span,
  x,
  top,
  bottom,
  color,
  children,
}: {
  span: MeasureSpan | null
  /** an index's x in the chart's own units */
  x: (i: number) => number
  /** the band's top and bottom in the chart's own units */
  top: number
  bottom: number
  /** the measured move's hue */
  color: string
  /** drawn at full strength inside the stretch only: a line chart's lit copy */
  children?: ReactNode
}) {
  const uid = useId().replace(/:/g, "")
  /* the last measure stays drawn while it fades out, with what it lit */
  const [kept, setKept] = useState<{ span: MeasureSpan; x1: number; w: number; color: string; children: ReactNode } | null>(null)
  const live = span ? { span, x1: x(span.from), w: Math.max(0, x(span.to) - x(span.from)), color, children } : null
  if (live && live.span !== kept?.span) setKept(live)
  /* a measure made from the keyboard also leaves at once: keys get no animation */
  if (!live && kept?.span.instant) setKept(null)
  const s = live ?? kept

  return (
    <g
      data-measure={span ? `${span.from}-${span.to}` : undefined}
      pointerEvents="none"
      style={{
        opacity: span ? 1 : 0,
        transition: span ? (span.instant ? "none" : `opacity 150ms ${EASE_CSS}`) : `opacity 120ms ${EASE_CSS}`,
      }}
      onTransitionEnd={() => {
        if (!span) setKept(null)
      }}
    >
      {s && (
        <>
          <rect x={s.x1} y={top} width={s.w} height={bottom - top} style={{ fill: `color-mix(in srgb, ${s.color} 8%, transparent)` }} />
          {s.children && (
            <>
              <clipPath id={`${uid}-span`}>
                <rect x={s.x1} y={top - 4} width={s.w} height={bottom - top + 8} />
              </clipPath>
              <g clipPath={`url(#${uid}-span)`}>{s.children}</g>
            </>
          )}
        </>
      )}
    </g>
  )
}

/** the rule where a measure's press landed; it comes and goes with no animation */
export function MeasureAnchor({ span, x, top, bottom }: { span: MeasureSpan | null; x: (i: number) => number; top: number; bottom: number }) {
  if (!span) return null
  return <line x1={x(span.a)} y1={top} x2={x(span.a)} y2={bottom} stroke="var(--foreground)" strokeOpacity={0.2} strokeWidth={1} pointerEvents="none" />
}
