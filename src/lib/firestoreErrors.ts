export interface ParsedFirestoreError {
  code: string;
  message: string;
  hint?: string;
}

export function parseFirestoreError(error: unknown, context?: string): ParsedFirestoreError {
  const errObj = error as { code?: string; message?: string } | null;
  const code = (errObj?.code || 'unknown').toLowerCase();
  const raw = errObj?.message || 'Unexpected database error.';
  const prefix = context ? `${context}: ` : '';

  if (code.includes('permission-denied')) {
    return {
      code: 'permission-denied',
      message: `${prefix}Access denied by Firestore Security Rules.`,
      hint: 'Verify your account holds verified admin privileges in Firebase Auth claims, /admins/{uid}, or the primary admin email in firestore.rules.',
    };
  }

  if (code.includes('unauthenticated')) {
    return {
      code: 'unauthenticated',
      message: `${prefix}Your session has expired. Please sign in again.`,
    };
  }

  if (code.includes('resource-exhausted') || raw.toLowerCase().includes('quota exceeded')) {
    return {
      code: 'resource-exhausted',
      message: `${prefix}Firestore daily Spark-plan quota exceeded.`,
      hint: 'Wait for midnight Pacific quota reset or reduce refresh frequency. Avoid upgrading to Blaze without approval.',
    };
  }

  if (code.includes('failed-precondition')) {
    return {
      code: 'failed-precondition',
      message: `${prefix}Query requires a Firestore composite index or precondition.`,
      hint: 'Check firestore.indexes.json or the console link in browser devtools to add the missing index.',
    };
  }

  if (code.includes('unavailable') || code.includes('deadline-exceeded')) {
    return {
      code: 'unavailable',
      message: `${prefix}Firestore is temporarily unreachable.`,
      hint: 'Check network connectivity and retry.',
    };
  }

  return {
    code,
    message: `${prefix}${raw}`,
  };
}
