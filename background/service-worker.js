// ==========================================================================
// SpeedShield - Background Service Worker (Manifest V3)
// Autonomous Auto-Updater, DNR Dynamic Rules Engine, Stats & Whitelist
// ==========================================================================

const DEFAULT_UPDATE_INTERVAL_MINUTES = 240; // Auto-updates every 4 hours automatically
const DYNAMIC_RULE_START_ID = 10000;
const MAX_DYNAMIC_RULES = 5000;
const STATIC_RULESET_IDS = ['ruleset_ad_servers', 'ruleset_trackers', 'ruleset_popups', 'ruleset_annoyances', 'ruleset_url_cleaner'];

// Protected vital web infrastructure, CDNs, authentication, and core services
// These domains are immune from dynamic blocklists to prevent false-positive site outages
const PROTECTED_INFRA_DOMAINS = [
  'google.com', 'googleapis.com', 'gstatic.com', 'googleusercontent.com', 'googledrive.com', 'youtube.com', 'youtu.be',
  'microsoft.com', 'live.com', 'office.com', 'azure.com', 'github.com', 'githubusercontent.com',
  'apple.com', 'icloud.com', 'appleid.apple.com',
  'cloudflare.com', 'cdnjs.cloudflare.com', 'jsdelivr.net', 'unpkg.com', 'akamai.net', 'akamaized.net', 'fastly.net',
  'amazon.com', 'amazonaws.com', 'aws.amazon.com',
  'paypal.com', 'stripe.com', 'auth0.com', 'okta.com', 'klarna.com', 'razorpay.com',
  'facebook.com', 'instagram.com', 'whatsapp.com', 'telegram.org', 'discord.com',
  'reddit.com', 'wikipedia.org', 'character.ai', 'c.ai', 'chatgpt.com', 'openai.com', 'claude.ai',
  'twitter.com', 'x.com', 'linkedin.com',
  'brightspace.com', 'desire2learn.com', 'd2l.com', 'onlinemanipal.com', 'zoom.us', 'slack.com',
  'notion.so', 'figma.com', 'canva.com', 'salesforce.com', 'dropbox.com'
];

const MULTI_TENANT_SUFFIXES = [
  'cloudfront.net', 'elasticbeanstalk.com', 'azureedge.net', 'trafficmanager.net',
  'windows.net', 'edgekey.net', 'edgesuite.net', 'akadns.net', 'akamaized.net',
  'pages.dev', 'workers.dev', 'github.io', 'gitlab.io', 'appspot.com',
  'herokuapp.com', 'firebaseapp.com', 'web.app', 'onrender.com', 'up.railway.app',
  'vercel.app', 'netlify.app', 'supabase.co', 'brightspace.com', 'desire2learn.com',
  'd2l.com', 'onlinemanipal.com'
];

function isDomainProtected(domain) {
  if (!domain) return false;
  domain = domain.toLowerCase();
  if (PROTECTED_INFRA_DOMAINS.some(p => domain === p || domain.endsWith('.' + p))) return true;
  if (MULTI_TENANT_SUFFIXES.some(s => domain === s || domain.endsWith('.' + s))) return true;
  if (
    domain.endsWith('.edu') || domain.endsWith('.edu.in') || domain.endsWith('.ac.in') ||
    domain.endsWith('.gov') || domain.endsWith('.gov.in') || domain.endsWith('.org.in')
  ) {
    return true;
  }
  return false;
}

// Curated live threat, malware, tracker, and ad feeds for autonomous updates
const REMOTE_RULE_SOURCES = [
  'https://adaway.org/hosts.txt',
  'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=nohtml&showintro=0&mimetype=plaintext'
];

