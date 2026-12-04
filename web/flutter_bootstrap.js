{{flutter_js}}
{{flutter_build_config}}

// HTML-renderer compatibility experiment: keep this boot script compatible
// with older Safari JavaScript parsers, independently of Flutter's Dart code.
var lighthouseBuildVersion = 'html-test-2';
var lighthouseBuilds = (_flutter.buildConfig && _flutter.buildConfig.builds) || [];

for (var index = 0; index < lighthouseBuilds.length; index += 1) {
  var build = lighthouseBuilds[index];
  if (build.mainJsPath) {
    var separator = build.mainJsPath.indexOf('?') === -1 ? '?' : '&';
    build.mainJsPath += separator + 'v=' + lighthouseBuildVersion;
  }
}

// The Flutter 3.27 build flag selects HTML, rather than CanvasKit.
// Do not silently reintroduce the modern WebAssembly graphics dependency.
_flutter.loader.load({});
