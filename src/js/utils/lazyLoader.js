/**
 * Lazy loading utilities for dynamic imports and performance optimization
 */

class LazyLoader {
  constructor() {
    this.loadedModules = new Map();
    this.loadingPromises = new Map();
    this.intersectionObserver = null;
    this.setupIntersectionObserver();
  }

  /**
   * Setup Intersection Observer for lazy loading components when they come into view
   */
  setupIntersectionObserver() {
    if ('IntersectionObserver' in window) {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const element = entry.target;
              const componentName = element.dataset.lazyComponent;
              if (componentName) {
                this.loadComponent(componentName).then((Component) => {
                  if (Component) {
                    // Initialize the component
                    new Component(element);
                    // Stop observing this element
                    this.intersectionObserver.unobserve(element);
                  }
                });
              }
            }
          });
        },
        {
          rootMargin: '50px', // Load 50px before element comes into view
          threshold: 0.1
        }
      );
    }
  }

  /**
   * Dynamically import a component
   * @param {string} componentName - Name of the component to load
   * @returns {Promise} Promise that resolves to the component class
   */
  async loadComponent(componentName) {
    // Return cached module if already loaded
    if (this.loadedModules.has(componentName)) {
      return this.loadedModules.get(componentName);
    }

    // Return existing loading promise if already loading
    if (this.loadingPromises.has(componentName)) {
      return this.loadingPromises.get(componentName);
    }

    // Create loading promise
    const loadingPromise = this.importComponent(componentName);
    this.loadingPromises.set(componentName, loadingPromise);

    try {
      const module = await loadingPromise;
      this.loadedModules.set(componentName, module);
      this.loadingPromises.delete(componentName);
      return module;
    } catch (error) {
      console.error(`Failed to load component ${componentName}:`, error);
      this.loadingPromises.delete(componentName);
      return null;
    }
  }

  /**
   * Import component based on name
   * @param {string} componentName - Component name
   * @returns {Promise} Import promise
   */
  async importComponent(componentName) {
    switch (componentName) {
      case 'SpeedTest':
        return (await import('../components/SpeedTest.js')).default;
      case 'LocationSearch':
        return (await import('../components/LocationSearch.js')).default;
      case 'ISPCards':
        return (await import('../components/ISPCards.js')).default;
      case 'Modal':
        return (await import('../components/Modal.js')).default;
      default:
        throw new Error(`Unknown component: ${componentName}`);
    }
  }

  /**
   * Dynamically import a utility module
   * @param {string} utilityName - Name of the utility to load
   * @returns {Promise} Promise that resolves to the utility module
   */
  async loadUtility(utilityName) {
    // Return cached module if already loaded
    if (this.loadedModules.has(utilityName)) {
      return this.loadedModules.get(utilityName);
    }

    // Return existing loading promise if already loading
    if (this.loadingPromises.has(utilityName)) {
      return this.loadingPromises.get(utilityName);
    }

    // Create loading promise
    const loadingPromise = this.importUtility(utilityName);
    this.loadingPromises.set(utilityName, loadingPromise);

    try {
      const module = await loadingPromise;
      this.loadedModules.set(utilityName, module);
      this.loadingPromises.delete(utilityName);
      return module;
    } catch (error) {
      console.error(`Failed to load utility ${utilityName}:`, error);
      this.loadingPromises.delete(utilityName);
      return null;
    }
  }

  /**
   * Import utility based on name
   * @param {string} utilityName - Utility name
   * @returns {Promise} Import promise
   */
  async importUtility(utilityName) {
    switch (utilityName) {
      case 'performanceMonitor':
        return (await import('./performanceMonitor.js')).default;
      case 'touchGestures':
        return (await import('./touchGestures.js')).default;
      case 'accessibility':
        return (await import('./accessibility.js')).default;
      case 'animations':
        return (await import('./animations.js')).default;
      case 'errorBoundary':
        return (await import('./errorBoundary.js')).default;
      case 'fallbackUI':
        return (await import('./fallbackUI.js')).default;
      case 'formValidation':
        return (await import('./formValidation.js')).default;
      case 'loadingStates':
        return (await import('./loadingStates.js')).default;
      default:
        throw new Error(`Unknown utility: ${utilityName}`);
    }
  }

  /**
   * Preload components that are likely to be needed soon
   * @param {string[]} componentNames - Array of component names to preload
   */
  async preloadComponents(componentNames) {
    const preloadPromises = componentNames.map(name => this.loadComponent(name));
    try {
      await Promise.all(preloadPromises);
      console.log('Components preloaded:', componentNames);
    } catch (error) {
      console.warn('Some components failed to preload:', error);
    }
  }

  /**
   * Preload utilities based on device capabilities and user preferences
   */
  async preloadUtilitiesBasedOnContext() {
    const utilitiesToLoad = [];

    // Always preload performance monitor in development
    if (process.env.NODE_ENV === 'development') {
      utilitiesToLoad.push('performanceMonitor');
    }

    // Preload touch gestures on touch devices
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      utilitiesToLoad.push('touchGestures');
    }

    // Preload accessibility utilities if user prefers reduced motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      utilitiesToLoad.push('accessibility');
    }

    // Preload error boundary for production
    if (process.env.NODE_ENV === 'production') {
      utilitiesToLoad.push('errorBoundary', 'fallbackUI');
    }

    if (utilitiesToLoad.length > 0) {
      const preloadPromises = utilitiesToLoad.map(name => this.loadUtility(name));
      try {
        await Promise.all(preloadPromises);
        console.log('Context-based utilities preloaded:', utilitiesToLoad);
      } catch (error) {
        console.warn('Some utilities failed to preload:', error);
      }
    }
  }

  /**
   * Observe an element for lazy loading
   * @param {HTMLElement} element - Element to observe
   * @param {string} componentName - Component to load when element is visible
   */
  observeElement(element, componentName) {
    if (this.intersectionObserver && element) {
      element.dataset.lazyComponent = componentName;
      this.intersectionObserver.observe(element);
    }
  }

  /**
   * Load CSS dynamically
   * @param {string} cssPath - Path to CSS file
   * @returns {Promise} Promise that resolves when CSS is loaded
   */
  async loadCSS(cssPath) {
    return new Promise((resolve, reject) => {
      // Check if CSS is already loaded
      const existingLink = document.querySelector(`link[href="${cssPath}"]`);
      if (existingLink) {
        resolve();
        return;
      }

      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = cssPath;
      
      link.onload = () => resolve();
      link.onerror = () => reject(new Error(`Failed to load CSS: ${cssPath}`));
      
      document.head.appendChild(link);
    });
  }

  /**
   * Prefetch resources for better performance
   * @param {string[]} resources - Array of resource URLs to prefetch
   */
  prefetchResources(resources) {
    resources.forEach(resource => {
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = resource;
      document.head.appendChild(link);
    });
  }

  /**
   * Load image with lazy loading and optimization
   * @param {string} src - Image source URL
   * @param {HTMLImageElement} imgElement - Image element to load into
   * @param {Object} options - Loading options
   * @returns {Promise} Promise that resolves when image is loaded
   */
  async loadImage(src, imgElement, options = {}) {
    const {
      placeholder = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMSIgaGVpZ2h0PSIxIiB2aWV3Qm94PSIwIDAgMSAxIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxIiBoZWlnaHQ9IjEiIGZpbGw9IiNGNUY1RjUiLz48L3N2Zz4=',
      fadeIn = true,
      retryCount = 3
    } = options;

    // Set placeholder
    imgElement.src = placeholder;
    
    return new Promise((resolve, reject) => {
      let attempts = 0;
      
      const loadImage = () => {
        const img = new Image();
        
        img.onload = () => {
          imgElement.src = src;
          
          if (fadeIn) {
            imgElement.style.opacity = '0';
            imgElement.style.transition = 'opacity 0.3s ease';
            
            // Trigger fade in
            requestAnimationFrame(() => {
              imgElement.style.opacity = '1';
            });
          }
          
          resolve(imgElement);
        };
        
        img.onerror = () => {
          attempts++;
          if (attempts < retryCount) {
            // Retry with exponential backoff
            setTimeout(loadImage, Math.pow(2, attempts) * 1000);
          } else {
            reject(new Error(`Failed to load image after ${retryCount} attempts: ${src}`));
          }
        };
        
        img.src = src;
      };
      
      loadImage();
    });
  }

  /**
   * Clean up resources
   */
  cleanup() {
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
    }
    this.loadedModules.clear();
    this.loadingPromises.clear();
  }
}

// Create singleton instance
const lazyLoader = new LazyLoader();

export default lazyLoader;