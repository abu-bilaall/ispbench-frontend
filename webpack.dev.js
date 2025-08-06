import { merge } from "webpack-merge";
import common from "./webpack.common.js";

export default merge(common, {
  mode: "development",
  devtool: "inline-source-map",
  devServer: {
    watchFiles: ["./src/template.html", "./src/**/*.css", "./src/**/*.js"],
    open: true,
    hot: true,
    port: 8889,
    historyApiFallback: true,
    compress: true,
    client: {
      overlay: {
        errors: true,
        warnings: false,
      },
    },
  },
  stats: {
    errorDetails: true,
  },
});