// Curated modern cosmetic selectors for new banner formats and ad types
const MODERN_COSMETIC_SELECTORS = [
  'ins.adsbygoogle',
  '[id^="google_ads_"]',
  '[id^="div-gpt-ad"]',
  '[id^="ad-gpt-"]',
  '[class*="sponsored-post"]',
  '[class*="sponsored-card"]',
  '[class*="sponsored-label"]',
  '[class*="native-ad"]',
  '[class^="ad-banner"]',
  '[class^="ad-placement"]',
  '[class^="ad-container"]',
  '[class*=" ad-container"]',
  '[class*="-ad-container"]',
  '[class^="ad-wrapper"]',
  '[id^="ad-container"]',
  '[id*="-ad-container"]',
  '[id^="ad-wrapper"]',
  'ytd-rich-item-renderer:has(ytd-ad-slot-renderer)',
  'ytd-rich-item-renderer:has([id*="ad-slot"])',
  'ytd-ad-slot-renderer',
  'ytd-in-feed-ad-layout-renderer',
  '.taboola',
  '.trc_rbox_div',
  '.trc_related_container',
  '.outbrain',
  '.ob-widget',
  '.revcontent',
  '.mgid-widget',
  '.zergnet-widget',
  'iframe[id^="google_ads_frame"]',
  'iframe[id^="aswift_"]',
  'iframe[src*="doubleclick.net"]',
  'iframe[src*="googlesyndication.com"]',
  'iframe[src*="adnxs.com"]',
  '.fc-ab-root',
  '.adblock-overlay',
  '#adblock-notice',
  '.sp_veil',
  '.sp_message_container',
  '[class*="adblock-modal"]',
  '.ytp-ad-overlay-container',
  '.ytp-ad-message-container',
  '.ytp-ad-player-overlay',
  '#player-ads',
  'ytd-promoted-sparkles-web-renderer',
  'ytd-banner-promo-renderer',
  'shreddit-ad-post',
  '[data-testid="ad-post"]',
  'shreddit-comment-tree-ad',
  '.promotedlink',
  'aside[aria-label="Advertisement"]',
  '#advertisement-container',
  'reddit-sidebar-ad',
  '.stream-display-ad__wrapper',
  '.tw-ad-container',
  '[data-a-target="video-ad-countdown"]',
  '[data-a-target="video-ad-label"]',
  '[data-a-target="video-ad-text"]',
  '[data-a-target="ax-overlay"]',
  '[data-test-selector="sad-overlay"]',
  '[data-a-target="player-overlay-ad"]',
  '[data-test-selector="ad-banner-default-text"]',
  'div[data-a-target="sponsored-stream"]',
  '.tw-premium-banner',
  '[data-a-target="side-nav-ad"]',
  'iframe[src*="amazon-adsystem"]'
];

// Per-tab blocked request tracker & fast in-memory state cache (zero IPC stalls!)
const tabBlockedCounts = new Map();
const tabIconStates = new Map();
const badgeUpdateTimers = new Map();
let cachedShieldEnabled = true;
let cachedWhitelist = [];

chrome.storage.local.get(['shield_enabled', 'whitelist'], (res) => {
  if (res) {
    cachedShieldEnabled = res.shield_enabled !== false;
    cachedWhitelist = res.whitelist || [];
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.shield_enabled) {
    cachedShieldEnabled = changes.shield_enabled.newValue !== false;
  }
  if (changes.whitelist) {
    cachedWhitelist = changes.whitelist.newValue || [];
  }
});

// Initialize on install or startup
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[SpeedShield] Installed/Updated:', details.reason);
  await initializeStorage();
  await setupAlarm();
  await cleanExistingDynamicRules();
  await syncWhitelistRules();
  setupContextMenus();
});

chrome.runtime.onStartup.addListener(async () => {
  console.log('[SpeedShield] Browser started. Ensuring auto-updater is active...');
  await setupAlarm();
  await cleanExistingDynamicRules();
  await syncWhitelistRules();
  setupContextMenus();
});

// Refresh toolbar icon and badge state on service worker wake-up
updateAllTabsVisualStatus().catch(() => {});

