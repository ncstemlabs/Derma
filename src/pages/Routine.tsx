import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, CalendarDays, Check, Info, Plus, Sparkles } from 'lucide-react';
import { CategoryBadge, RoutineSlotIcon } from '../components/ui/IconBadges';
import { EmptyState } from '../components/ui/Illustrations';
import { PageHeader } from '../components/ui/PageHeader';
import { ProgressRing } from '../components/ui/ProgressRing';
import { getActiveRoutines, getCategoryName } from '../lib/catalog';
import { addDays, formatMediumDate, formatScheduleDays, formatWeekdayLong } from '../lib/dates';
import { getRoutineProducts } from '../lib/gamification';
import type { RoutineSlot } from '../lib/types';
import { useDerma } from '../state/DermaContext';

export function Routine() {
  const { state, stats, todayKey, toggleStep } = useDerma();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);

  const slotParam = searchParams.get('slot');
  const requestedSlot: RoutineSlot | null =
    slotParam === 'am' || slotParam === 'pm' ? slotParam : null;
  const firstValid: RoutineSlot =
    requestedSlot && activeRoutines.includes(requestedSlot) ? requestedSlot : activeRoutines[0];

  const [activeSlot, setActiveSlot] = useState<RoutineSlot>(firstValid);
  const [xpFloats, setXpFloats] = useState<{ id: number; productId: string; amount: number }[]>([]);
  const floatId = useRef(0);
  const floatTimers = useRef<number[]>([]);

  useEffect(() => {
    const timers = floatTimers.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    if (requestedSlot && activeRoutines.includes(requestedSlot) && requestedSlot !== activeSlot) {
      setActiveSlot(requestedSlot);
    }
  }, [requestedSlot, activeRoutines, activeSlot]);

  useEffect(() => {
    if (!activeRoutines.includes(activeSlot)) {
      setActiveSlot(activeRoutines[0]);
    }
  }, [activeRoutines, activeSlot]);

  const info = stats.today.routines.find((item) => item.slot === activeSlot) ?? stats.today.routines[0];
  const slot = info.slot;
  const label = slot === 'am' ? 'Morning ritual' : 'Evening ritual';
  const slotWord = slot === 'am' ? 'morning' : 'evening';
  const categoryNames = state.customCategories;
  const weekdayLong = formatWeekdayLong(todayKey);
  const isRestDay = info.isRestDay;
  let nextScheduledLabel = '';
  if (isRestDay) {
    for (let offset = 1; offset <= 7; offset += 1) {
      const nextKey = addDays(todayKey, offset);
      if (getRoutineProducts(state, slot, nextKey).length > 0) {
        nextScheduledLabel = formatWeekdayLong(nextKey);
        break;
      }
    }
  }

  const slotXp = state.xpEvents
    .filter(
      (event) =>
        event.dateKey === todayKey &&
        event.routine === slot &&
        (event.kind === 'step' || event.kind === 'bonus'),
    )
    .reduce((sum, event) => sum + event.amount, 0);

  const selectSlot = (nextSlot: RoutineSlot) => {
    setActiveSlot(nextSlot);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('slot', nextSlot);
        return next;
      },
      { replace: true },
    );
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + direction + activeRoutines.length) % activeRoutines.length;
    const nextSlot = activeRoutines[nextIndex];
    selectSlot(nextSlot);
    window.setTimeout(() => document.getElementById(`routine-tab-${nextSlot}`)?.focus(), 0);
  };

  const handleToggle = (productId: string) => {
    const result = toggleStep(slot, productId);
    if (result.checked && result.xpGained > 0) {
      floatId.current += 1;
      const id = floatId.current;
      setXpFloats((current) => [...current, { id, productId, amount: result.xpGained }]);
      const timer = window.setTimeout(() => {
        setXpFloats((current) => current.filter((item) => item.id !== id));
      }, 950);
      floatTimers.current.push(timer);
    }
  };

  const remaining = Math.max(0, info.total - info.completedSteps);
  const allDone = info.complete;

  let summaryTitle = 'Ready when you are';
  let summaryCopy = `No rush. Begin with the first step of your ${slotWord} ritual whenever it suits you.`;
  if (isRestDay) {
    summaryTitle = 'Rest day';
    summaryCopy = `No steps are scheduled for your ${slotWord} ritual today.${
      nextScheduledLabel ? ` Next scheduled: ${nextScheduledLabel}.` : ''
    } Rest is part of the rhythm.`;
  } else if (info.total === 0) {
    summaryTitle = 'Ready for its first step';
    summaryCopy = 'Add a product you already own and it will appear here as the first step of this ritual.';
  } else if (allDone) {
    summaryTitle = 'Complete for today';
    summaryCopy = 'Every step is checked off. Let your skin and yourself rest — see you tomorrow.';
  } else if (info.completedSteps > 0) {
    summaryTitle = 'Nicely underway';
    summaryCopy = `${remaining} ${remaining === 1 ? 'step' : 'steps'} to go. You’re ${info.percent}% through your ${slotWord} ritual.`;
  }

  const hasTabs = activeRoutines.length > 1;
  const pageTitle =
    state.preferences.routineScope === 'both'
      ? 'Your rituals, step by step.'
      : state.preferences.routineScope === 'am'
        ? 'Your morning ritual.'
        : 'Your evening ritual.';
  const pageSubtitle =
    'Check off each step as you go. A new day starts fresh at midnight, while your history and XP stay safe.';

  return (
    <div className="routine-page">
      <PageHeader
        eyebrow="Daily ritual"
        title={pageTitle}
        subtitle={pageSubtitle}
        actions={
          <div className="routine-header-actions">
            <span className="pill pill--calendar">
              <CalendarDays size={14} aria-hidden="true" />
              Today · {formatMediumDate(todayKey)}
            </span>
            <Link to="/products?view=order" className="btn btn-secondary btn-sm">
              <ArrowUpDown size={14} aria-hidden="true" />
              Reorder steps
            </Link>
          </div>
        }
      />

      {hasTabs ? (
        <div className="routine-tabs" role="tablist" aria-label="Choose a routine">
          {activeRoutines.map((tabSlot, index) => {
            const tabInfo =
              stats.today.routines.find((item) => item.slot === tabSlot) ??
              stats.today.routines[0];
            const selected = tabSlot === slot;
            return (
              <button
                key={tabSlot}
                id={`routine-tab-${tabSlot}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="routine-panel"
                tabIndex={selected ? 0 : -1}
                className={`routine-tab ${selected ? 'is-active' : ''}`}
                onClick={() => selectSlot(tabSlot)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <span className={`routine-tab-icon routine-tab-icon--${tabSlot}`}>
                  <RoutineSlotIcon slot={tabSlot} size={20} />
                </span>
                <span className="routine-tab-copy">
                  <span className="routine-tab-title">
                    {tabSlot === 'am' ? 'Morning routine' : 'Evening routine'}
                  </span>
                  <span className="routine-tab-meta">
                    {tabInfo.total === 0
                      ? tabInfo.hasAssigned
                        ? 'Rest day · no steps today'
                        : 'No steps yet'
                      : tabInfo.complete
                        ? 'Complete for today'
                        : `${tabInfo.completedSteps} of ${tabInfo.total} steps complete`}
                  </span>
                </span>
                <span className={`routine-tab-status ${tabInfo.complete ? 'is-done' : ''}`}>
                  {tabInfo.complete ? (
                    <Check size={15} strokeWidth={2.8} aria-hidden="true" />
                  ) : tabInfo.isRestDay ? (
                    'Rest'
                  ) : (
                    `${tabInfo.percent}%`
                  )}
                </span>
                <span className="routine-tab-bar" aria-hidden="true">
                  <i style={{ width: `${tabInfo.percent}%` }} />
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="routine-layout">
        <section
          id="routine-panel"
          className="card routine-card"
          role={hasTabs ? 'tabpanel' : undefined}
          aria-labelledby={hasTabs ? `routine-tab-${slot}` : undefined}
          aria-label={hasTabs ? undefined : label}
        >
          <div className="card-head-row routine-card-head">
            <div>
              <span className="eyebrow">
                {slot === 'am' ? 'Morning routine' : 'Evening routine'}
              </span>
              <h2 className="section-title">{label}</h2>
            </div>
            <span className={`pill ${allDone ? 'pill--sage' : 'pill--soft'}`}>
              {allDone ? (
                <>
                  <Check size={13} strokeWidth={3} aria-hidden="true" />
                  Complete
                </>
              ) : (
                `${info.completedSteps} of ${info.total} steps`
              )}
            </span>
          </div>

          {info.products.length === 0 ? (
            isRestDay ? (
              <EmptyState
                illustration="rest"
                title={`No ${slotWord} steps scheduled for ${weekdayLong}.`}
                description={`This ritual is resting today.${
                  nextScheduledLabel ? ` Your next scheduled ${slotWord} ritual is ${nextScheduledLabel}.` : ''
                } You can change which days each product is used whenever you like.`}
                action={
                  <Link to="/products" className="btn btn-secondary">
                    <CalendarDays size={16} aria-hidden="true" />
                    Adjust routine days
                  </Link>
                }
              />
            ) : (
              <EmptyState
                title={`Your ${slotWord} ritual is ready when you are.`}
                description="Add a product from your shelf and it will appear here as your first step. You can change the order anytime."
                action={
                  <Link to="/products?add=1" className="btn btn-primary">
                    <Plus size={17} aria-hidden="true" />
                    Add a product
                  </Link>
                }
              />
            )
          ) : (
            <>
              <div className="routine-progress-block">
                <div className="routine-progress-copy">
                  <span>
                    {info.completedSteps} of {info.total} steps completed
                  </span>
                  <span>{info.percent}%</span>
                </div>
                <div
                  className="progress-bar"
                  role="progressbar"
                  aria-label={`${label} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={info.percent}
                >
                  <span className="progress-bar-fill" style={{ width: `${info.percent}%` }} />
                </div>
              </div>

              <ol className="step-list">
                {info.products.map((product, index) => {
                  const checked = info.checked.includes(product.id);
                  const categoryName = getCategoryName(
                    product.categoryId,
                    categoryNames,
                  );
                  const productDays = product.schedule?.[slot];
                  const customDays =
                    productDays && productDays.length > 0 && productDays.length < 7
                      ? formatScheduleDays(productDays)
                      : '';
                  const productFloats = xpFloats.filter((item) => item.productId === product.id);
                  return (
                    <li
                      key={product.id}
                      className="step-row"
                      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        className={`step-card ${checked ? 'is-checked' : ''}`}
                        onClick={() => handleToggle(product.id)}
                      >
                        <span className="step-index" aria-hidden="true">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <CategoryBadge categoryId={product.categoryId} size="md" />
                        <span className="step-copy">
                          <span className="step-name-row">
                            <span className="step-name">{product.name}</span>
                            {product.isExample ? (
                              <span className="step-example-tag">Example</span>
                            ) : null}
                            {product.brand ? (
                              <span className="step-brand">{product.brand}</span>
                            ) : null}
                          </span>
                          <span className="step-meta">
                            {categoryName}
                            {customDays ? ` · ${customDays}` : ''}
                            {product.notes ? ` · ${product.notes}` : ''}
                          </span>
                        </span>
                        <span className="step-check" aria-hidden="true">
                          {checked ? <Check size={19} strokeWidth={2.8} /> : null}
                        </span>
                        {productFloats.map((item, floatIndex) => (
                          <span
                            key={item.id}
                            className="xp-float"
                            aria-hidden="true"
                            style={{ marginLeft: floatIndex * 8 }}
                          >
                            +{item.amount} XP
                          </span>
                        ))}
                      </button>
                    </li>
                  );
                })}
              </ol>
              <p className="routine-footnote">
                <Sparkles size={14} aria-hidden="true" />
                {allDone ? (
                  'Routine complete. Come back tomorrow for a fresh start.'
                ) : (
                  <>
                    Each step earns +5 XP. Finishing the whole routine adds a +25 XP bonus.{' '}
                    <Link to="/products?view=order" className="text-link routine-order-link">
                      Reorder steps
                    </Link>
                  </>
                )}
              </p>
            </>
          )}
        </section>

        <aside className="routine-aside" aria-label={`${label} summary`}>
          <section className="card routine-summary-card">
            <ProgressRing
              value={info.percent}
              size={140}
              stroke={11}
              ariaLabel={`${label}: ${info.percent}% complete, ${info.completedSteps} of ${info.total} steps`}
            >
              <span className="ring-value ring-value--sm">
                {info.percent}
                <span className="ring-percent">%</span>
              </span>
              <span className="ring-caption">
                {info.total > 0 ? `${info.completedSteps}/${info.total} steps` : 'No steps'}
              </span>
            </ProgressRing>
            <h3 className="routine-summary-title">{summaryTitle}</h3>
            <p className="routine-summary-copy">{summaryCopy}</p>
            <div className="routine-summary-stats">
              <div>
                <strong key={`done-${info.completedSteps}`} className="stat-pop">
                  {info.completedSteps}
                </strong>
                <span>Steps done</span>
              </div>
              <div>
                <strong key={`left-${remaining}`} className="stat-pop">
                  {remaining}
                </strong>
                <span>Steps left</span>
              </div>
              <div>
                <strong key={`xp-${slotXp}`} className="stat-pop stat-pop--gold">
                  {slotXp}
                </strong>
                <span>XP earned</span>
              </div>
            </div>
          </section>

          <section className="card routine-tips-card">
            <div className="routine-tips-head">
              <span className="label-icon label-icon--sage" aria-hidden="true">
                <Info size={16} />
              </span>
              <h3>How today works</h3>
            </div>
            <ul className="routine-tips">
              <li>Every checkoff saves automatically on this device.</li>
              <li>
                Unchecking a step undoes the checkoff. XP you already earned stays with you.
              </li>
              <li>A new day starts fresh at midnight, with all steps unchecked.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
