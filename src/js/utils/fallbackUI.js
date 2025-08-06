/**
 * Fallback UI System
 * 
 * Provides fallback interfaces and graceful degradation for unsupported
 * browsers, features, or when JavaScript fails to load properly.
 */

import { dom } from './helpers.js';
import { screenReader } from './accessibility.js';

/**
 * Feature detection results
 */
export const FeatureSupport = {
  // JavaScript APIs
  FETCH: typeof fetch !== 'undefined',
  PROMISES: typeof Promise !== 'undefined',
  ASYNC_AWAIT: (function() {
    try {
      return (function() {}).constructor('return (async function(){})().constructor === (async function(){}).constructor')();
    } catch (e) {
      return false;
    }
  })(),
  MODULES: 'noModule' in HTMLScriptElement.prototype,
  
  // Web APIs
  GEOLOCATION: 'geolocation' in navigator,
  LOCAL_STORAGE: (function() {
    try {
      localStorage.setItem('test', 'test');
      localStorage.removeItem('test');
      return true;
    } catch (e) {
      return false;
    }
  })(),
  SESSION_STORAGE: (function() {
    try {
      sessionStorage.setItem('test', 'test');
      sessionStorage.removeItem('test');
      return true;
    } catch (e) {
      return false;
    }
  })(),
  WEB_WORKERS: typeof Worker !== 'undefined',
  SERVICE_WORKERS: 'serviceWorker' in navigator,
  
  // CSS Features
  CSS_GRID: CSS.supports('display', 'grid'),
  CSS_FLEXBOX: CSS.supports('display', 'flex'),
  CSS_CUSTOM_PROPERTIES: CSS.supports('--test', '0'),
  CSS_ANIMATIONS: CSS.supports('animation', 'test 1s'),
  CSS_TRANSFORMS: CSS.supports('transform', 'translateX(0)'),
  
  // Browser capabilities
  TOUCH: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  POINTER_EVENTS: 'PointerEvent' in window,
  INTERSECTION_OBSERVER: 'IntersectionObserver' in window,
  RESIZE_OBSERVER: 'ResizeObserver' in window,
  
  // Network
  ONLINE: navigator.onLine,
  CONNECTION: 'connection' in navigator,
  
  // Performance
  PERFORMANCE_OBSERVER: 'PerformanceObserver' in window,
  REQUEST_IDLE_CALLBACK: 'requestIdleCallback' in window
};

/**
 * Browser information
 */
export const BrowserInfo = {
  userAgent: navigator.userAgent,
  isIE: /MSIE|Trident/.test(navigator.userAgent),
  isEdge: /Edge/.test(navigator.userAgent),
  isChrome: /Chrome/.test(navigator.userAgent) && !/Edge/.test(navigator.userAgent),
  isFirefox: /Firefox/.test(navigator.userAgent),
  isSafari: /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent),
  isMobile: /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
  isTablet: /iPad|Android(?!.*Mobile)/i.test(navigator.userAgent),
  isDesktop: !/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
};

/**
 * Fallback UI manager class
 */
export class FallbackUIManager {
  constructor(options = {}) {
    this.options = {
      enableBrowserWarnings: true,
      enableFeatureFallbacks: true,
      enableNoJSFallback: true,
      minimumBrowserVersions: {
        chrome: 60,
        firefox: 55,
        safari: 12,
        edge: 79
      },
      criticalFeatures: [
        'FETCH',
        'PROMISES',
        'LOCAL_STORAGE'
      ],
      onUnsupportedBrowser: null,
      onMissingFeature: null,
      onFallbackActivated: null,
      ...options
    };

    this.fallbacksActive = new Set();
    this.warnings = [];
    
    this.init();
  }

  /**
   * Initialize fallback system
   */
  init() {
    this.detectBrowserSupport();
    this.detectFeatureSupport();
    this.setupNoJSFallback();
    this.setupPolyfills();
    this.createFallbackStyles();
  }