// Context Menus & Keyboard Shortcut Handler
function setupContextMenus() {
  if (!chrome.contextMenus) return;
  try {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: 'speedshield_zap_element',
        title: '⚡ SpeedShield: Zap element on this page (Alt+Z)',
        contexts: ['all']
      });
      chrome.contextMenus.create({
        id: 'speedshield_toggle_whitelist',
        title: '🛡️ SpeedShield: Toggle whitelist for this site',
        contexts: ['all']
      });
      chrome.contextMenus.create({
        id: 'speedshield_open_dashboard',
        title: '🛡️ SpeedShield: Open popup (Alt+Shift+S)',
        contexts: ['all']
      });
    });
  } catch (e) {}
}

if (chrome.contextMenus && chrome.contextMenus.onClicked) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'speedshield_zap_element' && tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'activate_element_picker', mode: 'zapper' });
    } else if (info.menuItemId === 'speedshield_toggle_whitelist' && tab && tab.url) {
      try {
        const url = new URL(tab.url);
        toggleDomainWhitelist(url.hostname.toLowerCase(), tab.id);
      } catch (e) {}
    } else if (info.menuItemId === 'speedshield_open_dashboard') {
      if (chrome.action && typeof chrome.action.openPopup === 'function') {
        chrome.action.openPopup().catch(() => {
          if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
        });
      } else if (chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
      }
    }
  });
}

if (chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener((command) => {
    if (command === 'toggle_zapper') {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0] && tabs[0].id) {
          chrome.tabs.sendMessage(tabs[0].id, { action: 'activate_element_picker', mode: 'zapper' });
        }
      });
    }
  });
}

async function toggleDomainWhitelist(domain, tabId) {
  if (!domain) return;
  const { whitelist = [] } = await chrome.storage.local.get(['whitelist']);
  const index = whitelist.indexOf(domain);
  if (index >= 0) {
    whitelist.splice(index, 1);
  } else {
    whitelist.push(domain);
  }
  await chrome.storage.local.set({ whitelist });
  await syncWhitelistRules();
  if (tabId) {
    chrome.tabs.reload(tabId);
  }
}

// Periodic Alarm Listener for Autonomous Updates (Runs purely off-peak in background)
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'speedshield_rule_update') {
    console.log('[SpeedShield] Autonomous 4-hour background update alarm triggered.');
    checkAndPerformUpdate(false).catch(() => {});
  }
});

async function initializeStorage() {
  const data = await chrome.storage.local.get([
    'shield_enabled',
    'whitelist',
    'total_blocked',
    'total_zapped',
    'last_updated',
    'dynamic_rules_count',
    'update_interval_minutes',
    'dynamic_cosmetic_selectors',
    'custom_blocked_domains',
    'custom_cosmetic_filters',
    'cookie_shield_enabled',
    'url_cleaner_enabled'
  ]);

  const defaults = {};
  if (data.shield_enabled === undefined) defaults.shield_enabled = true;
  if (!data.whitelist) defaults.whitelist = [];
  if (data.total_blocked === undefined) defaults.total_blocked = 0;
  if (data.total_zapped === undefined) defaults.total_zapped = 0;
  if (!data.last_updated) defaults.last_updated = Date.now();
  if (data.dynamic_rules_count === undefined) defaults.dynamic_rules_count = 0;
  if (!data.update_interval_minutes) defaults.update_interval_minutes = DEFAULT_UPDATE_INTERVAL_MINUTES;
  defaults.dynamic_cosmetic_selectors = MODERN_COSMETIC_SELECTORS;
  if (!data.custom_blocked_domains) defaults.custom_blocked_domains = [];
  if (!data.custom_cosmetic_filters) defaults.custom_cosmetic_filters = [];
  if (data.cookie_shield_enabled === undefined) defaults.cookie_shield_enabled = true;
  if (data.url_cleaner_enabled === undefined) defaults.url_cleaner_enabled = true;

  if (Object.keys(defaults).length > 0) {
    await chrome.storage.local.set(defaults);
  }
}

async function setupAlarm() {
  const data = await chrome.storage.local.get(['update_interval_minutes']);
  const interval = data.update_interval_minutes || DEFAULT_UPDATE_INTERVAL_MINUTES;

  chrome.alarms.get('speedshield_rule_update', (existingAlarm) => {
    if (!existingAlarm || existingAlarm.periodInMinutes !== interval) {
      chrome.alarms.create('speedshield_rule_update', {
        periodInMinutes: interval
      });
      console.log(`[SpeedShield] Autonomous auto-updater active: runs every ${interval} minutes.`);
    }
  });
}

