export function getReviewProgressPercent(reviewed: number, total: number): number {
  if (total <= 0) {
    return 0;
  }

  return Math.round((reviewed / total) * 100);
}
