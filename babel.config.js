// babel.config.js
module.exports = (api) => {
  api.cache(true);
  return {
    presets: [["babel-preset-expo"]],
    plugins: [
      "babel-plugin-react-compiler",
      // Reanimated plugin must be listed last
      "react-native-reanimated/plugin",
    ],
  };
};
