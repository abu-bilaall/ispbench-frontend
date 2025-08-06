import path from 'path';
import { fileURLToPath } from 'url';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import webpack from 'webpack';
import CopyWebpackPlugin from 'copy-webpack-plugin';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const config = {
  entry: "./src/app.js",
  output: {
    filename: "[name].[contenthash].js",
    path: path.resolve(__dirname, "dist"),
    clean: true,
    assetModuleFilename: 'assets/[name].[contenthash][ext]'
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: "./src/template.html",
      title: "ISPBench - Modern ISP Benchmarking Tool",
      meta: {
        viewport: "width=device-width, initial-scale=1, shrink-to-fit=no",
        description: "Modern speed test application for measuring internet connection performance"
      }
    }),
    new webpack.DefinePlugin({
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
      'process.env.BUILD_TIME': JSON.stringify(new Date().toISOString()),
    }),
    new CopyWebpackPlugin({
      patterns: [
        {
          from: 'src/sw.js',
          to: 'sw.js',
        },
      ],
    }),
  ],
  module: {
    rules: [
      {
        test: /\.css$/i,
        use: ["style-loader", "css-loader"],
      },
      {
        test: /\.html$/i,
        loader: "html-loader",
      },
      {
        test: /\.(png|svg|jpg|jpeg|gif|webp)$/i,
        type: "asset/resource",
        generator: {
          filename: 'assets/images/[name].[contenthash][ext]'
        },
        parser: {
          dataUrlCondition: {
            maxSize: 8 * 1024, // 8kb - inline small images as data URLs
          },
        },
      },
      {
        test: /\.(woff|woff2|eot|ttf|otf)$/i,
        type: "asset/resource",
        generator: {
          filename: 'fonts/[name].[contenthash][ext]'
        }
      },
    ],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@css': path.resolve(__dirname, 'src/css'),
      '@js': path.resolve(__dirname, 'src/js'),
      '@assets': path.resolve(__dirname, 'assets')
    }
  },
  optimization: {
    splitChunks: {
      chunks: 'all',
      minSize: 20000,
      maxSize: 244000,
      maxAsyncRequests: 30,
      maxInitialRequests: 30,
      cacheGroups: {
        // Vendor libraries
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          chunks: 'all',
          priority: 10,
          reuseExistingChunk: true,
        },
        // Core application code
        common: {
          name: 'common',
          minChunks: 2,
          chunks: 'all',
          priority: 5,
          reuseExistingChunk: true,
        },
        // CSS files
        styles: {
          name: 'styles',
          test: /\.css$/,
          chunks: 'all',
          priority: 20,
          enforce: true,
        },
        // Mobile-specific code (lazy loaded)
        mobile: {
          test: /[\\/]src[\\/]js[\\/]utils[\\/](touchGestures|mobile)/,
          name: 'mobile',
          chunks: 'async',
          priority: 15,
        },
        // Components that can be lazy loaded
        components: {
          test: /[\\/]src[\\/]js[\\/]components[\\/]/,
          name: 'components',
          chunks: 'async',
          priority: 8,
          minChunks: 1,
        },
        // Utilities
        utils: {
          test: /[\\/]src[\\/]js[\\/]utils[\\/]/,
          name: 'utils',
          chunks: 'all',
          priority: 7,
          minChunks: 1,
        },
        // Performance monitoring (lazy loaded)
        performance: {
          test: /[\\/]src[\\/]js[\\/]utils[\\/]performanceMonitor/,
          name: 'performance',
          chunks: 'async',
          priority: 12,
        },
        // Speed test worker (separate chunk)
        worker: {
          test: /[\\/]src[\\/]js[\\/]speedtest_worker/,
          name: 'worker',
          chunks: 'all',
          priority: 11,
        },
      },
    },
    // Runtime chunk for better caching
    runtimeChunk: {
      name: 'runtime',
    },
    // Module concatenation for better tree shaking
    concatenateModules: true,
    // Remove empty chunks
    removeEmptyChunks: true,
    // Merge duplicate chunks
    mergeDuplicateChunks: true,
  },
};

export default config;