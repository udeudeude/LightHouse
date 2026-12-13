import 'dart:js_interop';

@JS('lighthouseConsumeInitialRemoteFragment')
external JSString _consumeInitialRemoteFragment();

/// Consume the original browser fragment before Flutter's router rewrites it.
/// The pairing key is held only in memory and is cleared on the first read.
Uri initialRemoteLaunchUri() {
  try {
    final fragment = _consumeInitialRemoteFragment().toDart;
    if (fragment.isEmpty) return Uri.base;
    return Uri.base.replace(fragment: fragment);
  } on Object {
    // Development test harnesses without web/index.html still launch normally.
    return Uri.base;
  }
}