  /**
   * Detect browser support and show warnings if needed
   */
  detectBrowserSupport() {
    if (!this.options.enableBrowserWarnings) return;

    const browserVersion = this.getBrowserVersion();
    const isSupported = this.isBrowserSupported(browserVersion);

    if (!isSupported) {
      this.showBrowserWarning(browserVersion);
      
      if (this.options.onUnsupportedBrowser) {
        this.options.onUnsupportedBrowser(browserVersion);
      }
    }

    // Special handling for Internet Explorer
    if (BrowserInfo.isIE) {
      this.activateIEFallback();
    }
  }

  /**
   * Get browser version information
   * @returns {Object} Browser version info
   */
  getBrowserVersion() {
    const ua = navigator.userAgent;
    let browser = 'unknown';
    let version = 0;

    if (BrowserInfo.isChrome) {
      browser = 'chrome';
      const match = ua.match(/Chrome\/(\d+)/);
      version = match ? parseInt(match[1]) : 0;
    } else if (BrowserInfo.isFirefox) {
      browser = 'firefox';
      const match = ua.match(/Firefox\/(\d+)/);
      version = match ? parseInt(match[1]) : 0;
    } else if (BrowserInfo.isSafari) {
      browser = 'safari';
      const match = ua.match(/Version\/(\d+)/);
      version = match ? parseInt(match[1]) : 0;
    } else if (BrowserInfo.isEdge) {
      browser = 'edge';
      const match = ua.match(/Edge\/(\d+)/);
      version = match ? parseInt(match[1]) : 0;
    } else if (BrowserInfo.isIE) {
      browser = 'ie';
      const match = ua.match(/(?:MSIE |Trident\/.*; rv:)(\d+)/);
      version = match ? parseInt(match[1]) : 0;
    }

    return { browser, version };
  }

  /**
   * Check if browser is supported
   * @param {Object} browserVersion - Browser version info
   * @returns {boolean} True if supported
   */
  isBrowserSupported(browserVersion) {
    const { browser, version } = browserVersion;
    const minVersion = this.options.minimumBrowserVersions[browser];
    
    if (!minVersion) {
      // Unknown browser, assume supported
      return true;
    }

    return version >= minVersion;
  }

  /**
   * Show browser warning
   * @param {Object} browserVersion - Browser version info
   */
  showBrowserWarning(browserVersion) {
    const warning = this.createBrowserWarning(browserVersion);
    document.body.insertBefore(warning, document.body.firstChild);
    
    this.warnings.push(warning);
    this.fallbacksActive.add('browser-warning');

    // Announce to screen readers
    screenReader.announceUrgent('Your browser may not be fully supported. Some features may not work correctly.');
  }

  /**
   * Create browser warning element
   * @param {Object} browserVersion - Browser version info
   * @returns {HTMLElement} Warning element
   */
  createBrowserWarning(browserVersion) {
    const warning = dom.createElement('div', {
      className: 'browser-warning',
      role: 'alert'
    });

    const { browser, version } = browserVersion;
    const minVersion = this.options.minimumBrowserVersions[browser] || 'latest';

    warning.innerHTML = `
      <div class="browser-warning-content">
        <div class="browser-warning-icon">
          <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
          </svg>
        </div>
        <div class="browser-warning-message">
          <strong>Browser Compatibility Notice</strong>
          <p>
            You're using ${browser} ${version}. For the best experience, please update to 
            ${browser} ${minVersion} or later, or use a modern browser like Chrome, Firefox, or Safari.
          </p>
        </div>
        <div class="browser-warning-actions">
          <button type="button" class="btn btn-sm btn-secondary" onclick="this.parentElement.parentElement.parentElement.style.display='none'">
            Continue Anyway
          </button>
          <a href="https://browsehappy.com/" target="_blank" class="btn btn-sm btn-primary">
            Update Browser
          </a>
        </div>
      </div>
    `;

    return warning;
  }

