// --- МАЯЧОК ДЛЯ ОТЛАДКИ ---
console.log('🔍 Умный поиск: Загрузка...');

import { getContext, eventSource, EventTypes } from '../../../../script.js';

let registerCmd = null;
try {
    const { registerSlashCommand } = await import('../../../../script.js');
    registerCmd = registerSlashCommand;
} catch (e) {
    console.log('🔍 Умный поиск: Старый API недоступен, пробуем новый...');
}

if (!registerCmd) {
    try {
        const { SlashCommandParser } = await import('../../../../slash-commands/SlashCommandParser.js');
        const { SlashCommand } = await import('../../../../slash-commands/SlashCommand.js');
        registerCmd = (name, callback, help) => {
            SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name, callback: (args, val) => callback(args, val), returns: 'string', helpString: help }));
        };
    } catch (e) {
        console.log('🔍 Умный поиск: Не удалось подключить API команд. Команды недоступны.');
    }
}

let settings = { mode: 'manual', source: 'duckduckgo', inject: 'hidden' };
let currentSearchContext = '';

async function runSearch(query) {
    try {
        const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
        const res = await fetch(url);
        const data = await res.json();
        return data.AbstractText || (data.RelatedTopics?.[0]?.Text) || null;
    } catch (e) { return null; }
}

async function performSearch(query) {
    const result = await runSearch(query);
    if (!result) return '🤷 Ничего не найдено.';
    currentSearchContext = `[Search results for "${query}": "${result.substring(0, 500)}"]`;
    return `✅ Найдено. Данные загружены в промпт.`;
}

eventSource.on(EventTypes.MESSAGE_SENDING, () => {
    if (currentSearchContext) {
        const ctx = getContext();
        if (ctx) ctx.extension_prompt = (ctx.extension_prompt || '') + '\n' + currentSearchContext;
    }
});

eventSource.on(EventTypes.CHARACTER_MESSAGE_RENDERED, () => {
    currentSearchContext = '';
    const ctx = getContext();
    if (ctx) ctx.extension_prompt = '';
});

if (registerCmd) {
    registerCmd('search', async (args, val) => {
        const q = val || args?.join(' ');
        if (!q) return 'ℹ️ /search запрос';
        return await performSearch(q);
    }, 'Поиск в интернете');
    
    registerCmd('search-status', () => '🔍 Умный поиск работает!', 'Статус');
}