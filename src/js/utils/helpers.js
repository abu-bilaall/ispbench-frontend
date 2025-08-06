/**
 * Helper utilities for DOM manipulation, formatting, and common functionality
 * Provides reusable functions for the speed test application
 */

/**
 * DOM manipulation utilities
 */
export const dom = {
  /**
   * Get element by ID with error handling
   * @param {string} id - Element ID
   * @returns {HTMLElement|null} Element or null if not found
   */
  getElementById(id) {
    const element = document.getElementById(id);
    if (!element) {
      console.warn(`Element with ID '${id}' not found`);
    }
    return element;
  },

  /**
   * Get element by selector with error handling
   * @param {string} selector - CSS selector
   * @param {HTMLElement} parent - Parent element (default: document)
   * @returns {HTMLElement|null} Element or null if not found
   */
  querySelector(selector, parent = document) {
    const element = parent.querySelector(selector);
    if (!element) {
      console.warn(`Element with selector '${selector}' not found`);
    }
    return element;
  },

  /**
   * Get all elements by selector
   * @param {string} selector - CSS selector
   * @param {HTMLElement} parent - Parent element (default: document)
   * @returns {NodeList} NodeList of elements
   */
  querySelectorAll(selector, parent = document) {
    return parent.querySelectorAll(selector);
  },

  /**
   * Create element with attributes and content
   * @param {string} tagName - HTML tag name
   * @param {Object} attributes - Element attributes
   * @param {string|HTMLElement|Array} content - Element content
   * @returns {HTMLElement} Created element
   */
  createElement(tagName, attributes = {}, content = null) {
    const element = document.createElement(tagName);

    // Set attributes
    Object.keys(attributes).forEach(key => {
      if (key === 'className') {
        element.className = attributes[key];
      } else if (key === 'dataset') {
        Object.keys(attributes[key]).forEach(dataKey => {
          element.dataset[dataKey] = attributes[key][dataKey];
        });
      } else {
        element.setAttribute(key, attributes[key]);
      }
    });

    // Set content
    if (content !== null) {
      if (typeof content === 'string') {
        element.textContent = content;
      } else if (content instanceof HTMLElement) {
        element.appendChild(content);
      } else if (Array.isArray(content)) {
        content.forEach(child => {
          if (typeof child === 'string') {
            element.appendChild(document.createTextNode(child));
          } else if (child instanceof HTMLElement) {
            element.appendChild(child);
          }
        });
      }
    }

    return element;
  },

  /**
   * Add event listener with automatic cleanup
   * @param {HTMLElement} element - Target element
   * @param {string} event - Event type
   * @param {Function} handler - Event handler
   * @param {Object} options - Event listener options
   * @returns {Function} Cleanup function
   */
  addEventListener(element, event, handler, options = {}) {
    element.addEventListener(event, handler, options);
    return () => element.removeEventListener(event, handler, options);
  },

  /**
   * Add CSS class with optional condition
   * @param {HTMLElement} element - Target element
   * @param {string} className - CSS class name
   * @param {boolean} condition - Whether to add class (default: true)
   */
  addClass(element, className, condition = true) {
    if (condition) {
      element.classList.add(className);
    }
  },

  /**
   * Remove CSS class
   * @param {HTMLElement} element - Target element
   * @param {string} className - CSS class name
   */
  removeClass(element, className) {
    element.classList.remove(className);
  },

  /**
   * Toggle CSS class
   * @param {HTMLElement} element - Target element
   * @param {string} className - CSS class name
   * @param {boolean} force - Force add/remove (optional)
   * @returns {boolean} Whether class is present after toggle
   */
  toggleClass(element, className, force) {
    return element.classList.toggle(className, force);
  },

  /**
   * Check if element has CSS class
   * @param {HTMLElement} element - Target element
   * @param {string} className - CSS class name
   * @returns {boolean} Whether element has class
   */
  hasClass(element, className) {
    return element.classList.contains(className);
  },

  /**
   * Set multiple CSS styles
   * @param {HTMLElement} element - Target element
   * @param {Object} styles - Style properties and values
   */
  setStyles(element, styles) {
    Object.keys(styles).forEach(property => {
      element.style[property] = styles[property];
    });
  },

  /**
   * Show element by setting display style
   * @param {HTMLElement} element - Target element
   * @param {string} display - Display value (default: 'block')
   */
  show(element, display = 'block') {
    element.style.display = display;
  },

  /**
   * Hide element by setting display to none
   * @param {HTMLElement} element - Target element
   */
  hide(element) {
    element.style.display = 'none';
  },

  /**
   * Clear all child elements
   * @param {HTMLElement} element - Target element
   */
  clearChildren(element) {
    while (element.firstChild) {
      element.removeChild(element.firstChild);
    }
  }
};

