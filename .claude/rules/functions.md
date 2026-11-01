---
paths:
  - "**/*.{ts,tsx}"
---

# Function Patterns

## Naming Patterns

**Actions on resources:**
```
getUserById(id)
createTransaction(data)
updateAccountStatus(id, status)
deleteExpiredSessions()
```

**Transformations:**
```
parseJsonPayload(raw)
formatDateForDisplay(date)
normalizePhoneNumber(phone)
serializeForStorage(data)
```

**Validations:**
```
validateEmailFormat(email)
isValidTransactionAmount(amount)
hasRequiredFields(form)
```

**Retrieval:**
```
getActiveUsers()
findMatchingRecords(criteria)
fetchLatestPrices()
```

## Structure

Private helpers at module level, exported functions compose them:

```
// Private helpers
const _validateInput = (input) => {
  if (!input) throw new Error('Input required');
  if (typeof input !== 'string') throw new Error('Input must be string');
};

const _formatOutput = (result) => ({
  data: result,
  timestamp: Date.now(),
});

// Exported function composes helpers
export const processData = async (input) => {
  _validateInput(input);

  const result = await fetchData(input);
  if (!result) return null;

  return _formatOutput(result);
};
```

## Guard Clauses

Exit early, keep main logic at base indentation:

```
const processUser = async (id) => {
  if (!id) return null;

  const user = await getUser(id);
  if (!user) return null;
  if (!user.isActive) return null;

  return buildProfile(user);
};
```

## Single Responsibility

Each function does one thing:

```
// ✅ Good
const validate = (input) => REGEX.test(input);
const normalize = (input) => input.trim().toLowerCase();
const save = async (input) => await db.insert(input);

// ❌ Avoid
const process = (input) => {
  const valid = REGEX.test(input);
  const normalized = input.trim().toLowerCase();
  return db.insert(normalized);
};
```
