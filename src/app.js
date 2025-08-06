/**
 * Main application entry point for ISPBench Frontend Kiro
 * Modern redesign of the ISP benchmarking application with routing and state management
 */

// Import main CSS file
import './css/style.css';

// Import utilities
import imageLoader from './js/utils/imageLoader.js';
import lazyLoader from './js/utils/lazyLoader.js';
import imageOptimizer from './js/utils/imageOptimizer.js';
import { dom, storage } from './js/utils/helpers.js';
import { TouchGestureHandler, PullToRefresh } from './js/utils/touchGestures.js';
import { screenReader, focusManager, keyboardNavigator, AccessibilityChecker } from './js/utils/accessibility.js';
import { globalErrorBoundary, errorBoundary, ErrorTypes, ErrorSeverity } from './js/utils/errorBoundary.js';
import { loadingManager, loading, LoadingTypes } from './js/utils/loadingStates.js';
import { FormValidator } from './js/utils/formValidation.js';
import { fallbackUI, fallback } from './js/utils/fallbackUI.js';

// Lazy load components for better performance
let SpeedTest, LocationSearch, ISPCards, Modal;

// Import assets to ensure they're included in the build and get their webpack paths
import speedconLogoUrl from '../assets/speedcon-logo.png';
import speedconUrl from '../assets/speedcon.png';
import mtnLogoUrl from '../assets/mtn.svg';
import airtelLogoUrl from '../assets/airtel.svg';
import gloLogoUrl from '../assets/glo.svg';
import nineMobileLogoUrl from '../assets/9mobile.svg';
import infoLogoUrl from '../assets/info.svg';

/**
 * Main Application Controller
 * Handles routing, state management, and component coordination
 */
class App {
    constructor() {
        // Application state
        this.state = {
            currentView: 'speedtest', // 'speedtest' or 'location'
            userPreferences: {
                theme: 'dark',
                animations: true,
                autoStart: false,
                saveResults: true
            },
            locationData: {
                selectedLocation: null,
                lastSearchQuery: '',
                recentLocations: []
            },
            speedTestData: {
                lastResults: null,
                isRunning: false,
                history: []
            }
        };

        // Component instances
        this.components = {
            speedTest: null,
            locationSearch: null,
            ispCards: null,
            modal: null
        };

        // Mobile-specific instances
        this.touchGestureHandler = null;
        this.pullToRefresh = null;

        // DOM elements
        this.elements = {};

        // Event handlers
        this.boundHandlers = {
            hashChange: this.handleHashChange.bind(this),
            beforeUnload: this.handleBeforeUnload.bind(this),
            visibilityChange: this.handleVisibilityChange.bind(this)
        };

        // Error handling and loading state management
        this.errorHandling = {
            globalLoadingId: null,
            componentLoadingStates: new Map(),
            formValidators: new Map()
        };

        this.init();
    }

