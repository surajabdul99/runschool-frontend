import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid var(--border)',
  background: 'var(--card)',
  color: 'var(--foreground)',
  fontSize: 12,
}

const chart = {
  green: 'oklch(0.42 0.08 158)',
  gold: 'oklch(0.72 0.12 85)',
  clay: 'oklch(0.58 0.14 35)',
  blue: 'oklch(0.55 0.08 220)',
  muted: 'oklch(0.94 0.015 95)',
  grid: 'oklch(0.88 0.02 95)',
  tick: 'oklch(0.48 0.03 155)',
}

export function DonutChart({
  data,
  centerLabel,
  centerValue,
}: {
  data: { name: string; value: number; color: string }[]
  centerLabel: string
  centerValue: string
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0)
  const slices = total === 0 ? [{ name: 'None', value: 1, color: chart.muted }] : data

  return (
    <div className="relative h-56">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius={62}
            outerRadius={86}
            paddingAngle={total === 0 ? 0 : 3}
            stroke="none"
          >
            {slices.map((item) => (
              <Cell key={item.name} fill={item.color} />
            ))}
          </Pie>
          {total > 0 ? <Tooltip contentStyle={tooltipStyle} /> : null}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-2xl leading-none font-[560] tracking-tight tabular-nums">{centerValue}</p>
        <p className="mt-1 text-xs text-muted-foreground">{centerLabel}</p>
      </div>
    </div>
  )
}

