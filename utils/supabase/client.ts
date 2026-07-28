import { createBrowserClient } from "@supabase/ssr";

import { supabaseKey, supabaseUrl } from "@/utils/supabase/config";

export const createClient = () =>
  createBrowserClient(supabaseUrl, supabaseKey);