    init() {
        // Wrap initialization in error boundary
        try {
            // Wait for DOM to be ready
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.onDOMReady());
            } else {
                this.onDOMReady();
            }
        } catch (error) {
            this.handleCriticalError('Application Initialization Failed', error);
        }
    }

    onDOMReady() {
        console.log('ISPBench Frontend Kiro - Modern UI Loaded');
        
        // Load user preferences and state
        this.loadApplicationState();
        
        // Remove loading screen
        this.removeLoadingScreen();
        
        // Initialize application
        this.initializeApplication();
    }

    /**
     * Load application state from localStorage
     */
    loadApplicationState() {
        try {
            const savedPreferences = storage.get('userPreferences');
            if (savedPreferences) {
                this.state.userPreferences = { ...this.state.userPreferences, ...savedPreferences };
            }

            const savedLocationData = storage.get('locationData');
            if (savedLocationData) {
                this.state.locationData = { ...this.state.locationData, ...savedLocationData };
            }

            const savedSpeedTestHistory = storage.get('speedTestHistory');
            if (savedSpeedTestHistory) {
                this.state.speedTestData.history = savedSpeedTestHistory;
            }

            console.log('Application state loaded from storage');
        } catch (error) {
            console.warn('Failed to load application state:', error);
        }
    }

    /**
     * Save application state to localStorage
     */
    saveApplicationState() {
        try {
            storage.set('userPreferences', this.state.userPreferences);
            storage.set('locationData', this.state.locationData);
            storage.set('speedTestHistory', this.state.speedTestData.history);
            console.log('Application state saved to storage');
        } catch (error) {
            console.warn('Failed to save application state:', error);
        }
    }

    /**
     * Remove loading screen with smooth animation
     */
    removeLoadingScreen() {
        const loadingScreen = document.querySelector('.loading-screen');
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => {
                loadingScreen.remove();
            }, 300);
        }
    }

    /**
     * Initialize the complete application
     */
    initializeApplication() {
        // Set up asset mapping for imageLoader
        this.setupAssetMapping();
        
        // Preload critical images
        this.preloadCriticalAssets();
        
        // Create application structure
        this.createApplicationStructure();
        
        // Initialize accessibility features
        this.initializeAccessibility();
        
        // Initialize routing
        this.initializeRouting();
        
        // Initialize components
        this.initializeComponents();
        
        // Initialize mobile-specific features
        this.initializeMobileFeatures();
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Navigate to initial route
        this.navigateToInitialRoute();
        
        console.log('Application fully initialized');
    }

    /**
     * Set up asset mapping for imageLoader
     */
    setupAssetMapping() {
        const assetMap = {
            'speedcon-logo.png': speedconLogoUrl,
            'speedcon.png': speedconUrl,
            'mtn.svg': mtnLogoUrl,
            'airtel.svg': airtelLogoUrl,
            'glo.svg': gloLogoUrl,
            '9mobile.svg': nineMobileLogoUrl,
            'info.svg': infoLogoUrl
        };
        
        imageLoader.setAssetMap(assetMap);
        console.log('Asset mapping configured');
    }

    /**
     * Preload critical images for better performance
     */
    preloadCriticalAssets() {
        const criticalImages = [
            speedconLogoUrl,
            speedconUrl,
            mtnLogoUrl,
            airtelLogoUrl
        ];
        
        imageLoader.preloadImages(criticalImages);
        console.log('Critical assets preloaded');
    }

    /**
     * Create the main application structure
     */
    createApplicationStructure() {
        const appContainer = document.getElementById('app');
        if (!appContainer) return;

        // The HTML template already has the structure, just update the logo src
        this.updateLogoSources();
        
        // Store DOM element references
        this.elements = {
            app: appContainer,
            header: document.querySelector('header[role="banner"]'),
            main: document.querySelector('main[role="main"]'),
            speedTestPage: document.getElementById('speed-test-page'),
            locationSearchPage: document.getElementById('location-search-page'),
            speedTestContainer: document.getElementById('speed-test-container'),
            locationSearchContainer: document.getElementById('location-search-container'),
            announcements: document.getElementById('announcements')
        };
    }

    /**
     * Update logo sources with webpack URLs
     */
    updateLogoSources() {
        const logoElements = document.querySelectorAll('.logo');
        logoElements.forEach(logo => {
            logo.src = speedconLogoUrl;
        });
    }

    /**
     * Initialize accessibility features
     */
    initializeAccessibility() {
        // Detect keyboard usage and add class for enhanced focus indicators
        this.setupKeyboardDetection();
        
        // Set up keyboard navigation for main navigation
        this.setupNavigationKeyboard();
        
        // Run accessibility check in development
        if (process.env.NODE_ENV === 'development') {
            setTimeout(() => {
                const issues = AccessibilityChecker.checkAccessibility();
                AccessibilityChecker.logIssues(issues);
            }, 1000);
        }
        
        // Announce application ready to screen readers
        setTimeout(() => {
            screenReader.announce('ISPBench application loaded and ready to use.');
        }, 500);
        
        console.log('Accessibility features initialized');
    }

    /**
     * Set up keyboard usage detection
     */
    setupKeyboardDetection() {
        let isUsingKeyboard = false;
        
        // Detect keyboard usage
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Tab') {
                isUsingKeyboard = true;
                document.body.classList.add('keyboard-user');
            }
        });
        
        // Detect mouse usage
        document.addEventListener('mousedown', () => {
            if (isUsingKeyboard) {
                isUsingKeyboard = false;
                document.body.classList.remove('keyboard-user');
            }
        });
        
        // Detect touch usage
        document.addEventListener('touchstart', () => {
            if (isUsingKeyboard) {
                isUsingKeyboard = false;
                document.body.classList.remove('keyboard-user');
            }
        });
    }

    /**
     * Set up keyboard navigation for main navigation
     */
    setupNavigationKeyboard() {
        const navButtons = document.querySelectorAll('.nav-button');
        if (navButtons.length > 0) {
            keyboardNavigator.registerGroup('main-nav', Array.from(navButtons), {
                orientation: 'horizontal',
                wrap: true,
                activateOnFocus: false
            });
        }
    }

    /**
     * Initialize routing system
     */
    initializeRouting() {
        // Set initial route from hash or default
        const hash = window.location.hash.slice(1);
        if (hash && ['speedtest', 'location'].includes(hash)) {
            this.state.currentView = hash;
        }

        // Update hash to match current view
        this.updateHash();
    }

    /**
     * Initialize all components with lazy loading
     */
    async initializeComponents() {
        // Initialize performance monitoring
        await this.initializePerformanceMonitoring();
        
        // Initialize image optimization
        this.initializeImageOptimization();
        
        // Load components lazily
        await this.loadComponents();
        
        // Initialize components
        this.initializeSpeedTest();
        this.initializeLocationSearch();
        this.initializeISPCards();
        this.initializeModal();
        
        // Preload components that might be needed soon
        this.preloadComponents();
        
        console.log('All components initialized with lazy loading');
    }

    /**
     * Initialize performance monitoring
     */
    async initializePerformanceMonitoring() {
        if (process.env.NODE_ENV === 'development') {
            try {
                const performanceMonitor = await lazyLoader.loadUtility('performanceMonitor');
                if (performanceMonitor) {
                    performanceMonitor.markStart('app-initialization');
                    this.performanceMonitor = performanceMonitor;
                }
            } catch (error) {
                console.warn('Performance monitoring not available:', error);
            }
        }
    }

    /**
     * Initialize image optimization
     */
    initializeImageOptimization() {
        // Setup lazy loading for images
        imageOptimizer.setupLazyLoading('img[data-src]', {
            rootMargin: '50px',
            threshold: 0.1,
            fadeIn: true
        });

        // Optimize existing images
        imageOptimizer.optimizeExistingImages();

        // Preload critical images
        const criticalImages = [
            speedconLogoUrl,
            speedconUrl
        ];
        imageOptimizer.preloadImages(criticalImages, { priority: 'high' });
    }

    /**
     * Load components dynamically
     */
    async loadComponents() {
        try {
            // Load all components in parallel
            const [speedTestModule, locationSearchModule, ispCardsModule, modalModule] = await Promise.all([
                lazyLoader.loadComponent('SpeedTest'),
                lazyLoader.loadComponent('LocationSearch'),
                lazyLoader.loadComponent('ISPCards'),
                lazyLoader.loadComponent('Modal')
            ]);

            // Assign to global variables
            SpeedTest = speedTestModule;
            LocationSearch = locationSearchModule;
            ISPCards = ispCardsModule;
            Modal = modalModule;

            console.log('Components loaded successfully');
        } catch (error) {
            console.error('Failed to load components:', error);
            throw error;
        }
    }

    /**
     * Preload components that might be needed soon
     */
    async preloadComponents() {
        // Preload utilities based on context
        await lazyLoader.preloadUtilitiesBasedOnContext();
        
        // Preload components for the non-active view
        const componentsToPreload = [];
        if (this.state.currentView === 'speedtest') {
            // If on speed test page, preload location search related components
            componentsToPreload.push('LocationSearch', 'ISPCards');
        } else {
            // If on location page, preload speed test component
            componentsToPreload.push('SpeedTest');
        }

        try {
            await lazyLoader.preloadComponents(componentsToPreload);
        } catch (error) {
            console.warn('Failed to preload some components:', error);
        }
    }

    /**
     * Initialize SpeedTest component
     */
    initializeSpeedTest() {
        const container = document.getElementById('speed-test-container');
        if (!container) return;

        try {
            this.components.speedTest = new SpeedTest(container, {
                onTestStart: () => {
                    this.state.speedTestData.isRunning = true;
                    this.saveApplicationState();
                },
                onTestComplete: (results) => {
                    this.state.speedTestData.isRunning = false;
                    this.state.speedTestData.lastResults = results;
                    this.state.speedTestData.history.unshift({
                        ...results,
                        timestamp: Date.now()
                    });
                    
                    // Keep only last 10 results
                    if (this.state.speedTestData.history.length > 10) {
                        this.state.speedTestData.history = this.state.speedTestData.history.slice(0, 10);
                    }
                    
                    this.saveApplicationState();
                },
                onError: (error) => {
                    this.state.speedTestData.isRunning = false;
                    
                    // Report error through error boundary
                    errorBoundary.reportError({
                        type: ErrorTypes.JAVASCRIPT,
                        message: error.message || 'Speed test failed',
                        error: error,
                        severity: ErrorSeverity.HIGH,
                        context: 'SpeedTest Component'
                    });
                    
                    this.showErrorModal('Speed Test Error', error.message);
                    this.saveApplicationState();
                }
            });
            
            console.log('SpeedTest component initialized');
        } catch (error) {
            console.error('Failed to initialize SpeedTest component:', error);
            errorBoundary.reportError({
                type: ErrorTypes.JAVASCRIPT,
                message: 'Failed to initialize SpeedTest component',
                error: error,
                severity: ErrorSeverity.HIGH,
                context: 'Component Initialization'
            });
            
            // Show fallback UI for speed test
            fallback.showComponent(container, 'speed-test', {
                title: 'Speed Test Unavailable',
                message: 'The speed test component failed to load. Please refresh the page to try again.',
                showRetry: true
            });
        }
    }

    /**
     * Initialize LocationSearch component
     */
    initializeLocationSearch() {
        const container = document.getElementById('location-search-container');
        if (!container) return;

        try {
            this.components.locationSearch = new LocationSearch(container, {
                placeholder: 'Search for a FUTA location (e.g. SEET, SAAT, SOC)',
                showCoordinates: true,
                initialValue: this.state.locationData.lastSearchQuery,
                onLocationSelect: (location, speedData) => {
                    this.handleLocationSelect(location, speedData);
                },
                onError: (error, location) => {
                    console.error('LocationSearch error:', error, location);
                    
                    // Report error through error boundary
                    errorBoundary.reportError({
                        type: ErrorTypes.NETWORK,
                        message: error.message || 'Location search failed',
                        error: error,
                        severity: ErrorSeverity.MEDIUM,
                        context: 'LocationSearch Component'
                    });
                    
                    this.showErrorModal('Location Search Error', error.message || 'Failed to search locations');
                },
                onLoadingStart: () => {
                    console.log('LocationSearch loading started');
                    this.showPageSpinner();
                },
                onLoadingEnd: () => {
                    console.log('LocationSearch loading ended');
                    this.hidePageSpinner();
                }
            });
            
            console.log('LocationSearch component initialized');
        } catch (error) {
            console.error('Failed to initialize LocationSearch component:', error);
            errorBoundary.reportError({
                type: ErrorTypes.JAVASCRIPT,
                message: 'Failed to initialize LocationSearch component',
                error: error,
                severity: ErrorSeverity.HIGH,
                context: 'Component Initialization'
            });
            
            // Show fallback UI for location search
            fallback.showComponent(container, 'location-search', {
                title: 'Location Search Unavailable',
                message: 'The location search component failed to load. Please refresh the page to try again.',
                showRetry: true
            });
        }
    }

    /**
     * Initialize ISPCards component
     */
    initializeISPCards() {
        const container = document.getElementById('isp-cards-container');
        console.log('App: Initializing ISPCards with container:', container);
        
        if (!container) {
            console.error('App: ISP cards container not found!');
            return;
        }

        try {
            this.components.ispCards = new ISPCards(container, {
                onCardClick: (ispData) => {
                    console.log('ISP card clicked:', ispData);
                },
                onError: (error) => {
                    console.error('ISPCards error:', error);
                    this.showErrorModal('ISP Data Error', error.message || 'Failed to load ISP data');
                },
                onLoadingStart: () => {
                    console.log('ISPCards loading started');
                },
                onLoadingEnd: () => {
                    console.log('ISPCards loading ended');
                }
            });
            
            console.log('App: ISPCards component initialized successfully');
        } catch (error) {
            console.error('App: Failed to initialize ISPCards component:', error);
        }
    }

    /**
     * Initialize Modal component
     */
    initializeModal() {
        this.components.modal = new Modal({
            backdrop: true,
            keyboard: true,
            focus: true,
            closeOnBackdrop: true,
            closeOnEscape: true
        });
        
        console.log('Modal component initialized');
    }

    /**
     * Initialize mobile-specific features
     */
    initializeMobileFeatures() {
        // Initialize touch gesture handler
        this.initializeTouchGestures();
        
        // Initialize pull-to-refresh for location page
        this.initializePullToRefresh();
        
        // Register service worker
        this.registerServiceWorker();
        
        console.log('Mobile features initialized');
    }

    /**
     * Initialize touch gesture handling
     */
    initializeTouchGestures() {
        this.touchGestureHandler = new TouchGestureHandler();
        this.touchGestureHandler.init();

        // Add swipe navigation between pages
        this.touchGestureHandler.on('swipeLeft', () => {
            if (this.state.currentView === 'speedtest') {
                this.navigateTo('location');
            }
        });

        this.touchGestureHandler.on('swipeRight', () => {
            if (this.state.currentView === 'location') {
                this.navigateTo('speedtest');
            }
        });

        console.log('Touch gestures initialized');
    }

    /**
     * Initialize pull-to-refresh functionality
     */
    initializePullToRefresh() {
        const locationContainer = document.getElementById('location-search-container');
        if (locationContainer) {
            this.pullToRefresh = new PullToRefresh(locationContainer, {
                threshold: 80,
                onRefresh: async () => {
                    console.log('Pull-to-refresh triggered');
                    
                    // Refresh location data if LocationSearch component is available
                    if (this.components.locationSearch && typeof this.components.locationSearch.refreshData === 'function') {
                        await this.components.locationSearch.refreshData();
                    }
                    
                    // Refresh ISP cards data if available
                    if (this.components.ispCards && typeof this.components.ispCards.refreshData === 'function') {
                        await this.components.ispCards.refreshData();
                    }
                    
                    // Small delay to show the refresh animation
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    
                    console.log('Pull-to-refresh completed');
                },
                refreshText: 'Pull to refresh location data',
                releaseText: 'Release to refresh',
                refreshingText: 'Refreshing location data...'
            });
        }

        console.log('Pull-to-refresh initialized');
    }

    /**
     * Register service worker for offline functionality
     */
    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.register('/sw.js', {
                    scope: '/'
                });

                console.log('Service Worker registered successfully:', registration);

                // Handle service worker updates
                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    if (newWorker) {
                        newWorker.addEventListener('statechange', () => {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                // New service worker is available
                                this.showUpdateAvailableNotification();
                            }
                        });
                    }
                });

                // Listen for messages from service worker
                navigator.serviceWorker.addEventListener('message', (event) => {
                    console.log('Message from service worker:', event.data);
                    
                    if (event.data && event.data.type === 'CACHE_UPDATED') {
                        console.log('Cache updated by service worker');
                    }
                });

            } catch (error) {
                console.error('Service Worker registration failed:', error);
            }
        } else {
            console.log('Service Worker not supported');
        }
    }

    /**
     * Show notification when app update is available
     */
    showUpdateAvailableNotification() {
        if (this.components.modal) {
            this.components.modal.setContent(`
                <div class="modal-header">
                    <h3>App Update Available</h3>
                </div>
                <div class="modal-body">
                    <p>A new version of the app is available. Would you like to update now?</p>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" onclick="this.closest('.modal').querySelector('.modal-close').click()">
                        Later
                    </button>
                    <button class="btn btn-primary" onclick="window.location.reload()">
                        Update Now
                    </button>
                </div>
            `);
            this.components.modal.show();
        }
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Navigation click handlers - using the new nav-button class
        const navButtons = document.querySelectorAll('.nav-button');
        navButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const page = e.currentTarget.dataset.page;
                if (page) {
                    // Convert page names to route names
                    const route = page === 'speed-test' ? 'speedtest' : 'location';
                    this.navigateTo(route);
                }
            });
        });

        // Browser navigation
        window.addEventListener('hashchange', this.boundHandlers.hashChange);
        window.addEventListener('beforeunload', this.boundHandlers.beforeUnload);
        document.addEventListener('visibilitychange', this.boundHandlers.visibilityChange);

        console.log('Event listeners set up');
    }

    /**
     * Navigate to initial route
     */
    navigateToInitialRoute() {
        this.showView(this.state.currentView);
    }

    /**
     * Handle hash change events
     */
    handleHashChange() {
        const hash = window.location.hash.slice(1);
        if (hash && ['speedtest', 'location'].includes(hash)) {
            this.navigateTo(hash, false); // Don't update hash since it's already changed
        }
    }

    /**
     * Handle before unload to save state
     */
    handleBeforeUnload() {
        this.saveApplicationState();
    }

    /**
     * Handle visibility change to pause/resume operations
     */
    handleVisibilityChange() {
        if (document.hidden) {
            // Page is hidden, pause any running operations
            if (this.state.speedTestData.isRunning && this.components.speedTest) {
                console.log('Page hidden, pausing speed test');
            }
        } else {
            // Page is visible again
            console.log('Page visible again');
        }
    }

    /**
     * Navigate to a specific route
     */
    navigateTo(route, updateHash = true) {
        if (!['speedtest', 'location'].includes(route)) {
            console.warn('Invalid route:', route);
            return;
        }

        if (this.state.currentView === route) {
            return; // Already on this route
        }

        const previousView = this.state.currentView;
        this.state.currentView = route;
        
        if (updateHash) {
            this.updateHash();
        }
        
        this.showView(route);
        this.updateNavigation(route);
        
        // Announce navigation to screen readers
        const routeNames = {
            'speedtest': 'Speed Test',
            'location': 'ISP Comparison'
        };
        screenReader.announce(`Navigated to ${routeNames[route]} page.`);
        
        console.log('Navigated to:', route);
    }

    /**
     * Update browser hash
     */
    updateHash() {
        const newHash = `#${this.state.currentView}`;
        if (window.location.hash !== newHash) {
            window.location.hash = newHash;
        }
    }

    /**
     * Show the specified view
     */
    showView(viewName) {
        // Hide all page sections
        const pages = document.querySelectorAll('.page-section');
        pages.forEach(page => {
            page.style.display = 'none';
        });

        // Show the target page section
        const targetPageId = viewName === 'speedtest' ? 'speed-test-page' : 'location-search-page';
        const targetPage = document.getElementById(targetPageId);
        if (targetPage) {
            targetPage.style.display = 'flex';
        }

        // Trigger view-specific actions
        this.onViewChange(viewName);
    }

    /**
     * Update navigation active state
     */
    updateNavigation(activeRoute) {
        const navButtons = document.querySelectorAll('.nav-button');
        navButtons.forEach(button => {
            const page = button.dataset.page;
            const route = page === 'speed-test' ? 'speedtest' : 'location';
            
            if (route === activeRoute) {
                button.setAttribute('aria-current', 'page');
            } else {
                button.removeAttribute('aria-current');
            }
        });
    }

    /**
     * Handle view change events
     */
    onViewChange(viewName) {
        switch (viewName) {
            case 'speedtest':
                // Ensure speed test component is ready
                if (this.components.speedTest) {
                    // Optionally auto-start if preference is set
                    if (this.state.userPreferences.autoStart && !this.state.speedTestData.isRunning) {
                        setTimeout(() => {
                            if (this.components.speedTest.startTest) {
                                this.components.speedTest.startTest();
                            }
                        }, 1000);
                    }
                }
                break;
                
            case 'location':
                // Focus on location search if available
                if (this.components.locationSearch) {
                    setTimeout(() => {
                        const searchInput = document.querySelector('#location-search-container input');
                        if (searchInput) {
                            searchInput.focus();
                        }
                    }, 100);
                }
                break;
        }
    }

    /**
     * Handle location selection from LocationSearch component
     */
    handleLocationSelect(location, speedData) {
        console.log('App: handleLocationSelect called with:', { location, speedData });
        
        // Update application state
        this.state.locationData.selectedLocation = location;
        this.state.locationData.lastSearchQuery = location.name;
        
        // Add to recent locations (avoid duplicates)
        const recentLocations = this.state.locationData.recentLocations.filter(
            recent => recent.name !== location.name
        );
        recentLocations.unshift(location);
        this.state.locationData.recentLocations = recentLocations.slice(0, 5); // Keep only 5 recent

        // Load ISP cards data for the selected location
        console.log('App: ISPCards component available:', !!this.components.ispCards);
        if (this.components.ispCards && location) {
            console.log('App: Calling displayData on ISPCards with:', { speedData, location });
            try {
                this.components.ispCards.displayData(speedData, location);
                console.log('App: displayData call completed successfully');
            } catch (error) {
                console.error('App: Error calling displayData:', error);
            }
        } else {
            console.warn('App: ISPCards component not available or location missing');
        }

        // Save state
        this.saveApplicationState();

        console.log('App: Location selected and state updated:', location);
    }

    /**
     * Show error modal
     */
    showErrorModal(title, message) {
        if (this.components.modal) {
            this.components.modal.setContent(`
                <div class="modal-header">
                    <h3>${title}</h3>
                </div>
                <div class="modal-body">
                    <p>${message}</p>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="this.closest('.modal').querySelector('.modal-close').click()">
                        OK
                    </button>
                </div>
            `);
            this.components.modal.show();
        } else {
            // Fallback to alert if modal is not available
            alert(`${title}: ${message}`);
        }
    }

    /**
     * Show page-level spinner
     */
    showPageSpinner() {
        // Remove any existing spinner
        this.hidePageSpinner();
        
        const spinner = document.createElement('div');
        spinner.id = 'page-spinner';
        spinner.className = 'page-spinner-overlay';
        spinner.innerHTML = `
            <div class="page-spinner">
                <div class="spinner-circle"></div>
                <div class="spinner-text">Loading ISP data...</div>
            </div>
        `;
        
        document.body.appendChild(spinner);
        
        // Add CSS if not already present
        if (!document.getElementById('page-spinner-styles')) {
            const styles = document.createElement('style');
            styles.id = 'page-spinner-styles';
            styles.textContent = `
                .page-spinner-overlay {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.5);
                    backdrop-filter: blur(4px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 9999;
                    opacity: 0;
                    animation: fadeIn 0.3s ease-out forwards;
                }
                
                .page-spinner {
                    background: var(--bg-card);
                    border-radius: var(--radius-xl);
                    padding: var(--space-8);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: var(--space-4);
                    box-shadow: var(--shadow-xl);
                    border: 1px solid var(--bg-tertiary);
                }
                
                .spinner-circle {
                    width: 40px;
                    height: 40px;
                    border: 3px solid var(--bg-tertiary);
                    border-top: 3px solid var(--primary-green);
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                }
                
                .spinner-text {
                    color: var(--text-primary);
                    font-size: var(--text-base);
                    font-weight: var(--font-medium);
                }
                
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(styles);
        }
    }

    /**
     * Hide page-level spinner
     */
    hidePageSpinner() {
        const spinner = document.getElementById('page-spinner');
        if (spinner) {
            spinner.style.opacity = '0';
            setTimeout(() => {
                spinner.remove();
            }, 300);
        }
    }

    /**
     * Show info modal
     */
    showInfoModal(title, message) {
        if (this.components.modal) {
            this.components.modal.setContent(`
                <div class="modal-header">
                    <h3>${title}</h3>
                </div>
                <div class="modal-body">
                    <p>${message}</p>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="this.closest('.modal').querySelector('.modal-close').click()">
                        OK
                    </button>
                </div>
            `);
            this.components.modal.show();
        }
    }

    /**
     * Update user preferences
     */
    updatePreferences(newPreferences) {
        this.state.userPreferences = { ...this.state.userPreferences, ...newPreferences };
        this.saveApplicationState();
        
        // Apply preferences immediately
        this.applyPreferences();
        
        console.log('Preferences updated:', this.state.userPreferences);
    }

    /**
     * Apply current preferences to the application
     */
    applyPreferences() {
        const { theme, animations } = this.state.userPreferences;
        
        // Apply theme
        document.documentElement.setAttribute('data-theme', theme);
        
        // Apply animation preferences
        if (!animations) {
            document.documentElement.style.setProperty('--animation-duration', '0ms');
        } else {
            document.documentElement.style.removeProperty('--animation-duration');
        }
    }

    /**
     * Get current application state (for debugging)
     */
    getState() {
        return { ...this.state };
    }

    /**
     * Handle critical application errors
     */
    handleCriticalError(title, error) {
        console.error('Critical application error:', error);
        
        errorBoundary.reportError({
            type: ErrorTypes.JAVASCRIPT,
            message: error.message || title,
            error: error,
            severity: ErrorSeverity.CRITICAL,
            context: 'Application Critical Error'
        });

        // Show fallback UI for critical errors
        fallback.showComponent(document.body, 'application', {
            title: title,
            message: 'A critical error occurred. Please refresh the page to continue.',
            showRetry: true,
            alternativeAction: () => {
                window.location.reload();
            }
        });
    }

    /**
     * Show loading state for component
     */
    showComponentLoading(componentName, container, message = 'Loading...') {
        const loadingId = loading.spinner(container, message);
        this.errorHandling.componentLoadingStates.set(componentName, loadingId);
        return loadingId;
    }

    /**
     * Hide loading state for component
     */
    hideComponentLoading(componentName) {
        const loadingId = this.errorHandling.componentLoadingStates.get(componentName);
        if (loadingId) {
            loading.hide(loadingId);
            this.errorHandling.componentLoadingStates.delete(componentName);
        }
    }

    /**
     * Show global loading overlay
     */
    showGlobalLoading(message = 'Loading application...') {
        if (!this.errorHandling.globalLoadingId) {
            this.errorHandling.globalLoadingId = loading.overlay({
                message: message,
                dismissible: false
            });
        }
        return this.errorHandling.globalLoadingId;
    }

    /**
     * Hide global loading overlay
     */
    hideGlobalLoading() {
        if (this.errorHandling.globalLoadingId) {
            loading.hideOverlay();
            this.errorHandling.globalLoadingId = null;
        }
    }

    /**
     * Create form validator for a form
     */
    createFormValidator(formSelector, options = {}) {
        try {
            const validator = new FormValidator(formSelector, {
                onSubmit: (formData, form) => {
                    console.log('Form submitted:', formData);
                },
                onValidationChange: (state) => {
                    console.log('Form validation state changed:', state);
                },
                ...options
            });

            this.errorHandling.formValidators.set(formSelector, validator);
            return validator;
        } catch (error) {
            console.error('Failed to create form validator:', error);
            errorBoundary.reportError({
                type: ErrorTypes.JAVASCRIPT,
                message: `Failed to create form validator for ${formSelector}`,
                error: error,
                severity: ErrorSeverity.MEDIUM,
                context: 'Form Validation Setup'
            });
            return null;
        }
    }

    /**
     * Handle network errors with retry mechanism
     */
    async handleNetworkRequest(requestFn, options = {}) {
        const config = {
            maxRetries: 3,
            retryDelay: 1000,
            onRetry: null,
            onError: null,
            ...options
        };

        let lastError = null;
        
        for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
            try {
                return await requestFn();
            } catch (error) {
                lastError = error;
                
                // Report error
                errorBoundary.reportError({
                    type: ErrorTypes.NETWORK,
                    message: `Network request failed (attempt ${attempt}/${config.maxRetries}): ${error.message}`,
                    error: error,
                    severity: attempt === config.maxRetries ? ErrorSeverity.HIGH : ErrorSeverity.MEDIUM,
                    context: 'Network Request Handler'
                });

                // If this is the last attempt, don't retry
                if (attempt === config.maxRetries) {
                    if (config.onError) {
                        config.onError(error, attempt);
                    }
                    throw error;
                }

                // Call retry callback if provided
                if (config.onRetry) {
                    config.onRetry(error, attempt);
                }

                // Wait before retrying with exponential backoff
                const delay = config.retryDelay * Math.pow(2, attempt - 1);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }

        throw lastError;
    }

    /**
     * Wrap async operations with error handling and loading states
     */
    async withErrorHandling(operation, options = {}) {
        const config = {
            showLoading: false,
            loadingMessage: 'Processing...',
            componentName: null,
            container: null,
            onError: null,
            onSuccess: null,
            ...options
        };

        let loadingId = null;

        try {
            // Show loading state if requested
            if (config.showLoading) {
                if (config.container) {
                    loadingId = this.showComponentLoading(
                        config.componentName || 'operation',
                        config.container,
                        config.loadingMessage
                    );
                } else {
                    loadingId = this.showGlobalLoading(config.loadingMessage);
                }
            }

            // Execute the operation
            const result = await operation();

            // Call success callback if provided
            if (config.onSuccess) {
                config.onSuccess(result);
            }

            return result;

        } catch (error) {
            // Report error
            errorBoundary.reportError({
                type: ErrorTypes.JAVASCRIPT,
                message: error.message || 'Operation failed',
                error: error,
                severity: ErrorSeverity.MEDIUM,
                context: config.componentName || 'Async Operation'
            });

            // Call error callback if provided
            if (config.onError) {
                config.onError(error);
            } else {
                // Default error handling - show modal
                this.showErrorModal('Operation Failed', error.message || 'An unexpected error occurred');
            }

            throw error;

        } finally {
            // Hide loading state
            if (loadingId) {
                if (config.container) {
                    this.hideComponentLoading(config.componentName || 'operation');
                } else {
                    this.hideGlobalLoading();
                }
            }
        }
    }

    /**
     * Clean up resources when the application is destroyed
     */
    destroy() {
        // Remove event listeners
        window.removeEventListener('hashchange', this.boundHandlers.hashChange);
        window.removeEventListener('beforeunload', this.boundHandlers.beforeUnload);
        document.removeEventListener('visibilitychange', this.boundHandlers.visibilityChange);

        // Clean up components
        Object.values(this.components).forEach(component => {
            if (component && typeof component.destroy === 'function') {
                component.destroy();
            }
        });

        // Clean up mobile-specific features
        if (this.touchGestureHandler) {
            this.touchGestureHandler.destroy();
        }
        
        if (this.pullToRefresh) {
            this.pullToRefresh.destroy();
        }

        // Clean up error handling resources
        if (this.errorHandling.globalLoadingId) {
            loading.hideOverlay();
        }

        // Clean up component loading states
        this.errorHandling.componentLoadingStates.forEach((loadingId, componentName) => {
            loading.hide(loadingId);
        });
        this.errorHandling.componentLoadingStates.clear();

        // Clean up form validators
        this.errorHandling.formValidators.forEach((validator, formSelector) => {
            if (validator && typeof validator.destroy === 'function') {
                validator.destroy();
            }
        });
        this.errorHandling.formValidators.clear();

        // Clean up global error boundary
        if (globalErrorBoundary && typeof globalErrorBoundary.clearErrorHistory === 'function') {
            globalErrorBoundary.clearErrorHistory();
        }

        // Save final state
        this.saveApplicationState();

        console.log('Application destroyed and cleaned up');
    }
}

// Initialize the application
new App();