  /**
   * Detect feature support and activate fallbacks
   */
  detectFeatureSupport() {
    if (!this.options.enableFeatureFallbacks) return;

    // Check critical features
    for (const feature of this.options.criticalFeatures) {
      if (!FeatureSupport[feature]) {
        this.activateFeatureFallback(feature);
        
        if (this.options.onMissingFeature) {
          this.options.onMissingFeature(feature);
        }
      }
    }

    // Check specific features and activate fallbacks
    this.checkFetchSupport();
    this.checkStorageSupport();
    this.checkGeolocationSupport();
    this.checkCSSSupport();
  }

  /**
   * Check fetch API support
   */
  checkFetchSupport() {
    if (!FeatureSupport.FETCH) {
      this.activateFetchFallback();
    }
  }

  /**
   * Check storage support
   */
  checkStorageSupport() {
    if (!FeatureSupport.LOCAL_STORAGE) {
      this.activateStorageFallback();
    }
  }

  /**
   * Check geolocation support
   */
  checkGeolocationSupport() {
    if (!FeatureSupport.GEOLOCATION) {
      this.activateGeolocationFallback();
    }
  }

  /**
   * Check CSS feature support
   */
  checkCSSSupport() {
    if (!FeatureSupport.CSS_GRID) {
      this.activateGridFallback();
    }
    
    if (!FeatureSupport.CSS_FLEXBOX) {
      this.activateFlexboxFallback();
    }
    
    if (!FeatureSupport.CSS_CUSTOM_PROPERTIES) {
      this.activateCustomPropertiesFallback();
    }
  }

  /**
   * Activate feature fallback
   * @param {string} feature - Feature name
   */
  activateFeatureFallback(feature) {
    console.warn(`Feature not supported: ${feature}. Activating fallback.`);
    
    this.fallbacksActive.add(feature);
    document.documentElement.classList.add(`no-${feature.toLowerCase().replace('_', '-')}`);

    if (this.options.onFallbackActivated) {
      this.options.onFallbackActivated(feature);
    }
  }

  /**
   * Activate fetch API fallback
   */
  activateFetchFallback() {
    this.activateFeatureFallback('FETCH');
    
    // Create simple XMLHttpRequest-based fetch polyfill
    if (typeof window.fetch === 'undefined') {
      window.fetch = this.createFetchPolyfill();
    }
  }

