import {
  BookOpen,
  Check,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  Menu,
  Pencil,
  Phone,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link } from 'react-router'

import { LandingCount, LandingParallax, LandingReveal } from '@/features/school/landing-motion'
import { scrollToLandingSection } from '@/features/school/landing-scroll'
import { featureCardClass, landingAccentClass } from '@/features/school/landing-theme'
import {
  defaultAboutPoints,
  defaultFeatureCards,
  galleryFilters,
  landingCounters,
  landingEvents,
  landingGallery,
  landingHours,
  landingImages,
  type GalleryFilter,
} from '@/features/school/landing-static'
import type { SchoolLanding } from '@/lib/api'
import { schoolPath } from '@/lib/tenant'

const featureIcons = [Pencil, BookOpen, Users]
const joinSteps = [
  {
    title: 'Request info',
    body: 'Call or write to the school office for admission details.',
    action: 'Request Info',
    href: '#contact',
    icon: Phone,
  },
  {
    title: 'Apply now',
    body: 'Visit the school, meet the staff, and ask about a class place.',
    action: 'Apply Online',
    href: '#contact',
    icon: GraduationCap,
  },
  {
    title: 'Submit',
    body: 'Complete admission with the school office and join the class.',
    action: 'Submit Form',
    href: '#contact',
    icon: BookOpen,
  },
]
const navItems = [
  ['#home', 'Home'],
  ['#about', 'About'],
  ['#highlights', 'Features'],
  ['#join', 'Admissions'],
  ['#gallery', 'Gallery'],
  ['#events', 'Events'],
  ['#contact', 'Contact'],
] as const

