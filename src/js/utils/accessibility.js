/**
 * Accessibility Utilities
 * 
 * Provides comprehensive accessibility features including:
 * - Keyboard navigation management
 * - Screen reader announcements
 * - Focus management
 * - ARIA attribute helpers
 * - Skip link functionality
 */

/**
 * Screen reader announcement utility
 */
export class ScreenReaderAnnouncer {
  constructor() {
    this.announcementContainer = document.getElementById('announcements');
    if (!this.announcementContainer) {
      this.createAnnouncementContainer();
    }
  }

  createAnnouncementContainer() {
    this.announcementContainer = document.createElement('div');
    this.announcementContainer.id = 'announcements';
    this.announcementContainer.setAttribute('role', 'status');
    this.announcementContainer.setAttribute('aria-live', 'polite');
    this.announcementContainer.setAttribute('aria-atomic', 'true');
    this.announcementContainer.className = 'sr-only';
    document.body.appendChild(this.announcementContainer);
  }

  /**
   * Announce message to screen readers
   * @param {string} message - Message to announce
   * @param {string} priority - 'polite' or 'assertive'
   */
  announce(message, priority = 'polite') {
    if (!message) return;

    // Clear previous announcement
    this.announcementContainer.textContent = '';
    
    // Set priority
    this.announcementContainer.setAttribute('aria-live', priority);
    
    // Add new announcement after a brief delay to ensure it's read
    setTimeout(() => {
      this.announcementContainer.textContent = message;
    }, 100);

    // Clear announcement after it's been read
    setTimeout(() => {
      this.announcementContainer.textContent = '';
    }, 5000);
  }

  /**
   * Announce urgent message
   * @param {string} message - Urgent message to announce
   */
  announceUrgent(message) {
    this.announce(message, 'assertive');
  }
}

/**
 * Focus management utilities
 */
export class FocusManager {
  constructor() {
    this.focusStack = [];
    this.trapStack = [];
  }

  /**
   * Save current focus and optionally focus a new element
   * @param {HTMLElement} newFocus - Element to focus
   */
  saveFocus(newFocus = null) {
    const currentFocus = document.activeElement;
    if (currentFocus && currentFocus !== document.body) {
      this.focusStack.push(currentFocus);
    }
    
    if (newFocus) {
      this.focusElement(newFocus);
    }
  }

  /**
   * Restore previously saved focus
   */
  restoreFocus() {
    const previousFocus = this.focusStack.pop();
    if (previousFocus && document.contains(previousFocus)) {
      this.focusElement(previousFocus);
    }
  }

  /**
   * Focus an element with error handling
   * @param {HTMLElement} element - Element to focus
   */
  focusElement(element) {
    if (!element || typeof element.focus !== 'function') return;
    
    try {
      element.focus();
      
      // Ensure focus is visible
      if (element.scrollIntoView) {
        element.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'nearest',
          inline: 'nearest'
        });
      }
    } catch (error) {
      console.warn('Failed to focus element:', error);
    }
  }

  /**
   * Get all focusable elements within a container
   * @param {HTMLElement} container - Container element
   * @returns {HTMLElement[]} Array of focusable elements
   */
  getFocusableElements(container) {
    const focusableSelectors = [
      'button:not([disabled]):not([aria-hidden="true"])',
      'input:not([disabled]):not([type="hidden"]):not([aria-hidden="true"])',
      'select:not([disabled]):not([aria-hidden="true"])',
      'textarea:not([disabled]):not([aria-hidden="true"])',
      'a[href]:not([aria-hidden="true"])',
      '[tabindex]:not([tabindex="-1"]):not([aria-hidden="true"])',
      '[contenteditable="true"]:not([aria-hidden="true"])',
      'summary:not([aria-hidden="true"])',
      'details[open]:not([aria-hidden="true"])'
    ];

    return Array.from(container.querySelectorAll(focusableSelectors.join(', ')))
      .filter(element => {
        // Additional checks for visibility
        const style = window.getComputedStyle(element);
        return style.display !== 'none' && 
               style.visibility !== 'hidden' && 
               element.offsetParent !== null;
      });
  }

  /**
   * Trap focus within a container
   * @param {HTMLElement} container - Container to trap focus within
   * @returns {Function} Function to remove focus trap
   */
  trapFocus(container) {
    const focusableElements = this.getFocusableElements(container);
    const firstFocusable = focusableElements[0];
    const lastFocusable = focusableElements[focusableElements.length - 1];

    const handleKeydown = (event) => {
      if (event.key !== 'Tab') return;

      if (event.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstFocusable) {
          event.preventDefault();
          this.focusElement(lastFocusable);
        }
      } else {
        // Tab
        if (document.activeElement === lastFocusable) {
          event.preventDefault();
          this.focusElement(firstFocusable);
        }
      }
    };

    container.addEventListener('keydown', handleKeydown);
    this.trapStack.push({ container, handler: handleKeydown });

    // Focus first element
    if (firstFocusable) {
      this.focusElement(firstFocusable);
    }

    // Return cleanup function
    return () => {
      container.removeEventListener('keydown', handleKeydown);
      const index = this.trapStack.findIndex(trap => trap.container === container);
      if (index > -1) {
        this.trapStack.splice(index, 1);
      }
    };
  }

  /**
   * Remove all focus traps
   */
  clearFocusTraps() {
    this.trapStack.forEach(({ container, handler }) => {
      container.removeEventListener('keydown', handler);
    });
    this.trapStack = [];
  }
}

