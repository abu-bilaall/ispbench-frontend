/**
 * Image optimization utilities for better performance
 */

class ImageOptimizer {
  constructor() {
    this.supportedFormats = this.detectSupportedFormats();
    this.loadedImages = new Map();
    this.imageCache = new Map();
  }

  /**
   * Detect supported image formats
   * @returns {Object} Supported formats
   */
  detectSupportedFormats() {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');

    return {
      webp: canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0,
      avif: canvas.toDataURL('image/avif').indexOf('data:image/avif') === 0,
      jpeg: true, // Always supported
      png: true   // Always supported
    };
  }

  /**
   * Get optimized image URL based on device capabilities
   * @param {string} baseUrl - Base image URL
   * @param {Object} options - Optimization options
   * @returns {string} Optimized image URL
   */
  getOptimizedImageUrl(baseUrl, options = {}) {
    const {
      width = null,
      height = null,
      quality = 85,
      format = 'auto',
      devicePixelRatio = window.devicePixelRatio || 1
    } = options;

    // If it's already a data URL or external URL, return as-is
    if (baseUrl.startsWith('data:') || baseUrl.startsWith('http')) {
      return baseUrl;
    }

    let optimizedUrl = baseUrl;
    const urlParams = new URLSearchParams();

    // Add dimensions if specified
    if (width) {
      urlParams.set('w', Math.round(width * devicePixelRatio));
    }
    if (height) {
      urlParams.set('h', Math.round(height * devicePixelRatio));
    }

    // Add quality
    urlParams.set('q', quality);

    // Determine best format
    let targetFormat = format;
    if (format === 'auto') {
      if (this.supportedFormats.avif) {
        targetFormat = 'avif';
      } else if (this.supportedFormats.webp) {
        targetFormat = 'webp';
      } else {
        targetFormat = 'jpeg';
      }
    }

    if (targetFormat !== 'original') {
      urlParams.set('f', targetFormat);
    }

    // Append parameters if any
    if (urlParams.toString()) {
      optimizedUrl += (baseUrl.includes('?') ? '&' : '?') + urlParams.toString();
    }

    return optimizedUrl;
  }

  /**
   * Create responsive image srcset
   * @param {string} baseUrl - Base image URL
   * @param {Array} breakpoints - Array of width breakpoints
   * @param {Object} options - Options
   * @returns {string} Srcset string
   */
  createSrcSet(baseUrl, breakpoints = [320, 640, 768, 1024, 1280, 1920], options = {}) {
    const { quality = 85, format = 'auto' } = options;

    return breakpoints
      .map(width => {
        const url = this.getOptimizedImageUrl(baseUrl, {
          width,
          quality,
          format
        });
        return `${url} ${width}w`;
      })
      .join(', ');
  }

  /**
   * Create sizes attribute for responsive images
   * @param {Array} sizeRules - Array of size rules
   * @returns {string} Sizes string
   */
  createSizes(sizeRules = []) {
    if (sizeRules.length === 0) {
      return '100vw';
    }

    return sizeRules
      .map(rule => {
        if (typeof rule === 'string') {
          return rule;
        }
        return `(max-width: ${rule.breakpoint}px) ${rule.size}`;
      })
      .join(', ');
  }

  /**
   * Preload critical images
   * @param {Array} imageUrls - Array of image URLs to preload
   * @param {Object} options - Preload options
   */
  preloadImages(imageUrls, options = {}) {
    const { priority = 'low', format = 'auto' } = options;

    imageUrls.forEach(url => {
      const optimizedUrl = this.getOptimizedImageUrl(url, { format });
      
      // Create preload link
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = optimizedUrl;
      
      if (priority === 'high') {
        link.fetchPriority = 'high';
      }

      document.head.appendChild(link);
    });
  }

  /**
   * Load image with progressive enhancement
   * @param {HTMLImageElement} imgElement - Image element
   * @param {string} src - Image source
   * @param {Object} options - Loading options
   * @returns {Promise} Promise that resolves when image is loaded
   */
  async loadImageProgressive(imgElement, src, options = {}) {
    const {
      placeholder = this.generatePlaceholder(imgElement.width, imgElement.height),
      lowQualitySrc = null,
      fadeIn = true,
      retryCount = 3
    } = options;

    // Set placeholder immediately
    imgElement.src = placeholder;
    imgElement.style.filter = 'blur(5px)';
    imgElement.style.transition = 'filter 0.3s ease, opacity 0.3s ease';

    try {
      // Load low quality version first if available
      if (lowQualitySrc) {
        await this.loadImage(lowQualitySrc, imgElement, { fadeIn: false });
      }

      // Load high quality version
      const optimizedSrc = this.getOptimizedImageUrl(src);
      await this.loadImage(optimizedSrc, imgElement, { fadeIn, retryCount });

      // Remove blur effect
      imgElement.style.filter = 'none';

      return imgElement;
    } catch (error) {
      console.error('Failed to load progressive image:', error);
      throw error;
    }
  }

