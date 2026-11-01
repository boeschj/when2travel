---
paths:
  - "**/*.tsx"
---

# Component Patterns

## Event Handlers as Named Functions

Use descriptive names with `handle` prefix:

```typescript
const PaymentForm: React.FC<Props> = ({ onSubmit }) => {
  const [amount, setAmount] = useState('');

  const handleAmountChange = (e: ChangeEvent<HTMLInputElement>) => {
    setAmount(e.target.value);
  };

  const handleSubmitClick = async () => {
    if (!amount) return;
    await onSubmit(parseFloat(amount));
  };

  return (
    <form>
      <input value={amount} onChange={handleAmountChange} />
      <button onClick={handleSubmitClick}>Pay</button>
    </form>
  );
};
```

## Loading States as Variables

Extract loading/error UI to named variables:

```typescript
const DataDisplay: React.FC<{ id: string }> = ({ id }) => {
  const { data, loading, error } = useData(id);

  const loadingState = (
    <div className="animate-pulse">
      <Skeleton height={20} width={200} />
    </div>
  );

  const errorState = (
    <div className="text-red-500">
      Failed to load data.
    </div>
  );

  if (loading) return loadingState;
  if (error) return errorState;

  return <div>{data.title}</div>;
};
```

## Compute Before JSX

Calculate all values before the return statement:

```typescript
const TransactionRow: React.FC<{ tx: Transaction }> = ({ tx }) => {
  const isIncoming = tx.type === 'receive';
  const amountDisplay = `${isIncoming ? '+' : '-'}${formatCurrency(tx.amount)}`;
  const amountColor = isIncoming ? 'text-green-500' : 'text-red-500';
  const statusBadge = tx.confirmed ? 'Confirmed' : 'Pending';

  return (
    <tr>
      <td className={amountColor}>{amountDisplay}</td>
      <td>{statusBadge}</td>
    </tr>
  );
};
```

## Minimal State

Store source-of-truth only. Derive everything else:

```typescript
// ✅ Good
const [items, setItems] = useState<Item[]>([]);
const total = items.reduce((sum, i) => sum + i.price, 0);
const hasItems = items.length > 0;

// ❌ Avoid
const [items, setItems] = useState<Item[]>([]);
const [total, setTotal] = useState(0);
const [hasItems, setHasItems] = useState(false);
```
