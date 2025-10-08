// babel.config.js
module.exports = (api) => {
  api.cache(true);
  return {
    presets: [["babel-preset-expo"]],
    plugins: ["react-native-worklets/plugin", "babel-plugin-react-compiler"],
  };
};
