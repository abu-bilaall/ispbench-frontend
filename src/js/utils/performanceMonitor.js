/**
 * Performance monitoring utilities for tracking and optimizing application performance
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = new Map();
    this.observers = new Map();
    this.isEnabled = typeof performance !== 'undefined' && performance.mark;
    this.frameRate = {
      frames: 0,
      lastTime: 0,
      fps: 0
    };
    
    if (this.isEnabled) {
      this.setupPerformanceObserver();
      this.startFrameRateMonitoring();
    }
  }

  /**
   * Mark the start of a performance measurement
   * @param {string} name - Name of the measurement
   */
  markStart(name) {
    if (!this.isEnabled) return;
    
    const markName = `${name}-start`;
    performance.mark(markName);
    this.metrics.set(name, { startTime: (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now() });
  }

  /**
   * Mark the end of a performance measurement and calculate duration
   * @param {string} name - Name of the measurement
   * @returns {number} Duration in milliseconds
   */
  markEnd(name) {
    if (!this.isEnabled) return 0;
    
    const endTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const metric = this.metrics.get(name);
    
    if (!metric) {
      console.warn(`Performance measurement '${name}' was not started`);
      return 0;
    }
    
    const duration = endTime - metric.startTime;
    const markName = `${name}-end`;
    const measureName = `${name}-duration`;
    
    performance.mark(markName);
    performance.measure(measureName, `${name}-start`, markName);
    
    // Store the measurement
    this.metrics.set(name, {
      ...metric,
      endTime,
      duration
    });
    
    return duration;
  }

  /**
   * Get performance metrics for a specific measurement
   * @param {string} name - Name of the measurement
   * @returns {Object|null} Metric data or null if not found
   */
  getMetric(name) {
    return this.metrics.get(name) || null;
  }

  /**
   * Get all performance metrics
   * @returns {Object} All metrics as an object
   */
  getAllMetrics() {
    return Object.fromEntries(this.metrics);
  }

  /**
   * Setup Performance Observer to monitor various performance entries
   */
  setupPerformanceObserver() {
    if (!('PerformanceObserver' in window)) return;

    // Monitor paint timing
    try {
      const paintObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.metrics.set(entry.name, {
            startTime: entry.startTime,
            duration: entry.duration,
            type: 'paint'
          });
        }
      });
      paintObserver.observe({ entryTypes: ['paint'] });
      this.observers.set('paint', paintObserver);
    } catch (e) {
      console.warn('Paint timing observer not supported');
    }

    // Monitor navigation timing
    try {
      const navigationObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.metrics.set('navigation', {
            domContentLoaded: entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart,
            loadComplete: entry.loadEventEnd - entry.loadEventStart,
            domInteractive: entry.domInteractive - entry.fetchStart,
            type: 'navigation'
          });
        }
      });
      navigationObserver.observe({ entryTypes: ['navigation'] });
      this.observers.set('navigation', navigationObserver);
    } catch (e) {
      console.warn('Navigation timing observer not supported');
    }

    // Monitor resource timing
    try {
      const resourceObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > 100) { // Only track resources that take more than 100ms
            this.metrics.set(`resource-${entry.name}`, {
              duration: entry.duration,
              transferSize: entry.transferSize,
              encodedBodySize: entry.encodedBodySize,
              type: 'resource'
            });
          }
        }
      });
      resourceObserver.observe({ entryTypes: ['resource'] });
      this.observers.set('resource', resourceObserver);
    } catch (e) {
      console.warn('Resource timing observer not supported');
    }
  }

  /**
   * Start monitoring frame rate for 60fps performance
   */
  startFrameRateMonitoring() {
    // Only enable FPS monitoring in production or when explicitly enabled
    const enableFPSMonitoring = process.env.NODE_ENV === 'production' || 
                               localStorage.getItem('enableFPSMonitoring') === 'true';
    
    if (!enableFPSMonitoring) {
      return;
    }
    
    const measureFrameRate = (timestamp) => {
      this.frameRate.frames++;
      
      if (timestamp - this.frameRate.lastTime >= 1000) {
        this.frameRate.fps = Math.round((this.frameRate.frames * 1000) / (timestamp - this.frameRate.lastTime));
        this.frameRate.frames = 0;
        this.frameRate.lastTime = timestamp;
        
        // Store FPS metric
        this.metrics.set('fps', {
          value: this.frameRate.fps,
          timestamp,
          type: 'fps'
        });
        
        // Warn if FPS drops below 30 (less aggressive)
        if (this.frameRate.fps < 30) {
          console.warn(`Low FPS detected: ${this.frameRate.fps}fps`);
        }
      }
      
      requestAnimationFrame(measureFrameRate);
    };
    
    requestAnimationFrame(measureFrameRate);
  }

  /**
   * Monitor animation performance
   * @param {Function} animationCallback - Animation function to monitor
   * @param {string} name - Name for the animation measurement
   */
  monitorAnimation(animationCallback, name = 'animation') {
    let frameCount = 0;
    let startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    let lastFrameTime = startTime;
    const frameTimes = [];
    
    const monitoredCallback = (timestamp) => {
      frameCount++;
      const frameTime = timestamp - lastFrameTime;
      frameTimes.push(frameTime);
      lastFrameTime = timestamp;
      
      // Call the original animation callback
      const result = animationCallback(timestamp);
      
      // If animation is complete, calculate metrics
      if (result === false || frameCount > 1000) { // Stop after 1000 frames max
        const totalTime = timestamp - startTime;
        const avgFrameTime = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
        const maxFrameTime = Math.max(...frameTimes);
        const minFrameTime = Math.min(...frameTimes);
        
        this.metrics.set(`${name}-performance`, {
          totalTime,
          frameCount,
          avgFrameTime,
          maxFrameTime,
          minFrameTime,
          avgFPS: 1000 / avgFrameTime,
          type: 'animation'
        });
        
        return false; // Stop animation
      }
      
      return result;
    };
    
    return monitoredCallback;
  }

  /**
   * Measure bundle size and loading performance
   */
  measureBundlePerformance() {
    if (!this.isEnabled) return;
    
    const resources = performance.getEntriesByType('resource');
    const jsResources = resources.filter(r => r.name.includes('.js'));
    const cssResources = resources.filter(r => r.name.includes('.css'));
    
    const bundleMetrics = {
      totalJSSize: jsResources.reduce((sum, r) => sum + (r.transferSize || 0), 0),
      totalCSSSize: cssResources.reduce((sum, r) => sum + (r.transferSize || 0), 0),
      jsLoadTime: Math.max(...jsResources.map(r => r.duration), 0),
      cssLoadTime: Math.max(...cssResources.map(r => r.duration), 0),
      resourceCount: resources.length,
      type: 'bundle'
    };
    
    this.metrics.set('bundle-performance', bundleMetrics);
    return bundleMetrics;
  }

  /**
   * Generate a performance report
   * @returns {Object} Performance report
   */
  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      metrics: this.getAllMetrics(),
      summary: {
        totalMeasurements: this.metrics.size,
        currentFPS: this.frameRate.fps,
        performanceScore: this.calculatePerformanceScore()
      }
    };
    
    return report;
  }

  /**
   * Calculate overall performance score (0-100)
   * @returns {number} Performance score
   */
  calculatePerformanceScore() {
    let score = 100;
    
    // Deduct points for low FPS
    if (this.frameRate.fps < 60) {
      score -= (60 - this.frameRate.fps) * 2;
    }
    
    // Deduct points for slow paint times
    const fcp = this.metrics.get('first-contentful-paint');
    if (fcp && fcp.startTime > 1500) {
      score -= Math.min(30, (fcp.startTime - 1500) / 100);
    }
    
    // Deduct points for large bundle sizes
    const bundle = this.metrics.get('bundle-performance');
    if (bundle) {
      const totalSize = bundle.totalJSSize + bundle.totalCSSSize;
      if (totalSize > 500000) { // 500KB
        score -= Math.min(20, (totalSize - 500000) / 50000);
      }
    }
    
    return Math.max(0, Math.round(score));
  }

  /**
   * Clean up observers and metrics
   */
  cleanup() {
    this.observers.forEach(observer => observer.disconnect());
    this.observers.clear();
    this.metrics.clear();
  }
}

// Create singleton instance
const performanceMonitor = new PerformanceMonitor();

export default performanceMonitor;