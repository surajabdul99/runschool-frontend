const RESERVED_SUBDOMAINS = new Set(['www', 'api', 'app', 'admin', 'static', 'cdn'])
const RESERVED_PATHS = new Set(['platform', 'login', 'forgot-password', 'reset-password'])
const PATH_TENANT_HOSTS = new Set(['localhost', '127.0.0.1'])
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function normalizeSlug(value: string | null | undefined): string | null {
  if (!value) return null
  const slug = value.trim().toLowerCase()
  if (!SLUG_PATTERN.test(slug) || RESERVED_SUBDOMAINS.has(slug)) return null
  return slug
}

export function usesPathTenant(hostname = window.location.hostname): boolean {
  const host = bareHost(hostname)
  return PATH_TENANT_HOSTS.has(host) || isAzureAppHost(host)
}

export function resolveSchoolSlug(
  hostname = window.location.hostname,
  pathname = window.location.pathname,
): string | null {
  const configured = normalizeSlug(import.meta.env.VITE_SCHOOL_SLUG)
  if (configured) return configured

  const host = bareHost(hostname)
  const baseDomain = (import.meta.env.VITE_BASE_DOMAIN || 'runschool.ai').toLowerCase()
  const fromHost = slugFromHost(host, baseDomain) ?? slugFromLocalhost(host)
  if (fromHost) return fromHost
  if (!usesPathTenant(hostname)) return null
  return slugFromPath(pathname)
}

export function schoolPath(path = '/'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  const slug = resolveSchoolSlug()
  if (!usesPathTenant() || !slug) return normalized
  if (normalized === '/') return `/${slug}`
  return `/${slug}${normalized}`
}

export function schoolPublicAddress(): string | null {
  const slug = resolveSchoolSlug()
  if (!slug) return null
  if (usesPathTenant()) return `${window.location.host}/${slug}`
  if (window.location.hostname.toLowerCase().endsWith('.localhost')) return window.location.host
  const baseDomain = (import.meta.env.VITE_BASE_DOMAIN || 'runschool.ai').toLowerCase()
  return `${slug}.${baseDomain}`
}

function slugFromHost(hostname: string, baseDomain: string): string | null {
  const suffix = `.${baseDomain}`
  if (hostname === baseDomain || !hostname.endsWith(suffix)) return null
  return normalizeSlug(hostname.slice(0, -suffix.length))
}

function bareHost(hostname: string) {
  return hostname.split(':')[0]?.toLowerCase().replace(/\.$/, '') ?? ''
}

function isAzureAppHost(hostname: string) {
  const suffix = '.azurestaticapps.net'
  if (!hostname.endsWith(suffix)) return false
  const labels = hostname.slice(0, -suffix.length).split('.').filter(Boolean)
  const hasRegion = /^\d+$/.test(labels[labels.length - 1] ?? '')
  return hasRegion ? labels.length === 2 : labels.length === 1
}

function slugFromLocalhost(hostname: string): string | null {
  if (!hostname.endsWith('.localhost')) return null
  return slugFromHost(hostname, 'localhost')
}

function slugFromPath(pathname: string): string | null {
  const segment = pathname.split('/').filter(Boolean)[0]
  if (!segment || RESERVED_PATHS.has(segment.toLowerCase())) return null
  return normalizeSlug(segment)
}
