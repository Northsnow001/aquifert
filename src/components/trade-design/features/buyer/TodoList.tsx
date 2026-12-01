import { Check } from 'lucide-react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card } from '@/components/trade-design/ui/card';
import { cn } from '@/components/trade-design/cn';
import type { BuyerTodo } from '@/components/trade-design/types';

/** "What we need from you": checkable to-dos with an action each. */
export function TodoList({ todos, onToggle, onAction }: { todos: BuyerTodo[]; onToggle: (id: string) => void; onAction?: (todo: BuyerTodo) => void }) {
  const open = todos.filter((t) => !t.done).length;
  return (
    <Card className="px-5 py-5">
      <h2 className="mb-2 flex items-center gap-2.5 text-lg font-bold">
        What we need from you <Badge tone="orange">{open} open</Badge>
      </h2>
      <ul>
        {todos.map((todo) => (
          <li key={todo.id} className="flex items-center gap-3.5 border-t border-line-soft py-3.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={todo.done}
              aria-label={todo.title}
              onClick={() => onToggle(todo.id)}
              className={cn('flex size-[26px] shrink-0 items-center justify-center rounded-lg border-2', todo.done ? 'border-green bg-green text-white' : 'border-ink-faint bg-white')}
            >
              {todo.done ? <Check className="size-4" aria-hidden="true" /> : null}
            </button>
            <div className="min-w-0 flex-1">
              <p className={cn('text-[15px] font-bold', todo.done && 'text-ink-subtle line-through')}>{todo.title}</p>
              <p className="mt-0.5 text-[13px] text-ink-muted">{todo.note}</p>
            </div>
            {/* TODO: upload (signed contract / SBLC) or open the consignee form. */}
            <Button variant="secondary" size="sm" onClick={() => onAction?.(todo)}>{todo.actionLabel}</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
