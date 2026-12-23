const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');
const config = getDefaultConfig(__dirname);
// Reuse the locked FileSystem dependency already linked into both preview builds.
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  'expo-file-system': path.dirname(require.resolve('expo-file-system/package.json', {
    paths: [path.dirname(require.resolve('expo/package.json'))],
  })),
};
module.exports = config;
