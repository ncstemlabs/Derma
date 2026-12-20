import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  GripVertical,
  ListChecks,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ProductFormModal } from '../components/products/ProductFormModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { CategoryBadge, RoutineSlotIcon } from '../components/ui/IconBadges';
import { EmptyState } from '../components/ui/Illustrations';
import { PageHeader } from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';
import {
  getActiveRoutines,
  getCategoryName,
  isRoutineActive,
} from '../lib/catalog';
import { formatScheduleDays } from '../lib/dates';
import { getRoutineProductIds, getRoutineProducts } from '../lib/gamification';
import type { Product, RoutineSlot } from '../lib/types';
import { useDerma } from '../state/DermaContext';

type ShelfFilter = 'all' | RoutineSlot;

export function Products() {
  const { state, todayKey, deleteProduct, removeExamples, moveProduct, reorderProduct } = useDerma();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState<'shelf' | 'order'>('shelf');
  const [filter, setFilter] = useState<ShelfFilter>('all');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const activeRoutines = getActiveRoutines(state.preferences.routineScope);

  useEffect(() => {
    if (searchParams.get('add') !== '1') return;
    setEditingProduct(null);
    setFormOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('add');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (searchParams.get('view') !== 'order') return;
    setView('order');
    const next = new URLSearchParams(searchParams);
    next.delete('view');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (filter !== 'all' && !activeRoutines.includes(filter)) {
      setFilter('all');
    }
  }, [filter, activeRoutines]);

  const openAdd = () => {
    setEditingProduct(null);
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingProduct(null);
  };

  const confirmDelete = () => {
    if (!deletingProduct) return;
    const removedName = deletingProduct.name;
    deleteProduct(deletingProduct.id);
    setDeletingProduct(null);
    pushToast('Product removed from your shelf', { tone: 'info', detail: removedName });
  };

  const exampleCount = state.products.filter((product) => product.isExample).length;
  const hasOwnProducts = state.products.some((product) => !product.isExample);

  const handleRemoveExamples = () => {
    if (exampleCount === 0) return;
    const keepsTodayXp = state.xpEvents.some(
      (event) => event.dateKey === todayKey && (event.kind === 'step' || event.kind === 'bonus'),
    );
    removeExamples();
    pushToast('Example products removed', {
      tone: 'info',
      detail: `${hasOwnProducts ? 'Your own products are still on your shelf.' : 'Your shelf is ready for your own products.'}${
        keepsTodayXp ? ' XP you already earned today stays in your history.' : ''
      }`,
    });
    if (!hasOwnProducts) {
      // One click deletes the example set and opens the form for the user's own product.
      openAdd();
    }
  };

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return state.products
      .filter((product) => {
        if (filter !== 'all' && !product.routines.includes(filter)) return false;
        if (!normalizedQuery) return true;
        const haystack = [
          product.name,
          product.brand,
          product.notes,
          getCategoryName(product.categoryId, state.customCategories),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.products, state.customCategories, filter, query]);

  const hasAnyProducts = state.products.length > 0;
  const hasActiveFilters = filter !== 'all' || query.trim().length > 0;
  const clearFilters = () => {
    setFilter('all');
    setQuery('');
  };

  const orderSlots: RoutineSlot[] = (['am', 'pm'] as RoutineSlot[]).filter(
    (slot) => activeRoutines.includes(slot) || getRoutineProducts(state, slot).length > 0,
  );

  return (
    <div className="products-page">
      <PageHeader
        eyebrow="Your shelf"
        title="Everything you use, in your own words."
        subtitle="A complete collection of the products you own. Add anything you like, edit the details, assign routines, and set the order of each step."
        actions={
          <div className="page-header-actions-group">
            <div className="segmented" role="group" aria-label="Products view">
              <button
                type="button"
                className={`segmented-item ${view === 'shelf' ? 'is-active' : ''}`}
                aria-pressed={view === 'shelf'}
                onClick={() => setView('shelf')}
              >
                <Package size={15} aria-hidden="true" />
                Shelf
              </button>
              <button
                type="button"
                className={`segmented-item ${view === 'order' ? 'is-active' : ''}`}
                aria-pressed={view === 'order'}
                onClick={() => setView('order')}
              >
                <ListChecks size={15} aria-hidden="true" />
                Routine order
              </button>
            </div>
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <Plus size={17} aria-hidden="true" />
              Add product
            </button>
          </div>
        }
      />

      {exampleCount > 0 ? (
        <section className="example-banner" aria-labelledby="example-banner-title">
          <span className="example-banner-icon" aria-hidden="true">
            <Sparkles size={21} />
          </span>
          <div className="example-banner-copy">
            <span className="example-banner-eyebrow">Example routine</span>
            <h2 id="example-banner-title" className="example-banner-title">
              This is an example shelf.
            </h2>
            <p className="example-banner-text">
              {hasOwnProducts
                ? `You still have ${exampleCount} example ${
                    exampleCount === 1 ? 'product' : 'products'
                  } on your shelf. Edit them to make them yours, or delete them and keep only your own products.`
                : 'We added a starter routine so you can see how Derma works: Benzoyl Peroxide 4% Cleanser, a lightweight non-comedogenic moisturizer, and SPF 35 Cream in the morning; Gentle Cleanser and Adapalene 0.5% at night. Edit any product, or click below to delete the example and replace it with your own.'}
            </p>
            <p className="example-banner-note">
              Example only — not medical advice. Your real products can be anything you use.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary example-banner-btn"
            onClick={handleRemoveExamples}
          >
            <Trash2 size={16} aria-hidden="true" />
            {hasOwnProducts ? 'Delete example products' : 'Delete example & add my own'}
          </button>
        </section>
      ) : null}

      {!hasAnyProducts ? (
        <div className="card products-empty-card">
          <EmptyState
            title="Your shelf is waiting."
            description="Add any skincare product you already own. Just type its name — Derma doesn’t use a fixed product list, and you can add as many as you like."
            action={
              <button type="button" className="btn btn-primary btn-lg" onClick={openAdd}>
                <Plus size={18} aria-hidden="true" />
                Add your first product
              </button>
            }
          />
        </div>
      ) : view === 'shelf' ? (
        <>
          <div className="shelf-toolbar">
            <div className="filter-pills" role="group" aria-label="Filter products by routine">
              <button
                type="button"
                className={`filter-pill ${filter === 'all' ? 'is-active' : ''}`}
                aria-pressed={filter === 'all'}
                onClick={() => setFilter('all')}
              >
                All
                <span className="filter-pill-count">{state.products.length}</span>
              </button>
              {activeRoutines.map((slot) => {
                const count = state.products.filter((product) =>
                  product.routines.includes(slot),
                ).length;
                return (
                  <button
                    key={slot}
                    type="button"
                    className={`filter-pill ${filter === slot ? 'is-active' : ''}`}
                    aria-pressed={filter === slot}
                    onClick={() => setFilter(slot)}
                  >
                    {slot === 'am' ? 'Morning' : 'Evening'}
                    <span className="filter-pill-count">{count}</span>
                  </button>
                );
              })}
            </div>
            <div className="search-field">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input search-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search your shelf"
                aria-label="Search products"
              />
              {query ? (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="shelf-summary-row">
            <p className="shelf-count">
              {hasActiveFilters
                ? `Showing ${visibleProducts.length} of ${state.products.length} ${
                    state.products.length === 1 ? 'product' : 'products'
                  }`
                : `${state.products.length} ${
                    state.products.length === 1 ? 'product' : 'products'
                  } on your shelf`}
            </p>
            <span className="shelf-tip">Step order is shown for each routine</span>
          </div>

          {visibleProducts.length === 0 ? (
            <div className="card shelf-empty-filter">
              <EmptyState
                illustration={false}
                compact
                title="Nothing matches those filters."
                description="Try a different search or clear the filters to see your whole shelf."
                action={
                  <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                    Clear filters
                  </button>
                }
              />
            </div>
          ) : (
            <div className="product-grid">
              {visibleProducts.map((product) => {
                const categoryName = getCategoryName(
                  product.categoryId,
                  state.customCategories,
                );
                return (
                  <article key={product.id} className="card product-card">
                    <div className="product-card-top">
                      <CategoryBadge categoryId={product.categoryId} size="lg" />
                      <div className="product-card-actions">
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm"
                          aria-label={`Edit ${product.name}`}
                          title="Edit product"
                          onClick={() => openEdit(product)}
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm icon-btn--danger"
                          aria-label={`Delete ${product.name}`}
                          title="Delete product"
                          onClick={() => setDeletingProduct(product)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="product-card-copy">
                      <div className="product-category-row">
                        <span className="product-category">{categoryName}</span>
                        {product.isExample ? (
                          <span className="example-chip">
                            <Sparkles size={11} aria-hidden="true" />
                            Example
                          </span>
                        ) : null}
                      </div>
                      <h3 className="product-name">{product.name}</h3>
                      {product.brand || !product.isExample ? (
                        <p className={`product-brand ${product.brand ? '' : 'is-empty'}`}>
                          {product.brand || 'No brand added'}
                        </p>
                      ) : null}
                    </div>

                    <p className={`product-notes ${product.notes ? '' : 'is-empty'}`}>
                      {product.notes || 'No notes yet.'}
                    </p>

                    <div className="product-routine-row">
                      {product.routines.map((slot) => {
                        const ids = getRoutineProductIds(state, slot);
                        const stepNumber = ids.indexOf(product.id) + 1;
                        const active = isRoutineActive(state.preferences.routineScope, slot);
                        const routineName = slot === 'am' ? 'Morning' : 'Evening';
                        return (
                          <span
                            key={slot}
                            className={`routine-pill routine-pill--${slot} ${active ? '' : 'is-paused'}`}
                            title={`${routineName} routine${stepNumber > 0 ? `, step ${stepNumber}` : ''}${
                              active ? '' : ' (paused in Settings)'
                            } · ${formatScheduleDays(product.schedule?.[slot])}`}
                          >
                            <RoutineSlotIcon slot={slot} size={13} />
                            {slot === 'am' ? 'AM' : 'PM'}
                            {stepNumber > 0 ? ` · Step ${stepNumber}` : ''}
                            {!active ? ' · Paused' : ''}
                          </span>
                        );
                      })}
                    </div>
                    {product.routines.some((slot) => {
                      const days = product.schedule?.[slot];
                      return Boolean(days && days.length > 0 && days.length < 7);
                    }) ? (
                      <div className="product-schedule-row">
                        <CalendarDays size={13} aria-hidden="true" />
                        <span>
                          {product.routines
                            .filter((slot) => {
                              const days = product.schedule?.[slot];
                              return Boolean(days && days.length > 0 && days.length < 7);
                            })
                            .map(
                              (slot) =>
                                `${slot === 'am' ? 'AM' : 'PM'} ${formatScheduleDays(product.schedule?.[slot])}`,
                            )
                            .join(' · ')}
                        </span>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="order-board">
          {orderSlots.map((slot) => {
            const items = getRoutineProducts(state, slot);
            const isActive = activeRoutines.includes(slot);
            const routineName = slot === 'am' ? 'Morning' : 'Evening';
            return (
              <section key={slot} className="card order-card" aria-labelledby={`order-title-${slot}`}>
                <div className="order-card-head">
                  <span className={`order-card-icon order-card-icon--${slot}`}>
                    <RoutineSlotIcon slot={slot} size={20} />
                  </span>
                  <div className="order-card-copy">
                    <h2 id={`order-title-${slot}`} className="section-title">
                      {routineName} order
                    </h2>
                    <p>
                      {items.length} {items.length === 1 ? 'step' : 'steps'} ·{' '}
                      <span className="order-drag-hint">drag a handle or </span>use the arrows to
                      set the order you use them.
                    </p>
                  </div>
                  {!isActive ? <span className="pill pill--soft">Paused</span> : null}
                </div>

                {items.length === 0 ? (
                  <div className="order-empty">
                    <p>No products are assigned to your {routineName.toLowerCase()} routine yet.</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={openAdd}>
                      <Plus size={15} aria-hidden="true" />
                      Add a product
                    </button>
                  </div>
                ) : (
                  <ol className="order-list">
                    {items.map((product, index) => (
                      <li
                        key={product.id}
                        className={`order-item ${draggingId === product.id ? 'is-dragging' : ''} ${
                          dragOverId === product.id && draggingId !== product.id ? 'is-drag-over' : ''
                        }`}
                        onDragOver={(event) => {
                          if (!draggingId) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'move';
                          if (dragOverId !== product.id) setDragOverId(product.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverId === product.id) setDragOverId(null);
                        }}
                        onDrop={(event: DragEvent<HTMLLIElement>) => {
                          event.preventDefault();
                          if (draggingId && draggingId !== product.id) {
                            reorderProduct(slot, draggingId, product.id);
                          }
                          setDraggingId(null);
                          setDragOverId(null);
                        }}
                      >
                        <span
                          className="order-drag-handle"
                          aria-hidden="true"
                          title="Drag to reorder"
                          draggable
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData('text/plain', product.id);
                            setDraggingId(product.id);
                          }}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverId(null);
                          }}
                        >
                          <GripVertical size={16} />
                        </span>
                        <span className="order-number" aria-hidden="true">
                          {index + 1}
                        </span>
                        <CategoryBadge categoryId={product.categoryId} size="sm" />
                        <span className="order-item-copy">
                          <span className="order-item-name">{product.name}</span>
                          <span className="order-item-meta">
                            {product.isExample ? 'Example · ' : ''}
                            {getCategoryName(product.categoryId, state.customCategories)}
                            {product.brand ? ` · ${product.brand}` : ''} ·{' '}
                            {formatScheduleDays(product.schedule?.[slot])}
                          </span>
                        </span>
                        <span className="order-actions">
                          <button
                            type="button"
                            className="icon-btn icon-btn--sm"
                            aria-label={`Move ${product.name} up in the ${routineName.toLowerCase()} routine`}
                            disabled={index === 0}
                            onClick={() => moveProduct(slot, product.id, -1)}
                          >
                            <ArrowUp size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--sm"
                            aria-label={`Move ${product.name} down in the ${routineName.toLowerCase()} routine`}
                            disabled={index === items.length - 1}
                            onClick={() => moveProduct(slot, product.id, 1)}
                          >
                            <ArrowDown size={16} aria-hidden="true" />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            );
          })}
          {orderSlots.length === 0 ? (
            <div className="card">
              <EmptyState
                title="No routines to order yet."
                description="Add a product and assign it to a routine. Its steps will appear here in order."
                action={
                  <button type="button" className="btn btn-primary" onClick={openAdd}>
                    <Plus size={17} aria-hidden="true" />
                    Add product
                  </button>
                }
              />
            </div>
          ) : (
            <p className="order-footnote">
              Need to change the full routine?{' '}
              <Link to="/routine" className="text-link">
                Open today’s ritual
              </Link>
            </p>
          )}
        </div>
      )}

      <ProductFormModal open={formOpen} onClose={closeForm} product={editingProduct} />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={confirmDelete}
        title="Delete this product?"
        description={
          <>
            <strong>{deletingProduct?.name}</strong> will be removed from your shelf and from
            every routine it belongs to. Past completions and XP stay in your history. Today’s
            progress will update to match your remaining steps.
          </>
        }
        confirmLabel="Delete product"
      />
    </div>
  );
}
