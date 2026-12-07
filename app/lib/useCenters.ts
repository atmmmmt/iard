"use client";

import { useEffect, useState } from "react";
import { DEMO_MODE, fetchCenters, type Center } from "./api";

export function useCenters() {
  const [centers, setCenters] = useState<Center[]>([]);
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (DEMO_MODE) return;
    let alive = true;
    fetchCenters().then(list => { if (alive) setCenters(list); })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [attempt]);
  const retry = () => { setError(false); setLoading(true); setAttempt(v => v + 1); };
  return { centers, loading, error, retry };
}
