import type { AcademicTerm, AcademicYear } from '@/lib/api'

export function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(year, month - 1, day))
}

export function formatRange(start: string | null, end: string | null) {
  if (!start || !end) return 'Dates not set'
  return `${formatDate(start)} – ${formatDate(end)}`
}

export function rangesOverlap(start: string, end: string, otherStart: string, otherEnd: string) {
  return start <= otherEnd && otherStart <= end
}

export function suggestedYear(years: AcademicYear[] = [], today = new Date()) {
  const previous = [...years].sort((left, right) => right.ends_on.localeCompare(left.ends_on))[0]
  if (previous) {
    const startsOn = shiftIsoDate(previous.ends_on, 1)
    const endsOn = shiftIsoDate(previous.ends_on, 0, 1)
    const startYear = Number(startsOn.slice(0, 4))
    const endYear = Number(endsOn.slice(0, 4))
    return {
      name: startYear === endYear ? String(startYear) : `${startYear}/${endYear}`,
      startsOn,
      endsOn,
    }
  }
  const startYear = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1
  return {
    name: `${startYear}/${startYear + 1}`,
    startsOn: `${startYear}-09-01`,
    endsOn: `${startYear + 1}-07-31`,
  }
}

function shiftIsoDate(value: string, days: number, years = 0) {
  const [year, month, day] = value.split('-').map(Number)
  const shifted = new Date(year + years, month - 1, day + days)
  if (years !== 0 && shifted.getMonth() !== month - 1) {
    return toIsoDate(new Date(year + years, month, 0))
  }
  return toIsoDate(shifted)
}

function toIsoDate(value: Date) {
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${value.getFullYear()}-${month}-${day}`
}

export function termDateError(
  startsOn: string,
  endsOn: string,
  year: AcademicYear,
  terms: AcademicTerm[],
  termId: string,
) {
  if (startsOn === '' && endsOn === '') return null
  if (startsOn === '' || endsOn === '') return 'Enter both term dates, or leave both empty.'
  if (endsOn < startsOn) return 'The end date must be on or after the start date.'
  if (startsOn < year.starts_on || endsOn > year.ends_on) return 'These dates must fall inside the academic year.'
  const dated = terms
    .filter((item) => item.id !== termId && item.starts_on && item.ends_on)
    .map((item) => ({
      name: item.name,
      sequence: item.sequence,
      startsOn: item.starts_on ?? '',
      endsOn: item.ends_on ?? '',
    }))
  const current = terms.find((item) => item.id === termId)
  dated.push({
    name: current?.name ?? 'This term',
    sequence: current?.sequence ?? 0,
    startsOn,
    endsOn,
  })
  dated.sort((left, right) => left.sequence - right.sequence)
  for (let index = 1; index < dated.length; index += 1) {
    const earlier = dated[index - 1]
    const later = dated[index]
    if (later.startsOn <= earlier.endsOn) return `${later.name} must start after ${earlier.name} ends.`
  }
  return null
}
