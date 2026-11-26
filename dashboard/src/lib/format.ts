export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function fmtCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(2) + 'M';
  if (Math.abs(n) >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return Math.round(n).toString();
}

export function fmtPct(n: number, digits = 1): string {
  return (n * 100).toFixed(digits) + '%';
}

export function fmtPhp(n: number): string {
  return '₱' + n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmtPhp2(n: number): string {
  return '₱' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
