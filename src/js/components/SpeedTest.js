/**
 * SpeedTest Component - Enhanced UI for speed testing
 * Provides modern circular gauges with gradient fills and smooth animations
 */

import { animateValue, easing, getAnimationDuration } from '../utils/animations.js';
import { dom, format, string, validate } from '../utils/helpers.js';
import { findBetaLocation, getCachedCoordinateInfo } from '../utils/api.js';
import { screenReader, focusManager, AriaHelper } from '../utils/accessibility.js';

/**
 * SpeedTest component class with enhanced UI and real-time updates
 */
export class SpeedTest {
  constructor(container, options = {}) {
    this.container = container;
    this.options = {
      onTestStart: null,
      onTestComplete: null,
      onError: null,
      ...options
    };
    this.gauges = {};
    this.animations = {};
    this.currentData = null;
    this.isRunning = false;
    this.speedtestInstance = null;
    
    // Gauge configuration
    this.gaugeConfig = {
      download: {
        id: 'download-gauge',
        label: 'Download',
        unit: 'Mbps',
        color: 'var(--primary-green)',
        gradientId: 'downloadGradient',
        maxValue: 1000
      },
      upload: {
        id: 'upload-gauge',
        label: 'Upload', 
        unit: 'Mbps',
        color: 'var(--accent-blue)',
        gradientId: 'uploadGradient',
        maxValue: 1000
      },
      ping: {
        id: 'ping-gauge',
        label: 'Ping',
        unit: 'ms',
        color: 'var(--accent-orange)',
        gradientId: 'pingGradient',
        maxValue: 200,
        inverted: true // Lower is better for ping
      },
      jitter: {
        id: 'jitter-gauge',
        label: 'Jitter',
        unit: 'ms', 
        color: 'var(--warning)',
        gradientId: 'jitterGradient',
        maxValue: 50,
        inverted: true // Lower is better for jitter
      }
    };

    this.init();
  }

  /**
   * Initialize the SpeedTest component
   */
  init() {
    this.render();
    this.initializeGauges();
    this.setupEventListeners();
    this.handleLocationModal();
  }

  /**
   * Render the SpeedTest component HTML structure
   */
  render() {
    const html = `
      <div class="speed-test-container" role="region" aria-labelledby="speed-test-heading">
        <h3 id="speed-test-heading" class="sr-only">Speed Test Interface</h3>
        
        <!-- ISP Information Display -->
        <div class="isp-info-container" role="status" aria-live="polite">
          <div class="isp-info" id="isp-info">
            <span class="isp-label">Internet Service Provider:</span>
            <span class="isp-name" id="isp-name" aria-label="ISP detection status">-</span>
          </div>
        </div>

        <!-- Main Speed Gauges -->
        <div class="speed-gauges-container" role="group" aria-labelledby="gauges-heading">
          <h4 id="gauges-heading" class="sr-only">Speed Test Gauges</h4>
          
          <div class="primary-gauges">
            <div class="gauge-wrapper">
              <div class="gauge primary-gauge" id="download-gauge-container" 
                   role="progressbar" aria-labelledby="download-label" 
                   aria-valuenow="0" aria-valuemin="0" aria-valuemax="1000" 
                   aria-valuetext="0.00 Mbps download speed">
                <svg class="gauge-svg" viewBox="0 0 200 200" aria-hidden="true">
                  <defs>
                    <linearGradient id="downloadGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" class="gauge-gradient-download" />
                      <stop offset="100%" class="gauge-gradient-download-end" />
                    </linearGradient>
                    <filter id="glow">
                      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                      <feMerge> 
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>
                  <circle class="gauge-track" cx="100" cy="100" r="90" />
                  <circle class="gauge-progress" id="download-progress" cx="100" cy="100" r="90" 
                          stroke="url(#downloadGradient)" stroke-dasharray="565.48" stroke-dashoffset="565.48" />
                </svg>
                <div class="gauge-center">
                  <div class="gauge-value" id="download-value" aria-hidden="true">0.00</div>
                  <div class="gauge-unit" aria-hidden="true">Mbps</div>
                </div>
                <div class="gauge-status idle" id="download-status" aria-hidden="true"></div>
              </div>
              <div class="gauge-label" id="download-label">Download</div>
            </div>

            <div class="gauge-wrapper">
              <div class="gauge primary-gauge" id="upload-gauge-container"
                   role="progressbar" aria-labelledby="upload-label"
                   aria-valuenow="0" aria-valuemin="0" aria-valuemax="1000"
                   aria-valuetext="0.00 Mbps upload speed">
                <svg class="gauge-svg" viewBox="0 0 200 200" aria-hidden="true">
                  <defs>
                    <linearGradient id="uploadGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" class="gauge-gradient-upload" />
                      <stop offset="100%" class="gauge-gradient-upload-end" />
                    </linearGradient>
                  </defs>
                  <circle class="gauge-track" cx="100" cy="100" r="90" />
                  <circle class="gauge-progress" id="upload-progress" cx="100" cy="100" r="90"
                          stroke="url(#uploadGradient)" stroke-dasharray="565.48" stroke-dashoffset="565.48" />
                </svg>
                <div class="gauge-center">
                  <div class="gauge-value" id="upload-value" aria-hidden="true">0.00</div>
                  <div class="gauge-unit" aria-hidden="true">Mbps</div>
                </div>
                <div class="gauge-status idle" id="upload-status" aria-hidden="true"></div>
              </div>
              <div class="gauge-label" id="upload-label">Upload</div>
            </div>
          </div>

          <!-- Secondary Metrics -->
          <div class="secondary-gauges" role="group" aria-labelledby="metrics-heading">
            <h5 id="metrics-heading" class="sr-only">Connection Quality Metrics</h5>
            
            <div class="metric-card" role="status" aria-labelledby="ping-label">
              <div class="metric-label" id="ping-label">Ping</div>
              <div class="metric-value" id="ping-value" aria-live="polite" aria-atomic="true">0</div>
              <div class="metric-unit" aria-hidden="true">ms</div>
              <div class="metric-status idle" id="ping-status" aria-hidden="true"></div>
            </div>

            <div class="metric-card" role="status" aria-labelledby="jitter-label">
              <div class="metric-label" id="jitter-label">Jitter</div>
              <div class="metric-value" id="jitter-value" aria-live="polite" aria-atomic="true">0</div>
              <div class="metric-unit" aria-hidden="true">ms</div>
              <div class="metric-status idle" id="jitter-status" aria-hidden="true"></div>
            </div>
          </div>
        </div>

        <!-- Control Button -->
        <div class="speed-test-controls">
          <button class="speed-test-btn" id="start-stop-btn" 
                  aria-describedby="test-instructions"
                  aria-keyshortcuts="Enter Space">
            <span class="btn-text">Start Test</span>
            <div class="btn-spinner" style="display: none;" aria-hidden="true">
              <div class="spinner"></div>
            </div>
          </button>
          <button id="info-btn" class="info-btn" aria-label="Learn about speed test metrics" title="Learn about speed test metrics">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <path d="M9,9h0a3,3,0,0,1,6,0c0,2-3,3-3,3"></path>
              <path d="M12,17h0"></path>
            </svg>
          </button>
          <div id="test-instructions" class="sr-only">
            Press Enter or Space to start the internet speed test. The test will measure download speed, upload speed, ping, and jitter.
          </div>
        </div>

        <!-- Test Progress -->
        <div class="test-progress" id="test-progress" style="display: none;" 
             role="status" aria-live="polite" aria-labelledby="progress-heading">
          <h5 id="progress-heading" class="sr-only">Test Progress</h5>
          <div class="progress-bar" role="progressbar" aria-labelledby="progress-text" 
               aria-valuenow="0" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-fill" id="progress-fill"></div>
          </div>
          <div class="progress-text" id="progress-text">Initializing...</div>
        </div>
      </div>
    `;

    this.container.innerHTML = html;
  }