/**
 * Number and speed formatting utilities
 */
export const format = {
  /**
   * Format speed value with appropriate precision
   * @param {number} speed - Speed value in Mbps
   * @returns {string} Formatted speed string
   */
  speed(speed) {
    const num = Number(speed);
    if (isNaN(num) || !isFinite(num) || num < 0) return '0.00';
    
    if (num < 10) return num.toFixed(2);
    if (num < 100) return num.toFixed(1);
    return num.toFixed(0);
  },

  /**
   * Format ping/jitter value
   * @param {number} value - Ping/jitter value in ms
   * @returns {string} Formatted value string
   */
  ping(value) {
    const num = Number(value);
    if (isNaN(num) || !isFinite(num) || num < 0) return '0';
    return Math.round(num).toString();
  },

  /**
   * Format number with thousands separators
   * @param {number} num - Number to format
   * @returns {string} Formatted number string
   */
  number(num) {
    return new Intl.NumberFormat().format(num);
  },

  /**
   * Format bytes to human readable format
   * @param {number} bytes - Bytes value
   * @param {number} decimals - Number of decimal places
   * @returns {string} Formatted bytes string
   */
  bytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  },

  /**
   * Format duration in milliseconds to human readable format
   * @param {number} ms - Duration in milliseconds
   * @returns {string} Formatted duration string
   */
  duration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  },

  /**
   * Format percentage value
   * @param {number} value - Value between 0 and 1
   * @param {number} decimals - Number of decimal places
   * @returns {string} Formatted percentage string
   */
  percentage(value, decimals = 1) {
    return (value * 100).toFixed(decimals) + '%';
  }
};

/**
 * String manipulation utilities
 */
export const string = {
  /**
   * Capitalize first letter of string
   * @param {string} str - Input string
   * @returns {string} Capitalized string
   */
  capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  },

  /**
   * Convert string to kebab-case
   * @param {string} str - Input string
   * @returns {string} Kebab-case string
   */
  kebabCase(str) {
    return str
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .replace(/[\s_]+/g, '-')
      .toLowerCase();
  },

  /**
   * Convert string to camelCase
   * @param {string} str - Input string
   * @returns {string} CamelCase string
   */
  camelCase(str) {
    return str
      .replace(/[-_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : '')
      .replace(/^[A-Z]/, c => c.toLowerCase());
  },

  /**
   * Truncate string with ellipsis
   * @param {string} str - Input string
   * @param {number} length - Maximum length
   * @returns {string} Truncated string
   */
  truncate(str, length) {
    return str.length > length ? str.substring(0, length) + '...' : str;
  },

  /**
   * Extract ISP name from client IP string
   * @param {string} clientIpText - Full client IP text
   * @returns {string|null} Extracted ISP name or null
   */
  extractISPName(clientIpText) {
    if (!clientIpText) return null;

    // Extract ISP name from format: "IP - ISP NAME Communication limited, Nigeria"
    const ispMatch = clientIpText.match(/\d+\.\d+\.\d+\.\d+\s*-\s*(.+?)(?:\s*Communication\s*[Ll]imited)?,\s*Nigeria/i);
    if (ispMatch && ispMatch[1]) {
      return ispMatch[1].trim();
    }

    return null;
  }
};

/**
 * Validation utilities
 */
export const validate = {
  /**
   * Check if value is a valid number
   * @param {any} value - Value to check
   * @returns {boolean} True if valid number
   */
  isNumber(value) {
    return typeof value === 'number' && !isNaN(value) && isFinite(value);
  },

  /**
   * Check if value is a valid email
   * @param {string} email - Email to validate
   * @returns {boolean} True if valid email
   */
  isEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  /**
   * Check if coordinates are valid
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude
   * @returns {boolean} True if valid coordinates
   */
  isValidCoordinates(lat, lng) {
    return this.isNumber(lat) && this.isNumber(lng) &&
           lat >= -90 && lat <= 90 &&
           lng >= -180 && lng <= 180;
  },

  /**
   * Check if string is not empty
   * @param {string} str - String to check
   * @returns {boolean} True if not empty
   */
  isNotEmpty(str) {
    return typeof str === 'string' && str.trim().length > 0;
  }
};