export function SchoolLandingView({
  landing,
  preview = false,
}: {
  landing: SchoolLanding
  preview?: boolean
}) {
  const accent = landingAccentClass[landing.accent] ?? landingAccentClass.forest
  const [menuOpen, setMenuOpen] = useState(false)
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('All')
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterSent, setNewsletterSent] = useState(false)
  const highlights = landing.highlights.filter((item) => item.title.trim())
  const featureCards = highlights.length > 0 ? highlights : defaultFeatureCards
  const aboutPoints =
    highlights.length > 0 ? highlights.map((item) => item.title) : defaultAboutPoints
  const heroSrc = landing.hero_image || landingImages.hero
  const locationLabel = [landing.address, landing.location].filter(Boolean).join(', ')
  const visibleGallery = useMemo(
    () =>
      galleryFilter === 'All'
        ? landingGallery
        : landingGallery.filter((item) => item.filter === galleryFilter),
    [galleryFilter],
  )

  useEffect(() => {
    const scrollToHash = () => {
      const id = window.location.hash.slice(1)
      if (id) scrollToLandingSection(id)
    }
    if (window.location.hash) scrollToHash()
    window.addEventListener('hashchange', scrollToHash)
    return () => window.removeEventListener('hashchange', scrollToHash)
  }, [])

  const handleHashClick = (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest('a[href^="#"]')
    if (!(link instanceof HTMLAnchorElement)) return
    const hash = link.getAttribute('href')
    if (!hash || hash === '#') return
    if (!scrollToLandingSection(hash.slice(1))) return
    event.preventDefault()
    setMenuOpen(false)
    if (!preview) history.pushState(null, '', hash)
  }

  return (
    <div
      className="landing-page flex min-h-full w-full flex-col bg-white text-[#222]"
      onClick={handleHashClick}
    >
      <div className="bg-[#3d3d3d] px-4 py-2 text-xs text-white/90 sm:text-sm">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-4">
            {landing.phone_number ? (
              <ContactItem
                icon={Phone}
                label={landing.phone_number}
                href={`tel:${landing.phone_number}`}
              />
            ) : null}
            {locationLabel ? <ContactItem icon={MapPin} label={locationLabel} /> : null}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <ContactItem icon={Clock} label={landingHours} />
            {landing.email ? (
              <ContactItem icon={Mail} label={landing.email} href={`mailto:${landing.email}`} />
            ) : null}
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-20 border-b border-black/5 bg-white shadow-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <a href="#home" className="flex min-w-0 items-center gap-3">
            {landing.logo ? (
              <img src={landing.logo} alt="" className="size-11 shrink-0 object-contain" />
            ) : (
              <span
                className={`flex size-11 items-center justify-center rounded-md text-sm font-semibold text-white ${accent.chip}`}
              >
                {initials(landing.school_name)}
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-lg font-semibold tracking-tight">
                {landing.school_name}
              </span>
              <span className="block truncate text-xs text-[#777]">
                {landing.location || 'School home'}
              </span>
            </span>
          </a>
          <nav className="hidden items-center gap-5 text-sm font-medium uppercase tracking-wide text-[#333] md:flex">
            {navItems.map(([href, label], index) => (
              <a
                key={href}
                href={href}
                className={index === 0 ? `border-b-2 pb-1 ${accent.border}` : 'hover:opacity-70'}
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <SignInLink preview={preview} className={accent.button} />
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-sm border border-black/10 md:hidden"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav className="border-t px-4 py-3 md:hidden">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 text-sm font-medium uppercase tracking-wide">
              {navItems.map(([href, label]) => (
                <a key={href} href={href} onClick={() => setMenuOpen(false)}>
                  {label}
                </a>
              ))}
            </div>
          </nav>
        ) : null}
      </header>

      <main className="flex flex-1 flex-col">
        <section
          id="home"
          className="relative isolate min-h-[28rem] scroll-mt-28 overflow-hidden sm:min-h-[36rem]"
        >
          <img
            src={heroSrc}
            alt=""
            className="landing-hero-zoom absolute inset-0 size-full object-cover"
          />
          <div className="absolute inset-0 bg-black/45" />
          <div className="relative mx-auto flex min-h-[28rem] w-full max-w-4xl flex-col items-center justify-center px-4 py-20 text-center text-white sm:min-h-[36rem]">
            <p className="landing-hero-eyebrow text-xs font-semibold uppercase tracking-[0.22em] text-[#f0b429]">
              Apply for admission
            </p>
            <h1 className="landing-hero-title mt-4 font-brand text-4xl leading-[1.15] font-[560] tracking-tight sm:text-5xl">
              {landing.tagline || `How to enroll your child at ${landing.school_name}?`}
            </h1>
            <p className="landing-hero-sub mt-4 max-w-2xl text-base text-white/90">
              {landing.school_name}
            </p>
            <a
              href="#join"
              className={`landing-hero-cta mt-8 inline-flex h-10 items-center rounded-sm px-5 text-sm font-semibold uppercase tracking-wide ${accent.button}`}
            >
              Apply now
            </a>
          </div>
        </section>

        <section
          id="highlights"
          className="relative z-10 mx-auto -mt-16 w-full max-w-6xl scroll-mt-28 px-4"
        >
          <LandingReveal variant="fade">
            <div className="grid overflow-hidden shadow-lg md:grid-cols-3">
              {featureCards.slice(0, 3).map((item, index) => {
                const Icon = featureIcons[index] ?? Pencil
                return (
                  <div
                    key={item.title}
                    className={`flex flex-col items-center px-6 py-10 text-center transition duration-300 hover:-translate-y-1 ${featureCardClass[index] ?? featureCardClass[0]}`}
                  >
                    <Icon className="size-10" strokeWidth={1.5} />
                    <h2 className="mt-4 text-2xl font-semibold">{item.title}</h2>
                    {item.body ? (
                      <p className="mt-3 text-sm leading-6 text-white/90">{item.body}</p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </LandingReveal>
        </section>

        <section
          id="about"
          className="mx-auto grid w-full max-w-6xl scroll-mt-28 items-center gap-10 px-4 py-16 md:grid-cols-2"
        >
          <LandingReveal>
            <div className="flex flex-col gap-4">
              <img
                src={landing.hero_image || landingImages.aboutCampus}
                alt=""
                className="h-64 w-full object-cover lg:h-72"
              />
              <div className="grid grid-cols-[1fr_8.5rem] gap-4">
                <img
                  src={landingImages.aboutStudents}
                  alt=""
                  className="h-40 w-full object-cover"
                />
                <div className={`flex flex-col justify-center px-4 py-5 text-white ${accent.chip}`}>
                  <p className="text-4xl font-semibold">15+</p>
                  <p className="mt-1 text-sm leading-5">Years Experience Working</p>
                </div>
              </div>
            </div>
          </LandingReveal>
          <LandingReveal delay={150}>
            <h2 className="font-brand text-4xl font-[560] tracking-tight">Discover our School</h2>
            <p className="mt-2 text-lg text-[#444]">
              {landing.tagline || `Learning and care at ${landing.school_name}.`}
            </p>
            <div className={`mt-4 h-0.5 w-16 ${accent.line}`} />
            <p className="mt-6 text-base leading-7 text-[#666]">
              {landing.about ||
                `${landing.school_name} is a school for families who want a steady day of learning, care, and progress.`}
            </p>
            <ul className="mt-6 flex flex-col gap-3">
              {aboutPoints.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-[#444]">
                  <span
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-white ${accent.chip}`}
                  >
                    <Check className="size-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <a
              href="#contact"
              className={`mt-8 inline-flex h-10 items-center rounded-sm px-5 text-sm font-semibold ${accent.button}`}
            >
              Read More
            </a>
          </LandingReveal>
        </section>

        <section className="relative isolate overflow-hidden px-4 py-16 text-center text-white">
          <LandingParallax src={landingImages.goals} overlayClass="bg-black/65" />
          <div className="relative mx-auto max-w-5xl">
            <LandingReveal variant="fade">
              <h2 className="font-brand text-4xl font-[560] tracking-tight">Our Goals</h2>
              <p className="mx-auto mt-4 max-w-3xl text-base leading-7 text-white/85">
                {landing.about ||
                  `${landing.school_name} works toward strong teaching, steady attendance, and families who feel welcome.`}
              </p>
            </LandingReveal>
            <div className="mt-12 grid gap-8 sm:grid-cols-2 md:grid-cols-4">
              {landingCounters.map((item, index) => (
                <LandingReveal key={item.label} delay={index * 150}>
                  <div className="border-white/20 lg:border-r lg:last:border-r-0">
                    <p className="text-5xl font-semibold text-[#f0b429]">
                      <LandingCount value={item.value} />
                    </p>
                    <p className="mt-2 text-sm text-white/85">{item.label}</p>
                  </div>
                </LandingReveal>
              ))}
            </div>
          </div>
        </section>

        <section id="join" className="scroll-mt-28 bg-[#f7f7f7] px-4 py-16">
          <div className="mx-auto w-full max-w-6xl text-center">
            <LandingReveal variant="fade">
              <h2 className="font-brand text-4xl font-[560] tracking-tight">Admissions Process</h2>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-[#666]">
                Families can contact {landing.school_name} to ask about a class, visit the school, and
                complete admission with the office.
              </p>
            </LandingReveal>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {joinSteps.map((step, index) => (
                <LandingReveal key={step.title} variant="bounce" delay={index * 200}>
                  <div className="bg-white px-6 py-10 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md">
                    <step.icon className={`mx-auto size-12 ${accent.text}`} strokeWidth={1.4} />
                    <h3 className="mt-5 text-sm font-semibold uppercase tracking-wide">{step.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-[#666]">{step.body}</p>
                    <a
                      href={step.href}
                      className={`mt-6 inline-flex h-10 items-center rounded-sm px-5 text-sm font-semibold ${accent.button}`}
                    >
                      {step.action}
                    </a>
                  </div>
                </LandingReveal>
              ))}
            </div>
          </div>
        </section>

        <section id="gallery" className="relative isolate scroll-mt-28 overflow-hidden px-4 py-16">
          <LandingParallax src={landingImages.aboutStudents} overlayClass="bg-black/70" />
          <div className="relative mx-auto w-full max-w-6xl text-center text-white">
            <LandingReveal variant="fade">
              <h2 className="font-brand text-4xl font-[560] tracking-tight">Our Gallery</h2>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-white/85">
                A look at class time, play, campus life, and school activities.
              </p>
            </LandingReveal>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              {galleryFilters.map((filter, index) => (
                <button
                  key={filter}
                  type="button"
                  className={
                    galleryFilter === filter
                      ? 'font-semibold text-[#f0b429]'
                      : 'text-white/80 hover:text-white'
                  }
                  onClick={() => setGalleryFilter(filter)}
                >
                  {index > 0 ? <span className="mr-3 text-white/40">/</span> : null}
                  {filter}
                </button>
              ))}
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
              {visibleGallery.map((item, index) => (
                <LandingReveal key={item.src} delay={index * 80}>
                  <img
                    src={item.src}
                    alt={item.alt}
                    className="h-36 w-full object-cover transition duration-300 hover:scale-[1.03] sm:h-44"
                  />
                </LandingReveal>
              ))}
            </div>
          </div>
        </section>

        <section id="events" className="scroll-mt-28 bg-white px-4 py-16">
          <div className="mx-auto w-full max-w-6xl">
            <LandingReveal variant="fade" className="text-center">
              <h2 className="font-brand text-4xl font-[560] tracking-tight">Upcoming Events</h2>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-[#666]">
                Sample dates for now. The school office can share the current calendar.
              </p>
            </LandingReveal>
            <div className="mt-10 flex flex-col gap-10">
              {landingEvents.map((event, index) => (
                <LandingReveal key={event.title} delay={index * 150}>
                  <article className="grid items-center gap-6 md:grid-cols-[6rem_minmax(0,1fr)_16rem]">
                    <div className="text-center md:text-left">
                      <p className={`text-5xl font-semibold ${accent.text}`}>{event.day}</p>
                      <p
                        className={`mt-2 inline-flex px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white ${accent.chip}`}
                      >
                        {event.month}
                      </p>
                    </div>
                    <div>
                      <p className="flex flex-wrap gap-4 text-sm text-[#777]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className={`size-3.5 ${accent.text}`} />
                          {event.time}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className={`size-3.5 ${accent.text}`} />
                          {landing.location || landing.school_name}
                        </span>
                      </p>
                      <h3 className="mt-3 text-2xl font-semibold">{event.title}</h3>
                      <p className="mt-3 text-sm leading-6 text-[#666]">{event.body}</p>
                    </div>
                    <img src={event.image} alt="" className="h-40 w-full object-cover" />
                  </article>
                </LandingReveal>
              ))}
            </div>
          </div>
        </section>

        <section className={`px-4 py-12 text-white ${accent.hero}`}>
          <LandingReveal variant="fade">
            <div className="mx-auto grid w-full max-w-6xl items-center gap-8 md:grid-cols-2">
            <div>
              <h2 className="font-brand text-3xl font-[560] tracking-tight">
                Subscribe To Our Newsletter
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/85">
                Leave an email and the school can share term dates, visits, and notices.
              </p>
            </div>
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                if (!newsletterEmail.trim()) return
                setNewsletterSent(true)
              }}
            >
              <p className="text-lg font-semibold">Your Email Address</p>
              <div className="flex overflow-hidden rounded-sm bg-white">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(event) => {
                    setNewsletterEmail(event.target.value)
                    setNewsletterSent(false)
                  }}
                  placeholder="Your Email Address"
                  className="h-12 min-w-0 flex-1 px-4 text-sm text-[#222] outline-none"
                />
                <button
                  type="submit"
                  className="h-12 bg-[#222] px-5 text-sm font-semibold text-white"
                >
                  Subscribe
                </button>
              </div>
              {newsletterSent ? (
                <p className="text-sm text-white/90">Thank you. The school will be in touch.</p>
              ) : null}
            </form>
          </div>
          </LandingReveal>
        </section>
      </main>

      <footer id="contact" className="scroll-mt-28 bg-white px-4 pt-12 pb-6">
        <div className="mx-auto grid w-full max-w-6xl gap-8 md:grid-cols-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide">Contact us</h2>
            <div className="mt-4 flex flex-col gap-4 text-sm text-[#555]">
              {locationLabel ? (
                <p>
                  <span className="flex items-center gap-2 font-semibold text-[#222]">
                    <MapPin className={`size-4 ${accent.text}`} />
                    Address
                  </span>
                  <span className="mt-1 block pl-6">{locationLabel}</span>
                </p>
              ) : null}
              {landing.phone_number ? (
                <p>
                  <span className="flex items-center gap-2 font-semibold text-[#222]">
                    <Phone className={`size-4 ${accent.text}`} />
                    Phone
                  </span>
                  <span className="mt-1 block pl-6">{landing.phone_number}</span>
                </p>
              ) : null}
              {landing.email ? (
                <p>
                  <span className="flex items-center gap-2 font-semibold text-[#222]">
                    <Mail className={`size-4 ${accent.text}`} />
                    Email
                  </span>
                  <span className="mt-1 block pl-6">{landing.email}</span>
                </p>
              ) : null}
            </div>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide">Company</h2>
            <div className="mt-4 flex flex-col gap-2 text-sm text-[#555]">
              <a href="#about">About Us</a>
              <a href="#highlights">Features</a>
              <a href="#join">Admissions</a>
              <a href="#gallery">Gallery</a>
            </div>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide">Useful link</h2>
            <div className="mt-4 flex flex-col gap-2 text-sm text-[#555]">
              <a href="#events">Events</a>
              <a href="#contact">Contact</a>
              {preview ? <span>Sign in</span> : <Link to={schoolPath('/login')}>Sign in</Link>}
            </div>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide">Gallery</h2>
            <div className="mt-4 grid grid-cols-4 gap-1">
              {landingGallery.map((item) => (
                <a key={item.src} href="#gallery">
                  <img src={item.src} alt="" className="h-12 w-full object-cover" />
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="mx-auto mt-10 flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-4 text-xs uppercase tracking-wide text-[#777]">
          <p>
            Copyright © 2026 {landing.school_name}
          </p>
          <p>RunSchool</p>
        </div>
      </footer>
    </div>
  )
}

function ContactItem({
  icon: Icon,
  label,
  href,
}: {
  icon: typeof Phone
  label: string
  href?: string
}) {
  const content = (
    <>
      <Icon className="size-3.5 shrink-0" />
      <span>{label}</span>
    </>
  )
  if (!href) return <span className="inline-flex items-center gap-2">{content}</span>
  return (
    <a href={href} className="inline-flex items-center gap-2 hover:text-white">
      {content}
    </a>
  )
}

function SignInLink({ preview, className }: { preview: boolean; className: string }) {
  const classes = `inline-flex h-10 items-center rounded-sm px-5 text-sm font-semibold uppercase tracking-wide ${className}`
  if (preview) return <span className={classes}>Sign in</span>
  return (
    <Link to={schoolPath('/login')} className={classes}>
      Sign in
    </Link>
  )
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
}