// Icons for Active vs Paused/Disabled Protection
const ICONS_ACTIVE = {
  16: 'icons/icon16.png',
  32: 'icons/icon32.png',
  48: 'icons/icon48.png',
  128: 'icons/icon128.png'
};

const ICONS_PAUSED = {
  16: 'icons/icon_off16.png',
  32: 'icons/icon_off32.png',
  48: 'icons/icon_off48.png',
  128: 'icons/icon_off128.png'
};

// Update Visual Icon & Badge Status for a specific tab (uses in-memory cache for zero lag!)
async function updateTabVisualStatus(tabId, url) {
  if (!tabId || tabId <= 0) return;
  try {
    const shield_enabled = cachedShieldEnabled;
    const whitelist = cachedWhitelist;

    // 1. If shield is disabled globally
    if (!shield_enabled) {
      if (tabIconStates.get(tabId) !== 'off') {
        tabIconStates.set(tabId, 'off');
        chrome.action.setIcon({ tabId, path: ICONS_PAUSED }, () => { if (chrome.runtime.lastError) {} });
        chrome.action.setBadgeBackgroundColor({ tabId, color: '#475569' }, () => { if (chrome.runtime.lastError) {} });
        if (typeof chrome.action.setBadgeTextColor === 'function') {
          chrome.action.setBadgeTextColor({ tabId, color: '#ffffff' }, () => { if (chrome.runtime.lastError) {} });
        }
      }
      chrome.action.setBadgeText({ tabId, text: 'OFF' }, () => { if (chrome.runtime.lastError) {} });
      chrome.action.setTitle({ tabId, title: 'SpeedShield: Protection Disabled Globally' }, () => { if (chrome.runtime.lastError) {} });
      return;
    }

    // 2. Check if the tab domain is whitelisted (only call tabs.get if URL not already known)
    let domain = '';
    let isWhitelisted = false;
    if (whitelist.length > 0) {
      if (url) {
        try {
          domain = new URL(url).hostname.toLowerCase();
          if (domain && whitelist.includes(domain)) isWhitelisted = true;
        } catch (e) {}
      } else {
        try {
          const tab = await chrome.tabs.get(tabId);
          if (tab && tab.url) {
            domain = new URL(tab.url).hostname.toLowerCase();
            if (domain && whitelist.includes(domain)) isWhitelisted = true;
          }
        } catch (e) {}
      }
    }

    if (isWhitelisted) {
      if (tabIconStates.get(tabId) !== 'off') {
        tabIconStates.set(tabId, 'off');
        chrome.action.setIcon({ tabId, path: ICONS_PAUSED }, () => { if (chrome.runtime.lastError) {} });
        chrome.action.setBadgeBackgroundColor({ tabId, color: '#475569' }, () => { if (chrome.runtime.lastError) {} });
        if (typeof chrome.action.setBadgeTextColor === 'function') {
          chrome.action.setBadgeTextColor({ tabId, color: '#ffffff' }, () => { if (chrome.runtime.lastError) {} });
        }
      }
      chrome.action.setBadgeText({ tabId, text: 'OFF' }, () => { if (chrome.runtime.lastError) {} });
      chrome.action.setTitle({ tabId, title: `SpeedShield: Protection Paused on ${domain}` }, () => { if (chrome.runtime.lastError) {} });
      return;
    }

    // 3. Protection Active on this tab!
    if (tabIconStates.get(tabId) !== 'on') {
      tabIconStates.set(tabId, 'on');
      chrome.action.setIcon({ tabId, path: ICONS_ACTIVE }, () => { if (chrome.runtime.lastError) {} });
      chrome.action.setBadgeBackgroundColor({ tabId, color: '#00b4d8' }, () => { if (chrome.runtime.lastError) {} });
      if (typeof chrome.action.setBadgeTextColor === 'function') {
        chrome.action.setBadgeTextColor({ tabId, color: '#ffffff' }, () => { if (chrome.runtime.lastError) {} });
      }
    }
    const count = tabBlockedCounts.get(tabId) || 0;
    const badgeText = count > 0 ? (count > 999 ? '999+' : String(count)) : '';
    chrome.action.setBadgeText({ tabId, text: badgeText }, () => { if (chrome.runtime.lastError) {} });
    chrome.action.setTitle({ tabId, title: count > 0 ? `SpeedShield: ${count} ads & trackers blocked` : 'SpeedShield Protection: Active' }, () => { if (chrome.runtime.lastError) {} });
  } catch (err) {}
}

