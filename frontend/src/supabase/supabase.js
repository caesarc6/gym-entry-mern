import { createClient } from "@supabase/supabase-js";

// Public anon client credentials. Vite only inlines VITE_* when they exist at
// build time. GitHub Actions iOS archives (and any `vite build` without
// frontend/.env) previously baked `undefined`, so createClient threw
// "supabaseUrl is required" before React mounted and TestFlight showed a blank
// screen. These defaults match the values already shipped in the Vercel web
// bundle and backend/supabase/supabase.js.
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://womzcoctdczisvsldmqd.supabase.co";
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndvbXpjb2N0ZGN6aXN2c2xkbXFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzI1MDk2MzAsImV4cCI6MjA0ODA4NTYzMH0.DsOHipOdiyIY4oZG-IFQl2M3rrtiYV5tCkbkc8lxFz4";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