  /**
   * Create simple fetch polyfill
   * @returns {Function} Fetch polyfill function
   */
  createFetchPolyfill() {
    return function(url, options = {}) {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const method = options.method || 'GET';
        
        xhr.open(method, url);
        
        // Set headers
        if (options.headers) {
          Object.keys(options.headers).forEach(key => {
            xhr.setRequestHeader(key, options.headers[key]);
          });
        }
        
        xhr.onload = function() {
          const response = {
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            statusText: xhr.statusText,
            json: () => Promise.resolve(JSON.parse(xhr.responseText)),
            text: () => Promise.resolve(xhr.responseText)
          };
          resolve(response);
        };
        
        xhr.onerror = function() {
          reject(new Error('Network error'));
        };
        
        xhr.send(options.body || null);
      });
    };
  }

  /**
   * Activate storage fallback
   */
  activateStorageFallback() {
    this.activateFeatureFallback('LOCAL_STORAGE');
    
    // Create in-memory storage fallback
    if (typeof window.localStorage === 'undefined') {
      window.localStorage = this.createStoragePolyfill();
    }
    
    if (typeof window.sessionStorage === 'undefined') {
      window.sessionStorage = this.createStoragePolyfill();
    }
  }

  /**
   * Create storage polyfill
   * @returns {Object} Storage polyfill object
   */
  createStoragePolyfill() {
    const storage = {};
    
    return {
      getItem: (key) => storage[key] || null,
      setItem: (key, value) => { storage[key] = String(value); },
      removeItem: (key) => { delete storage[key]; },
      clear: () => { Object.keys(storage).forEach(key => delete storage[key]); },
      get length() { return Object.keys(storage).length; },
      key: (index) => Object.keys(storage)[index] || null
    };
  }

  /**
   * Activate geolocation fallback
   */
  activateGeolocationFallback() {
    this.activateFeatureFallback('GEOLOCATION');
    
    // Show manual location input fallback
    this.showGeolocationFallback();
  }

  /**
   * Show geolocation fallback UI
   */
  showGeolocationFallback() {
    const fallback = dom.createElement('div', {
      className: 'geolocation-fallback',
      style: 'display: none;' // Hidden by default, shown when needed
    });

    fallback.innerHTML = `
      <div class="geolocation-fallback-content">
        <h3>Location Access Not Available</h3>
        <p>Your browser doesn't support location services or you've denied access. 
           Please select your location manually from the list below.</p>
        <div class="manual-location-selector">
          <!-- This would be populated with available locations -->
        </div>
      </div>
    `;

    document.body.appendChild(fallback);
  }

  /**
   * Activate CSS Grid fallback
   */
  activateGridFallback() {
    this.activateFeatureFallback('CSS_GRID');
    
    // Add fallback styles for flexbox-based layout
    const style = document.createElement('style');
    style.textContent = `
      .no-css-grid .card-grid {
        display: flex;
        flex-wrap: wrap;
        margin: -0.5rem;
      }
      .no-css-grid .card-grid > * {
        flex: 1 1 300px;
        margin: 0.5rem;
        max-width: calc(50% - 1rem);
      }
      @media (max-width: 768px) {
        .no-css-grid .card-grid > * {
          max-width: calc(100% - 1rem);
        }
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Activate flexbox fallback
   */
  activateFlexboxFallback() {
    this.activateFeatureFallback('CSS_FLEXBOX');
    
    // Add fallback styles for float-based layout
    const style = document.createElement('style');
    style.textContent = `
      .no-css-flexbox .flex-container {
        overflow: hidden;
      }
      .no-css-flexbox .flex-container > * {
        float: left;
        width: 50%;
      }
      .no-css-flexbox .flex-container::after {
        content: "";
        display: table;
        clear: both;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Activate CSS custom properties fallback
   */
  activateCustomPropertiesFallback() {
    this.activateFeatureFallback('CSS_CUSTOM_PROPERTIES');
    
    // Add fallback styles with hardcoded values
    const style = document.createElement('style');
    style.textContent = `
      .no-css-custom-properties {
        --primary-green: #ccff33;
        --bg-primary: #0a0a0a;
        --text-primary: #ffffff;
      }
      .no-css-custom-properties .btn-primary {
        background-color: #ccff33;
        color: #0a0a0a;
      }
      .no-css-custom-properties body {
        background-color: #0a0a0a;
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Activate Internet Explorer fallback
   */
  activateIEFallback() {
    this.activateFeatureFallback('IE');
    
    // Show IE-specific warning
    const ieWarning = dom.createElement('div', {
      className: 'ie-warning',
      role: 'alert'
    });

    ieWarning.innerHTML = `
      <div class="ie-warning-content">
        <h2>Internet Explorer Not Supported</h2>
        <p>
          This application requires a modern web browser. Internet Explorer is no longer supported.
          Please use Microsoft Edge, Chrome, Firefox, or Safari for the best experience.
        </p>
        <div class="ie-warning-actions">
          <a href="https://www.microsoft.com/edge" target="_blank" class="btn btn-primary">
            Download Microsoft Edge
          </a>
          <a href="https://browsehappy.com/" target="_blank" class="btn btn-secondary">
            Other Browsers
          </a>
        </div>
      </div>
    `;

    document.body.insertBefore(ieWarning, document.body.firstChild);
  }

  /**
   * Set up no-JavaScript fallback
   */
  setupNoJSFallback() {
    if (!this.options.enableNoJSFallback) return;

    // Remove no-js class if JavaScript is working
    document.documentElement.classList.remove('no-js');
    document.documentElement.classList.add('js');

    // Hide noscript content
    const noscriptElements = document.querySelectorAll('noscript');
    noscriptElements.forEach(element => {
      element.style.display = 'none';
    });
  }

  /**
   * Set up polyfills for missing features
   */
  setupPolyfills() {
    // Promise polyfill for older browsers
    if (!FeatureSupport.PROMISES) {
      this.loadPolyfill('https://cdn.jsdelivr.net/npm/es6-promise@4/dist/es6-promise.auto.min.js');
    }

    // Intersection Observer polyfill
    if (!FeatureSupport.INTERSECTION_OBSERVER) {
      this.loadPolyfill('https://cdn.jsdelivr.net/npm/intersection-observer@0.12.0/intersection-observer.js');
    }
  }

  /**
   * Load external polyfill
   * @param {string} url - Polyfill URL
   */
  loadPolyfill(url) {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onerror = () => {
      console.warn(`Failed to load polyfill: ${url}`);
    };
    document.head.appendChild(script);
  }

  /**
   * Create fallback styles
   */
  createFallbackStyles() {
    const style = document.createElement('style');
    style.id = 'fallback-styles';
    
    style.textContent = `
      /* Browser warning styles */
      .browser-warning {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        background: #ff6b35;
        color: white;
        padding: 1rem;
        z-index: 10000;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
      }
      
      .browser-warning-content {
        display: flex;
        align-items: center;
        max-width: 1200px;
        margin: 0 auto;
        gap: 1rem;
      }
      
      .browser-warning-icon svg {
        width: 24px;
        height: 24px;
      }
      
      .browser-warning-message {
        flex: 1;
      }
      
      .browser-warning-message p {
        margin: 0.5rem 0 0 0;
        font-size: 0.9rem;
      }
      
      .browser-warning-actions {
        display: flex;
        gap: 0.5rem;
      }
      
      .browser-warning .btn {
        padding: 0.5rem 1rem;
        border: none;
        border-radius: 4px;
        text-decoration: none;
        font-size: 0.9rem;
        cursor: pointer;
      }
      
      .browser-warning .btn-primary {
        background: white;
        color: #ff6b35;
      }
      
      .browser-warning .btn-secondary {
        background: rgba(255,255,255,0.2);
        color: white;
      }
      
      /* IE warning styles */
      .ie-warning {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.9);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10001;
      }
      
      .ie-warning-content {
        background: #1a1a1a;
        padding: 2rem;
        border-radius: 8px;
        text-align: center;
        max-width: 500px;
      }
      
      .ie-warning-actions {
        margin-top: 1.5rem;
        display: flex;
        gap: 1rem;
        justify-content: center;
      }
      
      /* Geolocation fallback styles */
      .geolocation-fallback {
        background: #f5f5f5;
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 1.5rem;
        margin: 1rem 0;
      }
      
      .geolocation-fallback h3 {
        margin: 0 0 1rem 0;
        color: #333;
      }
      
      /* No-JS fallback styles */
      .no-js .js-only {
        display: none !important;
      }
      
      .no-js .no-js-fallback {
        display: block !important;
      }
      
      /* Reduced motion fallback */
      @media (prefers-reduced-motion: reduce) {
        * {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
        }
      }
      
      /* High contrast mode support */
      @media (prefers-contrast: high) {
        .card {
          border: 2px solid;
        }
        
        .btn {
          border: 2px solid;
        }
      }
      
      /* Print styles */
      @media print {
        .browser-warning,
        .ie-warning,
        .loading-overlay {
          display: none !important;
        }
        
        .card {
          break-inside: avoid;
          border: 1px solid #000;
        }
      }
    `;
    
    document.head.appendChild(style);
  }

  /**
   * Show fallback UI for specific component
   * @param {HTMLElement} container - Container element
   * @param {string} componentName - Component name
   * @param {Object} options - Fallback options
   */
  showComponentFallback(container, componentName, options = {}) {
    const fallback = dom.createElement('div', {
      className: `component-fallback ${componentName}-fallback`
    });

    const config = {
      title: 'Feature Not Available',
      message: 'This feature requires a modern browser or JavaScript to be enabled.',
      showRetry: true,
      showAlternative: false,
      alternativeText: 'Use alternative method',
      alternativeAction: null,
      ...options
    };

    fallback.innerHTML = `
      <div class="component-fallback-content">
        <div class="component-fallback-icon">
          <svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
          </svg>
        </div>
        <h3>${config.title}</h3>
        <p>${config.message}</p>
        <div class="component-fallback-actions">
          ${config.showRetry ? '<button type="button" class="btn btn-primary fallback-retry">Try Again</button>' : ''}
          ${config.showAlternative ? `<button type="button" class="btn btn-secondary fallback-alternative">${config.alternativeText}</button>` : ''}
        </div>
      </div>
    `;

    // Add event listeners
    const retryBtn = fallback.querySelector('.fallback-retry');
    const altBtn = fallback.querySelector('.fallback-alternative');

    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        window.location.reload();
      });
    }

    if (altBtn && config.alternativeAction) {
      altBtn.addEventListener('click', config.alternativeAction);
    }

    // Replace container content
    container.innerHTML = '';
    container.appendChild(fallback);

    this.fallbacksActive.add(`component-${componentName}`);
  }

  /**
   * Check if fallback is active
   * @param {string} fallbackName - Fallback name
   * @returns {boolean} True if active
   */
  isFallbackActive(fallbackName) {
    return this.fallbacksActive.has(fallbackName);
  }

  /**
   * Get all active fallbacks
   * @returns {Array} Active fallback names
   */
  getActiveFallbacks() {
    return Array.from(this.fallbacksActive);
  }

  /**
   * Deactivate fallback
   * @param {string} fallbackName - Fallback name
   */
  deactivateFallback(fallbackName) {
    this.fallbacksActive.delete(fallbackName);
    document.documentElement.classList.remove(`no-${fallbackName.toLowerCase().replace('_', '-')}`);
  }

  /**
   * Clear all warnings
   */
  clearWarnings() {
    this.warnings.forEach(warning => {
      if (warning.parentNode) {
        warning.parentNode.removeChild(warning);
      }
    });
    this.warnings = [];
  }

  /**
   * Destroy fallback UI manager
   */
  destroy() {
    this.clearWarnings();
    
    // Remove fallback styles
    const fallbackStyles = document.getElementById('fallback-styles');
    if (fallbackStyles) {
      fallbackStyles.parentNode.removeChild(fallbackStyles);
    }
    
    this.fallbacksActive.clear();
  }
}

// Create global fallback UI manager
export const fallbackUI = new FallbackUIManager();

// Export utility functions
export const fallback = {
  /**
   * Check if feature is supported
   * @param {string} feature - Feature name
   * @returns {boolean} True if supported
   */
  isSupported(feature) {
    return FeatureSupport[feature] !== false;
  },

  /**
   * Show component fallback
   * @param {HTMLElement|string} container - Container element or selector
   * @param {string} componentName - Component name
   * @param {Object} options - Fallback options
   */
  showComponent(container, componentName, options = {}) {
    const element = typeof container === 'string' ? document.querySelector(container) : container;
    if (element) {
      fallbackUI.showComponentFallback(element, componentName, options);
    }
  },

  /**
   * Check if browser is supported
   * @returns {boolean} True if supported
   */
  isBrowserSupported() {
    const browserVersion = fallbackUI.getBrowserVersion();
    return fallbackUI.isBrowserSupported(browserVersion);
  },

  /**
   * Get feature support information
   * @returns {Object} Feature support object
   */
  getFeatureSupport() {
    return { ...FeatureSupport };
  },

  /**
   * Get browser information
   * @returns {Object} Browser info object
   */
  getBrowserInfo() {
    return { ...BrowserInfo };
  }
};

export default FallbackUIManager;