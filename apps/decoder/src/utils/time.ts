export function formatTime(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}
