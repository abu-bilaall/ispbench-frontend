/**
 * Loading States System
 * 
 * Provides comprehensive loading state management with progress indicators,
 * skeleton screens, and user feedback for all async operations.
 */

import { dom } from './helpers.js';
import { fadeIn, fadeOut, animateValue, easing, getAnimationDuration } from './animations.js';
import { screenReader } from './accessibility.js';

/**
 * Loading state types
 */
export const LoadingTypes = {
  SPINNER: 'spinner',
  SKELETON: 'skeleton',
  PROGRESS: 'progress',
  SHIMMER: 'shimmer',
  PULSE: 'pulse',
  DOTS: 'dots'
};

/**
 * Loading state sizes
 */
export const LoadingSizes = {
  SMALL: 'small',
  MEDIUM: 'medium',
  LARGE: 'large'
};

/**
 * Loading state manager class
 */
export class LoadingStateManager {
  constructor() {
    this.activeLoaders = new Map();
    this.loadingOverlay = null;
    this.progressBars = new Map();
    this.animations = new Map();
  }

  /**
   * Show loading state for an element
   * @param {HTMLElement|string} target - Target element or selector
   * @param {Object} options - Loading options
   * @returns {string} Loading ID for management
   */
  show(target, options = {}) {
    const element = typeof target === 'string' ? document.querySelector(target) : target;
    if (!element) {
      console.warn('Loading target element not found:', target);
      return null;
    }

    const loadingId = this.generateLoadingId();
    const config = {
      type: LoadingTypes.SPINNER,
      size: LoadingSizes.MEDIUM,
      message: 'Loading...',
      overlay: false,
      preserveHeight: true,
      showProgress: false,
      progressValue: 0,
      progressMax: 100,
      ariaLabel: 'Loading content',
      ...options
    };

    // Store original content if preserving height
    const originalContent = config.preserveHeight ? {
      innerHTML: element.innerHTML,
      height: element.offsetHeight,
      minHeight: element.style.minHeight
    } : null;

    // Create loading element
    const loadingElement = this.createLoadingElement(config);
    
    // Store loading state
    this.activeLoaders.set(loadingId, {
      element,
      loadingElement,
      config,
      originalContent,
      startTime: Date.now()
    });

    // Apply loading state
    this.applyLoadingState(element, loadingElement, config);

    // Announce to screen readers
    screenReader.announce(config.ariaLabel);

    return loadingId;
  }

  /**
   * Hide loading state
   * @param {string} loadingId - Loading ID to hide
   * @param {Object} options - Hide options
   */
  hide(loadingId, options = {}) {
    const loadingState = this.activeLoaders.get(loadingId);
    if (!loadingState) {
      console.warn('Loading state not found:', loadingId);
      return;
    }

    const { element, loadingElement, originalContent, config } = loadingState;
    const hideConfig = {
      animate: true,
      delay: 0,
      onComplete: null,
      ...options
    };

    // Calculate loading duration for minimum display time
    const loadingDuration = Date.now() - loadingState.startTime;
    const minDisplayTime = 300; // Minimum 300ms to avoid flicker
    const actualDelay = Math.max(hideConfig.delay, minDisplayTime - loadingDuration);

    setTimeout(() => {
      if (hideConfig.animate) {
        this.animateHide(element, loadingElement, originalContent, config, hideConfig.onComplete);
      } else {
        this.immediateHide(element, loadingElement, originalContent, config);
        if (hideConfig.onComplete) hideConfig.onComplete();
      }

      // Clean up
      this.activeLoaders.delete(loadingId);
      this.cleanupAnimations(loadingId);
    }, actualDelay);
  }

  /**
   * Update loading progress
   * @param {string} loadingId - Loading ID
   * @param {number} progress - Progress value (0-100)
   * @param {string} message - Optional progress message
   */
  updateProgress(loadingId, progress, message = null) {
    const loadingState = this.activeLoaders.get(loadingId);
    if (!loadingState) return;

    const { loadingElement, config } = loadingState;
    
    if (config.showProgress) {
      const progressBar = loadingElement.querySelector('.loading-progress-bar');
      const progressFill = loadingElement.querySelector('.loading-progress-fill');
      const progressText = loadingElement.querySelector('.loading-progress-text');

      if (progressBar && progressFill) {
        // Animate progress bar
        const currentProgress = parseFloat(progressFill.style.width) || 0;
        this.animateProgress(progressFill, currentProgress, progress, loadingId);

        // Update progress text
        if (progressText) {
          progressText.textContent = `${Math.round(progress)}%`;
        }

        // Update ARIA attributes
        progressBar.setAttribute('aria-valuenow', progress);
      }
    }

    // Update message if provided
    if (message) {
      const messageElement = loadingElement.querySelector('.loading-message');
      if (messageElement) {
        messageElement.textContent = message;
        screenReader.announce(message);
      }
    }
  }