export function HorizontalBars({
  data,
  valueLabel,
  allowDecimals = false,
}: {
  data: { name: string; value: number }[]
  valueLabel: string
  allowDecimals?: boolean
}) {
  return (
    <div className="h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke={chart.grid} />
          <XAxis
            type="number"
            allowDecimals={allowDecimals}
            tick={{ fill: chart.tick, fontSize: 11 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={64}
            tick={{ fill: chart.tick, fontSize: 11 }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [value, valueLabel]}
          />
          <Bar dataKey="value" fill={chart.green} radius={[0, 6, 6, 0]} maxBarSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ScoreColumns({
  data,
}: {
  data: { name: string; value: number }[]
}) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 28 }}>
          <CartesianGrid vertical={false} stroke={chart.grid} />
          <XAxis
            dataKey="name"
            interval={0}
            angle={-32}
            textAnchor="end"
            height={56}
            tick={{ fill: chart.tick, fontSize: 11 }}
          />
          <YAxis domain={[0, 100]} tick={{ fill: chart.tick, fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [value, 'Average']} />
          <Bar dataKey="value" fill={chart.blue} radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function GaugeChart({
  value,
  label,
}: {
  value: number
  label: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="relative h-56">
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          data={[{ name: label, value: clamped, fill: chart.green }]}
          innerRadius="72%"
          outerRadius="100%"
          startAngle={210}
          endAngle={-30}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar dataKey="value" background={{ fill: chart.muted }} cornerRadius={8} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-4">
        <p className="text-2xl leading-none font-[560] tracking-tight tabular-nums">{clamped}%</p>
        <p className="mt-1 text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  )
}

export function CompositionBar({
  data,
}: {
  data: { name: string; value: number; color: string; display: string }[]
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="flex h-4 overflow-hidden rounded-full bg-muted">
        {total === 0 ? (
          <div className="h-full w-full bg-muted" />
        ) : (
          data.map((item) => (
            <div
              key={item.name}
              className="h-full"
              style={{ width: `${(item.value / total) * 100}%`, background: item.color }}
              title={`${item.name}: ${item.display}`}
            />
          ))
        )}
      </div>
      <div className="flex flex-col gap-2">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: item.color }} />
              {item.name}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {item.display}
              {total > 0 ? ` · ${Math.round((item.value / total) * 100)}%` : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function StatusTiles({
  items,
}: {
  items: { label: string; value: number; tone: 'green' | 'gold' | 'clay' }[]
}) {
  const tones = {
    green: 'bg-[oklch(0.42_0.08_158_/_0.12)] text-[oklch(0.32_0.06_158)]',
    gold: 'bg-[oklch(0.72_0.12_85_/_0.18)] text-[oklch(0.38_0.06_75)]',
    clay: 'bg-[oklch(0.58_0.14_35_/_0.14)] text-[oklch(0.42_0.1_35)]',
  }

  return (
    <div className="grid grid-cols-3 gap-2 py-2">
      {items.map((item) => (
        <div key={item.label} className={`rounded-xl px-3 py-4 ${tones[item.tone]}`}>
          <p className="text-2xl leading-none font-[560] tabular-nums">{item.value}</p>
          <p className="mt-2 text-xs">{item.label}</p>
        </div>
      ))}
    </div>
  )
}

export function ProgressMeter({
  done,
  remaining,
  doneLabel,
  remainingLabel,
}: {
  done: number
  remaining: number
  doneLabel: string
  remainingLabel: string
}) {
  const total = done + remaining
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)

  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-[oklch(0.42_0.08_158_/_0.12)] px-3 py-4 text-[oklch(0.32_0.06_158)]">
          <p className="text-2xl leading-none font-[560] tabular-nums">{done}</p>
          <p className="mt-2 text-xs">{doneLabel}</p>
        </div>
        <div className="rounded-xl bg-[oklch(0.72_0.12_85_/_0.18)] px-3 py-4 text-[oklch(0.38_0.06_75)]">
          <p className="text-2xl leading-none font-[560] tabular-nums">{remaining}</p>
          <p className="mt-2 text-xs">{remainingLabel}</p>
        </div>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between text-sm">
          <span>Moved forward</span>
          <span className="tabular-nums">{percent}%</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-chart-1" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </div>
  )
}

export function CompareBars({
  items,
}: {
  items: { name: string; value: number; display: string; color: string }[]
}) {
  const max = Math.max(...items.map((item) => item.value), 1)

  return (
    <div className="flex flex-col gap-4 py-2">
      {items.map((item) => (
        <div key={item.name}>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span>{item.name}</span>
            <span className="tabular-nums">{item.display}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{ width: `${(item.value / max) * 100}%`, background: item.color }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function RateRows({
  data,
}: {
  data: { name: string; value: number }[]
}) {
  return (
    <div className="flex max-h-80 flex-col gap-3 overflow-y-auto py-1">
      {data.map((item) => (
        <div key={item.name}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span>{item.name}</span>
            <span className="tabular-nums text-muted-foreground">{item.value}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-chart-1"
              style={{ width: `${Math.max(0, Math.min(100, item.value))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function AttendanceTrendChart({
  data,
}: {
  data: { label: string; present: number; absent: number; unmarked: number }[]
}) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={chart.grid} />
          <XAxis dataKey="label" tick={{ fill: chart.tick, fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fill: chart.tick, fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="present"
            name="Present"
            stackId="roll"
            stroke={chart.green}
            fill={chart.green}
            fillOpacity={0.85}
          />
          <Area
            type="monotone"
            dataKey="absent"
            name="Absent"
            stackId="roll"
            stroke={chart.clay}
            fill={chart.clay}
            fillOpacity={0.8}
          />
          <Area
            type="monotone"
            dataKey="unmarked"
            name="Not marked"
            stackId="roll"
            stroke={chart.gold}
            fill={chart.gold}
            fillOpacity={0.7}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function FeeClassChart({
  data,
}: {
  data: { name: string; collected: number; outstanding: number }[]
}) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={chart.grid} />
          <XAxis dataKey="name" tick={{ fill: chart.tick, fontSize: 11 }} />
          <YAxis tick={{ fill: chart.tick, fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="collected" name="Collected" fill={chart.green} radius={[6, 6, 0, 0]} maxBarSize={22} />
          <Bar dataKey="outstanding" name="Still to pay" fill={chart.gold} radius={[6, 6, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