/**
 * Keyboard navigation utilities
 */
export class KeyboardNavigator {
  constructor() {
    this.navigationGroups = new Map();
  }

  /**
   * Register a navigation group
   * @param {string} groupId - Unique identifier for the group
   * @param {HTMLElement[]} elements - Elements in the group
   * @param {Object} options - Navigation options
   */
  registerGroup(groupId, elements, options = {}) {
    const config = {
      wrap: true,
      orientation: 'horizontal', // 'horizontal', 'vertical', 'both'
      activateOnFocus: false,
      ...options
    };

    this.navigationGroups.set(groupId, {
      elements,
      config,
      currentIndex: 0
    });

    // Add keyboard event listeners
    elements.forEach((element, index) => {
      element.addEventListener('keydown', (event) => {
        this.handleKeydown(event, groupId, index);
      });
    });
  }

  /**
   * Handle keyboard navigation within a group
   * @param {KeyboardEvent} event - Keyboard event
   * @param {string} groupId - Group identifier
   * @param {number} currentIndex - Current element index
   */
  handleKeydown(event, groupId, currentIndex) {
    const group = this.navigationGroups.get(groupId);
    if (!group) return;

    const { elements, config } = group;
    let newIndex = currentIndex;

    switch (event.key) {
      case 'ArrowRight':
        if (config.orientation === 'horizontal' || config.orientation === 'both') {
          event.preventDefault();
          newIndex = this.getNextIndex(currentIndex, elements.length, config.wrap);
        }
        break;

      case 'ArrowLeft':
        if (config.orientation === 'horizontal' || config.orientation === 'both') {
          event.preventDefault();
          newIndex = this.getPreviousIndex(currentIndex, elements.length, config.wrap);
        }
        break;

      case 'ArrowDown':
        if (config.orientation === 'vertical' || config.orientation === 'both') {
          event.preventDefault();
          newIndex = this.getNextIndex(currentIndex, elements.length, config.wrap);
        }
        break;

      case 'ArrowUp':
        if (config.orientation === 'vertical' || config.orientation === 'both') {
          event.preventDefault();
          newIndex = this.getPreviousIndex(currentIndex, elements.length, config.wrap);
        }
        break;

      case 'Home':
        event.preventDefault();
        newIndex = 0;
        break;

      case 'End':
        event.preventDefault();
        newIndex = elements.length - 1;
        break;

      case 'Enter':
      case ' ':
        if (config.activateOnFocus) {
          event.preventDefault();
          this.activateElement(elements[currentIndex]);
        }
        break;
    }

    if (newIndex !== currentIndex) {
      group.currentIndex = newIndex;
      elements[newIndex].focus();
    }
  }

  /**
   * Get next index with optional wrapping
   * @param {number} current - Current index
   * @param {number} length - Array length
   * @param {boolean} wrap - Whether to wrap around
   * @returns {number} Next index
   */
  getNextIndex(current, length, wrap) {
    if (current < length - 1) {
      return current + 1;
    }
    return wrap ? 0 : current;
  }

  /**
   * Get previous index with optional wrapping
   * @param {number} current - Current index
   * @param {number} length - Array length
   * @param {boolean} wrap - Whether to wrap around
   * @returns {number} Previous index
   */
  getPreviousIndex(current, length, wrap) {
    if (current > 0) {
      return current - 1;
    }
    return wrap ? length - 1 : current;
  }