/**
 * Local storage utilities with error handling
 */
export const storage = {
  /**
   * Get item from localStorage with fallback
   * @param {string} key - Storage key
   * @param {any} defaultValue - Default value if key not found
   * @returns {any} Stored value or default
   */
  get(key, defaultValue = null) {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
      console.warn(`Failed to get localStorage item '${key}':`, error);
      return defaultValue;
    }
  },

  /**
   * Set item in localStorage
   * @param {string} key - Storage key
   * @param {any} value - Value to store
   * @returns {boolean} True if successful
   */
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn(`Failed to set localStorage item '${key}':`, error);
      return false;
    }
  },

  /**
   * Remove item from localStorage
   * @param {string} key - Storage key
   * @returns {boolean} True if successful
   */
  remove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (error) {
      console.warn(`Failed to remove localStorage item '${key}':`, error);
      return false;
    }
  },

  /**
   * Clear all localStorage items
   * @returns {boolean} True if successful
   */
  clear() {
    try {
      localStorage.clear();
      return true;
    } catch (error) {
      console.warn('Failed to clear localStorage:', error);
      return false;
    }
  }
};

/**
 * Device and browser detection utilities
 */
export const device = {
  /**
   * Check if device is mobile
   * @returns {boolean} True if mobile device
   */
  isMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  },

  /**
   * Check if device is tablet
   * @returns {boolean} True if tablet device
   */
  isTablet() {
    return /iPad|Android(?!.*Mobile)/i.test(navigator.userAgent);
  },

  /**
   * Check if device is desktop
   * @returns {boolean} True if desktop device
   */
  isDesktop() {
    return !this.isMobile() && !this.isTablet();
  },

  /**
   * Check if browser supports touch
   * @returns {boolean} True if touch supported
   */
  hasTouch() {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  },

  /**
   * Get device pixel ratio
   * @returns {number} Device pixel ratio
   */
  getPixelRatio() {
    return window.devicePixelRatio || 1;
  },

  /**
   * Get viewport dimensions
   * @returns {Object} Viewport width and height
   */
  getViewport() {
    return {
      width: window.innerWidth,
      height: window.innerHeight
    };
  }
};

/**
 * Utility functions for common operations
 */
export const utils = {
  /**
   * Generate unique ID
   * @param {string} prefix - Optional prefix
   * @returns {string} Unique ID
   */
  generateId(prefix = 'id') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  },

  /**
   * Deep clone object
   * @param {any} obj - Object to clone
   * @returns {any} Cloned object
   */
  deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return new Date(obj.getTime());
    if (obj instanceof Array) return obj.map(item => this.deepClone(item));
    if (typeof obj === 'object') {
      const cloned = {};
      Object.keys(obj).forEach(key => {
        cloned[key] = this.deepClone(obj[key]);
      });
      return cloned;
    }
  },

  /**
   * Merge objects deeply
   * @param {Object} target - Target object
   * @param {...Object} sources - Source objects
   * @returns {Object} Merged object
   */
  deepMerge(target, ...sources) {
    if (!sources.length) return target;
    const source = sources.shift();

    if (this.isObject(target) && this.isObject(source)) {
      for (const key in source) {
        if (this.isObject(source[key])) {
          if (!target[key]) Object.assign(target, { [key]: {} });
          this.deepMerge(target[key], source[key]);
        } else {
          Object.assign(target, { [key]: source[key] });
        }
      }
    }

    return this.deepMerge(target, ...sources);
  },

  /**
   * Check if value is object
   * @param {any} item - Value to check
   * @returns {boolean} True if object
   */
  isObject(item) {
    return item && typeof item === 'object' && !Array.isArray(item);
  },

  /**
   * Wait for specified time
   * @param {number} ms - Milliseconds to wait
   * @returns {Promise} Promise that resolves after delay
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  /**
   * Clamp number between min and max
   * @param {number} num - Number to clamp
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number} Clamped number
   */
  clamp(num, min, max) {
    return Math.min(Math.max(num, min), max);
  }
};