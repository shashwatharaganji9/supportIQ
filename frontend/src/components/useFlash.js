/**
 * Purpose: Provides a reusable hook for temporary success and error messages.
 * Called by: Imported by pages that need to show an action result or API error.
 */
import { useState } from 'react';
/** Does: Creates flash-message state and returns the message plus a helper for displaying it. Used by: Used by management pages to show API success and error responses. */
export default function useFlash() {
  const [flash, setFlash] = useState(null);
  /** Does: Sets a message and its type, then clears it after five seconds. Used by: Returned by useFlash and called after saves, deletes, and failed API requests. */
  function show(message, type = 'success') {
    setFlash({ message, type });
    window.setTimeout(() => setFlash(null), 5000);
  }
  return [flash, show];
}