function scheduleBadgeUpdate(tabId) {
  if (badgeUpdateTimers.has(tabId)) return;
  const timer = setTimeout(() => {
    badgeUpdateTimers.delete(tabId);
    updateTabVisualStatus(tabId);
  }, 150);
  badgeUpdateTimers.set(tabId, timer);
}

// Update all open tabs and global default state
async function updateAllTabsVisualStatus() {
  try {
    const { shield_enabled = true } = await chrome.storage.local.get(['shield_enabled']);
    if (!shield_enabled) {
      chrome.action.setIcon({ path: ICONS_PAUSED }, () => { if (chrome.runtime.lastError) {} });
      chrome.action.setBadgeText({ text: 'OFF' }, () => { if (chrome.runtime.lastError) {} });
      chrome.action.setBadgeBackgroundColor({ color: '#475569' }, () => { if (chrome.runtime.lastError) {} });
      if (typeof chrome.action.setBadgeTextColor === 'function') {
        chrome.action.setBadgeTextColor({ color: '#ffffff' }, () => { if (chrome.runtime.lastError) {} });
      }
      chrome.action.setTitle({ title: 'SpeedShield: Protection Disabled Globally' }, () => { if (chrome.runtime.lastError) {} });
    } else {
      chrome.action.setIcon({ path: ICONS_ACTIVE }, () => { if (chrome.runtime.lastError) {} });
      chrome.action.setBadgeText({ text: '' }, () => { if (chrome.runtime.lastError) {} });
      chrome.action.setBadgeBackgroundColor({ color: '#00b4d8' }, () => { if (chrome.runtime.lastError) {} });
      if (typeof chrome.action.setBadgeTextColor === 'function') {
        chrome.action.setBadgeTextColor({ color: '#ffffff' }, () => { if (chrome.runtime.lastError) {} });
      }
      chrome.action.setTitle({ title: 'SpeedShield Protection: Active' }, () => { if (chrome.runtime.lastError) {} });
    }

    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id) {
        await updateTabVisualStatus(tab.id, tab.url);
      }
    }
  } catch (e) {}
}

// Track blocked requests via DNR Feedback
if (chrome.declarativeNetRequest && chrome.declarativeNetRequest.onRuleMatchedDebug) {
  try {
    chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
      if (!info || !info.request) return;
      const tabId = info.request.tabId;
      if (tabId && tabId > 0) {
        incrementTabCount(tabId, 1);
      }
    });
  } catch (err) {
    console.warn('[SpeedShield] onRuleMatchedDebug listener notice:', err.message);
  }
}

let pendingBlockedIncrements = 0;
let flushStorageTimer = null;

function incrementTabCount(tabId, amount = 1) {
  if (!tabId || tabId <= 0) return;
  const current = tabBlockedCounts.get(tabId) || 0;
  const updated = current + amount;
  tabBlockedCounts.set(tabId, updated);
  scheduleBadgeUpdate(tabId);

  pendingBlockedIncrements += amount;
  if (!flushStorageTimer) {
    flushStorageTimer = setTimeout(() => {
      flushStorageTimer = null;
      const inc = pendingBlockedIncrements;
      pendingBlockedIncrements = 0;
      chrome.storage.local.get(['total_blocked'], (res) => {
        const total = (res.total_blocked || 0) + inc;
        chrome.storage.local.set({ total_blocked: total });
      });
    }, 1500);
  }
}

