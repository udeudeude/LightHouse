{{flutter_js}}
{{flutter_build_config}}

const lighthouseBuildVersion = '49';

for (const build of (_flutter.buildConfig?.builds ?? [])) {
  if (build.mainJsPath) {
    const separator = build.mainJsPath.includes('?') ? '&' : '?';
    build.mainJsPath = `${build.mainJsPath}${separator}v=${lighthouseBuildVersion}`;
  }
}

// Keep the proven CPU fallback for iPadOS 15 by default. Users can select
// accelerated CanvasKit without switching apps, or force the CPU fallback
// on other devices at /LightHouse/?graphics=cpu.
const graphicsMode = window.lighthouseGraphicsMode ||
  ((/iPad/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
   (/Version[/]15[.]/.test(navigator.userAgent) ||
    /OS 15_/.test(navigator.userAgent)) ? 'cpu' : 'gpu');

_flutter.loader.load({
  config: graphicsMode === 'cpu' ? { canvasKitForceCpuOnly: true } : {},
});
