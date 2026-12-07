'use client';

import { useEffect, useState } from 'react';

const SITE_LAUNCH_YEAR = 2026;

export function CopyrightYear() {
  const [year, setYear] = useState(SITE_LAUNCH_YEAR);
  useEffect(() => setYear(new Date().getFullYear()), []);
  return <>{year}</>;
}
