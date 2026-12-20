import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
}: {
  data: { name: string; value: number }[]
  valueLabel: string
}) {
  return (
    <div className="h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke={chart.grid} />
          <XAxis
            type="number"
            allowDecimals={false}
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
