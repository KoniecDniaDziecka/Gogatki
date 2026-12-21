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
  const retryMs = 10000;
  let context = '', nextInviteAt = 0, sending = false;
  const attempts = new Map();
  function tick() {
    const game = snapshot();
    if (!game.ready) { report('Oczekiwanie na dane gry…'); return; }
    if (context !== game.character) {
      context = game.character; attempts.clear(); nextInviteAt = 0;
    }
    const visible = new Set(game.players.map(player => String(player.id)));
    for (const [id, at] of attempts) if (now() - at >= retryMs && !visible.has(id)) attempts.delete(id);
    if (!game.active) { report('Automatyczne zapraszanie wyłączone.'); return; }
    if (game.members === null) { report('Oczekiwanie na dane grupy…'); return; }
    if (game.members.length && !game.members.some(member => member.id === game.hero && member.leader)) {
      report('Zapraszanie działa tylko bez grupy lub jako dowódca.'); return;
    }
    if (game.members.length >= 10) { report('Grupa jest pełna.'); return; }
    if (game.inBattle) { report('Oczekiwanie na zakończenie walki.'); return; }
    if (sending || now() < nextInviteAt) return;
    const members = new Set(game.members.map(member => member.id));
    const options = { 2: game.friends, 4: game.clan, 5: game.allies };
    const candidates = game.players.filter(player => {
      const id = String(player.id), party = player.party;
      return /^\d+$/.test(id) && Number(id) > 0 && id !== game.hero && options[Number(player.relation)] === true &&
        !groupFlag(player.del) && !groupFlag(player.stasis) && !groupFlag(player.fighting) &&
        (party == null || party === false || party === 0 || party === '0' || party === '') &&
        !members.has(id) && (!attempts.has(id) || now() - attempts.get(id) >= retryMs);
    });
    // New players first, then the oldest invitation: nobody is starved by retries.
    candidates.sort((a, b) => (attempts.get(String(a.id)) ?? -Infinity) - (attempts.get(String(b.id)) ?? -Infinity));
    const player = candidates[0];
    if (!player) { report('Oczekiwanie na przyjaciół, klanowiczów lub sojuszników.'); return; }
    const id = String(player.id);
    // Claim before sending: synchronous callbacks or overlapping polls cannot duplicate it.
    attempts.set(id, now()); nextInviteAt = now() + 1500;
    sending = true;
    try { send(id, player); }
    catch (error) { report('Nie udało się wysłać zaproszenia: ' + (error.message || error)); }
    finally { sending = false; }
  }
  return { tick };
}
