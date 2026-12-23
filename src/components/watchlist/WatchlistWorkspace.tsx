"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, ListFilter, Pencil, Plus, Trash2 } from "lucide-react";
import { WatchlistPicker } from "@/components/watchlist/WatchlistPicker";
import { WatchlistSortableList } from "@/components/watchlist/WatchlistSortableList";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useWatchlists } from "@/lib/hooks/useStockSlice";
import { STOCKS, type SymbolCode } from "@/lib/stocks";
import { watchlistStore, type Watchlist } from "@/lib/store/watchlistStore";

const MAX_WATCHLIST_NAME_LENGTH = 40;

type DialogMode =
  | { type: "create" }
  | { type: "rename"; watchlist: Watchlist }
  | { type: "delete"; watchlist: Watchlist }
  | null;

function validateWatchlistName(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "Watchlist name cannot be empty.";
  }
  if (trimmed.length > MAX_WATCHLIST_NAME_LENGTH) {
    return `Watchlist name must be ${MAX_WATCHLIST_NAME_LENGTH} characters or fewer.`;
  }
  return null;
}

interface WatchlistNameDialogProps {
  open: boolean;
  mode: "create" | "rename";
  initialName: string;
  onClose: () => void;
  onSubmit: (name: string) => { ok: true } | { ok: false; error: string };
}

function WatchlistNameDialog({
  open,
  mode,
  initialName,
  onClose,
  onSubmit,
}: WatchlistNameDialogProps) {
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      if (mode === "rename") {
        inputRef.current?.select();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, mode]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateWatchlistName(name);
    if (validationError) {
      setError(validationError);
      inputRef.current?.focus();
      return;
    }

    const result = onSubmit(name);
    if (!result.ok) {
      setError(result.error);
      inputRef.current?.focus();
      return;
    }

    onClose();
  };

  const trimmedLength = name.trim().length;
  const isOverLimit = trimmedLength > MAX_WATCHLIST_NAME_LENGTH;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mode === "create" ? "Create watchlist" : "Rename watchlist"}
      description={
        mode === "create"
          ? "Give your watchlist a short, recognizable name (1–40 characters)."
          : "Update the display name for this watchlist (1–40 characters)."
      }
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" form={inputId + "-form"}>
            {mode === "create" ? "Create Watchlist" : "Save Name"}
          </Button>
        </>
      }
    >
      <form id={inputId + "-form"} onSubmit={handleSubmit} noValidate className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
            className="text-[12px] font-medium text-fg-secondary"
          >
            Watchlist name
          </label>
          <span
            className={cn(
              "num text-[11px]",
              isOverLimit ? "font-medium text-loss" : "text-fg-muted"
            )}
          >
            {trimmedLength}/{MAX_WATCHLIST_NAME_LENGTH}
          </span>
        </div>

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Momentum Picks"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "h-9 w-full rounded-[6px] border bg-surface-2 px-3 text-[13px] text-fg-primary placeholder:text-fg-muted",
            "transition-colors focus:outline-none focus:ring-2",
            error
              ? "border-loss focus:border-loss focus:ring-loss/35"
              : "border-border-control focus:border-accent focus:ring-accent/40"
          )}
        />

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-1.5 text-[12px] text-loss"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}