// Clean up tab stats when closed
chrome.tabs.onRemoved.addListener((tabId) => {
  tabBlockedCounts.delete(tabId);
  tabIconStates.delete(tabId);
  const t = badgeUpdateTimers.get(tabId);
  if (t) {
    clearTimeout(t);
    badgeUpdateTimers.delete(tabId);
  }
});

// Update status on tab switch
chrome.tabs.onActivated.addListener((activeInfo) => {
  if (activeInfo && activeInfo.tabId) {
    updateTabVisualStatus(activeInfo.tabId);
  }
});

// Synchronous, zero-delay tab navigation handler - NEVER blocks or stalls page loading!
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'loading' || changeInfo.url) {
    tabBlockedCounts.set(tabId, 0);
    const url = changeInfo.url || (tab && tab.url);
    updateTabVisualStatus(tabId, url);
  }
});

// Prunes any dynamic rules matching vital CDNs or protected infrastructure
async function cleanExistingDynamicRules() {
  try {
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const badRuleIds = [];
    for (const rule of existingRules) {
      const filter = (rule.condition && rule.condition.urlFilter) || '';
      const domain = filter.replace(/^\|\|/, '').replace(/\^$/, '').toLowerCase();
      if (isDomainProtected(domain)) {
        badRuleIds.push(rule.id);
      }
    }
    if (badRuleIds.length > 0) {
      console.log(`[SpeedShield] Purging ${badRuleIds.length} false-positive dynamic rules.`);
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: badRuleIds
      });
      const remaining = await chrome.declarativeNetRequest.getDynamicRules();
      await chrome.storage.local.set({ dynamic_rules_count: remaining.length });
    }
  } catch (e) {
    console.warn('[SpeedShield] Error cleaning dynamic rules:', e.message);
  }
}

// Synchronize Whitelist rules and master shield state
async function syncWhitelistRules() {
  const { 
    whitelist = [], 
    shield_enabled = true,
    cookie_shield_enabled = true,
    url_cleaner_enabled = true
  } = await chrome.storage.local.get(['whitelist', 'shield_enabled', 'cookie_shield_enabled', 'url_cleaner_enabled']);
  
  // 1. Toggle Static Rulesets based on master shield and feature states
  try {
    if (!shield_enabled) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({
        disableRulesetIds: STATIC_RULESET_IDS
      });
    } else {
      const enableRules = ['ruleset_ad_servers', 'ruleset_trackers', 'ruleset_popups'];
      const disableRules = [];

      if (cookie_shield_enabled !== false) {
        enableRules.push('ruleset_annoyances');
      } else {
        disableRules.push('ruleset_annoyances');
      }

      if (url_cleaner_enabled !== false) {
        enableRules.push('ruleset_url_cleaner');
      } else {
        disableRules.push('ruleset_url_cleaner');
      }

      await chrome.declarativeNetRequest.updateEnabledRulesets({
        enableRulesetIds: enableRules,
        disableRulesetIds: disableRules
      });
    }
  } catch (err) {
    console.warn('[SpeedShield] Ruleset state sync notice:', err.message);
  }

  // 2. Clear old session rules
  const existingRules = await chrome.declarativeNetRequest.getSessionRules();
  const removeRuleIds = existingRules.map(r => r.id);
  const addRules = [];

  // 3. If whitelisted sites exist and shield is on, allow requests for those domains
  if (shield_enabled && whitelist.length > 0) {
    let sessionRuleId = 90000;
    for (const domain of whitelist) {
      if (!domain) continue;

      // Allow frames navigating to whitelisted domain
      addRules.push({
        id: sessionRuleId++,
        priority: 100,
        action: { type: 'allowAllRequests' },
        condition: {
          requestDomains: [domain],
          resourceTypes: ['main_frame', 'sub_frame']
        }
      });

      // Allow frames initiated by whitelisted domain
      addRules.push({
        id: sessionRuleId++,
        priority: 100,
        action: { type: 'allowAllRequests' },
        condition: {
          initiatorDomains: [domain],
          resourceTypes: ['main_frame', 'sub_frame']
        }
      });

      // Allow all subresources requested by this domain
      addRules.push({
        id: sessionRuleId++,
        priority: 100,
        action: { type: 'allow' },
        condition: {
          initiatorDomains: [domain],
          urlFilter: '*'
        }
      });
    }
  }

  try {
    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds,
      addRules
    });
  } catch (err) {
    console.error('[SpeedShield] Error updating session rules:', err.message);
  }

  // Ensure all toolbar icons and tab badges reflect the updated rules/whitelist state
  await updateAllTabsVisualStatus();
}

