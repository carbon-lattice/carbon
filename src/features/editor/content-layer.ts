import type { Extension } from "@codemirror/state";
import {
  layer,
  type EditorView,
  type LayerMarker,
  type ViewUpdate,
} from "@codemirror/view";

interface ContentLayerConfig {
  /** The class of the layer. */
  class: string;
  /** Whether the markers may have moved, besides a change of geometry. */
  update: (update: ViewUpdate) => boolean;
  /** The markers, placed from the left edge of the text (`contentLeft`). */
  markers: (view: EditorView) => readonly LayerMarker[];
}

const observers = new WeakMap<HTMLElement, ResizeObserver>();

/**
 * A layer under the text whose markers go along with the text as it moves
 * sideways: the note glides to a new width, or a side panel slides. Those
 * of `layer` stand from the edge of the editor, and stay behind until the
 * editor measures itself again, some fifty milliseconds later.
 *
 * This one starts where the text does, and is moved there as either of the
 * two changes its size: after the layout of the same frame, before it is
 * drawn.
 */
export function contentLayer(config: ContentLayerConfig): Extension {
  return layer({
    above: false,
    class: config.class,
    markers: config.markers,
    update(update, dom) {
      if (update.geometryChanged) {
        update.view.requestMeasure({
          key: dom,
          read: layerLeft,
          write: (left) => moveTo(dom, left),
        });
      }
      return config.update(update) || update.geometryChanged;
    },
    mount(dom, view) {
      const observer = new ResizeObserver(() => {
        moveTo(dom, layerLeft(view));
        // The text may have wrapped anew: the heights of the markers.
        if (dom.firstChild !== null) view.requestMeasure();
      });
      observer.observe(view.contentDOM);
      observer.observe(view.scrollDOM);
      observers.set(dom, observer);
    },
    destroy: (dom) => observers.get(dom)?.disconnect(),
  });
}

/**
 * How far the text, its padding included, is from where CodeMirror counts
 * the places of its markers, in pixels of the screen.
 */
export function contentLeft(view: EditorView): number {
  return (
    view.contentDOM.getBoundingClientRect().left -
    view.scrollDOM.getBoundingClientRect().left +
    view.scrollDOM.scrollLeft * view.scaleX
  );
}

/** The same in the pixels of the editor, which may be drawn scaled. */
const layerLeft = (view: EditorView) => contentLeft(view) / view.scaleX;

function moveTo(dom: HTMLElement, left: number): void {
  dom.style.left = `${left}px`;
}
