import { useEffect, type RefObject } from 'react';
import Lenis from 'lenis';

/**
 * Lenis smooth scrolling. Without a ref it drives window scroll (public pages);
 * with a ref it drives that element (the in-app scroll container), using its
 * first child as the scrolled content.
 */
export function useLenis(wrapperRef?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const wrapper = wrapperRef?.current ?? null;
    if (wrapperRef && !wrapper) return;

    const lenis = new Lenis(
      wrapper
        ? {
            wrapper,
            content: wrapper.firstElementChild as HTMLElement,
            allowNestedScroll: true,
            lerp: 0.1,
          }
        : { lerp: 0.1 },
    );

    let frame = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(loop);
    });

    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, [wrapperRef]);
}