  /**
   * Show global loading overlay
   * @param {Object} options - Overlay options
   * @returns {string} Loading ID
   */
  showOverlay(options = {}) {
    if (this.loadingOverlay) {
      return this.loadingOverlay.id;
    }

    const config = {
      type: LoadingTypes.SPINNER,
      size: LoadingSizes.LARGE,
      message: 'Loading...',
      backdrop: true,
      dismissible: false,
      zIndex: 9999,
      ...options
    };

    const overlayId = this.generateLoadingId();
    this.loadingOverlay = {
      id: overlayId,
      element: this.createOverlayElement(config),
      config
    };

    document.body.appendChild(this.loadingOverlay.element);
    
    // Animate in
    fadeIn(this.loadingOverlay.element, getAnimationDuration(300));

    // Prevent body scroll
    document.body.style.overflow = 'hidden';

    // Announce to screen readers
    screenReader.announce(config.message);

    return overlayId;
  }

  /**
   * Hide global loading overlay
   * @param {Object} options - Hide options
   */
  hideOverlay(options = {}) {
    if (!this.loadingOverlay) return;

    const hideConfig = {
      animate: true,
      onComplete: null,
      ...options
    };

    const overlay = this.loadingOverlay;
    this.loadingOverlay = null;

    if (hideConfig.animate) {
      fadeOut(overlay.element, getAnimationDuration(300), () => {
        if (overlay.element.parentNode) {
          overlay.element.parentNode.removeChild(overlay.element);
        }
        document.body.style.overflow = '';
        if (hideConfig.onComplete) hideConfig.onComplete();
      });
    } else {
      if (overlay.element.parentNode) {
        overlay.element.parentNode.removeChild(overlay.element);
      }
      document.body.style.overflow = '';
      if (hideConfig.onComplete) hideConfig.onComplete();
    }
  }

  /**
   * Create loading element based on type
   * @param {Object} config - Loading configuration
   * @returns {HTMLElement} Loading element
   */
  createLoadingElement(config) {
    const container = dom.createElement('div', {
      className: `loading-container loading-${config.type} loading-${config.size}`,
      role: 'status',
      'aria-label': config.ariaLabel,
      'aria-live': 'polite'
    });

    switch (config.type) {
      case LoadingTypes.SPINNER:
        container.appendChild(this.createSpinner(config));
        break;
      case LoadingTypes.SKELETON:
        container.appendChild(this.createSkeleton(config));
        break;
      case LoadingTypes.PROGRESS:
        container.appendChild(this.createProgressBar(config));
        break;
      case LoadingTypes.SHIMMER:
        container.appendChild(this.createShimmer(config));
        break;
      case LoadingTypes.PULSE:
        container.appendChild(this.createPulse(config));
        break;
      case LoadingTypes.DOTS:
        container.appendChild(this.createDots(config));
        break;
      default:
        container.appendChild(this.createSpinner(config));
    }

    // Add message if provided
    if (config.message) {
      const message = dom.createElement('div', {
        className: 'loading-message'
      }, config.message);
      container.appendChild(message);
    }

    return container;
  }

  /**
   * Create spinner loading element
   * @param {Object} config - Configuration
   * @returns {HTMLElement} Spinner element
   */
  createSpinner(config) {
    const spinner = dom.createElement('div', {
      className: 'loading-spinner'
    });

    const circle = dom.createElement('div', {
      className: 'loading-spinner-circle'
    });

    spinner.appendChild(circle);
    return spinner;
  }

  /**
   * Create skeleton loading element
   * @param {Object} config - Configuration
   * @returns {HTMLElement} Skeleton element
   */
  createSkeleton(config) {
    const skeleton = dom.createElement('div', {
      className: 'loading-skeleton'
    });

    // Create skeleton lines based on config
    const lines = config.skeletonLines || 3;
    for (let i = 0; i < lines; i++) {
      const line = dom.createElement('div', {
        className: 'loading-skeleton-line'
      });
      
      // Vary line widths for more realistic skeleton
      if (i === lines - 1) {
        line.style.width = '60%';
      } else if (i === 0) {
        line.style.width = '80%';
      }
      
      skeleton.appendChild(line);
    }

    return skeleton;
  }

