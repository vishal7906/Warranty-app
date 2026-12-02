// Background tasks must be defined before the app loads, including when
// Android starts it headless (no UI) to deliver a push to a killed app. The
// route tree, `_layout` included, is never evaluated then, so the task can't
// be registered from there.
import './src/features/notifications/background-task';

import 'expo-router/entry';
