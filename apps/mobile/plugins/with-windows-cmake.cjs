const { withGradleProperties } = require("expo/config-plugins");
// Preserve the Windows long-path fix whenever Expo regenerates Android.
module.exports = function withWindowsCmake(config) {
  if (process.platform !== "win32") return config;
  return withGradleProperties(config, (value) => {
    value.modResults = value.modResults.filter(
      (item) => item.key !== "android.cmakeVersion",
    );
    value.modResults.push({
      type: "property",
      key: "android.cmakeVersion",
      value: process.env.ANDROID_CMAKE_VERSION || "4.1.2",
    });
    return value;
  });
};