  /**
   * Activate an element (click or custom action)
   * @param {HTMLElement} element - Element to activate
   */
  activateElement(element) {
    if (element.click && typeof element.click === 'function') {
      element.click();
    } else if (element.dispatchEvent) {
      element.dispatchEvent(new Event('activate', { bubbles: true }));
    }
  }

  /**
   * Unregister a navigation group
   * @param {string} groupId - Group identifier
   */
  unregisterGroup(groupId) {
    this.navigationGroups.delete(groupId);
  }
}

/**
 * ARIA attribute helpers
 */
export class AriaHelper {
  /**
   * Set ARIA attributes on an element
   * @param {HTMLElement} element - Target element
   * @param {Object} attributes - ARIA attributes to set
   */
  static setAttributes(element, attributes) {
    if (!element) return;

    Object.entries(attributes).forEach(([key, value]) => {
      if (value === null || value === undefined) {
        element.removeAttribute(key);
      } else {
        element.setAttribute(key, String(value));
      }
    });
  }

  /**
   * Set expanded state
   * @param {HTMLElement} element - Target element
   * @param {boolean} expanded - Expanded state
   */
  static setExpanded(element, expanded) {
    this.setAttributes(element, { 'aria-expanded': expanded });
  }

  /**
   * Set selected state
   * @param {HTMLElement} element - Target element
   * @param {boolean} selected - Selected state
   */
  static setSelected(element, selected) {
    this.setAttributes(element, { 'aria-selected': selected });
  }

  /**
   * Set pressed state
   * @param {HTMLElement} element - Target element
   * @param {boolean} pressed - Pressed state
   */
  static setPressed(element, pressed) {
    this.setAttributes(element, { 'aria-pressed': pressed });
  }

  /**
   * Set disabled state
   * @param {HTMLElement} element - Target element
   * @param {boolean} disabled - Disabled state
   */
  static setDisabled(element, disabled) {
    this.setAttributes(element, { 
      'aria-disabled': disabled,
      'tabindex': disabled ? '-1' : null
    });
    
    if (element.tagName === 'BUTTON' || element.tagName === 'INPUT') {
      element.disabled = disabled;
    }
  }

  /**
   * Set busy state
   * @param {HTMLElement} element - Target element
   * @param {boolean} busy - Busy state
   */
  static setBusy(element, busy) {
    this.setAttributes(element, { 'aria-busy': busy });
  }

  /**
   * Set live region
   * @param {HTMLElement} element - Target element
   * @param {string} politeness - 'polite', 'assertive', or 'off'
   * @param {boolean} atomic - Whether to read entire content
   */
  static setLiveRegion(element, politeness = 'polite', atomic = false) {
    this.setAttributes(element, {
      'aria-live': politeness,
      'aria-atomic': atomic
    });
  }

  /**
   * Associate elements with labels or descriptions
   * @param {HTMLElement} element - Target element
   * @param {HTMLElement|string} labelElement - Label element or ID
   * @param {string} type - 'labelledby' or 'describedby'
   */
  static associateElements(element, labelElement, type = 'labelledby') {
    if (!element) return;

    const id = typeof labelElement === 'string' 
      ? labelElement 
      : labelElement?.id || this.generateId();

    if (typeof labelElement !== 'string' && labelElement && !labelElement.id) {
      labelElement.id = id;
    }

    this.setAttributes(element, { [`aria-${type}`]: id });
  }

