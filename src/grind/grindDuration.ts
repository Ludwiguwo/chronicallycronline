// Display exactly the saved duration. Never round a partial buff interval away.
export function grindDuration(ms: number) {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor(ms / 60_000) % 60;
  const seconds = ms % 60_000 / 1000;
  return [hours && hours + 'h', minutes && minutes + 'm', seconds && seconds + 's']
    .filter(Boolean).join(' ') || '0m';
}

// Round up to the next whole minute when estimating time left to a goal.
export function timeToGoal(hours: number) {
  return grindDuration(Math.ceil(hours * 60) * 60_000);
}
