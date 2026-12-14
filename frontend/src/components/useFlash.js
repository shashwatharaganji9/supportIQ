import { useState } from 'react';
export default function useFlash() {
  const [flash, setFlash] = useState(null);
  function show(message, type = 'success') {
    setFlash({ message, type });
    window.setTimeout(() => setFlash(null), 5000);
  }
  return [flash, show];
}
