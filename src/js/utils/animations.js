/**
 * Animation utilities for smooth transitions and performance optimization
 * Provides helpers for common animation patterns and performance monitoring
 */

/**
 * Easing functions for smooth animations
 */
export const easing = {
  linear: t => t,
  easeOut: t => 1 - Math.pow(1 - t, 3),
  easeIn: t => Math.pow(t, 3),
  easeInOut: t => t < 0.5 ? 4 * Math.pow(t, 3) : 1 - Math.pow(-2 * t + 2, 3) / 2,
  bounce: t => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) {
      return n1 * t * t;
    } else if (t < 2 / d1) {
      return n1 * (t -= 1.5 / d1) * t + 0.75;
    } else if (t < 2.5 / d1) {
      return n1 * (t -= 2.25 / d1) * t + 0.9375;
    } else {
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
  }
};

/**
 * Animate a numeric value over time with smooth transitions
 * @param {Object} options - Animation configuration
 * @param {number} options.from - Starting value
 * @param {number} options.to - Target value
 * @param {number} options.duration - Animation duration in milliseconds
 * @param {Function} options.onUpdate - Callback called with current value
 * @param {Function} options.onComplete - Callback called when animation completes
 * @param {Function} options.easing - Easing function (default: easeOut)
 * @returns {Object} Animation control object with cancel method
 */
export function animateValue({ from, to, duration, onUpdate, onComplete, easing: easingFn = easing.easeOut }) {
  const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const difference = to - from;
  let animationId;
  let cancelled = false;

  function animate(currentTime) {
    if (cancelled) return;

    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easedProgress = easingFn(progress);
    const currentValue = from + (difference * easedProgress);

    onUpdate(currentValue);

    if (progress < 1) {
      animationId = requestAnimationFrame(animate);
    } else {
      if (onComplete) onComplete();
    }
  }

  animationId = requestAnimationFrame(animate);

  return {
    cancel() {
      cancelled = true;
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    }
  };
}

/**
 * Animate multiple properties of an element
 * @param {HTMLElement} element - Target element
 * @param {Object} properties - Properties to animate with target values
 * @param {Object} options - Animation options
 * @returns {Object} Animation control object
 */
export function animateElement(element, properties, { duration = 300, easing: easingFn = easing.easeOut, onComplete } = {}) {
  const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const startValues = {};
  const differences = {};
  let animationId;
  let cancelled = false;

  // Get initial values
  Object.keys(properties).forEach(prop => {
    const computedStyle = getComputedStyle(element);
    const currentValue = parseFloat(computedStyle[prop]) || 0;
    startValues[prop] = currentValue;
    differences[prop] = properties[prop] - currentValue;
  });

  function animate(currentTime) {
    if (cancelled) return;

    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easedProgress = easingFn(progress);

    Object.keys(properties).forEach(prop => {
      const currentValue = startValues[prop] + (differences[prop] * easedProgress);
      element.style[prop] = `${currentValue}px`;
    });

    if (progress < 1) {
      animationId = requestAnimationFrame(animate);
    } else {
      if (onComplete) onComplete();
    }
  }

  animationId = requestAnimationFrame(animate);

  return {
    cancel() {
      cancelled = true;
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    }
  };
}

/**
 * Fade in an element with smooth opacity transition
 * @param {HTMLElement} element - Element to fade in
 * @param {number} duration - Animation duration in milliseconds
 * @param {Function} onComplete - Callback when animation completes
 * @returns {Object} Animation control object
 */
export function fadeIn(element, duration = 300, onComplete) {
  element.style.opacity = '0';
  element.style.display = 'block';

  return animateValue({
    from: 0,
    to: 1,
    duration,
    onUpdate: (value) => {
      element.style.opacity = value;
    },
    onComplete
  });
}

/**
 * Fade out an element with smooth opacity transition
 * @param {HTMLElement} element - Element to fade out
 * @param {number} duration - Animation duration in milliseconds
 * @param {Function} onComplete - Callback when animation completes
 * @returns {Object} Animation control object
 */
