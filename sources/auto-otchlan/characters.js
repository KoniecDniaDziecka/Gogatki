// Character normalization and account-scoped native cache adapted from Gift.
    function normalizeChars(data) {
        if (!Array.isArray(data) || !data.length) throw Error('API zwróciło pustą listę postaci. Spróbuj ponownie.');
        const chars = data.map(char => ({ id: Number(char.id), nick: String(char.nick ?? ''),
            world: String(char.world ?? '').toLowerCase(), lvl: Number(char.lvl) || 0, prof: String(char.prof ?? '') }));
        if (chars.some(char => !Number.isSafeInteger(char.id) || char.id <= 0 || !/^[a-z0-9-]+$/.test(char.world) || !char.nick)) {
            throw Error('Nieznany format listy postaci.');
        }
        return [...new Map(chars.map(char => [`${char.world}:${char.id}`, char])).values()]
            .sort((a, b) => a.world.localeCompare(b.world) || b.lvl - a.lvl || a.nick.localeCompare(b.nick));
    }
    function gameCharacters(storage, account) {
        // Margonem keeps account-scoped lists here; never use another account's entry.
        // The native list supports objects and [id,nick,world,lvl,prof,...] tuples.
        if (!/^[1-9]\d*$/.test(String(account))) return [];
        try {
            const rows = JSON.parse(storage.getItem('Margonem') || 'null')?.charlist?.[String(account)];
            if (!Array.isArray(rows)) return [];
            const chars = [];
            for (const row of rows) {
                let entry;
                if (Array.isArray(row)) {
                    const [id,nick,world,lvl,prof] = row; entry = {id,nick,world,lvl,prof};
                } else if (row && typeof row === 'object') {
                    const nested = [row.character,row.char,row.hero,row.data,row.d,row.value].find(value => value && typeof value === 'object' && !Array.isArray(value));
                    const value = Object.fromEntries(Object.entries(nested || row).map(([key,value]) => [key.toLowerCase(),value]));
                    entry = {id:value.id ?? value.charid ?? value.characterid,
                        nick:value.nick ?? value.nickname ?? value.name,
                        world:value.world ?? value.server ?? value.worldname ?? value.servername,
                        lvl:value.lvl ?? value.level, prof:value.prof ?? value.profession ?? value.class};
                }
                // One incomplete row must not hide the rest of the account's characters.
                try { chars.push(...normalizeChars([entry])); } catch {}
            }
            return chars.length ? normalizeChars(chars) : [];
        } catch { return []; }
    }
