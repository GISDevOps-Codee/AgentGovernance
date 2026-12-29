// Use a trusted host setting, never infer permissions from repository content.
export function governanceMode(value = process.env.AGENT_GOVERNANCE_MODE ?? 'standard') {
  const mode = String(value).trim().toLowerCase();
  if (!['standard','enterprise'].includes(mode)) throw Error('Unknown AGENT_GOVERNANCE_MODE');
  return mode;
}
