# Frontend-Kiro

Modern, sleek frontend redesign for ISPBench - the ISP benchmarking application. Built with performance, accessibility, and user experience as top priorities.

## ✨ Features

### 🎨 Modern Design System
- **Sleek Interface**: Contemporary UI with smooth animations and transitions
- **Responsive Design**: Mobile-first approach with seamless desktop experience
- **Dark Theme**: Modern dark theme with carefully chosen color palette
- **Typography**: Inter font family with optimized font loading

### 🚀 Performance Optimized
- **Code Splitting**: Automatic bundle splitting for optimal loading
- **Lazy Loading**: Components and images loaded on demand
- **Service Worker**: Offline functionality and intelligent caching
- **Bundle Analysis**: Built-in performance monitoring and optimization

### ♿ Accessibility First
- **WCAG 2.1 AA Compliant**: Full accessibility support
- **Keyboard Navigation**: Complete keyboard accessibility
- **Screen Reader Support**: Proper ARIA labels and semantic HTML
- **Focus Management**: Visible focus indicators and logical tab order

### 📱 Mobile Experience
- **Touch Optimized**: Gesture support and touch-friendly interactions
- **Progressive Web App**: App-like experience on mobile devices
- **Responsive Gauges**: Adaptive speed test visualizations
- **Mobile Navigation**: Optimized navigation patterns

### 🔧 Developer Experience
- **Modern Tooling**: Webpack 5, ES2020+, and modern development workflow
- **Hot Reload**: Instant updates during development
- **Testing Suite**: Comprehensive unit and integration tests
- **Type Safety**: JSDoc annotations for better code documentation

## 🏗️ Architecture

### Component Structure
```
src/
├── css/                          # Modular CSS architecture
│   ├── base/                     # Foundation (reset, typography, variables)
│   ├── components/               # Component-specific styles
│   └── layout/                   # Layout and grid systems
├── js/
│   ├── components/               # UI Components
│   │   ├── SpeedTest.js          # Enhanced speed test interface
│   │   ├── LocationSearch.js     # Location search with autocomplete
│   │   ├── ISPCards.js           # ISP comparison cards
│   │   └── Modal.js              # Accessible modal system
│   ├── utils/                    # Utility modules
│   │   ├── api.js                # API communication with retry logic
│   │   ├── animations.js         # Smooth animation system
│   │   ├── helpers.js            # DOM manipulation and formatting
│   │   └── accessibility.js      # Accessibility utilities
│   └── app.js                    # Main application controller
└── assets/                       # Optimized static assets
```

### Key Components

#### 🎯 SpeedTest Component
- Real-time animated gauges for download/upload speeds
- Enhanced visual feedback during test phases
- ISP information extraction and display
- Responsive gauge sizing for all devices

#### 🔍 LocationSearch Component
- Autocomplete with smooth dropdown animations
- Beta location validation and detection
- Loading states with skeleton screens
- Keyboard navigation support

#### 📊 ISPCards Component
- Modern card-based ISP speed comparisons
- Progressive data loading with shimmer effects
- Responsive grid layout
- Empty state handling

#### 🪟 Modal System
- Focus management and keyboard navigation
- Smooth enter/exit animations with backdrop blur
- ARIA compliance for screen readers
- Mobile-optimized bottom sheet variant

## 🚀 Getting Started

### Prerequisites
- **Node.js** 18+ and **npm** 8+
- Modern browser with ES2020+ support
- **Docker** (optional, for containerized deployment)

### Quick Start
```bash
# Clone and install
git clone <repository-url>
cd frontend-kiro
npm install

# Start development server
npm run dev
# Opens http://localhost:8889

# Build for production
npm run build

# Run tests
npm test
```

### Available Scripts
```bash
npm run dev              # Development server with hot reload
npm run build            # Production build with optimizations
npm run build:analyze    # Build with bundle size analysis
npm run test             # Run unit tests
npm run test:watch       # Tests in watch mode
npm run test:coverage    # Tests with coverage report
npm run lighthouse       # Performance audit
npm run perf:monitor     # Performance monitoring
```

## 🧪 Testing

### Test Coverage
- **Unit Tests**: Component functionality and utilities
- **Integration Tests**: API communication and user flows
- **Performance Tests**: Bundle size and loading performance
- **Accessibility Tests**: WCAG compliance and screen reader support

### Running Tests
```bash
# All tests
npm test

# Integration tests
node test-backend-integration.js
node test-core-functionality.js

# Performance audit
npm run lighthouse
```

## 📦 Deployment

### Production Build
```bash
npm run build
```

Creates optimized assets in `dist/`:
- Minified JavaScript bundles with code splitting
- Optimized CSS with vendor prefixes
- Compressed images and assets
- Service worker for offline support

### Deployment Options

#### 🐳 Docker (Recommended)
```bash
docker build -t ispbench-frontend-kiro .
docker run -d -p 80:80 ispbench-frontend-kiro
```

#### 🌐 Static Hosting
Deploy `dist/` folder to any static hosting service:
- Netlify, Vercel, GitHub Pages
- AWS S3 + CloudFront
- Traditional web servers (Nginx, Apache)

#### ☁️ CDN Integration
Optimized for CDN deployment with:
- Proper cache headers
- Asset fingerprinting
- Compression support

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.

## 🔧 Configuration

### API Integration
The application integrates with the existing backend:
- **Base URL**: `https://api-production-473b.up.railway.app`
- **Health Check**: `/health`
- **Speed Data**: `/api/average-speed`
- **Telemetry**: `/speedtest/results/telemetry.php`

### Beta Locations
Configured for FUTA campus locations:
- School of Engineering and Engineering Technology (SEET)
- School of Agriculture and Agricultural Engineering (SAAT)
- School of Computing (SOC)
- Test Hostel Location

## 📊 Performance

### Optimization Features
- **Bundle Splitting**: Automatic code splitting for optimal loading
- **Tree Shaking**: Removes unused code from bundles
- **Image Optimization**: WebP/AVIF support with fallbacks
- **CSS Optimization**: Critical CSS inlining and minification
- **Service Worker**: Intelligent caching and offline support

### Performance Metrics
- **First Contentful Paint**: < 1.5s
- **Largest Contentful Paint**: < 2.5s
- **Cumulative Layout Shift**: < 0.1
- **First Input Delay**: < 100ms

## 🛠️ Development

### Code Style
- **ES2020+**: Modern JavaScript features
- **Modular CSS**: Component-based styling
- **JSDoc**: Comprehensive code documentation
- **Semantic HTML**: Accessible markup patterns

### Browser Support
- **Modern Browsers**: Chrome 90+, Firefox 88+, Safari 14+, Edge 90+
- **Mobile**: iOS Safari 14+, Chrome Mobile 90+
- **Progressive Enhancement**: Graceful degradation for older browsers

## 🤝 Contributing

### Development Workflow
1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Run the test suite
5. Submit a pull request

### Code Quality
- All code must pass ESLint checks
- Tests required for new features
- Accessibility compliance mandatory
- Performance impact assessment

## 📝 License

This project is licensed under the ISC License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

### Documentation
- [DEPLOYMENT.md](./DEPLOYMENT.md) - Deployment guide
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Technical architecture
- Inline code documentation with JSDoc

### Troubleshooting
- Check browser console for errors
- Verify API endpoint accessibility
- Review network connectivity
- Check CORS configuration

### Getting Help
- Review existing GitHub issues
- Check troubleshooting documentation
- Contact the development team

---

**Built with ❤️ for the ISPBench project**

*Last updated: August 2025*