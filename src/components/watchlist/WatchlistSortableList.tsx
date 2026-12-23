"use client";

import { useCallback, useId, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragCancelEvent,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { WatchlistRow, WatchlistRowOverlay } from "@/components/watchlist/WatchlistRow";
import type { SymbolCode } from "@/lib/stocks";

export interface WatchlistSortableListProps {
  watchlistId: string;
  symbols: SymbolCode[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (symbol: SymbolCode) => void;
}

const SILENT_ANNOUNCEMENTS = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

export function WatchlistSortableList({
  watchlistId,
  symbols,
  onReorder,
  onRemove,
}: WatchlistSortableListProps) {
  const dndId = useId();
  const [activeSymbol, setActiveSymbol] = useState<SymbolCode | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const lastOverIndexRef = useRef<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const id = String(event.active.id) as SymbolCode;
      const startIndex = symbols.indexOf(id);
      if (startIndex === -1) return;

      setActiveSymbol(id);
      lastOverIndexRef.current = startIndex;
      setAnnouncement(
        `Picked up ${id} at position ${startIndex + 1} of ${symbols.length}.`
      );
    },
    [symbols]
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const overId = event.over ? (String(event.over.id) as SymbolCode) : null;
      if (!overId) return;

      const overIndex = symbols.indexOf(overId);
      if (overIndex === -1 || overIndex === lastOverIndexRef.current) return;

      lastOverIndexRef.current = overIndex;
      const activeId = String(event.active.id);
      setAnnouncement(
        `${activeId} moved over position ${overIndex + 1} of ${symbols.length}.`
      );
    },
    [symbols]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const activeId = String(event.active.id) as SymbolCode;
      const overId = event.over ? (String(event.over.id) as SymbolCode) : null;

      setActiveSymbol(null);
      lastOverIndexRef.current = null;

      if (!overId) {
        setAnnouncement(`Cancelled reordering ${activeId}.`);
        return;
      }

      const fromIndex = symbols.indexOf(activeId);
      const toIndex = symbols.indexOf(overId);
      if (fromIndex === -1 || toIndex === -1) return;

      if (fromIndex === toIndex) {
        setAnnouncement(
          `${activeId} dropped at position ${toIndex + 1} of ${symbols.length}.`
        );
        return;
      }

      onReorder(fromIndex, toIndex);
      setAnnouncement(
        `Moved ${activeId} from position ${fromIndex + 1} to position ${toIndex + 1} of ${symbols.length}.`
      );
    },
    [onReorder, symbols]
  );

  const handleDragCancel = useCallback((event: DragCancelEvent) => {
    const activeId = String(event.active.id);
    setActiveSymbol(null);
    lastOverIndexRef.current = null;
    setAnnouncement(`Cancelled reordering ${activeId}.`);
  }, []);

  return (
    <div data-watchlist-id={watchlistId}>
      {/* Live region announcing drag & keyboard reorder state */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* Column headers aligned with row slots */}
      <div
        aria-hidden="true"
        className="flex h-8 items-center gap-2 border-b border-border-subtle bg-surface-2/60 px-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted sm:gap-3 sm:px-3"
      >
        <span className="w-7 shrink-0" />
        <span className="min-w-0 flex-1">Instrument</span>
        <span className="hidden w-[92px] shrink-0 text-center md:block">Trend</span>
        <span className="w-[96px] shrink-0 text-right sm:w-[104px]">LTP</span>
        <span className="hidden w-[156px] shrink-0 text-right sm:block">Day Chg</span>
        <span className="w-[68px] shrink-0 text-right">Actions</span>
      </div>

      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
        accessibility={{ announcements: SILENT_ANNOUNCEMENTS }}
      >
        <SortableContext items={symbols} strategy={verticalListSortingStrategy}>
          <ul role="list" className="divide-y-0">
            {symbols.map((symbol) => (
              <WatchlistRow key={symbol} symbol={symbol} onRemove={onRemove} />
            ))}
          </ul>
        </SortableContext>

        <DragOverlay dropAnimation={null}>
          {activeSymbol ? <WatchlistRowOverlay symbol={activeSymbol} /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
