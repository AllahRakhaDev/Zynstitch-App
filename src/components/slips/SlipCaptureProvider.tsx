import { NotoNastaliqUrdu_400Regular, useFonts } from '@expo-google-fonts/noto-nastaliq-urdu';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { SlipContent } from '@/utils/slip';

import { SLIP_WIDTH, SlipView } from './SlipView';

type Job = { id: number; content: SlipContent; resolve: (uri: string) => void; reject: (error: unknown) => void };

const CaptureContext = createContext<((content: SlipContent) => Promise<string>) | null>(null);

/** Longest wait for a slip to draw (logo, Urdu font) before giving up. */
const READY_TIMEOUT_MS = 10_000;

/**
 * Turns slips into pictures. The slip is drawn off-screen, then captured at
 * 3× (1080 px wide) as a JPG. One capture at a time; later ones wait.
 * Mounted once at the app root (around the Portal host); use `useSlipCapture()` anywhere.
 */
export function SlipCaptureProvider({ children }: { children: ReactNode }) {
  const [fontsLoaded] = useFonts({ NotoNastaliqUrdu_400Regular });
  const [job, setJob] = useState<Job | null>(null);
  const viewRef = useRef<ComponentRef<typeof View>>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const nextId = useRef(0);

  const capture = useCallback((content: SlipContent) => {
    const run = () =>
      new Promise<string>((resolve, reject) => {
        setJob({ id: ++nextId.current, content, resolve, reject });
      });
    const result = queue.current.then(run, run);
    queue.current = result.catch(() => undefined);
    return result;
  }, []);

  // Never hang: a slip that doesn't finish drawing fails instead.
  useEffect(() => {
    if (!job) return;
    const timer = setTimeout(() => {
      job.reject(new Error('The slip took too long to draw'));
      setJob((current) => (current?.id === job.id ? null : current));
    }, READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [job]);

  const handleReady = useCallback(async () => {
    if (!job) return;
    try {
      // A short pause so the drawn pixels are on the view before capturing
      // (a timer, not an animation frame, which pauses in background tabs).
      await new Promise((resolve) => setTimeout(resolve, 80));
      const uri = await captureRef(viewRef, {
        format: 'jpg',
        quality: 0.92,
        result: 'tmpfile',
        width: SLIP_WIDTH * 3,
      });
      job.resolve(uri);
    } catch (error) {
      job.reject(error);
    } finally {
      setJob((current) => (current?.id === job.id ? null : current));
    }
  }, [job]);

  const waitForFont = job?.content.language === 'ur' && !fontsLoaded;

  return (
    <CaptureContext.Provider value={capture}>
      <View style={styles.flex}>
        {children}
        {job && !waitForFont ? (
          <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View ref={viewRef} collapsable={false}>
              <SlipView
                key={job.id}
                content={job.content}
                urduFontFamily={fontsLoaded ? 'NotoNastaliqUrdu_400Regular' : undefined}
                onReady={() => void handleReady()}
              />
            </View>
          </View>
        ) : null}
      </View>
    </CaptureContext.Provider>
  );
}

/** `capture(content)` → local file (native) or data URI (web) of the slip picture. */
export function useSlipCapture() {
  const capture = useContext(CaptureContext);
  if (!capture) throw new Error('useSlipCapture must be used inside SlipCaptureProvider');
  return capture;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Drawn but never seen: far outside the screen.
  offscreen: { position: 'absolute', top: 0, left: -10000, width: SLIP_WIDTH },
});
