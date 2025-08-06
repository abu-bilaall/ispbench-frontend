/**
 * Image loading utilities with lazy loading and optimization
 */

class ImageLoader {
  constructor() {
    this.observer = null;
    this.loadedImages = new Set();
    this.assetMap = new Map();
    this.initIntersectionObserver();
  }

  /**
   * Initialize Intersection Observer for lazy loading
   */
  initIntersectionObserver() {
    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.loadImage(entry.target);
            this.observer.unobserve(entry.target);
          }
        });
      }, {
        rootMargin: '50px 0px',
        threshold: 0.01
      });
    }
  }

  /**
   * Load image with lazy loading support
   * @param {HTMLImageElement} img - Image element to load
   */
  loadImage(img) {
    const src = img.dataset.src || img.src;
    
    if (this.loadedImages.has(src)) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const imageLoader = new Image();
      
      imageLoader.onload = () => {
        img.src = src;
        img.classList.add('loaded');
        img.classList.remove('loading');
        this.loadedImages.add(src);
        resolve();
      };
      
      imageLoader.onerror = () => {
        img.classList.add('error');
        img.classList.remove('loading');
        reject(new Error(`Failed to load image: ${src}`));
      };
      
      img.classList.add('loading');
      imageLoader.src = src;
    });
  }

  /**
   * Set up lazy loading for an image element
   * @param {HTMLImageElement} img - Image element
   * @param {string} src - Image source URL
   */
  setupLazyLoading(img, src) {
    if (!this.observer) {
      // Fallback for browsers without Intersection Observer
      this.loadImage(img);
      return;
    }

    img.dataset.src = src;
    img.classList.add('lazy');
    this.observer.observe(img);
  }

  /**
   * Preload critical images
   * @param {string[]} imagePaths - Array of image paths to preload
   */
  preloadImages(imagePaths) {
    imagePaths.forEach(path => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = path;
      document.head.appendChild(link);
    });
  }

  /**
   * Get optimized image path based on device pixel ratio
   * @param {string} basePath - Base image path
   * @param {string} extension - Image extension
   * @returns {string} Optimized image path
   */
  getOptimizedImagePath(basePath, extension = 'png') {
    const pixelRatio = window.devicePixelRatio || 1;
    
    if (pixelRatio >= 2) {
      return `${basePath}@2x.${extension}`;
    }
    
    return `${basePath}.${extension}`;
  }

  /**
   * Create responsive image element with lazy loading
   * @param {Object} options - Image options
   * @param {string} options.src - Image source
   * @param {string} options.alt - Alt text
   * @param {string} options.className - CSS class name
   * @param {boolean} options.lazy - Enable lazy loading (default: true)
   * @returns {HTMLImageElement} Image element
   */
  createImage({ src, alt = '', className = '', lazy = true }) {
    const img = document.createElement('img');
    img.alt = alt;
    
    if (className) {
      img.className = className;
    }

    if (lazy && this.observer) {
      this.setupLazyLoading(img, src);
    } else {
      img.src = src;
    }

    return img;
  }

  /**
   * Load ISP logo with fallback
   * @param {string} ispName - ISP name (e.g., 'mtn', 'airtel')
   * @param {string} className - CSS class name
   * @returns {HTMLImageElement} Image element
   */
  createISPLogo(ispName, className = 'isp-logo') {
    // Import the asset dynamically to get the webpack processed path
    const logoPath = this.getAssetPath(ispName.toLowerCase(), 'svg');
    
    return this.createImage({
      src: logoPath,
      alt: `${ispName} logo`,
      className: className,
      lazy: true
    });
  }

  /**
   * Load speedcon logo with density optimization
   * @param {string} variant - Logo variant ('logo' or 'icon')
   * @param {string} className - CSS class name
   * @returns {HTMLImageElement} Image element
   */
  createSpeedconLogo(variant = 'logo', className = 'speedcon-logo') {
    const assetName = variant === 'logo' ? 'speedcon-logo' : 'speedcon';
    const logoPath = this.getAssetPath(assetName, 'png');
    
    return this.createImage({
      src: logoPath,
      alt: 'Speedcon logo',
      className: className,
      lazy: false // Don't lazy load main logo
    });
  }

  /**
   * Set asset mapping from webpack imports
   * @param {Object} assetMap - Map of asset names to webpack URLs
   */
  setAssetMap(assetMap) {
    Object.entries(assetMap).forEach(([key, value]) => {
      this.assetMap.set(key, value);
    });
  }

  /**
   * Get webpack processed asset path
   * @param {string} name - Asset name without extension
   * @param {string} extension - File extension
   * @returns {string} Asset path
   */
  getAssetPath(name, extension) {
    const assetKey = `${name}.${extension}`;
    
    // Use webpack processed path if available
    if (this.assetMap.has(assetKey)) {
      return this.assetMap.get(assetKey);
    }
    
    // Fallback to standard path
    return `/assets/images/${name}.${extension}`;
  }

  /**
   * Cleanup observer when no longer needed
   */
  destroy() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    this.loadedImages.clear();
  }
}

// Create singleton instance
const imageLoader = new ImageLoader();

export default imageLoader;