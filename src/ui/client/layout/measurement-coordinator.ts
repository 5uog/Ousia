/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export type GeometryMeasurements = Readonly<{
  rect: (element: Element) => DOMRect;
  style: (element: Element) => CSSStyleDeclaration;
  borderBox: (element: Element) => ResizeObserverSize | undefined;
  viewport: Readonly<{
    width: number;
    height: number
  }>
}>;

export type GeometryRead = (measurements: GeometryMeasurements) => GeometryWrite | void;
type GeometryWrite = () => GeometryRead | void;

type GeometryOptions = Readonly<{
  resize?: boolean;
  scroll?: boolean;
  frame?: boolean;
  invalidate?: (entry?: ResizeObserverEntry) => void;
  failure?: () => void
}>;

type Registration = {
  read: GeometryRead;
  options: GeometryOptions;
  active: boolean;
  targets: Map<Element, ResizeObserverBoxOptions>
};

class GeometryCoordinator {
  private readonly registrations = new Set<Registration>();
  private readonly targets = new Map<ResizeObserverBoxOptions, Map<Element, Set<Registration>>>();
  private readonly observers = new Map<ResizeObserverBoxOptions, ResizeObserver>();
  private readonly pending = new Set<Registration>();
  private readonly immediate = new Set<Registration>();
  private frame: number | undefined;
  private flushing = false;

  private readonly onResize = () => this.notify("resize");
  private readonly onScroll = () => this.notify("scroll");

  register(read: GeometryRead, options: GeometryOptions = {}) {
    const registration: Registration = { read, options, active: true, targets: new Map() };
    if (!this.registrations.size) {
      window.addEventListener("resize", this.onResize);
      window.addEventListener("scroll", this.onScroll, true);
    }
    this.registrations.add(registration);

    return {
      observe: (element: Element, box: ResizeObserverBoxOptions = "content-box") => this.observe(registration, element, box),
      unobserve: (element: Element) => this.unobserve(registration, element),
      request: () => {
        this.enqueue(registration);
        this.flush();
      },
      run: () => {
        if (!registration.active) return;

        this.pending.delete(registration);
        this.immediate.add(registration);
        this.flush();
      },
      disconnect: () => this.disconnect(registration)
    };
  }

  private observe(registration: Registration, element: Element, box: ResizeObserverBoxOptions) {
    if (!registration.active || registration.targets.get(element) === box) return;

    this.unobserve(registration, element);
    let targets = this.targets.get(box);
    if (!targets) {
      targets = new Map();
      this.targets.set(box, targets);
      this.observers.set(box, new ResizeObserver((entries) => this.onObserved(box, entries)));
    }

    let owners = targets.get(element);
    if (!owners) {
      owners = new Set();
      targets.set(element, owners);
      this.observers.get(box)?.observe(element, { box });
    }

    owners.add(registration);
    registration.targets.set(element, box);
  }

  private unobserve(registration: Registration, element: Element) {
    const box = registration.targets.get(element);
    if (!box) return;

    const targets = this.targets.get(box);
    const owners = targets?.get(element);

    registration.targets.delete(element);
    owners?.delete(registration);
    if (owners?.size) return;

    targets?.delete(element);
    this.observers.get(box)?.unobserve(element);
    if (!targets?.size) {
      this.observers.get(box)?.disconnect();
      this.observers.delete(box);
      this.targets.delete(box);
    }
  }

  private disconnect(registration: Registration) {
    registration.active = false;
    for (const element of registration.targets.keys()) this.unobserve(registration, element);

    this.registrations.delete(registration);
    this.pending.delete(registration);
    this.immediate.delete(registration);

    if (!this.pending.size && this.frame !== undefined) {
      window.cancelAnimationFrame(this.frame);
      this.frame = undefined;
    }
    if (!this.registrations.size) {
      window.removeEventListener("resize", this.onResize);
      window.removeEventListener("scroll", this.onScroll, true);
    }
  }

  private enqueue(registration: Registration) {
    if (!registration.active) return;
    if (!registration.options.frame) {
      this.immediate.add(registration);
      return;
    }

    this.pending.add(registration);
    if (this.frame !== undefined) return;

    this.frame = window.requestAnimationFrame(() => {
      this.frame = undefined;

      for (const owner of this.pending) this.immediate.add(owner);
      this.pending.clear();
      this.flush();
    });
  }

  private notify(event: "resize" | "scroll") {
    for (const owner of this.registrations) {
      if (!owner.options[event]) continue;

      owner.options.invalidate?.();
      this.enqueue(owner);
    }
    this.flush();
  }

  private onObserved(box: ResizeObserverBoxOptions, entries: ResizeObserverEntry[]) {
    const targets = this.targets.get(box);
    for (const entry of entries) {
      for (const owner of targets?.get(entry.target) ?? []) {
        owner.options.invalidate?.(entry);
        this.enqueue(owner);
      }
    }
    this.flush(entries);
  }

  private flush(entries: readonly ResizeObserverEntry[] = []) {
    if (this.flushing || !this.immediate.size) return;

    this.flushing = true;
    try {
      const borderBoxes = new Map<Element, ResizeObserverSize>();
      for (const entry of entries) {
        const size = entry.borderBoxSize[0];
        if (size && entry.borderBoxSize.length === 1) borderBoxes.set(entry.target, size);
      }
      while (this.immediate.size) {
        let reads = new Map(Array.from(this.immediate, (owner) => [owner, owner.read] as const));
        this.immediate.clear();

        while (reads.size) {
          const rects = new Map<Element, DOMRect>();
          const styles = new Map<Element, CSSStyleDeclaration>();
          const measurements: GeometryMeasurements = {
            rect(element) {
              let value = rects.get(element);
              if (!value) {
                value = element.getBoundingClientRect();
                rects.set(element, value);
              }
              return value;
            },
            style(element) {
              let value = styles.get(element);
              if (!value) {
                value = getComputedStyle(element);
                styles.set(element, value);
              }
              return value;
            },
            borderBox: (element) => borderBoxes.get(element),
            viewport: { width: window.innerWidth, height: window.innerHeight }
          };

          const writes = new Map<Registration, GeometryWrite>();
          for (const [owner, read] of reads) {
            if (!owner.active) continue;

            try {
              const write = read(measurements);
              if (write) writes.set(owner, write);
            } catch (error) {
              if (!owner.options.failure) throw error;
              owner.options.failure();
            }
          }

          reads = new Map();

          for (const [owner, write] of writes) {
            if (!owner.active) continue;

            try {
              const read = write();
              if (read) reads.set(owner, read);
            } catch (error) {
              if (!owner.options.failure) throw error;
              owner.options.failure();
            }
          }
          // Observer entries and live computed styles precede the writes above.
          borderBoxes.clear();
        }
      }
    } finally {
      this.flushing = false;
    }
  }
}

export const geometry = new GeometryCoordinator();