export function WatchlistWorkspace() {
  const hydrated = useHydrated();
  const { watchlists, activeWatchlistId } = useWatchlists();
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeWatchlist =
    watchlists.find((wl) => wl.id === activeWatchlistId) ?? watchlists[0] ?? null;

  const totalUniqueSymbols = new Set(watchlists.flatMap((wl) => wl.symbols)).size;

  const closeDialog = useCallback(() => setDialog(null), []);
  const closePicker = useCallback(() => setPickerOpen(false), []);

  const openCreateDialog = useCallback(() => setDialog({ type: "create" }), []);

  const handleCreateSubmit = useCallback(
    (name: string): { ok: true } | { ok: false; error: string } => {
      const result = watchlistStore.createWatchlist(name);
      return result.ok ? { ok: true } : result;
    },
    []
  );

  const handleRenameSubmit = useCallback(
    (name: string): { ok: true } | { ok: false; error: string } => {
      if (dialog?.type !== "rename") return { ok: false, error: "Watchlist not found." };
      return watchlistStore.renameWatchlist(dialog.watchlist.id, name);
    },
    [dialog]
  );

  const handleConfirmDelete = useCallback(() => {
    if (dialog?.type !== "delete") return;
    watchlistStore.deleteWatchlist(dialog.watchlist.id);
    setDialog(null);
  }, [dialog]);

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (!activeWatchlist) return;
      watchlistStore.reorderStocks(activeWatchlist.id, fromIndex, toIndex);
    },
    [activeWatchlist]
  );

  const handleRemoveStock = useCallback(
    (symbol: SymbolCode) => {
      if (!activeWatchlist) return;
      watchlistStore.removeStock(activeWatchlist.id, symbol);
    },
    [activeWatchlist]
  );

  const handleAddStock = useCallback(
    (symbol: SymbolCode) => {
      if (!activeWatchlist) return;
      watchlistStore.addStock(activeWatchlist.id, symbol);
    },
    [activeWatchlist]
  );

  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (watchlists.length <= 1) return;
      let nextIndex = -1;
      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % watchlists.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + watchlists.length) % watchlists.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = watchlists.length - 1;
      }
      if (nextIndex === -1) return;

      event.preventDefault();
      const target = watchlists[nextIndex];
      watchlistStore.setActiveWatchlist(target.id);
      const tabEl = document.getElementById(`watchlist-tab-${target.id}`);
      tabEl?.focus();
    },
    [watchlists]
  );

  return (
    <div className="space-y-4">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-border-subtle bg-surface-1 text-accent-text">
            <ListFilter className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[18px] font-semibold leading-6 tracking-[-0.02em] text-fg-primary">
              Watchlists
            </h1>
            <p className="num text-[12px] text-fg-muted">
              {hydrated
                ? `${watchlists.length} ${watchlists.length === 1 ? "list" : "lists"} · ${totalUniqueSymbols} of ${STOCKS.length} instruments tracked`
                : "Loading saved watchlists..."}
            </p>
          </div>
        </div>

        <Button variant="primary" size="sm" onClick={openCreateDialog}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>New Watchlist</span>
        </Button>
      </div>

      {/* All watchlists deleted state */}
      {watchlists.length === 0 || !activeWatchlist ? (
        <Card>
          <EmptyState
            icon={<ListFilter className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="No watchlists yet"
            description="Create a watchlist to monitor live NSE prices, intraday sparklines, and quick order entry."
            action={
              <Button variant="primary" size="md" onClick={openCreateDialog}>
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Create Watchlist</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Watchlist tabs */}
          <div
            role="tablist"
            aria-label="Saved watchlists"
            className="flex items-center gap-0.5 overflow-x-auto border-b border-border-subtle bg-surface-1 px-2 pt-1.5"
          >
            {watchlists.map((wl, index) => {
              const isSelected = wl.id === activeWatchlist.id;
              return (
                <button
                  key={wl.id}
                  id={`watchlist-tab-${wl.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`watchlist-panel-${wl.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => watchlistStore.setActiveWatchlist(wl.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={cn(
                    "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-t-[6px] px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-inset",
                    isSelected
                      ? "bg-surface-2/60 text-fg-primary"
                      : "text-fg-secondary hover:bg-surface-2/40 hover:text-fg-primary"
                  )}
                >
                  <span>{wl.name}</span>
                  <span
                    className={cn(
                      "num rounded-full px-1.5 py-0 text-[10px] font-semibold leading-4",
                      isSelected
                        ? "bg-accent-soft text-accent-text"
                        : "bg-surface-2 text-fg-muted"
                    )}
                  >
                    {wl.symbols.length}
                  </span>
                  {isSelected ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1 bottom-0 h-[2px] rounded-t-full bg-accent"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Active watchlist toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-surface-1 px-3 py-2.5 sm:px-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-[14px] font-semibold text-fg-primary">
                  {activeWatchlist.name}
                </h2>
                <span className="num shrink-0 text-[12px] text-fg-muted">
                  {activeWatchlist.symbols.length}/{STOCKS.length}
                </span>
              </div>
              <p className="hidden text-[11px] text-fg-muted sm:block">
                Drag the grip handle or press Space + Arrow keys to reorder.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <Button variant="primary" size="sm" onClick={() => setPickerOpen(true)}>
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Add Stocks</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setDialog({ type: "rename", watchlist: activeWatchlist })
                }
                aria-label={`Rename ${activeWatchlist.name}`}
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">Rename</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setDialog({ type: "delete", watchlist: activeWatchlist })
                }
                aria-label={`Delete ${activeWatchlist.name}`}
                className="text-fg-secondary hover:bg-loss-soft hover:text-loss"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">Delete</span>
              </Button>
            </div>
          </div>

          {/* Active watchlist panel */}
          <div
            id={`watchlist-panel-${activeWatchlist.id}`}
            role="tabpanel"
            aria-labelledby={`watchlist-tab-${activeWatchlist.id}`}
          >
            {activeWatchlist.symbols.length === 0 ? (
              <EmptyState
                icon={
                  <ListFilter className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                }
                title={`"${activeWatchlist.name}" is empty`}
                description="Add stocks to track live prices, percentage moves, and intraday sparklines."
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setPickerOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Add Stocks</span>
                  </Button>
                }
              />
            ) : (
              <WatchlistSortableList
                watchlistId={activeWatchlist.id}
                symbols={activeWatchlist.symbols}
                onReorder={handleReorder}
                onRemove={handleRemoveStock}
              />
            )}
          </div>
        </Card>
      )}

      {/* Create Dialog */}
      {dialog?.type === "create" ? (
        <WatchlistNameDialog
          open
          mode="create"
          initialName=""
          onClose={closeDialog}
          onSubmit={handleCreateSubmit}
        />
      ) : null}

      {/* Rename Dialog */}
      {dialog?.type === "rename" ? (
        <WatchlistNameDialog
          key={dialog.watchlist.id}
          open
          mode="rename"
          initialName={dialog.watchlist.name}
          onClose={closeDialog}
          onSubmit={handleRenameSubmit}
        />
      ) : null}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={dialog?.type === "delete"}
        onClose={closeDialog}
        title="Delete watchlist?"
        description={
          dialog?.type === "delete"
            ? `This permanently removes "${dialog.watchlist.name}" (${dialog.watchlist.symbols.length} ${dialog.watchlist.symbols.length === 1 ? "stock" : "stocks"}). Your holdings and orders are unaffected.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={closeDialog}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmDelete}>
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Delete Watchlist</span>
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-5 text-fg-secondary">
          Are you sure you want to delete this watchlist? You can always create a new
          watchlist later.
        </p>
      </Dialog>

      {/* Stock Picker Modal */}
      {activeWatchlist ? (
        <WatchlistPicker
          open={pickerOpen}
          onClose={closePicker}
          watchlistName={activeWatchlist.name}
          selectedSymbols={activeWatchlist.symbols}
          onAdd={handleAddStock}
          onRemove={handleRemoveStock}
        />
      ) : null}
    </div>
  );
}