// Autonomous Filter Update Engine (Guarded from running concurrently)
let isUpdating = false;

async function checkAndPerformUpdate(forced = false) {
  if (isUpdating) {
    return { success: false, reason: 'Update already in progress' };
  }
  isUpdating = true;

  try {
    console.log('[SpeedShield] Auto-updating ad, tracker, and malware filter definitions in background...');
    let fetchedDomains = new Set();

    for (const url of REMOTE_RULE_SOURCES) {
      if (fetchedDomains.size >= MAX_DYNAMIC_RULES) break;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500); // 3.5s snappy fail-fast
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (response.ok) {
          const text = await response.text();
          const lines = text.split('\n');
          let fromThisFeed = 0;

          for (let line of lines) {
            line = line.trim();
            if (!line || line.startsWith('#') || line.startsWith('!')) continue;

            const parts = line.split(/\s+/);
            let domain = '';
            if (parts.length >= 2 && (parts[0] === '0.0.0.0' || parts[0] === '127.0.0.1')) {
              domain = parts[1].trim().toLowerCase();
            } else if (parts.length === 1 && !line.includes(' ')) {
              domain = parts[0].trim().toLowerCase();
            }

            if (domain && domain !== 'localhost' && domain.includes('.') && !domain.startsWith('.')) {
              domain = domain.replace(/[\^$|]/g, '');
              if (/^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(domain)) {
                if (!isDomainProtected(domain) && !fetchedDomains.has(domain)) {
                  fetchedDomains.add(domain);
                  fromThisFeed++;
                }
              }
            }

            if (fetchedDomains.size >= MAX_DYNAMIC_RULES) break;
          }

          console.log(`[SpeedShield] Live feed retrieved ${fromThisFeed} domains from ${url} (Total active: ${fetchedDomains.size})`);
        }
      } catch (err) {
        console.warn(`[SpeedShield] Source feed notice (${url}):`, err.message);
      }
    }

    // Include user custom blocked domains
    try {
      const storageData = await chrome.storage.local.get(['custom_blocked_domains']);
      const customDomains = storageData.custom_blocked_domains || [];
      for (const d of customDomains) {
        if (d && d.trim() && !isDomainProtected(d.trim().toLowerCase())) {
          fetchedDomains.add(d.trim().toLowerCase());
        }
      }
    } catch (e) {}

    if (fetchedDomains.size > 0) {
      const newRules = [];
      let ruleId = DYNAMIC_RULE_START_ID;

      for (const domain of fetchedDomains) {
        newRules.push({
          id: ruleId++,
          priority: 2,
          action: { type: 'block' },
          condition: {
            urlFilter: '||' + domain + '^',
            resourceTypes: [
              'sub_frame', 'stylesheet', 'script', 'image', 'font',
              'object', 'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'other'
            ]
          }
        });
      }

      const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
      const removeRuleIds = existingRules.map(r => r.id);

      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds,
        addRules: newRules
      });

      const now = Date.now();
      await chrome.storage.local.set({
        last_updated: now,
        dynamic_rules_count: newRules.length,
        dynamic_cosmetic_selectors: MODERN_COSMETIC_SELECTORS
      });

      console.log(`[SpeedShield] Auto-update complete: ${newRules.length} dynamic ad/tracker rules active.`);
      return { success: true, count: newRules.length, timestamp: now };
    } else {
      console.log('[SpeedShield] Retaining active filter set.');
      const stored = await chrome.storage.local.get(['dynamic_rules_count', 'last_updated']);
      return {
        success: true,
        count: stored.dynamic_rules_count || 0,
        timestamp: stored.last_updated || Date.now()
      };
    }
  } finally {
    isUpdating = false;
  }
}

