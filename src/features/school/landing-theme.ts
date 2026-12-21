import type { LandingAccent } from '@/lib/api'

export const LANDING_ACCENTS: { id: LandingAccent; label: string }[] = [
  { id: 'forest', label: 'Forest' },
  { id: 'gold', label: 'Gold' },
  { id: 'clay', label: 'Clay' },
  { id: 'blue', label: 'Blue' },
]

export const landingAccentClass: Record<
  LandingAccent,
  { hero: string; button: string; chip: string; text: string; line: string; border: string }
> = {
  forest: {
    hero: 'bg-[oklch(0.38_0.07_158)] text-[oklch(0.98_0.01_95)]',
    button: 'bg-[oklch(0.38_0.07_158)] text-white hover:bg-[oklch(0.34_0.07_158)]',
    chip: 'bg-[oklch(0.38_0.07_158)]',
    text: 'text-[oklch(0.38_0.07_158)]',
    line: 'bg-[oklch(0.38_0.07_158)]',
    border: 'border-[oklch(0.38_0.07_158)]',
  },
  gold: {
    hero: 'bg-[oklch(0.62_0.12_85)] text-[oklch(0.27_0.03_155)]',
    button: 'bg-[oklch(0.62_0.12_85)] text-[oklch(0.27_0.03_155)] hover:bg-[oklch(0.56_0.12_85)]',
    chip: 'bg-[oklch(0.62_0.12_85)]',
    text: 'text-[oklch(0.52_0.12_85)]',
    line: 'bg-[oklch(0.62_0.12_85)]',
    border: 'border-[oklch(0.62_0.12_85)]',
  },
  clay: {
    hero: 'bg-[oklch(0.62_0.16_25)] text-white',
    button: 'bg-[oklch(0.62_0.16_25)] text-white hover:bg-[oklch(0.56_0.16_25)]',
    chip: 'bg-[oklch(0.62_0.16_25)]',
    text: 'text-[oklch(0.62_0.16_25)]',
    line: 'bg-[oklch(0.62_0.16_25)]',
    border: 'border-[oklch(0.62_0.16_25)]',
  },
  blue: {
    hero: 'bg-[oklch(0.48_0.08_220)] text-white',
    button: 'bg-[oklch(0.48_0.08_220)] text-white hover:bg-[oklch(0.43_0.08_220)]',
    chip: 'bg-[oklch(0.48_0.08_220)]',
    text: 'text-[oklch(0.48_0.08_220)]',
    line: 'bg-[oklch(0.48_0.08_220)]',
    border: 'border-[oklch(0.48_0.08_220)]',
  },
}

export const featureCardClass = [
  'bg-[#5ec4b0] text-white',
  'bg-[#f0b429] text-white',
  'bg-[#e36b6b] text-white',
]
