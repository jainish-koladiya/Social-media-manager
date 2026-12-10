export type ReservationState = 'held' | 'committed' | 'released';
export type ReservationAction = 'commit' | 'release';

export interface Transition {
  next: ReservationState;
  /** Credits to return to the balance (only when releasing a hold). */
  refund: number;
}

/**
 * Reservation lifecycle: held -> committed | released. Repeating the same
 * action is a no-op (null), so retries and the stuck-run sweeper are safe.
 * Releasing a committed reservation is a bug and throws.
 */
export function transition(
  current: ReservationState,
  action: ReservationAction,
  amount: number,
): Transition | null {
  if (current === 'held') {
    return action === 'commit'
      ? { next: 'committed', refund: 0 }
      : { next: 'released', refund: amount };
  }
  if (
    (current === 'committed' && action === 'commit') ||
    (current === 'released' && action === 'release')
  ) {
    return null;
  }
  throw new Error(`Cannot ${action} a reservation that is already ${current}.`);
}

/** Credit cost of a generation run (see plan doc "Credits"). */
export function generationCost(input: { researchEnabled: boolean }): number {
  return input.researchEnabled ? 2 : 1;
}