  /**
   * Load image with caching
   * @param {string} src - Image source
   * @param {HTMLImageElement} imgElement - Image element
   * @param {Object} options - Loading options
   * @returns {Promise} Promise that resolves when image is loaded
   */
  async loadImage(src, imgElement, options = {}) {
    const { fadeIn = true, retryCount = 3 } = options;

    // Check cache first
    if (this.imageCache.has(src)) {
      const cachedImage = this.imageCache.get(src);
      imgElement.src = cachedImage.src;
      
      if (fadeIn) {
        this.fadeInImage(imgElement);
      }
      
      return imgElement;
    }

    return new Promise((resolve, reject) => {
      let attempts = 0;

      const loadImage = () => {
        const img = new Image();

        img.onload = () => {
          // Cache the loaded image
          this.imageCache.set(src, img);
          
          imgElement.src = src;

          if (fadeIn) {
            this.fadeInImage(imgElement);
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
   * Fade in image effect
   * @param {HTMLImageElement} imgElement - Image element
   */
  fadeInImage(imgElement) {
    imgElement.style.opacity = '0';
    imgElement.style.transition = 'opacity 0.3s ease';

    requestAnimationFrame(() => {
      imgElement.style.opacity = '1';
    });
  }

  /**
   * Generate placeholder image
   * @param {number} width - Image width
   * @param {number} height - Image height
   * @param {string} color - Placeholder color
   * @returns {string} Data URL for placeholder
   */
  generatePlaceholder(width = 300, height = 200, color = '#f0f0f0') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
    
    // Add subtle pattern
    ctx.fillStyle = '#e0e0e0';
    for (let i = 0; i < width; i += 20) {
      for (let j = 0; j < height; j += 20) {
        if ((i + j) % 40 === 0) {
          ctx.fillRect(i, j, 10, 10);
        }
      }
    }

    return canvas.toDataURL('image/png');
  }

  /**
   * Setup lazy loading for images
   * @param {string} selector - CSS selector for images
   * @param {Object} options - Lazy loading options
   */
  setupLazyLoading(selector = 'img[data-src]', options = {}) {
    const {
      rootMargin = '50px',
      threshold = 0.1,
      fadeIn = true
    } = options;

    if (!('IntersectionObserver' in window)) {
      // Fallback for browsers without IntersectionObserver
      this.loadAllImages(selector, { fadeIn });
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(async (entry) => {
        if (entry.isIntersecting) {
          const img = entry.target;
          const src = img.dataset.src;
          
          if (src) {
            try {
              await this.loadImage(src, img, { fadeIn });
              img.removeAttribute('data-src');
              observer.unobserve(img);
            } catch (error) {
              console.error('Failed to lazy load image:', error);
            }
          }
        }
      });
    }, { rootMargin, threshold });

    // Observe all images with data-src
    document.querySelectorAll(selector).forEach(img => {
      observer.observe(img);
    });

    return observer;
  }

  /**
   * Load all images immediately (fallback)
   * @param {string} selector - CSS selector for images
   * @param {Object} options - Loading options
   */
  async loadAllImages(selector, options = {}) {
    const images = document.querySelectorAll(selector);
    const loadPromises = Array.from(images).map(async (img) => {
      const src = img.dataset.src;
      if (src) {
        try {
          await this.loadImage(src, img, options);
          img.removeAttribute('data-src');
        } catch (error) {
          console.error('Failed to load image:', error);
        }
      }
    });

    await Promise.all(loadPromises);
  }

  /**
   * Optimize existing images on the page
   * @param {string} selector - CSS selector for images
   */
  optimizeExistingImages(selector = 'img') {
    document.querySelectorAll(selector).forEach(img => {
      if (img.src && !img.src.startsWith('data:')) {
        const optimizedSrc = this.getOptimizedImageUrl(img.src);
        if (optimizedSrc !== img.src) {
          img.src = optimizedSrc;
        }
      }
    });
  }

  /**
   * Clear image cache
   */
  clearCache() {
    this.imageCache.clear();
    this.loadedImages.clear();
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getCacheStats() {
    return {
      cachedImages: this.imageCache.size,
      loadedImages: this.loadedImages.size,
      supportedFormats: this.supportedFormats
    };
  }
}

// Create singleton instance
const imageOptimizer = new ImageOptimizer();

export default imageOptimizer;