// Runtime Message Handling (from Popup, Options, Content Scripts)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'report_cosmetic_blocks') {
    const tabId = sender.tab ? sender.tab.id : null;
    if (tabId && tabId > 0) {
      incrementTabCount(tabId, message.count || 1);
    }
    sendResponse({ status: 'ok' });
    return true;
  }

  if (message.action === 'get_tab_stats') {
    const tabId = (sender && sender.tab && sender.tab.id) ? sender.tab.id : message.tabId;
    const count = tabBlockedCounts.get(tabId) || 0;
    chrome.storage.local.get(
      ['shield_enabled', 'whitelist', 'total_blocked', 'total_zapped', 'last_updated', 'dynamic_rules_count', 'update_interval_minutes', 'cookie_shield_enabled', 'url_cleaner_enabled', 'custom_cosmetic_filters'],
      (data) => {
        sendResponse({
          tabBlocked: count,
          totalBlocked: data.total_blocked || 0,
          totalZapped: data.total_zapped || 0,
          shieldEnabled: data.shield_enabled !== false,
          cookieShieldEnabled: data.cookie_shield_enabled !== false,
          urlCleanerEnabled: data.url_cleaner_enabled !== false,
          customFiltersCount: (data.custom_cosmetic_filters || []).length,
          whitelist: data.whitelist || [],
          lastUpdated: data.last_updated || Date.now(),
          dynamicCount: data.dynamic_rules_count || 0,
          updateInterval: data.update_interval_minutes || DEFAULT_UPDATE_INTERVAL_MINUTES
        });
      }
    );
    return true;
  }

  if (message.action === 'toggle_shield') {
    chrome.storage.local.get(['shield_enabled'], async (data) => {
      const newState = !data.shield_enabled;
      await chrome.storage.local.set({ shield_enabled: newState });
      await syncWhitelistRules();
      sendResponse({ shieldEnabled: newState });
    });
    return true;
  }

  if (message.action === 'toggle_cookie_shield') {
    chrome.storage.local.get(['cookie_shield_enabled'], async (data) => {
      const newState = data.cookie_shield_enabled === false ? true : false;
      await chrome.storage.local.set({ cookie_shield_enabled: newState });
      await syncWhitelistRules();
      sendResponse({ cookieShieldEnabled: newState });
    });
    return true;
  }

  if (message.action === 'toggle_url_cleaner') {
    chrome.storage.local.get(['url_cleaner_enabled'], async (data) => {
      const newState = data.url_cleaner_enabled === false ? true : false;
      await chrome.storage.local.set({ url_cleaner_enabled: newState });
      await syncWhitelistRules();
      sendResponse({ urlCleanerEnabled: newState });
    });
    return true;
  }

  if (message.action === 'activate_zapper') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'activate_element_picker', mode: 'zapper' });
        sendResponse({ success: true });
      } else {
        sendResponse({ success: false });
      }
    });
    return true;
  }

  if (message.action === 'toggle_whitelist') {
    const domain = (message.domain || '').toLowerCase();
    chrome.storage.local.get(['whitelist'], async (data) => {
      let whitelist = data.whitelist || [];
      const index = whitelist.indexOf(domain);
      let isWhitelisted = false;

      if (index >= 0) {
        whitelist.splice(index, 1);
      } else {
        whitelist.push(domain);
        isWhitelisted = true;
      }

      await chrome.storage.local.set({ whitelist });
      await syncWhitelistRules();
      sendResponse({ whitelist, isWhitelisted });
    });
    return true;
  }

  if (message.action === 'force_update_rules') {
    checkAndPerformUpdate(true).then((result) => {
      sendResponse(result);
    }).catch((err) => {
      sendResponse({ success: false, reason: err.message });
    });
    return true;
  }

  if (message.action === 'open_dashboard' || message.action === 'speedshield_open_dashboard') {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
    }
    sendResponse({ success: true });
    return true;
  }
});