  /**
   * Initialize gauge elements and store references
   */
  initializeGauges() {
    // Store gauge elements using direct document.getElementById for reliability
    this.gauges = {
      download: {
        container: document.getElementById('download-gauge-container'),
        progress: document.getElementById('download-progress'),
        value: document.getElementById('download-value'),
        status: document.getElementById('download-status')
      },
      upload: {
        container: document.getElementById('upload-gauge-container'),
        progress: document.getElementById('upload-progress'),
        value: document.getElementById('upload-value'),
        status: document.getElementById('upload-status')
      },
      ping: {
        value: document.getElementById('ping-value'),
        status: document.getElementById('ping-status')
      },
      jitter: {
        value: document.getElementById('jitter-value'),
        status: document.getElementById('jitter-status')
      }
    };

    // Store control elements using direct selectors for reliability
    this.elements = {
      startStopBtn: document.getElementById('start-stop-btn'),
      btnText: this.container.querySelector('.btn-text'),
      btnSpinner: this.container.querySelector('.btn-spinner'),
      ispInfo: document.getElementById('isp-info'),
      ispName: document.getElementById('isp-name'),
      testProgress: document.getElementById('test-progress'),
      progressFill: document.getElementById('progress-fill'),
      progressText: document.getElementById('progress-text')
    };



    // Initialize gauge states
    this.resetGauges();
  }

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    if (this.elements.startStopBtn) {
      this.elements.startStopBtn.addEventListener('click', () => {
        this.toggleTest();
      });

      // Add keyboard support
      this.elements.startStopBtn.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.toggleTest();
        }
      });
    }

    // Add event listener for info button
    const infoBtn = document.getElementById('info-btn');
    if (infoBtn) {
      infoBtn.addEventListener('click', () => {
        this.showSpeedTestInfoModal();
      });
    }
  }

  /**
   * Handle location modal logic - shows on first visit or after denial period
   */
  handleLocationModal() {
    const THREE_DAYS_IN_MS = 3 * 24 * 60 * 60 * 1000;
    const hasVisited = localStorage.getItem('hasVisited');
    const locationDeniedTimestamp = localStorage.getItem('locationDeniedTimestamp');

    const shouldShowModal = !hasVisited && 
      (!locationDeniedTimestamp || (Date.now() - locationDeniedTimestamp > THREE_DAYS_IN_MS));

    if (shouldShowModal) {
      this.showLocationConsentModal();
    }
  }

  /**
   * Reset all gauges to initial state
   */
  resetGauges() {
    // Reset download gauge
    if (this.gauges.download.progress) {
      this.gauges.download.progress.style.strokeDashoffset = '565.48';
      this.gauges.download.value.textContent = '0.00';
      dom.removeClass(this.gauges.download.container, 'gauge-testing');
      dom.removeClass(this.gauges.download.container, 'gauge-complete');
      dom.addClass(this.gauges.download.container, 'gauge-idle');
    }

    // Reset upload gauge
    if (this.gauges.upload.progress) {
      this.gauges.upload.progress.style.strokeDashoffset = '565.48';
      this.gauges.upload.value.textContent = '0.00';
      dom.removeClass(this.gauges.upload.container, 'gauge-testing');
      dom.removeClass(this.gauges.upload.container, 'gauge-complete');
      dom.addClass(this.gauges.upload.container, 'gauge-idle');
    }

    // Reset ping and jitter
    if (this.gauges.ping.value) {
      this.gauges.ping.value.textContent = '0';
    }
    if (this.gauges.jitter.value) {
      this.gauges.jitter.value.textContent = '0';
    }

    // Reset status indicators
    Object.values(this.gauges).forEach(gauge => {
      if (gauge.status) {
        gauge.status.className = 'gauge-status idle';
      }
    });

    // Reset ISP info
    if (this.elements.ispName) {
      this.elements.ispName.textContent = '-';
    }
  }

  /**
   * Update gauge progress with smooth animation
   * @param {string} gaugeType - Type of gauge (download/upload)
   * @param {number} value - Current value
   * @param {number} progress - Progress percentage (0-1)
   */
  updateGauge(gaugeType, value, progress = null) {
    const gauge = this.gauges[gaugeType];
    if (!gauge || !gauge.value) {
      console.warn(`Gauge not found for type: ${gaugeType}`);
      return;
    }

    // Ensure value is valid
    const safeValue = isFinite(value) && value >= 0 ? value : 0;

    // Update value directly (bypassing animation for now to ensure it works)
    if (gaugeType === 'ping' || gaugeType === 'jitter') {
      gauge.value.textContent = format.ping(safeValue);
    } else {
      gauge.value.textContent = format.speed(safeValue);
    }

    // Update ARIA attributes for progressbar gauges
    if (gauge.container && gauge.container.getAttribute('role') === 'progressbar') {
      const unit = gaugeType === 'ping' || gaugeType === 'jitter' ? 'ms' : 'Mbps';
      const formattedValue = gaugeType === 'ping' || gaugeType === 'jitter' ? 
        format.ping(safeValue) : format.speed(safeValue);
      
      try {
        AriaHelper.setAttributes(gauge.container, {
          'aria-valuenow': safeValue,
          'aria-valuetext': `${formattedValue} ${unit} ${gaugeType} speed`
        });
      } catch (error) {
        console.warn('Failed to set ARIA attributes:', error);
      }
    }

    // Update circular progress for primary gauges
    if (gauge.progress && progress !== null && isFinite(progress)) {
      const circumference = 565.48; // 2 * π * 90
      const clampedProgress = Math.max(0, Math.min(1, progress)); // Clamp between 0 and 1
      const offset = circumference - (clampedProgress * circumference);
      
      // Ensure offset is finite
      if (!isFinite(offset)) {
        console.warn('Invalid offset calculated for gauge:', gaugeType, 'progress:', progress);
        return;
      }
      
      // Set progress directly for now (bypassing animation)
      gauge.progress.style.strokeDashoffset = offset;
    }
  }

  /**
   * Animate value updates with smooth number transitions
   * @param {HTMLElement} element - Element to update
   * @param {number} targetValue - Target value
   * @param {string} gaugeType - Type of gauge for formatting
   */
  animateValueUpdate(element, targetValue, gaugeType) {
    if (!element) return;

    // Safely extract current value, handling invalid states
    let currentValue = 0;
    const currentText = element.textContent || '0';
    const parsed = parseFloat(currentText);
    
    // Only use parsed value if it's a finite, reasonable number
    if (isFinite(parsed) && parsed >= 0 && parsed < 1000000) {
      currentValue = parsed;
    }

    const animationKey = `${gaugeType}-value`;

    // Cancel existing animation
    if (this.animations[animationKey]) {
      this.animations[animationKey].cancel();
    }

    // Ensure target value is also valid
    const safeTargetValue = isFinite(targetValue) && targetValue >= 0 ? targetValue : 0;

    // For very small differences, just set the value directly without animation
    if (Math.abs(safeTargetValue - currentValue) < 0.01) {
      if (gaugeType === 'ping' || gaugeType === 'jitter') {
        element.textContent = format.ping(safeTargetValue);
      } else {
        element.textContent = format.speed(safeTargetValue);
      }
      return;
    }

    // Animate value change
    this.animations[animationKey] = animateValue({
      from: currentValue,
      to: safeTargetValue,
      duration: getAnimationDuration(300),
      easing: easing.easeOut,
      onUpdate: (animatedValue) => {
        // Ensure animated value is always finite
        if (isFinite(animatedValue) && animatedValue >= 0) {
          if (gaugeType === 'ping' || gaugeType === 'jitter') {
            element.textContent = format.ping(animatedValue);
          } else {
            element.textContent = format.speed(animatedValue);
          }
        }
      }
    });
  }

  /**
   * Update gauge status indicator
   * @param {string} gaugeType - Type of gauge
   * @param {string} status - Status (idle, testing, complete, error)
   */
  updateGaugeStatus(gaugeType, status) {
    const gauge = this.gauges[gaugeType];
    if (!gauge || !gauge.status) return;

    gauge.status.className = `gauge-status ${status}`;
    
    // Update container classes for primary gauges
    if (gauge.container) {
      dom.removeClass(gauge.container, 'gauge-idle');
      dom.removeClass(gauge.container, 'gauge-testing');
      dom.removeClass(gauge.container, 'gauge-complete');
      dom.addClass(gauge.container, `gauge-${status}`);
    }
  }

  /**
   * Update ISP information display with improved formatting
   * @param {string} clientIpText - Raw client IP text from speed test
   */
  updateISPInfo(clientIpText) {
    if (!this.elements.ispName || !clientIpText) return;

    // Extract ISP name using helper function
    const extractedISP = string.extractISPName(clientIpText);
    
    if (extractedISP) {
      this.elements.ispName.textContent = extractedISP;
      dom.removeClass(this.elements.ispInfo, 'detecting');
      dom.addClass(this.elements.ispInfo, 'detected');
    } else {
      // Fallback to showing the original text if extraction fails
      this.elements.ispName.textContent = clientIpText;
      dom.addClass(this.elements.ispInfo, 'detected');
    }
  }

  /**
   * Update test progress indicator
   * @param {number} progress - Progress percentage (0-1)
   * @param {string} text - Progress text
   */
  updateProgress(progress, text) {
    if (!this.elements.progressFill || !this.elements.progressText) return;

    this.elements.progressFill.style.width = `${progress * 100}%`;
    this.elements.progressText.textContent = text;
  }

  /**
   * Show test progress bar
   */
  showProgress() {
    if (this.elements.testProgress) {
      dom.show(this.elements.testProgress, 'block');
    }
  }

  /**
   * Hide test progress bar
   */
  hideProgress() {
    if (this.elements.testProgress) {
      dom.hide(this.elements.testProgress);
    }
  }

  /**
   * Set up telemetry with fresh location recording (not cached)
   * @param {Object} speedtestInstance - LibreSpeed instance
   * @returns {Promise} Promise that resolves when telemetry is configured
   */
  async setupTelemetry(speedtestInstance) {
    return new Promise((resolve) => {
      // Check if user has previously granted location permission
      const hasLocationPermission = localStorage.getItem('hasVisited') === 'true';

      if (!hasLocationPermission) {
        console.log('Telemetry disabled - user hasn\'t granted location permission');
        resolve();
        return;
      }

      // Check if geolocation is supported
      if (!navigator.geolocation) {
        console.log('Telemetry disabled - geolocation not supported');
        resolve();
        return;
      }

      // Try to use cached coordinates first, then get fresh location if needed
      const setupTelemetryWithLocation = (latitude, longitude, accuracy, fromCache = false) => {
        try {
          // Validate coordinates
          if (!validate.isValidCoordinates(latitude, longitude)) {
            console.warn('Invalid coordinates received, disabling telemetry');
            resolve();
            return;
          }
          
          // Check if user is within beta zone (use cache if available)
          const betaLocation = findBetaLocation(latitude, longitude, true);
          
          if (betaLocation) {
            // Enable telemetry for beta zone users
            speedtestInstance.setParameter('telemetry_level', 'basic');
            speedtestInstance.setParameter(
              'url_telemetry',
              'https://api-production-473b.up.railway.app/speedtest/results/telemetry.php'
            );
            
            // Use cached coordinates if available and user is still in beta location
            const finalCoords = betaLocation.fromCache && betaLocation.cachedCoords ? 
              betaLocation.cachedCoords : { latitude, longitude };
            
            const telemetryData = {
              latitude: finalCoords.latitude,
              longitude: finalCoords.longitude,
              accuracy: accuracy || 'unknown',
              betaLocation: betaLocation.shortName,
              distance: betaLocation.distance,
              fromCache: betaLocation.fromCache || false,
              timestamp: Date.now(),
              userAgent: navigator.userAgent.substring(0, 200) // Truncate for privacy
            };
            
            speedtestInstance.setParameter('telemetry_extra', JSON.stringify(telemetryData));
            console.log(`Telemetry enabled - user is within ${betaLocation.distance}m of ${betaLocation.shortName}${betaLocation.fromCache ? ' (using cached coordinates)' : ''}`);
          } else {
            console.log('Telemetry disabled - user is outside beta test zones');
          }
          
          resolve();
        } catch (error) {
          console.error('Error processing location data for telemetry:', error);
          resolve();
        }
      };

      // First try to get fresh location for most accurate data
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          setupTelemetryWithLocation(latitude, longitude, accuracy, false);
        },
        (error) => {
          // Enhanced error logging for different geolocation errors
          let errorMessage = 'Failed to get current location for telemetry';
          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage += ' - permission denied';
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage += ' - position unavailable';
              break;
            case error.TIMEOUT:
              errorMessage += ' - timeout';
              break;
            default:
              errorMessage += ` - unknown error (${error.code})`;
          }
          
          console.error(errorMessage, error);
          
          // Try to use cached coordinates as fallback
          const betaLocation = findBetaLocation(0, 0, true); // Check for cached coordinates
          if (betaLocation && betaLocation.fromCache && betaLocation.cachedCoords) {
            console.log('Using cached coordinates as fallback for telemetry');
            setupTelemetryWithLocation(
              betaLocation.cachedCoords.latitude, 
              betaLocation.cachedCoords.longitude, 
              'cached', 
              true
            );
          } else {
            console.log('Telemetry disabled - location access failed and no cached coordinates available');
            resolve();
          }
        },
        {
          timeout: 30000,
          maximumAge: 0, // IMPORTANT: No caching - get fresh location each time
          enableHighAccuracy: false
        }
      );
    });
  }

  /**
   * Initialize LibreSpeed instance with enhanced error handling
   * @returns {Object|null} Speedtest instance or null if failed
   */
  async initializeSpeedtest() {
    try {
      // Import LibreSpeed dynamically
      const { Speedtest } = await import('../speedtest.js');
      
      const speedtest = new Speedtest();

      // Configure backend URLs with fallback handling
      const baseUrl = 'https://api-production-473b.up.railway.app/speedtest/backend';
      speedtest.setParameter('url_dl', `${baseUrl}/garbage.php`);
      speedtest.setParameter('url_ul', `${baseUrl}/empty.php`);
      speedtest.setParameter('url_ping', `${baseUrl}/empty.php`);
      speedtest.setParameter('url_getIp', `${baseUrl}/getIP.php`);

      // Enhanced error handling settings
      speedtest.setParameter('xhr_ignoreErrors', 1); // Attempt to restart streams on failure
      speedtest.setParameter('time_auto', true); // Adaptive test duration
      speedtest.setParameter('overheadCompensationFactor', 1.06); // Transport overhead compensation

      return speedtest;
    } catch (error) {
      console.error('Failed to initialize LibreSpeed:', error);
      throw new Error(`LibreSpeed initialization failed: ${error.message}`);
    }
  }

  /**
   * Start the speed test with enforced geolocation
   */
  async startTest() {
    if (this.isRunning) return;

    this.isRunning = true;
    this.updateButtonState('running');
    this.resetGauges();
    this.showProgress();

    // Announce test start to screen readers
    screenReader.announce('Speed test started. Verifying location and testing connection speed.');

    // Trigger onTestStart callback
    if (this.options.onTestStart) {
      this.options.onTestStart();
    }

    try {
      // Initialize speedtest if not already done
      if (!this.speedtestInstance) {
        this.updateProgress(0.2, 'Initializing speed test...');
        this.speedtestInstance = await this.initializeSpeedtest();
        if (!this.speedtestInstance) {
          throw new Error('Failed to initialize speed test');
        }
      }

      // Set up telemetry (without enforced location verification)
      this.updateProgress(0.25, 'Setting up telemetry...');
      await this.setupTelemetry(this.speedtestInstance);

      // Set up event handlers
      this.speedtestInstance.onupdate = (data) => {
        this.handleSpeedTestUpdate(data);
      };

      this.speedtestInstance.onend = (aborted) => {
        this.handleSpeedTestEnd(aborted);
      };

      // Start the test
      this.updateProgress(0.3, 'Starting speed test...');
      this.speedtestInstance.start();

    } catch (error) {
      console.error('Failed to start speed test:', error);
      this.handleSpeedTestError(error);
    }
  }

  /**
   * Stop the speed test
   */
  stopTest() {
    if (!this.isRunning || !this.speedtestInstance) return;

    try {
      this.speedtestInstance.abort();
    } catch (error) {
      console.error('Error stopping speed test:', error);
    }

    this.handleSpeedTestEnd(true);
  }

  /**
   * Toggle speed test (start/stop)
   */
  toggleTest() {
    if (this.isRunning) {
      this.stopTest();
    } else {
      this.startTest();
    }
  }

  /**
   * Handle speed test data updates with enhanced real-time UI updates
   * @param {Object} data - Speed test data from LibreSpeed
   */
  handleSpeedTestUpdate(data) {
    try {
      this.currentData = data;



      // Update ISP information
      if (data.clientIp) {
        this.updateISPInfo(data.clientIp);
      }

      // Handle potential error states in data
      if (data.dlStatus === 'Fail' || data.ulStatus === 'Fail' || 
          data.pingStatus === 'Fail' || data.jitterStatus === 'Fail') {
        this.handleSpeedTestError(new Error('Speed test measurement failed'));
        return;
      }

      // Update gauges based on test state with enhanced animations
      const testState = data.testState;
      
      switch (testState) {
        case 0: // Starting
          this.updateProgress(0.3, 'Initializing test...');
          this.updateGaugeStatus('download', 'idle');
          this.updateGaugeStatus('upload', 'idle');
          this.updateGaugeStatus('ping', 'idle');
          this.updateGaugeStatus('jitter', 'idle');
          break;
          
        case 1: // Download test
          this.updateProgress(0.3 + ((data.dlProgress || 0) * 0.4), 'Testing download speed...');
          
          // Parse numeric values with fallback
          const dlSpeed = this.parseSpeedValue(data.dlStatus);
          this.updateGauge('download', dlSpeed, data.dlProgress || 0);
          this.updateGaugeStatus('download', 'testing');
          break;
          
        case 2: // Ping/Jitter test
          this.updateProgress(0.7, 'Testing ping and jitter...');
          
          const pingValue = this.parseSpeedValue(data.pingStatus);
          const jitterValue = this.parseSpeedValue(data.jitterStatus);
          
          this.updateGauge('ping', pingValue);
          this.updateGauge('jitter', jitterValue);
          
          this.updateGaugeStatus('ping', 'testing');
          this.updateGaugeStatus('jitter', 'testing');
          this.updateGaugeStatus('download', 'complete');
          break;
          
        case 3: // Upload test
          this.updateProgress(0.8 + ((data.ulProgress || 0) * 0.2), 'Testing upload speed...');
          
          const ulSpeed = this.parseSpeedValue(data.ulStatus);
          this.updateGauge('upload', ulSpeed, data.ulProgress || 0);
          this.updateGaugeStatus('upload', 'testing');
          this.updateGaugeStatus('ping', 'complete');
          this.updateGaugeStatus('jitter', 'complete');
          break;
          
        case 4: // Finished
          this.updateProgress(1, 'Test completed!');
          
          // Final update with completed values
          const finalDl = this.parseSpeedValue(data.dlStatus);
          const finalUl = this.parseSpeedValue(data.ulStatus);
          const finalPing = this.parseSpeedValue(data.pingStatus);
          const finalJitter = this.parseSpeedValue(data.jitterStatus);
          

          
          this.updateGauge('download', finalDl, 1);
          this.updateGauge('upload', finalUl, 1);
          this.updateGauge('ping', finalPing);
          this.updateGauge('jitter', finalJitter);
          
          this.updateGaugeStatus('download', 'complete');
          this.updateGaugeStatus('upload', 'complete');
          this.updateGaugeStatus('ping', 'complete');
          this.updateGaugeStatus('jitter', 'complete');
          
          // Stop any oscillation effects
          this.stopOscillationEffects();
          break;
          
        case 5: // Aborted
          this.handleSpeedTestEnd(true);
          break;
      }
    } catch (error) {
      console.error('Error in handleSpeedTestUpdate:', error);
      // Don't let update errors break the test
    }
  }

  /**
   * Parse speed value from LibreSpeed data with error handling
   * @param {string|number} value - Speed value from LibreSpeed
   * @returns {number} Parsed numeric value
   */
  parseSpeedValue(value) {
    if (typeof value === 'number') {
      // Handle special cases
      if (!isFinite(value) || isNaN(value)) return 0;
      return Math.max(0, value); // Ensure non-negative
    }
    
    if (typeof value === 'string') {
      if (value === 'Fail' || value === '' || value === '...' || value === 'NaN' || value === 'Infinity' || value === '-Infinity') {
        return 0;
      }
      
      const parsed = parseFloat(value);
      if (isNaN(parsed) || !isFinite(parsed)) return 0;
      return Math.max(0, parsed); // Ensure non-negative
    }
    
    return 0;
  }

  /**
   * Add subtle oscillation effect during active testing
   * @param {string} gaugeType - Type of gauge
   * @param {number} baseValue - Base speed value
   */
  addOscillationEffect(gaugeType, baseValue) {
    // Disable oscillation effects to prevent interference with actual updates
    // This was causing the UI update issues
    return;
    
    if (this.oscillationIntervals && this.oscillationIntervals[gaugeType]) {
      clearInterval(this.oscillationIntervals[gaugeType]);
    }

    if (!this.oscillationIntervals) {
      this.oscillationIntervals = {};
    }

    this.oscillationIntervals[gaugeType] = setInterval(() => {
      if (!this.isRunning) {
        this.stopOscillationEffects();
        return;
      }

      const oscillation = 1 + 0.02 * Math.sin(Date.now() / 100);
      const oscillatedValue = baseValue * oscillation;
      
      const gauge = this.gauges[gaugeType];
      if (gauge && gauge.value) {
        if (gaugeType === 'ping' || gaugeType === 'jitter') {
          gauge.value.textContent = format.ping(oscillatedValue);
        } else {
          gauge.value.textContent = format.speed(oscillatedValue);
        }
      }
    }, 50); // 20fps for smooth oscillation
  }

  /**
   * Stop all oscillation effects
   */
  stopOscillationEffects() {
    if (this.oscillationIntervals) {
      Object.values(this.oscillationIntervals).forEach(interval => {
        clearInterval(interval);
      });
      this.oscillationIntervals = {};
    }
  }

  /**
   * Handle speed test completion or abortion
   * @param {boolean} aborted - Whether test was aborted
   */
  handleSpeedTestEnd(aborted) {
    this.isRunning = false;
    this.updateButtonState('idle');
    
    if (aborted) {
      this.updateProgress(0, 'Test aborted');
      screenReader.announce('Speed test was stopped.');
      
      // Reset gauge statuses to idle
      Object.keys(this.gauges).forEach(gaugeType => {
        this.updateGaugeStatus(gaugeType, 'idle');
      });
    } else {
      this.updateProgress(1, 'Test completed successfully!');
      
      // Announce results to screen readers
      if (this.currentData) {
        const dlSpeed = this.parseSpeedValue(this.currentData.dlStatus);
        const ulSpeed = this.parseSpeedValue(this.currentData.ulStatus);
        const ping = this.parseSpeedValue(this.currentData.pingStatus);
        const jitter = this.parseSpeedValue(this.currentData.jitterStatus);
        
        const resultsMessage = `Speed test completed. Download: ${format.speed(dlSpeed)} Mbps, Upload: ${format.speed(ulSpeed)} Mbps, Ping: ${format.ping(ping)} ms, Jitter: ${format.ping(jitter)} ms.`;
        screenReader.announce(resultsMessage);
      } else {
        screenReader.announce('Speed test completed successfully.');
      }
      
      // Mark all gauges as complete
      Object.keys(this.gauges).forEach(gaugeType => {
        this.updateGaugeStatus(gaugeType, 'complete');
      });

      // Trigger onTestComplete callback with results
      if (this.options.onTestComplete && this.currentData) {
        this.options.onTestComplete(this.currentData);
      }
    }

    // Hide progress after delay
    setTimeout(() => {
      this.hideProgress();
    }, 3000);
  }

  /**
   * Handle speed test errors
   * @param {Error} error - Error object
   */
  handleSpeedTestError(error) {
    this.isRunning = false;
    this.updateButtonState('error');
    
    // Provide user-friendly error messages
    let errorMessage = 'An error occurred during the speed test';
    if (error.message.includes('Failed to initialize')) {
      errorMessage = 'Unable to initialize speed test. Please refresh and try again.';
    } else if (error.message.includes('Network')) {
      errorMessage = 'Network error. Please check your connection and try again.';
    } else if (error.message.includes('timeout')) {
      errorMessage = 'Connection timeout. Please try again.';
    }
    
    this.updateProgress(0, errorMessage);
    
    // Mark all gauges as error with animation
    Object.keys(this.gauges).forEach(gaugeType => {
      this.updateGaugeStatus(gaugeType, 'error');
      // Reset gauge values with animation
      if (this.gauges[gaugeType].value) {
        this.animateValueUpdate(this.gauges[gaugeType].value, 0, gaugeType);
      }
      if (this.gauges[gaugeType].progress) {
        this.gauges[gaugeType].progress.style.strokeDashoffset = '565.48';
      }
    });

    // Hide progress after delay and reset to idle state
    setTimeout(() => {
      this.hideProgress();
      this.updateButtonState('idle');
      this.resetGauges();
    }, 5000);
  }

  /**
   * Update button state and appearance
   * @param {string} state - Button state (idle, running, error)
   */
  updateButtonState(state) {
    if (!this.elements.startStopBtn) return;

    const btn = this.elements.startStopBtn;
    const btnText = this.elements.btnText;
    const btnSpinner = this.elements.btnSpinner;

    // Remove all state classes
    btn.classList.remove('running', 'error', 'idle');
    btn.classList.add(state);

    switch (state) {
      case 'running':
        btnText.textContent = 'Stop Test';
        dom.show(btnSpinner, 'flex');
        btn.disabled = false;
        break;
        
      case 'error':
        btnText.textContent = 'Error - Try Again';
        dom.hide(btnSpinner);
        btn.disabled = false;
        break;
        
      case 'idle':
      default:
        btnText.textContent = 'Start Test';
        dom.hide(btnSpinner);
        btn.disabled = false;
        break;
    }
  }

  /**
   * Get current test results
   * @returns {Object|null} Current test data or null
   */
  getResults() {
    return this.currentData;
  }

  /**
   * Handle location modal logic - shows on first visit or after denial period
   */
  handleLocationModal() {
    const THREE_DAYS_IN_MS = 3 * 24 * 60 * 60 * 1000;
    const hasVisited = localStorage.getItem('hasVisited');
    const locationDeniedTimestamp = localStorage.getItem('locationDeniedTimestamp');

    const shouldShowModal = !hasVisited && 
      (!locationDeniedTimestamp || (Date.now() - locationDeniedTimestamp > THREE_DAYS_IN_MS));

    if (shouldShowModal) {
      this.showLocationConsentModal();
    }
  }

  /**
   * Create and show location consent modal
   */
  showLocationConsentModal() {
    const modal = this.createLocationConsentModal();
    document.body.appendChild(modal);

    // Handle allow location button
    const allowBtn = modal.querySelector('#allowLocation');
    allowBtn.addEventListener('click', () => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          
          // Check if user is in a beta location and cache coordinates if so
          const betaLocation = findBetaLocation(latitude, longitude);
          
          // Store location data for use in speedtest telemetry
          const locationData = {
            latitude: latitude,
            longitude: longitude,
            accuracy: accuracy || "unknown",
            betaLocation: betaLocation ? betaLocation.shortName : null,
            timestamp: Date.now()
          };
          localStorage.setItem('userLocation', JSON.stringify(locationData));
          localStorage.setItem('hasVisited', 'true');
          localStorage.removeItem('locationDeniedTimestamp');
          
          if (betaLocation) {
            console.log(`User granted location access and is within ${betaLocation.shortName} (${betaLocation.distance}m away)`);
          } else {
            console.log('User granted location access but is outside beta test zones');
          }
          
          document.body.removeChild(modal);
        },
        (error) => {
          console.error(`Geolocation error: ${error.message}`);
          localStorage.setItem('locationDeniedTimestamp', Date.now());
          document.body.removeChild(modal);
        }
      );
    });

    // Handle deny location button
    const denyBtn = modal.querySelector('#denyLocation');
    denyBtn.addEventListener('click', () => {
      localStorage.setItem('locationDeniedTimestamp', Date.now());
      document.body.removeChild(modal);
    });
  }

  /**
   * Create location consent modal element
   */
  createLocationConsentModal() {
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay location-modal';

    const modalContent = document.createElement('div');
    modalContent.className = 'modal-content';

    const title = document.createElement('h2');
    title.textContent = 'Can we know your location?';

    const explanation = document.createElement('p');
    explanation.innerHTML = 'We use your location to map internet speed tests in your area. <br>This helps other users see the average internet speed before they visit, making the data more useful for everyone.';

    const buttonContainer = document.createElement('div');
    buttonContainer.className = 'modal-buttons';

    const allowButton = document.createElement('button');
    allowButton.id = 'allowLocation';
    allowButton.className = 'btn btn-primary';
    allowButton.textContent = 'Allow';

    const laterButton = document.createElement('button');
    laterButton.id = 'denyLocation';
    laterButton.className = 'btn btn-secondary';
    laterButton.textContent = 'Maybe Later';

    buttonContainer.appendChild(allowButton);
    buttonContainer.appendChild(laterButton);

    modalContent.appendChild(title);
    modalContent.appendChild(explanation);
    modalContent.appendChild(buttonContainer);
    modalOverlay.appendChild(modalContent);

    return modalOverlay;
  }

  /**
   * Create and show speed test info modal
   */
  showSpeedTestInfoModal() {
    const modal = this.createSpeedTestInfoModal();
    document.body.appendChild(modal);

    const closeBtn = modal.querySelector('.modal-close-btn');
    closeBtn.addEventListener('click', () => {
      document.body.removeChild(modal);
    });

    // Close on backdrop click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        document.body.removeChild(modal);
      }
    });

    // Close on escape key
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        document.body.removeChild(modal);
        document.removeEventListener('keydown', handleEscape);
      }
    };
    document.addEventListener('keydown', handleEscape);
  }

  /**
   * Create speed test info modal element
   */
  createSpeedTestInfoModal() {
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay info-modal';

    const modalContent = document.createElement('div');
    modalContent.className = 'modal-content';

    const title = document.createElement('h2');
    title.textContent = 'Understanding Your Speed Test Results';

    const explanation = document.createElement('p');
    explanation.innerHTML = 
      '<strong>Jitter</strong> is the variation in ping, indicating connection stability. ' +
      '<strong>Ping</strong> (latency) is the time it takes for a signal to travel to a server and back. ' +
      '<strong>Download Mbps</strong> is how fast you can get data from the internet, and ' +
      '<strong>Upload Mbps</strong> is how fast you can send data to the internet.';

    const closeButton = document.createElement('button');
    closeButton.className = 'btn btn-primary modal-close-btn';
    closeButton.textContent = 'Got it!';

    modalContent.appendChild(title);
    modalContent.appendChild(explanation);
    modalContent.appendChild(closeButton);
    modalOverlay.appendChild(modalContent);

    return modalOverlay;
  }

  /**
   * Destroy the component and clean up resources
   */
  destroy() {
    // Cancel all animations
    Object.values(this.animations).forEach(animation => {
      if (animation && animation.cancel) {
        animation.cancel();
      }
    });

    // Stop oscillation effects
    this.stopOscillationEffects();

    // Stop any running test
    if (this.isRunning && this.speedtestInstance) {
      try {
        this.speedtestInstance.abort();
      } catch (error) {
        console.warn('Error aborting speed test during cleanup:', error);
      }
    }

    // Clear container
    if (this.container) {
      this.container.innerHTML = '';
    }

    // Reset properties
    this.gauges = {};
    this.animations = {};
    this.oscillationIntervals = {};
    this.currentData = null;
    this.isRunning = false;
    this.speedtestInstance = null;
  }
}

export default SpeedTest;