import { useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronDown, Info } from 'lucide-react';
import {
  BUILT_IN_CATEGORIES,
  getAllCategories,
  getActiveRoutines,
} from '../../lib/catalog';
import {
  ALL_WEEKDAYS,
  WEEKDAY_OPTIONS,
  formatScheduleDays,
  normalizeWeekdays,
} from '../../lib/dates';
import { getRoutineProductIds } from '../../lib/gamification';
import type {
  Product,
  ProductInput,
  RoutineSchedule,
  RoutineSlot,
  Weekday,
} from '../../lib/types';
import { useDerma } from '../../state/DermaContext';
import { RoutineSlotIcon } from '../ui/IconBadges';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  product: Product | null;
}

interface FormErrors {
  name?: string;
  newCategory?: string;
  routines?: string;
  schedule?: string;
  form?: string;
}

const SLOT_ORDER: RoutineSlot[] = ['am', 'pm'];

export function ProductFormModal({ open, onClose, product }: ProductFormModalProps) {
  const { state, addProduct, updateProduct } = useDerma();
  const { pushToast } = useToast();

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryMode, setCategoryMode] = useState<'existing' | 'new'>('existing');
  const [categoryId, setCategoryId] = useState(BUILT_IN_CATEGORIES[0].id);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [routines, setRoutines] = useState<RoutineSlot[]>(['am', 'pm']);
  const [schedule, setSchedule] = useState<Record<RoutineSlot, Weekday[]>>({
    am: [...ALL_WEEKDAYS],
    pm: [...ALL_WEEKDAYS],
  });
  const [notes, setNotes] = useState('');
  const [orderHints, setOrderHints] = useState<Partial<Record<RoutineSlot, number>>>({});
  const [errors, setErrors] = useState<FormErrors>({});

  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  const allCategories = getAllCategories(state.customCategories);

  // Reset the form each time the dialog opens or switches product.
  useEffect(() => {
    if (!open) return;

    const defaultRoutines: RoutineSlot[] = product
      ? [...product.routines]
      : getActiveRoutines(state.preferences.routineScope);
    const cats = getAllCategories(state.customCategories);
    const hasCategory = product && cats.some((category) => category.id === product.categoryId);

    setName(product?.name ?? '');
    setBrand(product?.brand ?? '');
    setCategoryMode('existing');
    setCategoryId(hasCategory && product ? product.categoryId : BUILT_IN_CATEGORIES[0].id);
    setNewCategoryName('');
    setRoutines(defaultRoutines);
    setSchedule({
      am: normalizeWeekdays(product?.schedule?.am),
      pm: normalizeWeekdays(product?.schedule?.pm),
    });
    setNotes(product?.notes ?? '');
    setErrors({});

    const hints: Partial<Record<RoutineSlot, number>> = {};
    for (const slot of defaultRoutines) {
      const ids = getRoutineProductIds(state, slot);
      if (product) {
        const currentIndex = ids.indexOf(product.id);
        const baseLength = ids.filter((id) => id !== product.id).length;
        hints[slot] = currentIndex >= 0 ? Math.min(currentIndex, baseLength) : baseLength;
      } else {
        hints[slot] = ids.length;
      }
    }
    setOrderHints(hints);
    // Only re-initialize when the dialog opens or targets a different product.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product?.id]);

  const baseCountFor = (slot: RoutineSlot): number =>
    getRoutineProductIds(state, slot).filter((id) => id !== product?.id).length;

  const toggleRoutine = (slot: RoutineSlot) => {
    if (routines.includes(slot)) {
      setRoutines(routines.filter((item) => item !== slot));
    } else {
      setRoutines([...routines, slot]);
      setOrderHints((previous) => ({ ...previous, [slot]: baseCountFor(slot) }));
    }
    if (errors.routines) setErrors((previous) => ({ ...previous, routines: undefined }));
  };

  const clearError = (key: keyof FormErrors) => {
    setErrors((previous) => {
      if (!previous[key]) return previous;
      return { ...previous, [key]: undefined };
    });
  };

  const toggleDay = (slot: RoutineSlot, day: Weekday) => {
    setSchedule((previous) => {
      const current = previous[slot] ?? ALL_WEEKDAYS;
      const next = current.includes(day)
        ? current.filter((value) => value !== day)
        : ([...current, day] as Weekday[]).sort((a, b) => a - b);
      return { ...previous, [slot]: next };
    });
    clearError('schedule');
  };

  const setEveryDay = (slot: RoutineSlot) => {
    setSchedule((previous) => ({ ...previous, [slot]: [...ALL_WEEKDAYS] }));
    clearError('schedule');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const trimmedName = name.trim();
    const trimmedNewCategory = newCategoryName.trim();

    if (!trimmedName) nextErrors.name = 'Give this product a name.';
    if (routines.length === 0) nextErrors.routines = 'Choose at least one routine.';
    if (routines.some((slot) => (schedule[slot] ?? []).length === 0)) {
      nextErrors.schedule = 'Choose at least one day for each routine.';
    }
    if (categoryMode === 'new' && !trimmedNewCategory) {
      nextErrors.newCategory = 'Name your new category.';
    }
    if (categoryMode === 'new' && trimmedNewCategory.length > 40) {
      nextErrors.newCategory = 'Keep category names to 40 characters or fewer.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const hints: Partial<Record<RoutineSlot, number>> = {};
    for (const slot of routines) {
      hints[slot] = orderHints[slot] ?? baseCountFor(slot);
    }

    const inputSchedule: RoutineSchedule = {};
    for (const slot of routines) {
      inputSchedule[slot] = normalizeWeekdays(schedule[slot]);
    }

    const input: ProductInput = {
      name: trimmedName,
      brand,
      categoryId: categoryMode === 'existing' ? categoryId : null,
      newCategoryName: categoryMode === 'new' ? trimmedNewCategory : undefined,
      routines,
      notes,
      schedule: inputSchedule,
      orderHints: hints,
    };

    const saved = product ? updateProduct(product.id, input) : addProduct(input);
    if (!saved) {
      setErrors({ form: 'Derma could not save this product. Check the fields and try again.' });
      return;
    }

    pushToast(product ? 'Product updated' : 'Product added to your shelf', {
      tone: 'success',
      detail: product ? trimmedName : `${trimmedName} is ready for your routine.`,
    });
    onClose();
  };

  const selectedInactiveOnly =
    routines.length > 0 && routines.every((slot) => !activeRoutines.includes(slot));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? 'Edit product' : 'Add a product'}
      description={
        product
          ? 'Update the details for this product. Changes apply to your routine from today.'
          : 'Type in anything you already own. Derma never limits you to a fixed product list.'
      }
      size="lg"
    >
      <form className="product-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="product-name">
            Product name <span className="field-required">Required</span>
          </label>
          <input
            id="product-name"
            className={`input ${errors.name ? 'has-error' : ''}`}
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError('name');
            }}
            placeholder="e.g. Gentle Gel Cleanser"
            maxLength={80}
            autoComplete="off"
            data-autofocus
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'product-name-error' : undefined}
          />
          {errors.name ? (
            <p id="product-name-error" className="field-error" role="alert">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="product-brand">
              Brand <span className="field-optional">Optional</span>
            </label>
            <input
              id="product-brand"
              className="input"
              type="text"
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              placeholder="e.g. Everyday Skin"
              maxLength={60}
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="product-category">
              Category
            </label>
            <div className="select-wrap">
              <select
                id="product-category"
                className={`select ${errors.newCategory ? 'has-error' : ''}`}
                value={categoryMode === 'new' ? '__new__' : categoryId}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === '__new__') {
                    setCategoryMode('new');
                  } else {
                    setCategoryMode('existing');
                    setCategoryId(value);
                    clearError('newCategory');
                  }
                }}
                aria-describedby={errors.newCategory ? 'product-new-category-error' : 'product-category-help'}
              >
                {allCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                    {category.builtin ? '' : ' (custom)'}
                  </option>
                ))}
                <option value="__new__">＋ Create a new category…</option>
              </select>
              <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
            </div>
            <p id="product-category-help" className="field-help">
              Pick the closest fit, or make your own.
            </p>
          </div>
        </div>

        {categoryMode === 'new' ? (
          <div className="field field--sub">
            <label className="field-label" htmlFor="product-new-category">
              New category name
            </label>
            <input
              id="product-new-category"
              className={`input ${errors.newCategory ? 'has-error' : ''}`}
              type="text"
              value={newCategoryName}
              onChange={(event) => {
                setNewCategoryName(event.target.value);
                clearError('newCategory');
              }}
              placeholder="e.g. Face mist, Eye care, Body care"
              maxLength={40}
              autoComplete="off"
              aria-invalid={Boolean(errors.newCategory)}
              aria-describedby={
                errors.newCategory ? 'product-new-category-error' : 'product-new-category-help'
              }
            />
            {errors.newCategory ? (
              <p id="product-new-category-error" className="field-error" role="alert">
                {errors.newCategory}
              </p>
            ) : (
              <p id="product-new-category-help" className="field-help">
                If a category with this name already exists, Derma will reuse it.
              </p>
            )}
          </div>
        ) : null}

        <fieldset className="field fieldset">
          <legend className="field-label">
            Add to routine <span className="field-required">Choose at least one</span>
          </legend>
          <div className="routine-picker">
            {SLOT_ORDER.map((slot) => {
              const selected = routines.includes(slot);
              const isActive = activeRoutines.includes(slot);
              return (
                <button
                  key={slot}
                  type="button"
                  className={`routine-pick ${selected ? 'is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => toggleRoutine(slot)}
                >
                  <span className={`routine-pick-icon routine-pick-icon--${slot}`}>
                    <RoutineSlotIcon slot={slot} size={18} />
                  </span>
                  <span className="routine-pick-copy">
                    <span className="routine-pick-title">
                      {slot === 'am' ? 'Morning' : 'Evening'}
                    </span>
                    <span className="routine-pick-meta">
                      {isActive ? 'Tracked' : 'Paused in Settings'}
                    </span>
                  </span>
                  <span className="routine-pick-check" aria-hidden="true">
                    {selected ? <Check size={14} strokeWidth={3} /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.routines ? (
            <p className="field-error" role="alert">
              {errors.routines}
            </p>
          ) : null}
          {selectedInactiveOnly ? (
            <div className="inline-note">
              <Info size={15} aria-hidden="true" />
              <span>
                That routine is paused in Settings. This product will be saved, but it won’t
                appear in today’s tracker until you turn that routine back on.
              </span>
            </div>
          ) : null}
        </fieldset>

        {routines.length > 0 ? (
          <div className="field schedule-field">
            <span className="field-label">Days for each routine</span>
            <p className="field-help field-help--top">
              Use different days for each product to shape a different routine across the week.
              Rest days never break your streak or count against your goal.
            </p>
            <div className="schedule-editor-list">
              {SLOT_ORDER.filter((slot) => routines.includes(slot)).map((slot) => {
                const days = schedule[slot] ?? ALL_WEEKDAYS;
                const everyDay = days.length === 7;
                return (
                  <div className="schedule-editor" key={slot}>
                    <div className="schedule-editor-head">
                      <span className="schedule-editor-label">
                        <RoutineSlotIcon slot={slot} size={15} />
                        {slot === 'am' ? 'Morning days' : 'Evening days'}
                      </span>
                      <button
                        type="button"
                        className={`schedule-everyday ${everyDay ? 'is-active' : ''}`}
                        aria-pressed={everyDay}
                        onClick={() => setEveryDay(slot)}
                      >
                        Every day
                      </button>
                    </div>
                    <div
                      className="day-chips"
                      role="group"
                      aria-label={slot === 'am' ? 'Morning routine days' : 'Evening routine days'}
                    >
                      {WEEKDAY_OPTIONS.map((option) => {
                        const selected = days.includes(option.value);
                        return (
                          <button
                            key={option.value}
                            type="button"
                            className={`day-chip ${selected ? 'is-selected' : ''}`}
                            aria-pressed={selected}
                            aria-label={`${option.long} ${slot === 'am' ? 'morning' : 'evening'}`}
                            title={option.long}
                            onClick={() => toggleDay(slot, option.value)}
                          >
                            {option.short}
                          </button>
                        );
                      })}
                    </div>
                    <span className="schedule-summary">
                      {days.length === 0 ? 'No days selected' : formatScheduleDays(days)}
                    </span>
                  </div>
                );
              })}
            </div>
            {errors.schedule ? (
              <p className="field-error" role="alert">
                {errors.schedule}
              </p>
            ) : null}
          </div>
        ) : null}

        {routines.length > 0 ? (
          <div className="field">
            <span className="field-label">Step position</span>
            <p className="field-help field-help--top">
              Choose where this product appears in the order you use it. You can reorder any
              time from Routine order.
            </p>
            <div className="order-picks">
              {SLOT_ORDER.filter((slot) => routines.includes(slot)).map((slot) => {
                const baseCount = baseCountFor(slot);
                const value = Math.min(Math.max(orderHints[slot] ?? baseCount, 0), baseCount);
                const selectId = `product-order-${slot}`;
                return (
                  <div className="order-pick" key={slot}>
                    <label className="order-pick-label" htmlFor={selectId}>
                      <RoutineSlotIcon slot={slot} size={15} />
                      {slot === 'am' ? 'Morning position' : 'Evening position'}
                    </label>
                    <div className="select-wrap">
                      <select
                        id={selectId}
                        className="select"
                        value={value}
                        onChange={(event) =>
                          setOrderHints((previous) => ({
                            ...previous,
                            [slot]: Number(event.target.value),
                          }))
                        }
                      >
                        {Array.from({ length: baseCount + 1 }, (_, index) => (
                          <option key={index} value={index}>
                            Step {index + 1}
                            {index === baseCount ? ' · at the end' : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="field">
          <label className="field-label" htmlFor="product-notes">
            Notes <span className="field-optional">Optional</span>
          </label>
          <textarea
            id="product-notes"
            className="textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="How it feels, where you use it, or anything you want to remember."
            rows={3}
            maxLength={400}
          />
          <p className="field-help field-help--count">{notes.length}/400</p>
        </div>

        {errors.form ? (
          <p className="form-error" role="alert">
            {errors.form}
          </p>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {product ? 'Save changes' : 'Add product'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
