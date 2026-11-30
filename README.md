# React candlestick chart component

A candlestick chart for React and Tailwind with a volume pane, a magnet crosshair and a live OHLC legend, drawn in plain SVG. MIT, TypeScript, no chart library to install.

![React candlestick chart component](images/07-candlestick.png)

**Live demo:** https://ssych.com/library/candlestick

## Install

With the shadcn CLI, into any React project that uses Tailwind:

```bash
npx shadcn@latest add @ssych/candlestick
```

The source lands in your project and is yours to change. Or copy the files by hand:

- `components/ui/candlestick.tsx`
- `components/ui/use-width.ts`
- `components/ui/chart-measure.tsx`
- `components/ui/chart-overlay.tsx`
- `lib/utils.ts`

and install `clsx`, `motion`, `tailwind-merge`.

## Use

```tsx
import { Candlestick } from "@/components/ui/candlestick"

export default function Chart() {
  return (
    <Candlestick
      name="Alphabet"
      symbol="GOOGL"
      candles={[{ o: 185.1, h: 188.2, l: 184.6, c: 187.65, v: 24600000 }]}
      start={Date.UTC(2026, 10, 2)}
      interval={24 * 60 * 60 * 1000}
      volumeUnit={1}
    />
  )
}
```

Props: candles (arrays of { o, h, l, c, v }), start, interval, name, symbol, height, markers (buy and sell), volumeUnit, measure, className.

It is sized for the bars one screen shows at once. It has no pan, zoom or indicator library, so for years of history you scroll through, a canvas library fits better.

## Related components

It is part of [ssych ui](https://ssych.com/library), free MIT components for trading and finance screens: volume-profile, sma-chart, range-navigator, depth-chart, equity-drawdown. See them together at https://ssych.com/library/s/financial-charts.

## License

MIT
