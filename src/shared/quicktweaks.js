// QuickTweaks: ready-made switches for the things people most often hide or
// change. Each one is plain data, so fixing a broken selector is a one-line edit.
//
//   id       stable key saved with the user's settings (never rename)
//   sites    hosts it applies to; empty = every site
//   css      selectors hidden with display:none
//   scan     for things with no stable selector: find `selector` elements whose
//            text (or `attr`) matches `text`, then hide the nearest `closest`
//   run      named behaviour in content/core.js
//   rec      switched on by "Use the usual picks"
//
// Sites rename their elements without warning. Selectors here come from public
// userstyles and extensions plus the sites' markup as of late 2026; when one
// stops working, the element picker does the same job in two clicks.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ManyTweaksQuick = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CATALOG = [
    // ---- YouTube ------------------------------------------------------------
    {
      id: 'yt-ask', sites: ['youtube.com'], group: 'YouTube', name: 'Hide the Ask button and AI features', rec: true,
      hint: 'The Ask button, video summaries and Ask YouTube in the search bar.',
      css: [
        'yt-button-view-model:has(button[aria-label^="Ask" i])', 'button-view-model:has(button[aria-label^="Ask" i])',
        'ytd-engagement-panel-section-list-renderer[target-id*="ask" i]', 'ytd-engagement-panel-section-list-renderer[target-id*="summary" i]',
        '#expandable-metadata ytd-expandable-metadata-renderer[has-video-summary]', 'ytd-search ytd-ask-yt-chip-renderer', '#ask-youtube', '[class*="ask-yt" i]'
      ],
      scan: [{ selector: 'button, yt-chip-cloud-chip-renderer, a', attr: 'aria-label', text: '^Ask( about this video)?$', closest: 'yt-button-view-model, button-view-model, yt-chip-cloud-chip-renderer' }]
    },
    {
      id: 'yt-shorts', sites: ['youtube.com'], group: 'YouTube', name: 'Hide Shorts', rec: true,
      hint: 'Shorts shelves, Shorts in search and feeds, and the Shorts sidebar entry.',
      css: [
        'ytd-rich-shelf-renderer[is-shorts]', 'ytd-reel-shelf-renderer', 'grid-shelf-view-model:has(a[href^="/shorts/"])',
        'ytd-rich-item-renderer:has(a[href^="/shorts/"])', 'ytd-video-renderer:has(a[href^="/shorts/"])',
        'ytd-compact-video-renderer:has(a[href^="/shorts/"])', 'ytm-shorts-lockup-view-model', 'ytm-shorts-lockup-view-model-v2',
        'yt-lockup-view-model:has(a[href^="/shorts/"])',
        'ytd-guide-entry-renderer:has(a[title="Shorts"])', 'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
        'yt-tab-shape[tab-title="Shorts"]', 'yt-chip-cloud-chip-renderer:has(yt-formatted-string[title="Shorts"])'
      ]
    },
    {
      id: 'yt-comments', sites: ['youtube.com'], group: 'YouTube', name: 'Hide comments',
      hint: 'Collapses the whole comments section.', css: ['ytd-comments#comments', '#comments']
    },
    {
      id: 'yt-related', sites: ['youtube.com'], group: 'YouTube', name: 'Hide recommended videos on watch pages',
      hint: 'Removes the side column and the end-of-video suggestions.',
      css: ['#related', 'ytd-watch-next-secondary-results-renderer', '.ytp-endscreen-content', '.ytp-ce-element', '.ytp-ce-covering-overlay']
    },
    {
      id: 'yt-endcards', sites: ['youtube.com'], group: 'YouTube', name: 'Hide end cards and the channel watermark', rec: true,
      hint: 'The boxes that pop up over the video near the end.',
      css: ['.ytp-ce-element', '.ytp-ce-covering-overlay', '.ytp-endscreen-content', '.iv-branding', '.annotation', '.ytp-cards-teaser', '.ytp-suggested-action', '.ytp-paid-content-overlay']
    },
    {
      id: 'yt-home', sites: ['youtube.com'], group: 'YouTube', name: 'Empty home feed',
      hint: 'Hides the recommendations on the home page so you search on purpose.',
      css: ['ytd-browse[page-subtype="home"] ytd-rich-grid-renderer', 'ytd-browse[page-subtype="home"] ytd-feed-filter-chip-bar-renderer']
    },
    {
      id: 'yt-chat', sites: ['youtube.com'], group: 'YouTube', name: 'Hide live chat and merch shelves',
      hint: 'Live chat, donation and merch panels under live videos.',
      css: ['ytd-live-chat-frame#chat', '#chat-container', 'ytd-merch-shelf-renderer', '#donation-shelf', 'ytd-donation-shelf-renderer', 'ytd-clarification-renderer']
    },
    {
      id: 'yt-upsells', sites: ['youtube.com'], group: 'YouTube', name: 'Hide Premium upsells and info panels', rec: true,
      hint: 'Premium banners and nudges, fact-check and topic info boxes.',
      css: ['ytd-statement-banner-renderer', 'ytd-guide-entry-renderer:has(a[title="YouTube Premium"])', 'ytd-info-panel-container-renderer',
        'ytd-popup-container tp-yt-paper-dialog:has(ytd-mealbar-promo-renderer)', 'yt-mealbar-promo-renderer', 'ytd-mealbar-promo-renderer', '#sponsor-button:has(button[aria-label*="Premium"])',
        'ytd-brand-video-singleton-renderer', 'ytd-feed-nudge-renderer', 'ytd-notification-promo-renderer']
    },
    {
      id: 'yt-topbar', sites: ['youtube.com'], group: 'YouTube', name: 'Tidy the top bar',
      hint: 'Hides the Create button, the notification bell and voice search.',
      css: ['ytd-masthead #buttons ytd-topbar-menu-button-renderer:has(button[aria-label="Create"])', 'ytd-notification-topbar-button-renderer', '#voice-search-button', 'ytd-masthead #end ytd-button-renderer:has(a[href*="premium"])']
    },
    {
      id: 'yt-chips', sites: ['youtube.com'], group: 'YouTube', name: 'Hide the filter chips under the search bar',
      hint: 'The "All / Music / Gaming" row.', css: ['ytd-feed-filter-chip-bar-renderer', 'yt-chip-cloud-renderer']
    },

    // ---- Google -------------------------------------------------------------
    {
      id: 'google-web', sites: ['google.com', 'google.co.uk', 'google.ca', 'google.com.au', 'google.de', 'google.fr', 'google.es', 'google.it', 'google.nl', 'google.co.in', 'google.com.br', 'google.co.jp'],
      group: 'Google Search', name: 'Web results only, no AI Overviews', rec: true,
      hint: 'Opens the "Web" view of Google Search, which leaves out AI Overviews and other extras.',
      run: 'googleWeb', css: []
    },
    {
      id: 'google-onetap', sites: [], group: 'Everywhere', name: 'Hide "Sign in with Google" pop-ups', rec: true,
      hint: 'The sign-in box that slides in from the corner of many sites.',
      css: ['#credential_picker_container', '#credential_picker_iframe', 'iframe[src*="accounts.google.com/gsi/"]']
    },

    // ---- Reddit ---------------------------------------------------------------
    {
      id: 'reddit-ads', sites: ['reddit.com'], group: 'Reddit', name: 'Hide promoted posts', rec: true,
      hint: 'Ads that look like posts, in feeds and in comment pages.',
      css: ['shreddit-ad-post', 'shreddit-comments-page-ad', 'shreddit-dynamic-ad-link', '.promotedlink', '[data-testid="post-container"]:has([data-adclicklocation])', 'faceplate-tracker[source="ad"]']
    },
    {
      id: 'reddit-apps', sites: ['reddit.com'], group: 'Reddit', name: 'Hide "use the app" nags', rec: true,
      hint: 'The banners and sheets that push the mobile app.',
      css: ['xpromo-bottom-sheet', 'xpromo-nsfw-blocking-container', 'xpromo-app-selector', '[class*="xpromo" i]', 'shreddit-experience-tree:has(xpromo-bottom-sheet)']
    },
    {
      id: 'reddit-rail', sites: ['reddit.com'], group: 'Reddit', name: 'Hide the right sidebar and trending',
      hint: 'Popular communities, trending searches and similar boxes.',
      css: ['#right-sidebar-container', 'reddit-sidebar-nav + div:has(community-highlight-carousel)', 'community-highlight-carousel', '#popular-communities-list', 'faceplate-tracker[source="trending_searches"]', '[data-testid="trending-searches"]']
    },

    // ---- X / Twitter -----------------------------------------------------------
    {
      id: 'x-grok', sites: ['x.com', 'twitter.com'], group: 'X', name: 'Hide Grok and Premium prompts', rec: true,
      hint: 'Grok buttons and menu entries, Premium and Verified Orgs promos.',
      css: ['a[href="/i/grok"]', '[aria-label="Grok actions"]', '[aria-label="Subscribe to Premium"]', 'a[href="/i/premium_sign_up"]', 'a[href="/i/verified-orgs-signup"]', '[data-testid="premium-signup-tab"]', 'aside[aria-label="Subscribe to Premium"]']
    },
    {
      id: 'x-sidebar', sites: ['x.com', 'twitter.com'], group: 'X', name: 'Hide Trending and Who to follow',
      hint: 'The right column boxes.',
      css: ['[aria-label="Timeline: Trending now"]', '[aria-label="Trending"]', 'aside[aria-label="Who to follow"]', '[aria-label="Who to follow"]', '[data-testid="sidebarColumn"] section:has([aria-label="Timeline: Trending now"])']
    },

    // ---- LinkedIn ---------------------------------------------------------------
    {
      id: 'li-promoted', sites: ['linkedin.com'], group: 'LinkedIn', name: 'Hide promoted and suggested posts', rec: true,
      hint: 'Feed posts marked Promoted or Suggested.',
      css: [],
      scan: [
        { selector: '.update-components-actor__sub-description, .update-components-actor__description, span[aria-hidden="true"]', text: '^(Promoted|Suggested)$', closest: '.feed-shared-update-v2, [data-id^="urn:li:activity"], div[data-urn]' }
      ]
    },
    {
      id: 'li-news', sites: ['linkedin.com'], group: 'LinkedIn', name: 'Hide LinkedIn News and the messaging pop-up',
      hint: 'The trending panel and the chat bar at the bottom corner.',
      css: ['#feed-news-module', '.news-module', 'aside.scaffold-layout__aside section:has(h2[id*="news" i])', '#msg-overlay', '.msg-overlay-container', '.premium-upsell-link', '.global-nav__secondary-link--premium']
    },

    // ---- Amazon -----------------------------------------------------------------
    {
      id: 'amz-ai', sites: ['amazon.com', 'amazon.co.uk', 'amazon.de', 'amazon.ca', 'amazon.in'], group: 'Amazon', name: 'Hide Rufus and AI review summaries',
      hint: 'The shopping assistant and "Customers say" summaries.',
      css: ['#nav-rufus', '#rufus-container', '#similarities_feature_div', '[data-hook="cr-insights-widget-aspects"]', '#cr-product-insights-cards', '[data-hook="cr-summarization-attributes-list"]', '#rufus-panel-container']
    },
    {
      id: 'amz-sponsored', sites: ['amazon.com', 'amazon.co.uk', 'amazon.de', 'amazon.ca', 'amazon.in'], group: 'Amazon', name: 'Hide sponsored results',
      hint: 'Search results labelled Sponsored.',
      css: ['[data-component-type="s-search-result"]:has([aria-label*="Sponsored" i])', '.AdHolder', '[cel_widget_id*="MAIN-FEATURED_ASINS" i]', '#sp_detail', '#sp_detail2', '[data-cel-widget*="sp_" i]']
    },

    // ---- Everywhere ---------------------------------------------------------------
    {
      id: 'cookies', sites: [], group: 'Everywhere', name: 'Hide cookie banners', rec: true,
      hint: 'Consent banners and the greyed-out wall behind them.',
      css: ['#onetrust-banner-sdk', '#onetrust-consent-sdk', '.onetrust-pc-dark-filter', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay',
        '.fc-consent-root', '.fc-dialog-overlay', '#truste-consent-track', '.truste_overlay', '#sp_message_container_', '[id^="sp_message_container"]', '.qc-cmp2-container',
        '#didomi-host', '.didomi-popup-backdrop', '#usercentrics-root', '#cmpbox', '#cmpwrapper', '.cc-window', '.cookie-banner', '.cookie-notice', '.cookie-consent',
        '#cookie-banner', '#cookie-notice', '#cookieConsent', '#cookie-law-info-bar', '.cky-consent-container', '#gdpr-cookie-notice', '#CookieBoxSaveButton', '[aria-label*="cookie" i][role="dialog"]', '[id*="cookie-banner" i]', '[class*="cookie-banner" i]'],
      run: 'unlockScroll'
    },
    {
      id: 'app-banners', sites: [], group: 'Everywhere', name: 'Hide "open in app" banners', rec: true,
      hint: 'Smart banners that ask you to install the site\'s app.',
      css: ['.smartbanner', '#smartbanner', '[class*="smart-banner" i]', '[id*="smart-banner" i]', '[class*="app-banner" i]', '[class*="open-in-app" i]', '[class*="install-app" i]', '[class*="download-app" i]', '[class*="AppBanner" i]']
    },
    {
      id: 'chat-widgets', sites: [], group: 'Everywhere', name: 'Hide chat and support widgets',
      hint: 'The floating chat bubble in the corner (Intercom, Drift, Zendesk, HubSpot and friends).',
      css: ['#intercom-container', '.intercom-lightweight-app', '#intercom-frame', '#drift-widget-container', '#drift-frame-controller', '#hubspot-messages-iframe-container',
        '#launcher[title*="Messaging" i]', 'iframe#launcher', '#fc_frame', '#freshworks-container', '[class*="crisp-client"]', '#crisp-chatbox', '#tidio-chat', '#tidio-chat-iframe',
        '.tawk-min-container', '#tawkchat-container', 'iframe[src*="tawk.to"]', '#livechat-compact-container', '#chat-widget-container', '.zEWidget-launcher', 'iframe[title*="chat" i][style*="fixed"]']
    },
    {
      id: 'newsletter', sites: [], group: 'Everywhere', name: 'Hide newsletter and sign-up pop-ups',
      hint: 'Common newsletter, "subscribe" and exit-intent boxes.',
      css: ['.mc4wp-form-popup', '.mailchimp-popup', '#mc_embed_signup[style*="fixed"]', '.pum-overlay', '.popmake-overlay', '#om-popup', '.sumome-popup', '.privy-popup', '.klaviyo-form-popup', '[class*="newsletter-popup" i]', '[class*="newsletter-modal" i]', '[class*="exit-intent" i]', '[class*="email-popup" i]', '[id*="newsletter-popup" i]', '.modal-backdrop.show'],
      run: 'unlockScroll'
    },
    {
      id: 'share-bars', sites: [], group: 'Everywhere', name: 'Hide floating share bars',
      hint: 'Social share buttons that follow you down the page.',
      css: ['.addthis-smartlayers', '#at4-share', '.at-share-dock', '.a2a_floating_style', '[class*="floating-share" i]', '[class*="sticky-share" i]', '[class*="share-bar" i][style*="fixed"]', '.sharedaddy', '.heateor_sss_sharing_container']
    },
    {
      id: 'no-autoplay', sites: [], group: 'Everywhere', name: 'Stop videos playing by themselves', rec: true,
      hint: 'Pauses videos that start before you click anything.', run: 'noAutoplay', css: []
    },
    {
      id: 'right-click', sites: [], group: 'Everywhere', name: 'Always allow right-click',
      hint: 'Stops sites from blocking the right-click menu, so you can save and copy images.', run: 'allowRightClick', css: []
    },
    {
      id: 'unlock-text', sites: [], group: 'Everywhere', name: 'Always allow copy and selecting text',
      hint: 'Overrides pages that block selecting and copying (also allows right-click).', run: 'allowCopy', css: []
    }
  ];

  const hostMatch = (host, domain) => host === domain || host.endsWith('.' + domain);

  function forHost(host) {
    host = String(host || '').toLowerCase().replace(/^www\./, '');
    return CATALOG.filter((q) => !q.sites.length || q.sites.some((d) => hostMatch(host, d)));
  }

  return { CATALOG, forHost, hostMatch };
});
