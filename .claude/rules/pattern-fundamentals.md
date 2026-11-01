# Pattern Fundamentals

Use these language-agnostic principles for any codebase.

## Naming Reveals Intent

Names answer "what does this do?" without reading implementation.

- Functions: verb-noun (`getUserData`, `parsePayload`, `formatCurrency`)
- Booleans: is/has prefix (`isValid`, `hasPermission`, `isComplete`)
- Private/internal: underscore prefix (`_validate`, `_compute`, `_format`)
- Constants: UPPER_SNAKE_CASE (`MAX_RETRIES`, `DEFAULT_TIMEOUT`)

**Variables reveal their content:**
```
// ✅ Good
const isEligibleForDiscount = user.level >= 2 && !user.hasUsedDiscount;
const formattedBalance = formatCurrency(balance, currency);

// ❌ Avoid
const flag = user.level >= 2;
const result = formatCurrency(balance, currency);
```

## Single Responsibility

Each unit does exactly one thing. If you need "and" to describe it, split it.

```
// ✅ Good - each function has one job
const validateEmail = (email) => EMAIL_REGEX.test(email);
const normalizeEmail = (email) => email.trim().toLowerCase();

// ❌ Avoid - multiple responsibilities
const processEmail = (email) => {
  const valid = EMAIL_REGEX.test(email);
  const normalized = email.trim().toLowerCase();
  return { valid, normalized };
};
```

## Guard Clauses First

Exit early when preconditions fail. Main logic stays at base indentation.

```
const processUser = async (userId) => {
  if (!userId) return null;

  const user = await getUser(userId);
  if (!user) return null;
  if (!user.isActive) return null;

  // Main logic at base indentation
  return buildProfile(user);
};
```

## Compute Before Render

Extract complex expressions to named variables before using them.

```
const isEligible = user.age >= 18 && user.hasVerifiedEmail;
const displayStatus = isEligible ? 'Active' : 'Pending';
const statusColor = isEligible ? 'green' : 'gray';

return <Badge color={statusColor}>{displayStatus}</Badge>;
```

## Derive, Don't Store

Store source-of-truth only. Calculate everything else on demand.

```
// ✅ Good - derive from source
const [items, setItems] = useState([]);
const totalPrice = items.reduce((sum, item) => sum + item.price, 0);
const hasItems = items.length > 0;

// ❌ Avoid - storing derived values
const [items, setItems] = useState([]);
const [totalPrice, setTotalPrice] = useState(0);
useEffect(() => setTotalPrice(items.reduce(...)), [items]);
```

