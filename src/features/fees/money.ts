export function formatCedis(pesewas: number) {
  const cedis = (pesewas / 100).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `GHS ${cedis}`
}

export function cedisToPesewas(value: string) {
  const trimmed = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  const pesewas = Math.round(Number(trimmed) * 100)
  if (pesewas < 1) return null
  return pesewas
}

export function pesewasToCedis(pesewas: number) {
  return (pesewas / 100).toFixed(2)
}
