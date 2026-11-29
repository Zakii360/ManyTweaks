'use strict';

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-panel') return;
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id !== undefined) chrome.tabs.sendMessage(tab.id, { type: 'toggle-panel' }).catch(() => {});
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install') return;
  const { mt } = await chrome.storage.local.get('mt');
  if (!mt) await chrome.storage.local.set({ mt: { version: 1, global: {}, sites: {}, ui: { edgeTab: true } } });
});
