import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, ScrollView, type ScrollViewProps, type StyleProp, type TextInput, View, type ViewStyle } from 'react-native';

/** Room kept between the focused field and the scroll view's edge or the keyboard. */
const GAP = 24;
/** Wait for the keyboard to settle before measuring. */
const SETTLE_MS = 300;

type FocusApi = { reveal: (input: TextInput) => void; release: () => void };
const FocusContext = createContext<FocusApi | null>(null);

/** Inside a FormScroll: keeps a focused field in view. Null elsewhere. */
export function useFormFocus() {
  return useContext(FocusContext);
}

const android = process.env.EXPO_OS === 'android';

/**
 * A scroll view for forms that keeps the focused field in view once the
 * keyboard is up, the same way on iOS and Android. Fields from the design
 * system report their focus to it.
 */
export function FormScroll({
  children,
  contentContainerStyle,
  ...props
}: Omit<ScrollViewProps, 'contentContainerStyle'> & { contentContainerStyle?: StyleProp<ViewStyle>; children: ReactNode }) {
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const focused = useRef<TextInput | null>(null);
  // Where the keyboard's top edge is on screen; Infinity while it's down.
  // Kept here because `Keyboard.metrics()` is only set once it has finished
  // opening, which on iOS is after the field should already be in view.
  const keyboardTop = useRef(Infinity);
  // Android draws edge to edge, so the keyboard covers the form rather than
  // shrinking it: room under the content lets the last field scroll clear.
  // iOS gets that room from `automaticallyAdjustKeyboardInsets`.
  const [androidKeyboard, setAndroidKeyboard] = useState(0);

  const { api, bringIntoView } = useMemo(() => {
    // Scrolls just enough to put the field between the view's top and the
    // keyboard's top (or the view's bottom with no keyboard).
    const bringIntoView = (input: TextInput) => {
      const view = scroll.current;
      const host = view?.getNativeScrollRef();
      if (!view || !host) return;
      host.measureInWindow((_vx, viewTop, _vw, viewHeight) => {
        input.measureInWindow((_x, y, _w, h) => {
          const top = viewTop + GAP;
          const bottom = Math.min(viewTop + viewHeight, keyboardTop.current) - GAP;
          const delta = y + h > bottom ? y + h - bottom : y < top ? y - top : 0;
          if (delta !== 0) view.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
        });
      });
    };
    const api: FocusApi = {
      reveal: (input) => {
        focused.current = input;
        // Android reports the keyboard only once it has finished opening;
        // that report brings the field into view instead.
        if (android && keyboardTop.current === Infinity) return;
        setTimeout(() => bringIntoView(input), SETTLE_MS);
      },
      release: () => {
        focused.current = null;
      },
    };
    return { api, bringIntoView };
  }, []);

  useEffect(() => {
    // iOS announces the keyboard as it starts to open; Android only has "did".
    const show = Keyboard.addListener(android ? 'keyboardDidShow' : 'keyboardWillShow', (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      if (android) setAndroidKeyboard(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener(android ? 'keyboardDidHide' : 'keyboardWillHide', () => {
      keyboardTop.current = Infinity;
      if (android) setAndroidKeyboard(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // The keyboard opened (or changed size) on Android: now that the room for
  // it is in place, bring the focused field above it.
  useEffect(() => {
    if (androidKeyboard > 0 && focused.current) bringIntoView(focused.current);
  }, [androidKeyboard, bringIntoView]);

  return (
    <FocusContext.Provider value={api}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        scrollEventThrottle={32}
        {...props}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
          props.onScroll?.(e);
        }}>
        <View style={contentContainerStyle}>{children}</View>
        {androidKeyboard > 0 ? <View style={{ height: androidKeyboard }} /> : null}
      </ScrollView>
    </FocusContext.Provider>
  );
}