  /**
   * Create progress bar element
   * @param {Object} config - Configuration
   * @returns {HTMLElement} Progress bar element
   */
  createProgressBar(config) {
    const progressContainer = dom.createElement('div', {
      className: 'loading-progress'
    });

    const progressBar = dom.createElement('div', {
      className: 'loading-progress-bar',
      role: 'progressbar',
      'aria-valuenow': config.progressValue,
      'aria-valuemin': '0',
      'aria-valuemax': config.progressMax
    });

    const progressFill = dom.createElement('div', {
      className: 'loading-progress-fill'
    });
    progressFill.style.width = `${config.progressValue}%`;

    const progressText = dom.createElement('div', {
      className: 'loading-progress-text'
    }, `${config.progressValue}%`);

    progressBar.appendChild(progressFill);
    progressContainer.appendChild(progressBar);
    progressContainer.appendChild(progressText);

    return progressContainer;
  }

  /**
   * Create shimmer loading element
   * @param {Object} config - Configuration
   * @returns {HTMLElement} Shimmer element
   */
  createShimmer(config) {
    const shimmer = dom.createElement('div', {
      className: 'loading-shimmer'
    });

    const shimmerContent = dom.createElement('div', {
      className: 'loading-shimmer-content'
    });

    shimmer.appendChild(shimmerContent);
    return shimmer;
  }

  /**
   * Create pulse loading element
   * @param {Object} config - Configuration
   * @returns {HTMLElement} Pulse element
   */
  createPulse(config) {
    const pulse = dom.createElement('div', {
      className: 'loading-pulse'
    });

    for (let i = 0; i < 3; i++) {
      const circle = dom.createElement('div', {
        className: 'loading-pulse-circle'
      });
      circle.style.animationDelay = `${i * 0.15}s`;
      pulse.appendChild(circle);
    }

    return pulse;
  }

  /**
   * Create dots loading element
   * @param {Object} config - Configuration
   * @returns {HTMLElement} Dots element
   */
  createDots(config) {
    const dots = dom.createElement('div', {
      className: 'loading-dots'
    });

    for (let i = 0; i < 3; i++) {
      const dot = dom.createElement('div', {
        className: 'loading-dot'
      });
      dot.style.animationDelay = `${i * 0.2}s`;
      dots.appendChild(dot);
    }

    return dots;
  }

  /**
   * Create overlay element
   * @param {Object} config - Configuration
   * @returns {HTMLElement} Overlay element
   */
  createOverlayElement(config) {
    const overlay = dom.createElement('div', {
      className: 'loading-overlay',
      style: `z-index: ${config.zIndex}`
    });

    if (config.backdrop) {
      overlay.classList.add('loading-overlay-backdrop');
    }

    const content = dom.createElement('div', {
      className: 'loading-overlay-content'
    });

    const loadingElement = this.createLoadingElement(config);
    content.appendChild(loadingElement);

    overlay.appendChild(content);

    // Add dismissible functionality
    if (config.dismissible) {
      overlay.addEventListener('click', (event) => {
        if (event.target === overlay) {
          this.hideOverlay();
        }
      });
    }

    return overlay;
  }

  /**
   * Apply loading state to element
   * @param {HTMLElement} element - Target element
   * @param {HTMLElement} loadingElement - Loading element
   * @param {Object} config - Configuration
   */
  applyLoadingState(element, loadingElement, config) {
    // Add loading class
    element.classList.add('loading-active');

    if (config.preserveHeight) {
      // Preserve element height and replace content
      element.style.minHeight = `${element.offsetHeight}px`;
      element.innerHTML = '';
      element.appendChild(loadingElement);
    } else {
      // Hide original content and show loading
      const originalContent = element.innerHTML;
      element.innerHTML = '';
      element.appendChild(loadingElement);
    }

    // Animate in
    fadeIn(loadingElement, getAnimationDuration(300));
  }

  /**
   * Animate loading hide
   * @param {HTMLElement} element - Target element
   * @param {HTMLElement} loadingElement - Loading element
   * @param {Object} originalContent - Original content data
   * @param {Object} config - Configuration
   * @param {Function} onComplete - Completion callback
   */
  animateHide(element, loadingElement, originalContent, config, onComplete) {
    fadeOut(loadingElement, getAnimationDuration(300), () => {
      this.immediateHide(element, loadingElement, originalContent, config);
      if (onComplete) onComplete();
    });
  }

  /**
   * Immediately hide loading state
   * @param {HTMLElement} element - Target element
   * @param {HTMLElement} loadingElement - Loading element
   * @param {Object} originalContent - Original content data
   * @param {Object} config - Configuration
   */
  immediateHide(element, loadingElement, originalContent, config) {
    // Remove loading class
    element.classList.remove('loading-active');

    // Restore original content
    if (originalContent) {
      element.innerHTML = originalContent.innerHTML;
      element.style.minHeight = originalContent.minHeight;
    } else {
      element.innerHTML = '';
    }

    // Remove loading element if still present
    if (loadingElement.parentNode) {
      loadingElement.parentNode.removeChild(loadingElement);
    }
  }

