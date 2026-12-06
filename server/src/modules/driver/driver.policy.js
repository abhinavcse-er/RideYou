export const DRIVER_TRIP_TRANSITIONS = Object.freeze({
  assigned: Object.freeze(['started']),
  started: Object.freeze(['completed']),
});

export const canDriverTransitionTrip = (from, to) =>
  DRIVER_TRIP_TRANSITIONS[from]?.includes(to) ?? false;

export const isVerifiedActiveDriver = driver =>
  Boolean(driver && driver.active === true && driver.verification_status === 'verified' && driver.profile_id);
