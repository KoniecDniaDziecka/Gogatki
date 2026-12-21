// Group invitations use the public party request and the current visible-player list.
function groupFlag(value) { return value === true || value === 1 || value === '1'; }
function groupEntries(value) {
  if (!value || typeof value !== 'object') return null;
  if (typeof value.entries === 'function' && typeof value.size === 'number') return [...value.entries()];
  return Object.entries(value);
}
function groupMembers(value) {
  const entries = groupEntries(value);
  if (!entries) return null;
  const members = [];
  for (const [id, member] of entries) {
    if (!member || typeof member !== 'object') return null;
    const memberId = String(member.id ?? id);
    if (!/^\d+$/.test(memberId)) return null;
    members.push({ id: memberId, leader: [member.leader, member.commander, member.r].some(groupFlag) });
  }
  return members;
}
function groupPacketMembers(value) {
  if (value == null || value === false || value === 0) return [];
  if (typeof value !== 'object') return null;
  if (Object.hasOwn(value, 'members')) return groupMembers(value.members ?? {});
  return groupMembers(value);
}
function createGroupController({ snapshot, send, report, now = Date.now }) {
  const retryMs = 3000;
  let context = '', sending = false;
  const attempts = new Map();
  function blocked(game) {
    if (!game.ready) return 'Oczekiwanie na dane gry…';
    if (!game.active) return 'Automatyczne zapraszanie wyłączone.';
    if (game.members === null) return 'Oczekiwanie na dane grupy…';
    if (game.members.length && !game.members.some(member => member.id === game.hero && member.leader)) return 'Zapraszanie działa tylko bez grupy lub jako dowódca.';
    if (game.members.length >= 10) return 'Grupa jest pełna.';
    if (game.inBattle) return 'Oczekiwanie na zakończenie walki.';
    return '';
  }
  function eligible(player, game) {
    const id = String(player.id), party = player.party;
    const options = { 2: game.friends, 4: game.clan, 5: game.allies };
    return /^\d+$/.test(id) && Number(id) > 0 && id !== game.hero && options[Number(player.relation)] === true &&
      !groupFlag(player.del) && !groupFlag(player.stasis) && !groupFlag(player.fighting) &&
      (party == null || party === false || party === 0 || party === '0' || party === '') &&
      !game.members.some(member => member.id === id) && (!attempts.has(id) || now() - attempts.get(id) >= retryMs);
  }
  function tick() {
    if (sending) return;
    const game = snapshot();
    if (!game.ready) { report('Oczekiwanie na dane gry…'); return; }
    if (context !== game.character) {
      context = game.character; attempts.clear();
    }
    const visible = new Set(game.players.map(player => String(player.id)));
    for (const [id, at] of attempts) if (now() - at >= retryMs && !visible.has(id)) attempts.delete(id);
    const reason = blocked(game);
    if (reason) { report(reason); return; }
    const candidates = game.players.filter(player => eligible(player, game));
    // New players first, then the oldest invitation: nobody is starved by retries.
    candidates.sort((a, b) => (attempts.get(String(a.id)) ?? -Infinity) - (attempts.get(String(b.id)) ?? -Infinity));
    if (!candidates.length) { report('Oczekiwanie na przyjaciół, klanowiczów lub sojuszników.'); return; }
    // Like Gargonem QuickGroup: send the entire eligible batch without per-player delays.
    const character = game.character;
    sending = true;
    try {
      for (const candidate of candidates) {
        const fresh = snapshot();
        if (fresh.character !== character) break;
        const reason = blocked(fresh);
        if (reason) { report(reason); break; }
        const player = fresh.players.find(player => String(player.id) === String(candidate.id));
        if (!player || !eligible(player, fresh)) continue;
        const id = String(player.id);
        // Claim before sending so callbacks cannot duplicate an invitation.
        attempts.set(id, now());
        try { send(id, player); }
        catch (error) { report('Nie udało się wysłać zaproszenia: ' + (error.message || error)); break; }
      }
    } finally { sending = false; }
  }
  return { tick };
}
