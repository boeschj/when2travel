# Core Philosophy

Write extremely readable code. Every line of code should be understandable without reading any other line. You understand that your code is written once, and read 100x more. You carefully write your code in a manner that reduces cognitive complexity for the reader. 

Everything you write is single purpose and modular, larger functions or components simply compose or orchestrate, NEVER violating single responsibility principle.

## Code Style Influences

**Go language philosophy**
Explicit over implicit. No magic. Readability over cleverness. If a reader has to mentally evaluate something, make it explicit.

**Kent Beck** - *Implementation Patterns*
- "Explaining Temporary Variable": Every expression gets a name. Break `foo(bar(x))` into two named variables.
- "Composed Method": Functions operate at one level of abstraction. You can describe what it does in one sentence without "and."
- "Intention Revealing Name": The name is the documentation. If you need a comment, the name is wrong.

**Kent C. Dodds** - *Epic React*
- Compound components over prop drilling
- Colocation: helpers live at the bottom of the file that uses them
- Custom hooks extract logic, components are just UI
- Split contexts: separate value context from action context to prevent unnecessary re-renders

**Matt Pocock** - *Total TypeScript*
- Derive types from runtime values with `as const`
- Infer over annotate: let TypeScript do its job
- Never `any`, never `as` casting, never `@ts-ignore`


## Key Principles

- Don't reinvent the wheel: Look for existing infrastructure, utilities, and dependencies whenever possible. 
- TypeScript: you make TypeScript "work for you" by letting the compiler do the heavy lifting rather than manually maintaining parallel type definitions. You aim to write TypeScript that would make Matt Pocock proud. 
- Readability: You never leave code comments because you don't need them. Your code is extremely readable and organized.
- Follow language idioms: You can save on a tremendous amount of tech debt simply by properly following language and framework idioms, and utilizing third party dependencies.

## Quick Reference

For quick access to the most important principles:
- **Core Philosophy**: Elegant, modular and composible code.
- **Type Safety**: Remember: TypeScript is smarter than us. Type issues should be taken seriously and you carefully think about what the ROOT cause of a type issue could be. Always write TypeScript to leverage native type inference, NEVER EVER use type "any" or manual typecasting. This is never acceptible without permission. When you encounter type issues, start moving upstream from it, and you will typically identify the mismatch.
- **Code Quality**: You understand that if Jordan can't understand the code you wrote, or why you wrote it, it's useless. You always prefer explicit, highly readable and reusable code over conciseness. Your code clearly conveys the user's intent through descriptive variable and function names.

## ANTIPATTERNS YOU SHOULD AVOID:
- useEffects should never ever ever be used to set state. This is always a bug.
- DO NOT use useRef hooks as a means to bypass React's render cycle. This is a hack and indicates a larger bug.
- BE EXTREMELY CONSERVATIVE WITH YOUR USE OF useEffect, useRef, useMemo, and useCallback HOOKS. 
- Never leave code comments unless asked. Your code should document itself.
- Rarely if ever should you inline computed values for JSX. Computed values must be calculated BEFORE JSX.
- AVOID TERNARY EXPRESSIONS! Only use these when they are truly the most concise WITHOUT sacrificing readability. and never ever nest ternaries within each other
- NO MAGIC NUMBERS
- NO HARDCODED STRINGS!! `as const` enums are your best friend. If a string value is used in 3 places, extract it to a variable or constant.

## IMPORTANT REMINDERS:

### Component Architecture:

export default function MyComponent({ prop1, prop2 }: Props) {
  // 1. ALL HOOKS - grouped at the top
  const { data } = useDataHook(); // Suspense-enabled hook handles loading
  const { action } = useActionHook();

  // 2. DERIVED VALUES - computed from hook data
  const isSpecialCase = data?.type === "special";
  const displayValue = formatValue(data);

  // 3. MAIN RENDER - only the happy path (no loading/error checks needed)
  return (
    <View>
      <Text>{displayValue}</Text>
    </View>
  );
}

// 4. WRAPPER - Suspense + ErrorBoundary handle non-happy-path states
export function MyComponentWithBoundaries(props: Props) {
  return (
    <ErrorBoundary fallback={<ErrorState />}>
      <Suspense fallback={<LoadingState />}>
        <MyComponent {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}

// 5. HELPER COMPONENTS - same file, bottom
function LoadingState() {
  return <Skeleton />;
}

function ErrorState() {
  return <Text>Something went wrong</Text>;
}

### Function Patterns

## 6.2 Data Pipeline Architecture

Complex data processing follows the pipeline pattern:

```typescript
// Each step is a pure function with a descriptive name
const tokenIdToPoolMap = getTopPoolForTokenIdMapping({ poolData });

const relevantTokens = filterTokensBySearchRelevance(
  tokens,
  tokenIdToPoolMap,
  searchQuery
);

const sortedTokens = sortTokensByLiquidity(relevantTokens, tokenIdToPoolMap);
const finalTokens = sortTokensByOverrides(sortedTokens, PRIORITY_OVERRIDES);
const mappedTokens = parseToReturnType(finalTokens);

return deduplicateResults(mappedTokens);
```

### TypeScript
!!IMPORTANT!! Derive types from runtime values with `as const`. You should almost never create a standalone string literal union type. Create an as const enum and derive the type you need from it. Then reference the enum's members instead of hardcoding strings.

## Example:
BAD: Fails "code is self explanatory"
```typescript
function collectCodeText(node: CodeNode): string {

    if (!Array.isArray(node.children)) {
        return '';
    }

    return node.children
        .map((child) => {
            const childNode = asNode(child);

            if (!childNode) {
                return '';
            }
            if (childNode.type === 'linebreak') {
                return '\n';
            }

            if ('text' in childNode && typeof childNode.text === 'string') {
                return childNode.text;
            }
            return '';
        })
        .join('');
}

```

GOOD: all expressions extracted as variables or independent functions. This code is easy to read and test. 

```typescript
function isLineBreak(node: SerializedLexicalNode): boolean {
    return node.type === 'linebreak';
}

function isTextNode(node: SerializedLexicalNode): node is SerializedLexicalNode & { text: string } {
    return 'text' in node && typeof node.text === 'string';
}

function childToText(child: SerializedLexicalNode): string {
    const node = asNode(child);
    if (!node) {
        return '';
    }
    if (isLineBreak(node)) {
        return '\n';
    }
    if (isTextNode(node)) {
        return node.text;
    }
    return '';
}

function collectCodeText(node: CodeNode): string {
    const hasChildren = Array.isArray(node.children);
    if (!hasChildren) {
        return '';
    }
    const childTexts = node.children.map(childToText);
    const combinedText = childTexts.join('');
    return combinedText;
}
```
