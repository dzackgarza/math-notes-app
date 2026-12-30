import 'dart:js_interop';
import 'dart:ui' show SemanticsRole;

import 'package:flutter/cupertino.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:overlay_support/overlay_support.dart';
import 'package:web/web.dart' as web;

import 'ui/theme.dart';
import 'ui/toast.dart';

// Every failure goes to the browser console with its stack and shows as a
// toast until the user closes it. The toast sits at the bottom, clear of the
// tab strip and the navigation bar, on the surface of the undo toast. The
// toast's title names the error, so the message drops the type prefix that
// toString gives JavaScript errors ("TypeError: ") and Dart exceptions.
void showError(Object error, [StackTrace? stack]) {
  web.console.error('$error${stack == null ? '' : '\n$stack'}'.toJS);
  final message = error.toString().replaceFirst(
    RegExp(r'^\w*(Error|Exception): '),
    '',
  );
  late final OverlaySupportEntry toast;
  toast = showToast(
    alignment: Alignment.bottomCenter,
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: Semantics(
              container: true,
              role: SemanticsRole.alert,
              liveRegion: true,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('Error', style: subhead.copyWith(color: destructive)),
                  Text(message, style: callout),
                ],
              ),
            ),
          ),
        ),
        MergeSemantics(
          child: Semantics(
            label: 'Close error',
            button: true,
            child: CupertinoButton(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              minimumSize: const Size(44, 44),
              onPressed: () => toast.dismiss(),
              child: Icon(LucideIcons.x, color: label, size: 18),
            ),
          ),
        ),
      ],
    ),
  );
}