  /**
   * Animate progress bar
   * @param {HTMLElement} progressFill - Progress fill element
   * @param {number} from - Start progress
   * @param {number} to - End progress
   * @param {string} loadingId - Loading ID for animation tracking
   */
  animateProgress(progressFill, from, to, loadingId) {
    // Cancel existing animation
    const existingAnimation = this.animations.get(`${loadingId}-progress`);
    if (existingAnimation) {
      existingAnimation.cancel();
    }

    // Create new animation
    const animation = animateValue({
      from,
      to,
      duration: getAnimationDuration(500),
      easing: easing.easeOut,
      onUpdate: (value) => {
        progressFill.style.width = `${value}%`;
      }
    });

    this.animations.set(`${loadingId}-progress`, animation);
  }

  /**
   * Generate unique loading ID
   * @returns {string} Unique loading ID
   */
  generateLoadingId() {
    return `loading_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Clean up animations for loading ID
   * @param {string} loadingId - Loading ID
   */
  cleanupAnimations(loadingId) {
    const animationKeys = Array.from(this.animations.keys()).filter(key => 
      key.startsWith(loadingId)
    );

    animationKeys.forEach(key => {
      const animation = this.animations.get(key);
      if (animation && animation.cancel) {
        animation.cancel();
      }
      this.animations.delete(key);
    });
  }

  /**
   * Get all active loading states
   * @returns {Array} Active loading states
   */
  getActiveLoaders() {
    return Array.from(this.activeLoaders.entries()).map(([id, state]) => ({
      id,
      element: state.element,
      config: state.config,
      duration: Date.now() - state.startTime
    }));
  }

  /**
   * Clear all loading states
   */
  clearAll() {
    // Hide all active loaders
    const loaderIds = Array.from(this.activeLoaders.keys());
    loaderIds.forEach(id => this.hide(id, { animate: false }));

    // Hide overlay
    if (this.loadingOverlay) {
      this.hideOverlay({ animate: false });
    }

    // Clear all animations
    this.animations.forEach(animation => {
      if (animation && animation.cancel) {
        animation.cancel();
      }
    });
    this.animations.clear();
  }

  /**
   * Destroy loading state manager
   */
  destroy() {
    this.clearAll();
    this.activeLoaders.clear();
    this.progressBars.clear();
  }
}

// Create global loading state manager instance
export const loadingManager = new LoadingStateManager();

// Export utility functions for common loading patterns
export const loading = {
  /**
   * Show spinner loading
   * @param {HTMLElement|string} target - Target element
   * @param {string} message - Loading message
   * @returns {string} Loading ID
   */
  spinner(target, message = 'Loading...') {
    return loadingManager.show(target, {
      type: LoadingTypes.SPINNER,
      message,
      ariaLabel: message
    });
  },

  /**
   * Show skeleton loading
   * @param {HTMLElement|string} target - Target element
   * @param {Object} options - Skeleton options
   * @returns {string} Loading ID
   */
  skeleton(target, options = {}) {
    return loadingManager.show(target, {
      type: LoadingTypes.SKELETON,
      skeletonLines: 3,
      ariaLabel: 'Loading content',
      ...options
    });
  },

  /**
   * Show progress loading
   * @param {HTMLElement|string} target - Target element
   * @param {string} message - Loading message
   * @returns {string} Loading ID
   */
  progress(target, message = 'Loading...') {
    return loadingManager.show(target, {
      type: LoadingTypes.PROGRESS,
      message,
      showProgress: true,
      ariaLabel: message
    });
  },

  /**
   * Show shimmer loading
   * @param {HTMLElement|string} target - Target element
   * @returns {string} Loading ID
   */
  shimmer(target) {
    return loadingManager.show(target, {
      type: LoadingTypes.SHIMMER,
      ariaLabel: 'Loading content'
    });
  },

  /**
   * Hide loading state
   * @param {string} loadingId - Loading ID
   * @param {Object} options - Hide options
   */
  hide(loadingId, options = {}) {
    return loadingManager.hide(loadingId, options);
  },

  /**
   * Update progress
   * @param {string} loadingId - Loading ID
   * @param {number} progress - Progress value
   * @param {string} message - Optional message
   */
  updateProgress(loadingId, progress, message) {
    return loadingManager.updateProgress(loadingId, progress, message);
  },

  /**
   * Show global overlay
   * @param {Object} options - Overlay options
   * @returns {string} Loading ID
   */
  overlay(options = {}) {
    return loadingManager.showOverlay(options);
  },

  /**
   * Hide global overlay
   * @param {Object} options - Hide options
   */
  hideOverlay(options = {}) {
    return loadingManager.hideOverlay(options);
  }
};

export default LoadingStateManager;