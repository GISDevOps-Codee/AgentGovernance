// One instance per delivered QA revision. The host owns the authorized tracker
// integration, required fields, publication checks and native link formatting.
export function qaHandoff({ feature, destination, type, documentUrl, tracker }) {
  let submission;
  let cancelled = false;
  async function submit() {
    if (!feature || !destination || !['ticket', 'user story'].includes(type)) return { status: 'missing details' };
    let url;
    try { url = new URL(documentUrl); } catch { return { status: 'missing link' }; }
    if (url.protocol !== 'https:' || url.username || url.password || !tracker) return { status: 'blocked' };
    const item = { feature, destination, type, documentUrl: url.href };
    // The host verifies the exact revision, audience, template and permissions.
    if (await tracker.verify(item) !== true) return { status: 'blocked' };
    const existing = await tracker.find(item);
    if (existing) return { status: 'existing', item: existing };
    if (existing !== null || cancelled) return { status: 'blocked' };
    let id;
    try {
      id = await tracker.create(item);
      if (!id) return { status: 'creation unconfirmed' };
      const saved = await tracker.read(id);
      if (saved?.id !== id || saved.destination !== destination || saved.type !== type || !saved.url)
        return { status: 'creation unconfirmed', id };
      if (saved.documentUrl !== item.documentUrl) return { status: 'check link', id, url: saved.url };
      return { status: 'created', id, url: saved.url, documentUrl: saved.documentUrl };
    } catch {
      return { status: 'creation unconfirmed', id };
    }
  }
  return {
    question: 'The QA document for ' + feature + ' is ready. Create one ' + (type || 'ticket or user story') +
      (destination ? ' in ' + destination : '') + ' with its link? Choose Document only or Document + Ticket/User Story (Yes or All).',
    // Wire this only to the separate QA question, never to skill selection.
    async answer(reply) {
      const choice = typeof reply === 'string' ? reply.trim().toLowerCase() : '';
      if (['no', 'cancel', 'document only'].includes(choice)) cancelled = true;
      if (submission) return submission;
      if (cancelled || !['yes', 'all', 'document + ticket/user story'].includes(choice))
        return { status: 'document only' };
      submission = submit().catch(() => ({ status: 'blocked' }));
      return submission;
    },
  };
}
