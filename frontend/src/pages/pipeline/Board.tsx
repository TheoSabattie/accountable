import { useMemo, useRef, useState } from 'react';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Column } from './Column';
import { CardBody } from './DealCard';
import { columns, isClosed, visibleToRealIndex } from '../../lib/deals';
import { STAGES, type Deal, type Stage } from '../../lib/types';
import { stageLabel, t } from '../../i18n';

const COLLAPSED = 5;

type Items = Record<Stage, number[]>;
type Drag = { id: number; origin: Stage; originIndex: number; items: Items };

type Props = {
  deals: Deal[];
  search: string;
  today: string;
  onMove: (deal: Deal, stage: Stage, index: number) => void;
  onAdd: (stage: Stage) => void;
};

const matches = (deal: Deal, q: string) =>
  `${deal.name} ${deal.organization_name ?? ''} ${deal.contact_name ?? ''}`
    .toLowerCase()
    .includes(q);

export function Board({ deals, search, today, onMove, onAdd }: Props) {
  const [expanded, setExpanded] = useState<Partial<Record<Stage, boolean>>>({});
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const setDrag = (next: Drag | null) => {
    dragRef.current = next;
    setDragState(next);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Space picks a card up; Enter opens it.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );

  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const byStage = useMemo(() => columns(deals), [deals]);
  const q = search.trim().toLowerCase();

  // The cards shown in each column, and the ones a collapsed column hides.
  const view = useMemo(() => {
    const result = {} as Record<
      Stage,
      { shown: Deal[]; hidden: { count: number; value: number } | null }
    >;
    for (const stage of STAGES) {
      const found = q ? byStage[stage].filter((d) => matches(d, q)) : byStage[stage];
      if (isClosed(stage) && !expanded[stage] && found.length > COLLAPSED) {
        const rest = found.slice(COLLAPSED);
        result[stage] = {
          shown: found.slice(0, COLLAPSED),
          hidden: { count: rest.length, value: rest.reduce((sum, d) => sum + d.value_cents, 0) },
        };
      } else {
        result[stage] = { shown: found, hidden: null };
      }
    }
    return result;
  }, [byStage, q, expanded]);

  const containerOf = (id: UniqueIdentifier, items: Items): Stage | undefined => {
    if (typeof id === 'string' && id.startsWith('column:')) return id.slice(7) as Stage;
    return STAGES.find((stage) => items[stage].includes(id as number));
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    const items = Object.fromEntries(
      STAGES.map((s) => [s, view[s].shown.map((d) => d.id)]),
    ) as Items;
    const origin = containerOf(active.id, items)!;
    setDrag({
      id: active.id as number,
      origin,
      originIndex: items[origin].indexOf(active.id as number),
      items,
    });
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const current = dragRef.current;
    if (!current || !over) return;
    const from = containerOf(active.id, current.items);
    const to = containerOf(over.id, current.items);
    if (!from || !to || from === to) return;
    const target = current.items[to].filter((id) => id !== active.id);
    let index = target.length;
    if (typeof over.id === 'number') {
      const overIndex = target.indexOf(over.id);
      const translated = active.rect.current.translated;
      const below = translated && translated.top > over.rect.top + over.rect.height / 2;
      index = overIndex + (below ? 1 : 0);
    }
    target.splice(index, 0, active.id as number);
    setDrag({
      ...current,
      items: {
        ...current.items,
        [from]: current.items[from].filter((id) => id !== active.id),
        [to]: target,
      },
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = dragRef.current;
    setDrag(null);
    if (!current || !over) return;
    const stage = containerOf(active.id, current.items)!;
    const deal = byId.get(active.id as number)!;
    let list = current.items[stage];
    if (typeof over.id === 'number' && over.id !== active.id && list.includes(over.id)) {
      list = arrayMove(list, list.indexOf(active.id as number), list.indexOf(over.id));
    }
    const shownWithout = list.filter((id) => id !== active.id);
    const columnWithout = byStage[stage].map((d) => d.id).filter((id) => id !== active.id);
    const index = visibleToRealIndex(
      columnWithout,
      shownWithout,
      list.indexOf(active.id as number),
    );
    const unchanged =
      stage === deal.stage && index === byStage[stage].findIndex((d) => d.id === deal.id);
    if (unchanged) return;
    // A card dropped below the cards a collapsed Won or Lost shows would be
    // hidden: open the column so it stays in sight.
    if (isClosed(stage) && !expanded[stage] && list.indexOf(active.id as number) >= COLLAPSED) {
      setExpanded((e) => ({ ...e, [stage]: true }));
    }
    onMove(deal, stage, index);
  };

  const position = (id: UniqueIdentifier) => {
    const items = dragRef.current?.items;
    if (!items) return { stage: '', position: 0 };
    const stage = containerOf(id, items);
    return stage
      ? { stage: stageLabel(stage), position: items[stage].indexOf(id as number) + 1 }
      : { stage: '', position: 0 };
  };
  const nameOf = (id: UniqueIdentifier) => byId.get(id as number)?.name ?? '';
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('pipeline.dragStart', { name: nameOf(active.id) }),
    onDragOver: ({ active }) =>
      t('pipeline.dragOver', { name: nameOf(active.id), ...position(active.id) }),
    onDragEnd: ({ active }) =>
      t('pipeline.dragEnd', { name: nameOf(active.id), ...position(active.id) }),
    onDragCancel: ({ active }) => t('pipeline.dragCancel', { name: nameOf(active.id) }),
  };

  const active = drag ? byId.get(drag.id) : undefined;
  const activeStage = drag ? containerOf(drag.id, drag.items) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: t('pipeline.dragHelp') },
      }}
    >
      <div className="board" aria-label={t('pipeline.boardLabel')} role="region">
        {STAGES.map((stage) => {
          const shown = drag
            ? drag.items[stage].map((id) => byId.get(id)!).filter(Boolean)
            : view[stage].shown;
          const ghost =
            drag && active && drag.origin === stage && activeStage !== stage
              ? { deal: active, index: drag.originIndex }
              : null;
          return (
            <Column
              key={stage}
              stage={stage}
              all={byStage[stage]}
              shown={shown}
              hidden={view[stage].hidden}
              expanded={!!expanded[stage]}
              onToggle={() => setExpanded((e) => ({ ...e, [stage]: !e[stage] }))}
              onAdd={() => onAdd(stage)}
              ghost={ghost}
              today={today}
            />
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? (
          // The tilt is on the card inside, so the measured box stays straight
          // and keyboard moves find the next column.
          <div className="overlay-frame">
            <CardBody deal={active} variant="overlay" />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