export function fadeOut(element, duration = 300, onComplete) {
  return animateValue({
    from: 1,
    to: 0,
    duration,
    onUpdate: (value) => {
      element.style.opacity = value;
    },
    onComplete: () => {
      element.style.display = 'none';
      if (onComplete) onComplete();
    }
  });
}

/**
 * Slide element down with smooth height transition
 * @param {HTMLElement} element - Element to slide down
 * @param {number} duration - Animation duration in milliseconds
 * @param {Function} onComplete - Callback when animation completes
 * @returns {Object} Animation control object
 */
export function slideDown(element, duration = 300, onComplete) {
  element.style.display = 'block';
  element.style.overflow = 'hidden';
  const targetHeight = element.scrollHeight;
  element.style.height = '0px';

  return animateValue({
    from: 0,
    to: targetHeight,
    duration,
    onUpdate: (value) => {
      element.style.height = `${value}px`;
    },
    onComplete: () => {
      element.style.height = '';
      element.style.overflow = '';
      if (onComplete) onComplete();
    }
  });
}

/**
 * Slide element up with smooth height transition
 * @param {HTMLElement} element - Element to slide up
 * @param {number} duration - Animation duration in milliseconds
 * @param {Function} onComplete - Callback when animation completes
 * @returns {Object} Animation control object
 */
export function slideUp(element, duration = 300, onComplete) {
  const startHeight = element.offsetHeight;
  element.style.overflow = 'hidden';

  return animateValue({
    from: startHeight,
    to: 0,
    duration,
    onUpdate: (value) => {
      element.style.height = `${value}px`;
    },
    onComplete: () => {
      element.style.display = 'none';
      element.style.height = '';
      element.style.overflow = '';
      if (onComplete) onComplete();
    }
  });
}

/**
 * Performance monitoring utilities
 */
export const performance = {
  /**
   * Monitor frame rate and detect performance issues
   * @param {Function} callback - Called with FPS data
   * @returns {Function} Stop monitoring function
   */
  monitorFPS(callback) {
    let frames = 0;
    let lastTime = Date.now();
    let animationId;

    function count() {
      frames++;
      const currentTime = Date.now();
      
      if (currentTime >= lastTime + 1000) {
        const fps = Math.round((frames * 1000) / (currentTime - lastTime));
        callback(fps);
        frames = 0;
        lastTime = currentTime;
      }
      
      animationId = requestAnimationFrame(count);
    }

    animationId = requestAnimationFrame(count);

    return () => {
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    };
  },

  /**
   * Throttle function calls to improve performance
   * @param {Function} func - Function to throttle
   * @param {number} limit - Time limit in milliseconds
   * @returns {Function} Throttled function
   */
  throttle(func, limit) {
    let inThrottle;
    return function(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  },

  /**
   * Debounce function calls to reduce frequency
   * @param {Function} func - Function to debounce
   * @param {number} delay - Delay in milliseconds
   * @returns {Function} Debounced function
   */
  debounce(func, delay) {
    let timeoutId;
    return function(...args) {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func.apply(this, args), delay);
    };
  }
};

/**
 * Check if user prefers reduced motion
 * @returns {boolean} True if user prefers reduced motion
 */
export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Get appropriate animation duration based on user preferences
 * @param {number} normalDuration - Normal animation duration
 * @param {number} reducedDuration - Reduced animation duration (default: 0)
 * @returns {number} Appropriate duration
 */
export function getAnimationDuration(normalDuration, reducedDuration = 0) {
  return prefersReducedMotion() ? reducedDuration : normalDuration;
}

/**
 * Stagger animations for multiple elements
 * @param {NodeList|Array} elements - Elements to animate
 * @param {Function} animationFn - Animation function to apply to each element
 * @param {number} staggerDelay - Delay between each animation start
 * @returns {Array} Array of animation control objects
 */
export function staggerAnimation(elements, animationFn, staggerDelay = 100) {
  const animations = [];
  
  elements.forEach((element, index) => {
    setTimeout(() => {
      const animation = animationFn(element);
      animations.push(animation);
    }, index * staggerDelay);
  });

  return {
    cancel() {
      animations.forEach(animation => {
        if (animation && animation.cancel) {
          animation.cancel();
        }
      });
    }
  };
}