  /**
   * Generate unique ID
   * @param {string} prefix - ID prefix
   * @returns {string} Unique ID
   */
  static generateId(prefix = 'aria') {
    return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Skip link functionality
 */
export class SkipLinks {
  constructor() {
    this.skipLinks = [];
    this.init();
  }

  init() {
    // this.createSkipLinks(); // Disabled to fix green ribbon issue on mobile
    this.setupEventListeners();
  }

  createSkipLinks() {
    const skipContainer = document.createElement('div');
    skipContainer.className = 'skip-links';
    skipContainer.setAttribute('role', 'navigation');
    skipContainer.setAttribute('aria-label', 'Skip navigation');

    const skipLinks = [
      { href: '#main-content', text: 'Skip to main content' },
      { href: '#speed-test-container', text: 'Skip to speed test' },
      { href: '#location-search-container', text: 'Skip to location search' },
      { href: 'footer[role="contentinfo"]', text: 'Skip to footer' }
    ];

    skipLinks.forEach(({ href, text }) => {
      const link = document.createElement('a');
      link.href = href;
      link.className = 'skip-link';
      link.textContent = text;
      link.setAttribute('aria-label', text);
      
      skipContainer.appendChild(link);
      this.skipLinks.push(link);
    });

    // Insert at the beginning of body
    document.body.insertBefore(skipContainer, document.body.firstChild);
  }

  setupEventListeners() {
    this.skipLinks.forEach(link => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        this.handleSkipLinkClick(link);
      });
    });
  }

  handleSkipLinkClick(link) {
    const targetSelector = link.getAttribute('href');
    let target = null;

    if (targetSelector.startsWith('#')) {
      target = document.getElementById(targetSelector.slice(1));
    } else {
      target = document.querySelector(targetSelector);
    }

    if (target) {
      // Make target focusable if it isn't already
      if (!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
      }

      // Focus and scroll to target
      target.focus();
      target.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'start' 
      });

      // Remove temporary tabindex after focus
      setTimeout(() => {
        if (target.getAttribute('tabindex') === '-1') {
          target.removeAttribute('tabindex');
        }
      }, 1000);
    }
  }
}

/**
 * Accessibility checker and validator
 */
export class AccessibilityChecker {
  /**
   * Check for common accessibility issues
   * @param {HTMLElement} container - Container to check
   * @returns {Object[]} Array of accessibility issues
   */
  static checkAccessibility(container = document) {
    const issues = [];

    // Check for missing alt text on images
    const images = container.querySelectorAll('img:not([alt])');
    images.forEach(img => {
      issues.push({
        type: 'missing-alt',
        element: img,
        message: 'Image missing alt attribute',
        severity: 'error'
      });
    });

    // Check for empty alt text on decorative images
    const decorativeImages = container.querySelectorAll('img[alt=""]');
    decorativeImages.forEach(img => {
      if (!img.hasAttribute('role') || img.getAttribute('role') !== 'presentation') {
        issues.push({
          type: 'decorative-image',
          element: img,
          message: 'Decorative image should have role="presentation"',
          severity: 'warning'
        });
      }
    });

    // Check for buttons without accessible names
    const buttons = container.querySelectorAll('button:not([aria-label]):not([aria-labelledby])');
    buttons.forEach(button => {
      if (!button.textContent.trim()) {
        issues.push({
          type: 'unnamed-button',
          element: button,
          message: 'Button without accessible name',
          severity: 'error'
        });
      }
    });

    // Check for form inputs without labels
    const inputs = container.querySelectorAll('input:not([type="hidden"]):not([aria-label]):not([aria-labelledby])');
    inputs.forEach(input => {
      const label = container.querySelector(`label[for="${input.id}"]`);
      if (!label && !input.closest('label')) {
        issues.push({
          type: 'unlabeled-input',
          element: input,
          message: 'Form input without label',
          severity: 'error'
        });
      }
    });

    // Check for insufficient color contrast (basic check)
    const textElements = container.querySelectorAll('p, span, div, h1, h2, h3, h4, h5, h6, a, button');
    textElements.forEach(element => {
      const style = window.getComputedStyle(element);
      const color = style.color;
      const backgroundColor = style.backgroundColor;
      
      // This is a simplified check - a full implementation would calculate actual contrast ratios
      if (color === backgroundColor) {
        issues.push({
          type: 'poor-contrast',
          element: element,
          message: 'Potential color contrast issue',
          severity: 'warning'
        });
      }
    });

    return issues;
  }

  /**
   * Log accessibility issues to console
   * @param {Object[]} issues - Array of accessibility issues
   */
  static logIssues(issues) {
    if (issues.length === 0) {
      console.log('✅ No accessibility issues found');
      return;
    }

    console.group('🔍 Accessibility Issues Found');
    issues.forEach(issue => {
      const icon = issue.severity === 'error' ? '❌' : '⚠️';
      console.log(`${icon} ${issue.message}`, issue.element);
    });
    console.groupEnd();
  }
}

// Create global instances
export const screenReader = new ScreenReaderAnnouncer();
export const focusManager = new FocusManager();
export const keyboardNavigator = new KeyboardNavigator();

// Initialize skip links when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new SkipLinks();
  });
} else {
  new SkipLinks();
}

// Export all utilities
export default {
  ScreenReaderAnnouncer,
  FocusManager,
  KeyboardNavigator,
  AriaHelper,
  SkipLinks,
  AccessibilityChecker,
  screenReader,
  focusManager,
  keyboardNavigator
};